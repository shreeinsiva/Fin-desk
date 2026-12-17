import { ok, badRequest, notFound } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { readJsonBody } from "../../shared/request.mjs";
import { toKycRow } from "../../shared/rows.mjs";
import { KYC_STATUSES, MAX_NOTE_LENGTH } from "../../shared/constants.mjs";
import { writeAuditLog } from "../../shared/audit.mjs";

export const handler = route(["admin", "operations"], async (event, user) => {
  const id = event.pathParameters?.id;
  if (typeof id !== "string" || !id || id.length > 40) {
    return badRequest("Invalid KYC id.");
  }

  const body = readJsonBody(event);
  if (!body) return badRequest("Request body must be valid JSON.");

  const { kycStatus, reviewNote } = body;
  if (!KYC_STATUSES.includes(kycStatus)) {
    return badRequest(`kycStatus must be one of: ${KYC_STATUSES.join(", ")}.`);
  }
  if (reviewNote !== undefined && (typeof reviewNote !== "string" || reviewNote.length > MAX_NOTE_LENGTH)) {
    return badRequest(`reviewNote must be text of up to ${MAX_NOTE_LENGTH} characters.`);
  }

  const changes = {
    kycStatus,
    reviewedBy: user.id,
    reviewedAt: new Date().toISOString(),
  };
  if (reviewNote !== undefined) changes.reviewNote = reviewNote.trim();

const db = await getDb();
const kyc = db.collection("kyc");

const existing = await kyc.findOne(
  { id },
  { projection: { _id: 0, id: 1, kycStatus: 1 } }
);

if (!existing) return notFound("KYC record not found.");

const updated = await kyc.findOneAndUpdate(
  { id },
  { $set: changes },
  { returnDocument: "after" }
);

if (!updated) return notFound("KYC record not found.");

await writeAuditLog(db, {
  actor: user,
  action: "kyc.status_updated",
  entityType: "kyc",
  entityId: id,
  before: {
    kycStatus: existing.kycStatus ?? null,
  },
  after: {
    kycStatus,
    reviewNoteChanged: reviewNote !== undefined,
  },
});

return ok(toKycRow(updated));
});