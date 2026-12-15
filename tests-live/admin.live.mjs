import test, { after } from "node:test";
import assert from "node:assert/strict";
import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as loans } from "../src/handlers/admin/loans.mjs";
import { handler as loansExport } from "../src/handlers/admin/loansexport.mjs";
import { handler as loanStatus } from "../src/handlers/admin/loanstatus.mjs";
import { handler as summary } from "../src/handlers/admin/summary.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const r = await login({ body: JSON.stringify({ email, password }) });
  assert.equal(r.statusCode, 200, `login failed for ${email}`);
  return JSON.parse(r.body).token;
}
const auth = (token) => ({ authorization: `Bearer ${token}` });
const get = (token, query) => ({ headers: auth(token), queryStringParameters: query });
const patch = (token, loanId, body, rawBody) => ({
  headers: auth(token),
  pathParameters: { loanId },
  body: rawBody ?? JSON.stringify(body),
});

const tokens = {
  admin: await tokenFor("admin@findesk.internal", "Admin@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
  operations: await tokenFor("operations@findesk.internal", "Operations@123"),
};
const list = async (query) => JSON.parse((await loans(get(tokens.admin, query))).body);
const rawLoan = async (loanId) => (await getDb()).collection("loans").findOne({ loanId }, { projection: { _id: 0 } });
const countInDb = async (filter) => (await getDb()).collection("loans").countDocuments(filter);

after(closeDb);

test("401 without a token, and 403 for every role except admin, on all three endpoints", async () => {
  assert.equal((await loans({ headers: {} })).statusCode, 401);
  assert.equal((await summary({ headers: {} })).statusCode, 401);
  assert.equal((await loanStatus({ headers: {}, pathParameters: { loanId: "LN-000001" }, body: "{}" })).statusCode, 401);
  for (const role of ["marketing", "finance", "operations"]) {
    assert.equal((await loans(get(tokens[role]))).statusCode, 403);
    assert.equal((await summary(get(tokens[role]))).statusCode, 403);
    assert.equal((await loanStatus(patch(tokens[role], "LN-000001", { status: "Approved" }))).statusCode, 403);
  }
});

test("admin can read the list and the summary", async () => {
  assert.equal((await loans(get(tokens.admin))).statusCode, 200);
  assert.equal((await summary(get(tokens.admin))).statusCode, 200);
});

test("admin can export matching loans as CSV", async () => {
  assert.equal((await loansExport({ headers: {} })).statusCode, 401);

  const response = await loansExport(get(tokens.admin, { search: "LN-000001" }));
  assert.equal(response.statusCode, 200);
  assert.match(response.headers["Content-Type"], /^text\/csv/);
  assert.equal(response.headers["Content-Disposition"], 'attachment; filename="loans.csv"');
  assert.match(response.body, /^﻿Loan ID,Borrower Name,Amount,Status,Source,Date,Product,Tenure Months,Interest Rate,Review Note\r\n/);
  assert.match(response.body, /LN-000001/);
  assert.equal(response.body.split("\r\n").length, 3);
});

test("pagination returns 10 of 1000, 100 pages", async () => {
  const r = await list({ page: "1", limit: "10" });
  assert.equal(r.data.length, 10);
  assert.equal(r.total, 1000);
  assert.equal(r.totalPages, 100);
});

test("only the ten contract fields are returned", async () => {
  const r = await list();
  const wanted = ["amount", "borrowerName", "date", "interestRate", "loanId", "product", "reviewNote", "source", "status", "tenureMonths"];
  for (const row of r.data) assert.deepEqual(Object.keys(row).sort(), wanted);
});

test("source filter: live, dummy and all", async () => {
  const live = await list({ source: "live", limit: "50" });
  assert.equal(live.total, await countInDb({ source: "live" }));
  for (const row of live.data) assert.equal(row.source, "live");

  const dummy = await list({ source: "dummy", limit: "50" });
  assert.equal(dummy.total, await countInDb({ source: "dummy" }));
  for (const row of dummy.data) assert.equal(row.source, "dummy");

  assert.equal(live.total + dummy.total, 1000);
  assert.equal((await list({ source: "all" })).total, 1000);
  assert.equal((await loans(get(tokens.admin, { source: "hack" }))).statusCode, 400);
});

test("status filter works alone and together with source", async () => {
  const pending = await list({ status: "Pending Review", limit: "50" });
  assert.equal(pending.total, await countInDb({ status: "Pending Review" }));
  for (const row of pending.data) assert.equal(row.status, "Pending Review");

  const both = await list({ status: "Disbursed", source: "live", limit: "50" });
  assert.equal(both.total, await countInDb({ status: "Disbursed", source: "live" }));
  for (const row of both.data) {
    assert.equal(row.status, "Disbursed");
    assert.equal(row.source, "live");
  }
  assert.equal((await loans(get(tokens.admin, { status: "Hacked" }))).statusCode, 400);
});

test("search finds by loan id and by borrower name, ignoring capitals", async () => {
  const byId = await list({ search: "ln-000001" });
  assert.equal(byId.total, 1);
  assert.equal(byId.data[0].loanId, "LN-000001");

  const first = (await list()).data[0];
  const word = first.borrowerName.split(" ")[0].toUpperCase();
  const byName = await list({ search: word, limit: "50" });
  assert.ok(byName.total >= 1);
  for (const row of byName.data) {
    assert.ok((row.borrowerName + row.loanId).toLowerCase().includes(word.toLowerCase()));
  }
});

test("sorting by amount works in both directions", async () => {
  const asc = await list({ sortBy: "amount", sortOrder: "asc", limit: "20" });
  for (let i = 1; i < asc.data.length; i++) assert.ok(asc.data[i - 1].amount <= asc.data[i].amount);
  const desc = await list({ sortBy: "amount", sortOrder: "desc", limit: "20" });
  for (let i = 1; i < desc.data.length; i++) assert.ok(desc.data[i - 1].amount >= desc.data[i].amount);
});

test("bad list input is rejected with 400", async () => {
  for (const query of [{ page: "0" }, { page: "abc" }, { limit: "1000" }, { sortBy: "reviewedBy" }, { sortOrder: "up" }]) {
    assert.equal((await loans(get(tokens.admin, query))).statusCode, 400, JSON.stringify(query));
  }
});

test("PATCH changes status and note, returns the full loan, keeps an audit trail", async () => {
  const before = await rawLoan("LN-000002");
  const next = before.status === "Rejected" ? "Approved" : "Rejected";
  try {
    const res = await loanStatus(patch(tokens.admin, "LN-000002", { status: next, reviewNote: "  income proof missing  " }));
    assert.equal(res.statusCode, 200);
    const body = JSON.parse(res.body);
    assert.equal(body.status, next);
    assert.equal(body.reviewNote, "income proof missing");
    assert.equal(body.loanId, "LN-000002");
    assert.equal(Object.keys(body).length, 10);
    assert.ok(!("reviewedBy" in body) && !("reviewedAt" in body));

    const after = await rawLoan("LN-000002");
    assert.equal(after.reviewedBy, "u1");
    assert.ok(Date.parse(after.reviewedAt) > Date.now() - 60000);
  } finally {
    await (await getDb()).collection("loans").updateOne(
      { loanId: "LN-000002" },
      { $set: { status: before.status, reviewNote: before.reviewNote }, $unset: { reviewedBy: "", reviewedAt: "" } }
    );
  }
});

test("extra fields in the PATCH body are ignored (amount and source cannot be changed)", async () => {
  const before = await rawLoan("LN-000004");
  const next = before.status === "Rejected" ? "Approved" : "Rejected";
  try {
    const res = await loanStatus(patch(tokens.admin, "LN-000004", { status: next, amount: 1, source: "dummy", borrowerName: "Hacker" }));
    assert.equal(res.statusCode, 200);
    const after = await rawLoan("LN-000004");
    assert.equal(after.amount, before.amount);
    assert.equal(after.source, before.source);
    assert.equal(after.borrowerName, before.borrowerName);
  } finally {
    await (await getDb()).collection("loans").updateOne(
      { loanId: "LN-000004" },
      { $set: { status: before.status, reviewNote: before.reviewNote }, $unset: { reviewedBy: "", reviewedAt: "" } }
    );
  }
});

test("a bad PATCH is rejected and changes nothing", async () => {
  const before = await rawLoan("LN-000003");
  const bad = [
    patch(tokens.admin, "LN-000003", { status: "Maybe" }),
    patch(tokens.admin, "LN-000003", { status: { $ne: "x" } }),
    patch(tokens.admin, "LN-000003", { status: "Approved", reviewNote: 12345 }),
    patch(tokens.admin, "LN-000003", { status: "Approved", reviewNote: "x".repeat(501) }),
    patch(tokens.admin, "LN-000003", null, "{broken json"),
  ];
  for (const event of bad) assert.equal((await loanStatus(event)).statusCode, 400);
  assert.deepEqual(await rawLoan("LN-000003"), before);
});

test("PATCH on an unknown loan returns 404", async () => {
  assert.equal((await loanStatus(patch(tokens.admin, "LN-999999", { status: "Approved" }))).statusCode, 404);
});

test("the summary has six numeric fields that agree with the database and the table", async () => {
  const s = JSON.parse((await summary(get(tokens.admin))).body);
  assert.deepEqual(Object.keys(s).sort(), ["disbursedCount", "dummyLoansCount", "liveLoansCount", "liveVolume", "pendingReviewCount", "totalLoans"]);
  for (const value of Object.values(s)) assert.equal(typeof value, "number");

  assert.equal(s.liveLoansCount + s.dummyLoansCount, s.totalLoans);
  assert.equal(s.totalLoans, (await list({ limit: "1" })).total);
  assert.equal(s.disbursedCount, (await list({ status: "Disbursed", limit: "1" })).total);
  assert.equal(s.pendingReviewCount, (await list({ status: "Pending Review", limit: "1" })).total);

  const liveRows = await (await getDb()).collection("loans").find({ source: "live" }).toArray();
  assert.equal(s.liveVolume, liveRows.reduce((sum, row) => sum + row.amount, 0));
});

test("CSV export is accessible only to admin", async () => {
  assert.equal((await loansExport({ headers: {} })).statusCode, 401);

  for (const role of ["marketing", "finance", "operations"]) {
    assert.equal(
      (await loansExport(get(tokens[role]))).statusCode,
      403
    );
  }
});

test("CSV export returns all 1000 loans, not just 10", async () => {
  const response = await loansExport(get(tokens.admin));

  assert.equal(response.statusCode, 200);

  const loanIds = response.body.match(/LN-\d{6}/g) || [];

  assert.equal(loanIds.length, 1000);
  assert.equal(new Set(loanIds).size, 1000);
});

test("CSV export respects source and status filters", async () => {
  const response = await loansExport(
    get(tokens.admin, {
      source: "live",
      status: "Disbursed"
    })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean).slice(1);

  const expectedCount = await countInDb({
    source: "live",
    status: "Disbursed"
  });

  assert.equal(lines.length, expectedCount);

  for (const line of lines) {
    const columns = line.split(",");
    assert.equal(columns[3], "Disbursed");
    assert.equal(columns[4], "live");
  }

  assert.equal(
    (await loansExport(get(tokens.admin, { source: "hack" }))).statusCode,
    400
  );
});