import test, { after } from "node:test";
import assert from "node:assert/strict";
import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as kyc } from "../src/handlers/operations/kyc.mjs";
import { handler as kycStatus } from "../src/handlers/operations/kycStatus.mjs";
import { handler as summary } from "../src/handlers/operations/summary.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const r = await login({ body: JSON.stringify({ email, password }) });
  assert.equal(r.statusCode, 200, `login failed for ${email}`);
  return JSON.parse(r.body).token;
}
const auth = (token) => ({ authorization: `Bearer ${token}` });
const get = (token, query) => ({ headers: auth(token), queryStringParameters: query });
const patch = (token, id, body, rawBody) => ({
  headers: auth(token),
  pathParameters: { id },
  body: rawBody ?? JSON.stringify(body),
});

const tokens = {
  operations: await tokenFor("operations@findesk.internal", "Operations@123"),
  admin: await tokenFor("admin@findesk.internal", "Admin@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
};
const list = async (token, query) => JSON.parse((await kyc(get(token, query))).body);
const rawRecord = async (id) => (await getDb()).collection("kyc").findOne({ id }, { projection: { _id: 0 } });

after(closeDb);

test("401 without a token and 403 for marketing and finance, on all three endpoints", async () => {
  assert.equal((await kyc({ headers: {} })).statusCode, 401);
  assert.equal((await summary({ headers: {} })).statusCode, 401);
  assert.equal((await kycStatus({ headers: {}, pathParameters: { id: "KYC-000001" }, body: "{}" })).statusCode, 401);
  for (const role of ["marketing", "finance"]) {
    assert.equal((await kyc(get(tokens[role]))).statusCode, 403);
    assert.equal((await summary(get(tokens[role]))).statusCode, 403);
    assert.equal((await kycStatus(patch(tokens[role], "KYC-000001", { kycStatus: "Verified" }))).statusCode, 403);
  }
});

test("operations and admin can read the list and the summary", async () => {
  for (const role of ["operations", "admin"]) {
    assert.equal((await kyc(get(tokens[role]))).statusCode, 200);
    assert.equal((await summary(get(tokens[role]))).statusCode, 200);
  }
});

test("pagination returns 10 of 1000, 100 pages", async () => {
  const r = await list(tokens.operations, { page: "1", limit: "10" });
  assert.equal(r.data.length, 10);
  assert.equal(r.total, 1000);
  assert.equal(r.totalPages, 100);
});

test("only the eight contract fields are returned", async () => {
  const r = await list(tokens.operations);
  const wanted = ["aadhaarNumber", "dob", "email", "id", "kycStatus", "panNumber", "reviewNote", "userName"];
  for (const row of r.data) assert.deepEqual(Object.keys(row).sort(), wanted);
});

test("Aadhaar and PAN are masked and the real numbers never appear", async () => {
  const r = await list(tokens.operations, { limit: "50" });
  for (const row of r.data) {
    assert.match(row.aadhaarNumber, /^XXXX-XXXX-\d{4}$/);
    assert.match(row.panNumber, /^XXXXX\d{4}[A-Z]$/);
  }
  const raw = await rawRecord("KYC-000001");
  const res = await kyc(get(tokens.admin, { search: "KYC-000001" }));
  const row = JSON.parse(res.body).data[0];
  assert.equal(row.aadhaarNumber, "XXXX-XXXX-" + raw.aadhaarNumber.slice(-4));
  assert.equal(row.panNumber, "XXXXX" + raw.panNumber.slice(5));
  assert.ok(!res.body.includes(raw.aadhaarNumber));
  assert.ok(!res.body.includes(raw.panNumber));
});

test("the kycStatus filter works and 'all' means no filter", async () => {
  const db = await getDb();
  const flagged = await db.collection("kyc").countDocuments({ kycStatus: "Flagged" });
  const r = await list(tokens.operations, { kycStatus: "Flagged", limit: "50" });
  assert.equal(r.total, flagged);
  for (const row of r.data) assert.equal(row.kycStatus, "Flagged");
  assert.equal((await list(tokens.operations, { kycStatus: "all" })).total, 1000);
  assert.equal((await kyc(get(tokens.operations, { kycStatus: "Hacked" }))).statusCode, 400);
});

test("search by name works, but Aadhaar and PAN cannot be searched", async () => {
  const first = (await list(tokens.operations)).data[0];
  const word = first.userName.split(" ")[0];
  assert.ok((await list(tokens.operations, { search: word })).total >= 1);

  const raw = await rawRecord("KYC-000001");
  assert.equal((await list(tokens.operations, { search: raw.aadhaarNumber })).total, 0);
  assert.equal((await list(tokens.operations, { search: raw.panNumber })).total, 0);
});

test("bad list input is rejected with 400", async () => {
  for (const query of [{ page: "0" }, { limit: "1000" }, { sortBy: "aadhaarNumber" }, { sortOrder: "up" }]) {
    assert.equal((await kyc(get(tokens.operations, query))).statusCode, 400, JSON.stringify(query));
  }
});

test("PATCH changes the status, returns a masked record, and keeps an audit trail", async () => {
  const before = await rawRecord("KYC-000002");
  const next = before.kycStatus === "Flagged" ? "Verified" : "Flagged";
  try {
    const res = await kycStatus(patch(tokens.operations, "KYC-000002", { kycStatus: next, reviewNote: "  checked documents  " }));
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.kycStatus, next);
    assert.equal(body.reviewNote, "checked documents");
    assert.match(body.aadhaarNumber, /^XXXX-XXXX-\d{4}$/);
    assert.match(body.panNumber, /^XXXXX\d{4}[A-Z]$/);
    assert.ok(!("reviewedBy" in body) && !("reviewedAt" in body));

    const after = await rawRecord("KYC-000002");
    assert.equal(after.kycStatus, next);
    assert.equal(after.reviewedBy, "u4");
    assert.ok(Date.parse(after.reviewedAt) > Date.now() - 60000);
    assert.equal(after.aadhaarNumber, before.aadhaarNumber);
  } finally {
    await (await getDb()).collection("kyc").updateOne(
      { id: "KYC-000002" },
      { $set: { kycStatus: before.kycStatus, reviewNote: before.reviewNote }, $unset: { reviewedBy: "", reviewedAt: "" } }
    );
  }
});

test("a bad PATCH is rejected and changes nothing", async () => {
  const before = await rawRecord("KYC-000003");
  const bad = [
    patch(tokens.operations, "KYC-000003", { kycStatus: "Maybe" }),
    patch(tokens.operations, "KYC-000003", { kycStatus: { $ne: "x" } }),
    patch(tokens.operations, "KYC-000003", { kycStatus: "Verified", reviewNote: 12345 }),
    patch(tokens.operations, "KYC-000003", { kycStatus: "Verified", reviewNote: "x".repeat(501) }),
    patch(tokens.operations, "KYC-000003", null, "{broken json"),
  ];
  for (const event of bad) assert.equal((await kycStatus(event)).statusCode, 400);

  const after = await rawRecord("KYC-000003");
  assert.deepEqual(after, before);
});

test("PATCH on an unknown id returns 404", async () => {
  assert.equal((await kycStatus(patch(tokens.operations, "KYC-999999", { kycStatus: "Verified" }))).statusCode, 404);
});

test("the summary adds up and agrees with the table", async () => {
  const s = JSON.parse((await summary(get(tokens.operations))).body);
  assert.deepEqual(Object.keys(s).sort(), ["flaggedCount", "pendingCount", "totalProfiles", "verifiedCount"]);
  assert.equal(s.verifiedCount + s.pendingCount + s.flaggedCount, s.totalProfiles);
  assert.equal(s.totalProfiles, (await list(tokens.operations, { limit: "1" })).total);
  assert.equal(s.flaggedCount, (await list(tokens.operations, { kycStatus: "Flagged", limit: "1" })).total);
});