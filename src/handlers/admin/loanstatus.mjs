import { ok, badRequest, notFound } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { readJsonBody } from "../../shared/request.mjs";
import { toLoanRow } from "../../shared/rows.mjs";
import { LOAN_STATUSES, MAX_NOTE_LENGTH } from "../../shared/constants.mjs";
import { writeAuditLog } from "../../shared/audit.mjs";

export const handler = route(["admin"], async (event, user) => {
  const loanId = event.pathParameters?.loanId;
  if (typeof loanId !== "string" || !loanId || loanId.length > 40) {
    return badRequest("Invalid loan id.");
  }

  const body = readJsonBody(event);
  if (!body) return badRequest("Request body must be valid JSON.");

  const { status, reviewNote } = body;
  if (!LOAN_STATUSES.includes(status)) {
    return badRequest(`status must be one of: ${LOAN_STATUSES.join(", ")}.`);
  }
  if (reviewNote !== undefined && (typeof reviewNote !== "string" || reviewNote.length > MAX_NOTE_LENGTH)) {
    return badRequest(`reviewNote must be text of up to ${MAX_NOTE_LENGTH} characters.`);
  }

  const changes = {
    status,
    reviewedBy: user.id,
    reviewedAt: new Date().toISOString(),
  };
  if (reviewNote !== undefined) changes.reviewNote = reviewNote.trim();

 const db = await getDb();
const loans = db.collection("loans");

const existing = await loans.findOne(
  { loanId },
  { projection: { _id: 0, loanId: 1, status: 1 } }
);

if (!existing) return notFound("Loan not found.");

const updated = await loans.findOneAndUpdate(
  { loanId },
  { $set: changes },
  { returnDocument: "after" }
);

if (!updated) return notFound("Loan not found.");

await writeAuditLog(db, {
  actor: user,
  action: "loan.status_updated",
  entityType: "loan",
  entityId: loanId,
  before: {
    status: existing.status ?? null,
  },
  after: {
    status,
    reviewNoteChanged: reviewNote !== undefined,
  },
});

return ok(toLoanRow(updated));
});