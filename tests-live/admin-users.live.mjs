import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import { handler as login } from "../src/handlers/auth/login.mjs";
import {
  listHandler,
  createHandler,
  updateHandler,
  statusHandler
} from "../src/handlers/admin/users.mjs";

import { handler as marketingUsers } from "../src/handlers/marketing/users.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const response = await login({
    body: JSON.stringify({ email, password })
  });

  assert.equal(response.statusCode, 200);
  return JSON.parse(response.body).token;
}

const adminToken = await tokenFor(
  "admin@findesk.internal",
  "Admin@123"
);

const marketingToken = await tokenFor(
  "marketing@findesk.internal",
  "Marketing@123"
);

const get = (token, query) => ({
  headers: { authorization: `Bearer ${token}` },
  queryStringParameters: query
});

const post = (token, body) => ({
  headers: { authorization: `Bearer ${token}` },
  body: JSON.stringify(body)
});

const patch = (token, id, body) => ({
  headers: { authorization: `Bearer ${token}` },
  pathParameters: { id },
  body: JSON.stringify(body)
});

const employeeEmail = `employee-${randomUUID()}@findesk.test`;
const employeePassword = "FinDesk-Test@123";
let employeeId;

after(async () => {
  if (employeeId) {
    const db = await getDb();
    await db.collection("users").deleteOne({ id: employeeId });
  }
  await closeDb();
});

test("only admin can access employee management", async () => {
  assert.equal((await listHandler({ headers: {} })).statusCode, 401);
  assert.equal((await listHandler(get(marketingToken))).statusCode, 403);

  assert.equal((await listHandler(get(adminToken))).statusCode, 200);
});

test("employee list never exposes password hashes", async () => {
  const response = await listHandler(get(adminToken, { limit: "10" }));

  const result = JSON.parse(response.body);

  assert.equal(response.statusCode, 200);
  assert.ok(result.data.length > 0);

  for (const employee of result.data) {
    assert.equal("passwordHash" in employee, false);
    assert.ok(["admin", "marketing", "finance", "operations"].includes(employee.role));
  }
});

test("admin can create an employee with a hashed password", async () => {
  const response = await createHandler(
    post(adminToken, {
      name: "Test Employee",
      email: employeeEmail,
      role: "marketing",
      password: employeePassword
    })
  );

  assert.equal(response.statusCode, 201);

  const employee = JSON.parse(response.body);

  employeeId = employee.id;

  assert.equal(employee.name, "Test Employee");
  assert.equal(employee.role, "marketing");
  assert.equal(employee.status, "active");
  assert.equal("passwordHash" in employee, false);

  const db = await getDb();
  const stored = await db.collection("users").findOne({ id: employeeId });

  assert.ok(stored.passwordHash);
  assert.notEqual(stored.passwordHash, employeePassword);
});

test("duplicate email and invalid employee data are rejected", async () => {
  const duplicate = await createHandler(
    post(adminToken, {
      name: "Duplicate Employee",
      email: employeeEmail,
      role: "marketing",
      password: employeePassword
    })
  );

  assert.equal(duplicate.statusCode, 409);

  const invalid = await createHandler(
    post(adminToken, {
      name: "",
      email: "invalid-email",
      role: "unknown",
      password: "short"
    })
  );

  assert.equal(invalid.statusCode, 400);
});

test("admin can edit employee details and assign a different role", async () => {
  const newEmail = `updated-${randomUUID()}@findesk.test`;

  const response = await updateHandler(
    patch(adminToken, employeeId, {
      name: "Updated Employee",
      email: newEmail,
      role: "finance"
    })
  );

  assert.equal(response.statusCode, 200);

  const employee = JSON.parse(response.body);

  assert.equal(employee.name, "Updated Employee");
  assert.equal(employee.email, newEmail);
  assert.equal(employee.role, "finance");
});

test("last active admin cannot be demoted or deactivated", async () => {
  const demote = await updateHandler(
    patch(adminToken, "u1", { role: "marketing" })
  );

  const deactivate = await statusHandler(
    patch(adminToken, "u1", { status: "inactive" })
  );

  assert.equal(demote.statusCode, 400);
  assert.equal(deactivate.statusCode, 400);
});

test("deactivated employees cannot log in or reuse their existing token", async () => {
  const employeeToken = await login({
    body: JSON.stringify({
      email: `updated-${employeeId}@findesk.test`,
      password: employeePassword
    })
  });

  // The email was generated randomly; read the current one from MongoDB.
  const db = await getDb();
  const employee = await db.collection("users").findOne({ id: employeeId });

  const validLogin = await login({
    body: JSON.stringify({
      email: employee.email,
      password: employeePassword
    })
  });

  assert.equal(validLogin.statusCode, 200);
  const token = JSON.parse(validLogin.body).token;

  const activeAccess = await marketingUsers(
    get(token)
  );

  assert.equal(activeAccess.statusCode, 403);

  const deactivate = await statusHandler(
    patch(adminToken, employeeId, { status: "inactive" })
  );

  assert.equal(deactivate.statusCode, 200);

  const blockedLogin = await login({
    body: JSON.stringify({
      email: employee.email,
      password: employeePassword
    })
  });

  assert.equal(blockedLogin.statusCode, 401);

  const blockedAccess = await marketingUsers(
    get(token)
  );

  assert.equal(blockedAccess.statusCode, 401);

  assert.equal(
    (await statusHandler(
      patch(adminToken, employeeId, { status: "active" })
    )).statusCode,
    200
  );
});