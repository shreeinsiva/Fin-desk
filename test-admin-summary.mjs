
import assert from "node:assert/strict";

import { handler } from "./src/handlers/admin/summary.mjs";
import { signSessionToken } from "./src/shared/jwt.mjs";
import { getDb, closeDb } from "./src/shared/db.mjs";

process.env.JWT_SECRET =
  "test-only-secret-change-me-0123456789abcdef";

function makeEvent(role) {
  const headers = {};

  if (role) {
    const { token } = signSessionToken({
      id: "test-user-001",
      role,
      name: "Test User"
    });

    headers.authorization = `Bearer ${token}`;
  }

  return { headers };
}

async function main() {
  try {

    // Test 1: Missing token
    const noToken = await handler(makeEvent(null));

    assert.equal(noToken.statusCode, 401);
    console.log("PASS: Missing token returns 401");

    // Test 2: Marketing role
    const marketing = await handler(makeEvent("marketing"));

    assert.equal(marketing.statusCode, 403);
    console.log("PASS: Marketing receives 403");

    // Test 3: Admin summary
    const admin = await handler(makeEvent("admin"));

    assert.equal(admin.statusCode, 200);

    const result = JSON.parse(admin.body);

    assert.ok(result.loans);
    assert.ok(result.marketing);
    assert.ok(result.finance);
    assert.ok(result.operations);

    console.log("PASS: Admin receives dashboard summary");

    // Test 4: Check actual MongoDB counts
    const db = await getDb();

    const [
      accounts,
      loans,
      marketingUsers,
      transactions,
      kyc
    ] = await Promise.all([
      db.collection("users").countDocuments(),
      db.collection("loans").countDocuments(),
      db.collection("marketing_users").countDocuments(),
      db.collection("transactions").countDocuments(),
      db.collection("kyc").countDocuments()
    ]);

    assert.equal(result.authenticationUsers.total, accounts);
    assert.equal(result.loans.total, loans);
    assert.equal(result.marketing.totalUsers, marketingUsers);
    assert.equal(result.finance.totalTransactions, transactions);
    assert.equal(result.operations.totalKycRecords, kyc);

    console.log("PASS: Summary matches MongoDB counts");

    // Test 5: Live and dummy totals
    assert.equal(
      result.loans.live + result.loans.dummy,
      result.loans.total
    );

    console.log("PASS: Live and dummy totals match");

    // Test 6: Status counts
    const statusTotal = Object.values(
      result.loans.byStatus
    ).reduce((total, count) => total + count, 0);

    assert.equal(statusTotal, result.loans.total);

    console.log("PASS: Loan status totals match");

    console.log("\nAll 6 admin summary tests passed.");

    console.log("\nDashboard summary:");
    console.log(JSON.stringify(result, null, 2));

  } finally {
    await closeDb();
  }
}

await main();
