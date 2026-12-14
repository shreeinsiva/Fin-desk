
import assert from "node:assert/strict";

import { handler } from "./src/handlers/admin/loanStatus.mjs";
import { signSessionToken } from "./src/shared/jwt.mjs";
import { getDb, closeDb } from "./src/shared/db.mjs";

process.env.JWT_SECRET =
  "test-only-secret-change-me-0123456789abcdef";

const loanId = "LN-000001";

function makeEvent(role, body, id = loanId) {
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
    pathParameters: { loanId: id },
    body: body === undefined ? undefined : JSON.stringify(body)
  };
}

async function main() {
  const db = await getDb();
  const loans = db.collection("loans");

  const original = await loans.findOne({ loanId });

  try {
    assert.ok(original, "Seed loan LN-000001 must exist");

    // TEST 1: No token
    const noToken = await handler(
      makeEvent(null, { status: "Approved" })
    );

    assert.equal(noToken.statusCode, 401);
    console.log("PASS: Missing token returns 401");

    // TEST 2: Finance role
    const finance = await handler(
      makeEvent("finance", { status: "Approved" })
    );

    assert.equal(finance.statusCode, 403);
    console.log("PASS: Finance receives 403");

    // TEST 3: Invalid status
    const invalidStatus = await handler(
      makeEvent("admin", { status: "Cancelled" })
    );

    assert.equal(invalidStatus.statusCode, 400);
    console.log("PASS: Invalid status rejected");

    // TEST 4: Forbidden field
    const invalidField = await handler(
      makeEvent("admin", { amount: 999999 })
    );

    assert.equal(invalidField.statusCode, 400);
    console.log("PASS: Amount update rejected");

    // TEST 5: Empty body
    const emptyBody = await handler(
      makeEvent("admin", {})
    );

    assert.equal(emptyBody.statusCode, 400);
    console.log("PASS: Empty body rejected");

    // TEST 6: Excessively long note
    const longNote = await handler(
      makeEvent("admin", { reviewNote: "a".repeat(501) })
    );

    assert.equal(longNote.statusCode, 400);
    console.log("PASS: Long review note rejected");

    // TEST 7: Loan does not exist
    const missingLoan = await handler(
      makeEvent("admin", { status: "Approved" }, "LN-999999")
    );

    assert.equal(missingLoan.statusCode, 404);
    console.log("PASS: Missing loan returns 404");

    // TEST 8: Update status
    const statusResponse = await handler(
      makeEvent("admin", { status: "Approved" })
    );

    assert.equal(statusResponse.statusCode, 200);

    const statusData = JSON.parse(statusResponse.body);

    assert.equal(statusData.data.status, "Approved");

    console.log("PASS: Admin updates loan status");

    // TEST 9: Update review note
    const noteResponse = await handler(
      makeEvent("admin", {
        reviewNote: "Documents verified."
      })
    );

    assert.equal(noteResponse.statusCode, 200);

    const noteData = JSON.parse(noteResponse.body);

    assert.equal(
      noteData.data.reviewNote,
      "Documents verified."
    );

    console.log("PASS: Admin updates review note");

    console.log("\nAll 9 loan update tests passed.");

  } finally {
    // Restore the original fake loan
    if (original) {
      await loans.updateOne(
        { loanId },
        {
          $set: {
            status: original.status,
            reviewNote: original.reviewNote
          }
        }
      );
    }

    await closeDb();
  }
}

await main();
