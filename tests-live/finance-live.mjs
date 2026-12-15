import test, { after } from "node:test";
import assert from "node:assert/strict";
import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as transactions } from "../src/handlers/finance/transactions.mjs";
import { handler as summary } from "../src/handlers/finance/summary.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

async function tokenFor(email, password) {
  const r = await login({ body: JSON.stringify({ email, password }) });
  assert.equal(r.statusCode, 200, `login failed for ${email}`);
  return JSON.parse(r.body).token;
}
const asUser = (token, query) => ({
  headers: { authorization: `Bearer ${token}` },
  queryStringParameters: query,
});

const tokens = {
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
  admin: await tokenFor("admin@findesk.internal", "Admin@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
};
const list = async (token, query) => JSON.parse((await transactions(asUser(token, query))).body);

after(closeDb);

test("missing token returns 401 and marketing returns 403 on both endpoints", async () => {
  assert.equal((await transactions({ headers: {} })).statusCode, 401);
  assert.equal((await summary({ headers: {} })).statusCode, 401);
  assert.equal((await transactions(asUser(tokens.marketing))).statusCode, 403);
  assert.equal((await summary(asUser(tokens.marketing))).statusCode, 403);
});

test("finance and admin can read transactions and the summary", async () => {
  for (const role of ["finance", "admin"]) {
    assert.equal((await transactions(asUser(tokens[role]))).statusCode, 200);
    assert.equal((await summary(asUser(tokens[role]))).statusCode, 200);
  }
});

test("pagination returns 10 of 1000, 100 pages", async () => {
  const r = await list(tokens.finance, { page: "1", limit: "10" });
  assert.equal(r.data.length, 10);
  assert.equal(r.total, 1000);
  assert.equal(r.totalPages, 100);
  assert.equal(r.page, 1);
  assert.equal(r.limit, 10);
});

test("only the six contract fields are returned", async () => {
  const r = await list(tokens.finance);
  const wanted = ["amount", "bankAccountNumber", "rail", "settledDate", "transactionId", "userName"];
  for (const row of r.data) assert.deepEqual(Object.keys(row).sort(), wanted);
});

test("bank account numbers are masked and the real number never appears", async () => {
  const r = await list(tokens.finance, { limit: "50" });
  for (const row of r.data) assert.match(row.bankAccountNumber, /^XXXXXX\d{4}$/);

  const db = await getDb();
  const raw = await db.collection("transactions").findOne({ transactionId: "TXN-000001" });
  const one = await transactions(asUser(tokens.admin, { search: "TXN-000001" }));
  const row = JSON.parse(one.body).data[0];
  assert.equal(row.bankAccountNumber, "XXXXXX" + raw.bankAccountNumber.slice(-4));
  assert.ok(!one.body.includes(raw.bankAccountNumber));
});

test("search by name works and ignores capitals", async () => {
  const first = (await list(tokens.finance)).data[0];
  const word = first.userName.split(" ")[0].toUpperCase();
  const r = await list(tokens.finance, { search: word, limit: "50" });
  assert.ok(r.total >= 1);
  for (const row of r.data) {
    assert.ok((row.userName + row.transactionId).toLowerCase().includes(word.toLowerCase()));
  }
});

test("the bank account number cannot be searched", async () => {
  const db = await getDb();
  const raw = await db.collection("transactions").findOne({ transactionId: "TXN-000001" });
  const r = await list(tokens.finance, { search: raw.bankAccountNumber });
  assert.equal(r.total, 0);
});

test("bad input is rejected with 400", async () => {
  for (const query of [{ page: "0" }, { page: "abc" }, { limit: "1000" }, { sortBy: "bankAccountNumber" }, { sortOrder: "up" }]) {
    assert.equal((await transactions(asUser(tokens.finance, query))).statusCode, 400, JSON.stringify(query));
  }
});

test("sorting by amount ascending works", async () => {
  const r = await list(tokens.finance, { sortBy: "amount", sortOrder: "asc", limit: "20" });
  for (let i = 1; i < r.data.length; i++) assert.ok(r.data[i - 1].amount <= r.data[i].amount);
});

test("the summary has exactly four numeric fields that agree with the table", async () => {
  const s = JSON.parse((await summary(asUser(tokens.finance))).body);
  assert.deepEqual(Object.keys(s).sort(), ["avgAmount", "highValueCount", "totalTransactions", "totalVolume"]);
  for (const value of Object.values(s)) assert.equal(typeof value, "number");

  const table = await list(tokens.finance, { limit: "1" });
  assert.equal(s.totalTransactions, table.total);
  assert.ok(s.highValueCount <= s.totalTransactions);
  assert.ok(Math.abs(s.avgAmount - s.totalVolume / s.totalTransactions) < 0.01);
});