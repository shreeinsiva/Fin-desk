
import assert from "node:assert/strict";

import { handler } from "./src/handlers/admin/loans.mjs";
import { signSessionToken } from "./src/shared/jwt.mjs";
import { closeDb } from "./src/shared/db.mjs";

// Create a test JWT for a particular role.
function makeEvent(role, queryStringParameters = {}) {
  const headers = {};

  if (role) {
    const { token } = signSessionToken({
      id: "test-user-001",
      role,
      name: "Test User"
    });

    headers.authorization = `Bearer ${token}`;
  }

  return {
    headers,
    queryStringParameters
  };
}

async function main() {
  try {
    // TEST 1: No token
    const noToken = await handler(makeEvent(null));

    assert.equal(noToken.statusCode, 401);
    console.log("PASS: No token returns 401");

    // TEST 2: Finance user tries to access admin loans
    const finance = await handler(makeEvent("finance"));

    assert.equal(finance.statusCode, 403);
    console.log("PASS: Finance user receives 403");

    // TEST 3: Invalid page number
    const invalidPage = await handler(
      makeEvent("admin", { page: "0", limit: "10" })
    );

    assert.equal(invalidPage.statusCode, 400);
    console.log("PASS: Invalid page returns 400");

    // TEST 4: Invalid source
    const invalidSource = await handler(
      makeEvent("admin", { source: "unknown" })
    );

    assert.equal(invalidSource.statusCode, 400);
    console.log("PASS: Invalid source returns 400");

    // TEST 5: Admin retrieves first page
    const admin = await handler(
      makeEvent("admin", { page: "1", limit: "10" })
    );

    assert.equal(admin.statusCode, 200);

    const result = JSON.parse(admin.body);

    assert.ok(Array.isArray(result.data));
    assert.ok(result.data.length <= 10);
    assert.equal(result.page, 1);
    assert.equal(result.limit, 10);

    console.log("PASS: Admin retrieves loans");
    console.log("Total loans:", result.total);
    console.log("Records received:", result.data.length);
    console.log("Total pages:", result.totalPages);

    // TEST 6: Live loans only
    const live = await handler(
      makeEvent("admin", {
        page: "1",
        limit: "10",
        source: "live"
      })
    );

    assert.equal(live.statusCode, 200);

    const liveResult = JSON.parse(live.body);

    assert.ok(liveResult.data.every(
      (loan) => loan.source === "live"
    ));

    console.log("PASS: Live loan filtering");

    // TEST 7: Dummy loans only
    const dummy = await handler(
      makeEvent("admin", {
        page: "1",
        limit: "10",
        source: "dummy"
      })
    );

    assert.equal(dummy.statusCode, 200);

    const dummyResult = JSON.parse(dummy.body);

    assert.ok(dummyResult.data.every(
      (loan) => loan.source === "dummy"
    ));

    console.log("PASS: Dummy loan filtering");

    console.log("\nAll 7 admin loan tests passed.");

  } finally {
    await closeDb();
  }
}

await main();
