import test, { after } from "node:test";
import assert from "node:assert/strict";

import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as usersExport } from "../src/handlers/marketing/usersexport.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const response = await login({
    body: JSON.stringify({ email, password })
  });

  assert.equal(response.statusCode, 200);
  return JSON.parse(response.body).token;
}

const auth = (token) => ({
  authorization: `Bearer ${token}`
});

const get = (token, query) => ({
  headers: auth(token),
  queryStringParameters: query
});

const tokens = {
  admin: await tokenFor("admin@findesk.internal", "Admin@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
  operations: await tokenFor("operations@findesk.internal", "Operations@123")
};

after(closeDb);

test("only admin and marketing can export users", async () => {
  assert.equal((await usersExport({ headers: {} })).statusCode, 401);

  assert.equal((await usersExport(get(tokens.admin))).statusCode, 200);
  assert.equal((await usersExport(get(tokens.marketing))).statusCode, 200);

  assert.equal((await usersExport(get(tokens.finance))).statusCode, 403);
  assert.equal((await usersExport(get(tokens.operations))).statusCode, 403);
});

test("CSV contains the correct filename and column headings", async () => {
  const response = await usersExport(get(tokens.admin));

  assert.equal(response.statusCode, 200);

  assert.match(response.headers["Content-Type"], /^text\/csv/);

  assert.equal(
    response.headers["Content-Disposition"],
    'attachment; filename="marketing-users.csv"'
  );

  assert.ok(response.body.startsWith(
    "\uFEFFUser ID,Username,Email,Date of Birth,Mobile Number\r\n"
  ));
});

test("CSV exports all marketing users, not just 10", async () => {
  const response = await usersExport(get(tokens.admin));

  const db = await getDb();
  const total = await db.collection("marketing_users").countDocuments({});

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, total);
  assert.equal(total, 1000);
});

test("search exports only matching marketing users", async () => {
  const db = await getDb();
  const users = db.collection("marketing_users");

  const sample = await users.findOne({});

  const term = sample.userName.split(" ")[0].toUpperCase();

  const filter = {
    $or: [
      { userName: { $regex: term, $options: "i" } },
      { email: { $regex: term, $options: "i" } },
      { mobileNumber: { $regex: term, $options: "i" } }
    ]
  };

  const expectedCount = await users.countDocuments(filter);

  const response = await usersExport(
    get(tokens.marketing, { search: term })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, expectedCount);

  for (const line of lines.slice(1)) {
    assert.ok(line.toLowerCase().includes(term.toLowerCase()));
  }
});

test("sorting works and invalid sort fields are rejected", async () => {
  const db = await getDb();

  const first = await db.collection("marketing_users")
    .find({})
    .sort({ id: 1, _id: 1 })
    .limit(1)
    .toArray();

  const response = await usersExport(
    get(tokens.admin, { sortBy: "id", sortOrder: "asc" })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.ok(lines[1].startsWith(`${first[0].id},`));

  const invalid = await usersExport(
    get(tokens.admin, { sortBy: "password" })
  );

  assert.equal(invalid.statusCode, 400);
});