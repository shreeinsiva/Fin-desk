
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { ok, badRequest } from "../../shared/response.mjs";
import { readJsonBody } from "../../shared/request.mjs";
import { ROLE_MODULES } from "../../shared/rbac.mjs";

const MANAGED_ROLES = Object.keys(ROLE_MODULES);

// GET /admin/permissions
export const listHandler = route(["admin"], async () => {
  const db = await getDb();

  const settings = await db.collection("role_permissions")
    .find({}, { projection: { _id: 0 } })
    .toArray();

  const settingsByRole = new Map(
    settings.map((item) => [item.role, item])
  );

  const data = MANAGED_ROLES.map((role) => {
    const saved = settingsByRole.get(role);

    return {
      role,
      module: ROLE_MODULES[role],
      enabled: saved?.enabled !== false,
    };
  });

  return ok({ data });
});

// PATCH /admin/permissions/:role
export const updateHandler = route(["admin"], async (event) => {
  const role = event.pathParameters?.role;

  if (!MANAGED_ROLES.includes(role)) {
    return badRequest("Invalid or protected role.");
  }

  const body = readJsonBody(event);

  if (
    !body ||
    Object.keys(body).length !== 1 ||
    typeof body.enabled !== "boolean"
  ) {
    return badRequest("Provide enabled as true or false.");
  }

  const now = new Date().toISOString();

  const db = await getDb();

  await db.collection("role_permissions").updateOne(
    { role },
    {
      $set: {
        role,
        module: ROLE_MODULES[role],
        enabled: body.enabled,
        updatedAt: now,
      },
      $setOnInsert: {
        createdAt: now,
      },
    },
    { upsert: true }
  );

  return ok({
    role,
    module: ROLE_MODULES[role],
    enabled: body.enabled,
    updatedAt: now,
  });
});
