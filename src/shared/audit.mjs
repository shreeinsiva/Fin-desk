
import { randomUUID } from "node:crypto";

export async function writeAuditLog(
  db,
  { actor, action, entityType, entityId, before = null, after = null }
) {
  if (!actor?.id || !actor?.role) {
    throw new Error("Audit log requires an authenticated actor.");
  }

  const record = {
    id: randomUUID(),
    actorId: actor.id,
    actorRole: actor.role,
    action,
    entityType,
    entityId: String(entityId),
    before,
    after,
    createdAt: new Date().toISOString(),
  };

  await db.collection("audit_logs").insertOne(record);
}
