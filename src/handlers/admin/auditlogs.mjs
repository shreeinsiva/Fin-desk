
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { ok } from "../../shared/response.mjs";
import { parseListParams, buildSearchFilter } from "../../shared/request.mjs";
import { paginate } from "../../shared/pagination.mjs";

const SORTABLE = ["createdAt", "action", "entityType"];

export const listHandler = route(["admin"], async (event) => {
  const list = parseListParams(event, {
    sortable: SORTABLE,
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
  });

  if (list.error) return list.error;

  const filter = buildSearchFilter(
    list.params.search,
    ["actorId", "actorRole", "action", "entityType", "entityId"]
  );

  const db = await getDb();

  const result = await paginate(
    db.collection("audit_logs"),
    filter,
    list.params
  );

  const data = result.data.map((record) => ({
    id: record.id,
    actorId: record.actorId,
    actorRole: record.actorRole,
    action: record.action,
    entityType: record.entityType,
    entityId: record.entityId,
    before: record.before,
    after: record.after,
    createdAt: record.createdAt,
  }));

  return ok({
    ...result,
    data,
  });
});
