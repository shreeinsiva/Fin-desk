
import { getDb } from "../../shared/db.mjs";
import { route } from "../../shared/handler.mjs";

import {
  badRequest,
  notFound,
  ok
} from "../../shared/response.mjs";

import { readJsonBody } from "../../shared/request.mjs";

import {
  LOAN_STATUSES,
  MAX_NOTE_LENGTH
} from "../../shared/constants.mjs";

const ALLOWED_FIELDS = ["status", "reviewNote"];

export const handler = route(["admin"], async (event) => {

  // 1. Read and validate the loan ID
  const loanId = event.pathParameters?.loanId;

  if (
    typeof loanId !== "string" ||
    !/^LN-\d{6}$/.test(loanId)
  ) {
    return badRequest("A valid loanId is required.");
  }

  // 2. Read the request body
  const body = readJsonBody(event);

  if (!body) {
    return badRequest("Request body must be a valid JSON object.");
  }

  // 3. Check that the body contains allowed fields
  const fields = Object.keys(body);

  if (fields.length === 0) {
    return badRequest("Provide status or reviewNote.");
  }

  const hasInvalidField = fields.some(
    (field) => !ALLOWED_FIELDS.includes(field)
  );

  if (hasInvalidField) {
    return badRequest("Only status and reviewNote can be updated.");
  }

  // 4. Build the update object
  const updates = {};

  if (Object.hasOwn(body, "status")) {
    if (
      typeof body.status !== "string" ||
      !LOAN_STATUSES.includes(body.status)
    ) {
      return badRequest("Invalid loan status.");
    }

    updates.status = body.status;
  }

  if (Object.hasOwn(body, "reviewNote")) {
    if (typeof body.reviewNote !== "string") {
      return badRequest("Review note must be text.");
    }

    const note = body.reviewNote.trim();

    if (note.length > MAX_NOTE_LENGTH) {
      return badRequest(
        `Review note cannot exceed ${MAX_NOTE_LENGTH} characters.`
      );
    }

    updates.reviewNote = note;
  }

  // 5. Connect to MongoDB
  const db = await getDb();

  const loans = db.collection("loans");

  // 6. Update only the requested fields
  const updateResult = await loans.updateOne(
    { loanId },
    { $set: updates }
  );

  // 7. Check whether the loan exists
  if (updateResult.matchedCount === 0) {
    return notFound("Loan not found.");
  }

  // 8. Read the updated loan
  const updatedLoan = await loans.findOne(
    { loanId },
    {
      projection: {
        _id: 0,
        loanId: 1,
        borrowerName: 1,
        amount: 1,
        status: 1,
        source: 1,
        date: 1,
        product: 1,
        tenureMonths: 1,
        interestRate: 1,
        reviewNote: 1
      }
    }
  );

  // 9. Return the updated information
  return ok({
    message: "Loan updated successfully.",
    data: updatedLoan
  });

});
