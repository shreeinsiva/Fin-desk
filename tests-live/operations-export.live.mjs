import test, { after } from "node:test";
import assert from "node:assert/strict";

import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as kycExport } from "../src/handlers/operations/kycexport.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";
import { maskAadhaar, maskPan } from "../src/shared/masking.mjs";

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
  operations: await tokenFor("operations@findesk.internal", "Operations@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  finance: await tokenFor("finance@findesk.internal", "Finance@123")
};

after(closeDb);

test("only admin and operations can export KYC records", async () => {
  assert.equal((await kycExport({ headers: {} })).statusCode, 401);
  assert.equal((await kycExport(get(tokens.admin))).statusCode, 200);
  assert.equal((await kycExport(get(tokens.operations))).statusCode, 200);
  assert.equal((await kycExport(get(tokens.marketing))).statusCode, 403);
  assert.equal((await kycExport(get(tokens.finance))).statusCode, 403);
});

test("CSV has the correct filename and column headings", async () => {
  const response = await kycExport(get(tokens.admin));

  assert.equal(response.statusCode, 200);
  assert.match(response.headers["Content-Type"], /^text\/csv/);

  assert.equal(
    response.headers["Content-Disposition"],
    'attachment; filename="operations-kyc.csv"'
  );

  assert.ok(response.body.startsWith(
    "\uFEFFKYC ID,Username,Email,Date of Birth,Aadhaar Number,PAN Number,KYC Status,Review Note\r\n"
  ));
});

test("CSV exports all KYC records, not just 10", async () => {
  const db = await getDb();
  const total = await db.collection("kyc").countDocuments({});

  const response = await kycExport(get(tokens.operations));

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, total);
  assert.equal(total, 1000);
});

test("Aadhaar and PAN are masked and original values never appear", async () => {
  const db = await getDb();
  const sample = await db.collection("kyc").findOne({});

  const response = await kycExport(
    get(tokens.operations, { search: sample.id })
  );

  assert.equal(response.statusCode, 200);

  assert.ok(response.body.includes(maskAadhaar(sample.aadhaarNumber)));
  assert.ok(response.body.includes(maskPan(sample.panNumber)));

  assert.ok(!response.body.includes(String(sample.aadhaarNumber)));
  assert.ok(!response.body.includes(String(sample.panNumber)));
});

test("KYC status filter works and all exports every status", async () => {
  const db = await getDb();
  const collection = db.collection("kyc");

  const expectedCount = await collection.countDocuments({
    kycStatus: "Verified"
  });

  const response = await kycExport(
    get(tokens.operations, { kycStatus: "Verified" })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, expectedCount);

  for (const line of lines.slice(1)) {
    assert.equal(line.split(",")[6], "Verified");
  }

  const all = await kycExport(
    get(tokens.operations, { kycStatus: "all" })
  );

  assert.equal(all.statusCode, 200);

  assert.equal(
    all.body.split("\r\n").filter(Boolean).length - 1,
    await collection.countDocuments({})
  );

  assert.equal(
    (await kycExport(get(tokens.operations, { kycStatus: "Hacked" }))).statusCode,
    400
  );
});

test("search exports only matching KYC records", async () => {
  const db = await getDb();
  const collection = db.collection("kyc");

  const sample = await collection.findOne({});
  const term = sample.userName.split(" ")[0].toUpperCase();

  const expectedCount = await collection.countDocuments({
    userName: { $regex: term, $options: "i" }
  });

  const response = await kycExport(
    get(tokens.operations, { search: term })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, expectedCount);
});

test("sorting works and invalid sort fields are rejected", async () => {
  const db = await getDb();

  const first = await db.collection("kyc")
    .find({})
    .sort({ id: 1, _id: 1 })
    .limit(1)
    .toArray();

  const response = await kycExport(
    get(tokens.admin, { sortBy: "id", sortOrder: "asc" })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.ok(lines[1].startsWith(`${first[0].id},`));

  const invalid = await kycExport(
    get(tokens.admin, { sortBy: "password" })
  );

  assert.equal(invalid.statusCode, 400);
});