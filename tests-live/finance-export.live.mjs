import test, { after } from "node:test";
import assert from "node:assert/strict";

import { handler as login } from "../src/handlers/auth/login.mjs";
import { handler as transactionsExport } from "../src/handlers/finance/transactionsExport.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";
import { maskBankAccount } from "../src/shared/masking.mjs";

async function tokenFor(email, password) {
  const response = await login({
    body: JSON.stringify({ email, password })
  });

  assert.equal(response.statusCode, 200, `Login failed for ${email}`);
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
  finance: await tokenFor("finance@findesk.internal", "Finance@123"),
  marketing: await tokenFor("marketing@findesk.internal", "Marketing@123"),
  operations: await tokenFor("operations@findesk.internal", "Operations@123")
};

after(closeDb);

test("only admin and finance can export transactions", async () => {
  assert.equal((await transactionsExport({ headers: {} })).statusCode, 401);
  assert.equal((await transactionsExport(get(tokens.admin))).statusCode, 200);
  assert.equal((await transactionsExport(get(tokens.finance))).statusCode, 200);
  assert.equal((await transactionsExport(get(tokens.marketing))).statusCode, 403);
  assert.equal((await transactionsExport(get(tokens.operations))).statusCode, 403);
});

test("CSV has the correct filename and column headings", async () => {
  const response = await transactionsExport(get(tokens.finance));

  assert.equal(response.statusCode, 200);
  assert.match(response.headers["Content-Type"], /^text\/csv/);

  assert.equal(
    response.headers["Content-Disposition"],
    'attachment; filename="finance-transactions.csv"'
  );

  assert.ok(response.body.startsWith(
    "\uFEFFTransaction ID,Username,Amount,Bank Account,Payment Rail,Settlement Date\r\n"
  ));
});

test("CSV exports all transactions, not just 10", async () => {
  const db = await getDb();
  const total = await db.collection("transactions").countDocuments({});

  const response = await transactionsExport(get(tokens.finance));
  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, total);
  assert.equal(total, 1000);
});

test("bank account numbers are masked and real numbers never appear", async () => {
  const db = await getDb();
  const sample = await db.collection("transactions").findOne({});

  const response = await transactionsExport(
    get(tokens.finance, { search: sample.transactionId })
  );

  assert.equal(response.statusCode, 200);

  const masked = maskBankAccount(sample.bankAccountNumber);

  assert.ok(response.body.includes(masked));
  assert.ok(!response.body.includes(String(sample.bankAccountNumber)));
});

test("search exports only matching transactions", async () => {
  const db = await getDb();
  const collection = db.collection("transactions");
  const sample = await collection.findOne({});

  const term = sample.userName.split(" ")[0].toUpperCase();

  const expectedCount = await collection.countDocuments({
    userName: { $regex: term, $options: "i" }
  });

  const response = await transactionsExport(
    get(tokens.finance, { search: term })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);

  assert.equal(lines.length - 1, expectedCount);
});

test("sorting works and invalid sort fields are rejected", async () => {
  const db = await getDb();

  const first = await db.collection("transactions")
    .find({})
    .sort({ amount: 1, _id: 1 })
    .limit(1)
    .toArray();

  const response = await transactionsExport(
    get(tokens.finance, { sortBy: "amount", sortOrder: "asc" })
  );

  assert.equal(response.statusCode, 200);

  const lines = response.body.split("\r\n").filter(Boolean);
  assert.ok(lines[1].startsWith(`${first[0].transactionId},`));

  const invalid = await transactionsExport(
    get(tokens.finance, { sortBy: "password" })
  );

  assert.equal(invalid.statusCode, 400);
});