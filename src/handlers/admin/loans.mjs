import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { parseListParams, parseEnum, buildSearchFilter } from "../../shared/request.mjs";
import { paginate } from "../../shared/pagination.mjs";
import { toLoanRow } from "../../shared/rows.mjs";
import { LOAN_SOURCES, LOAN_STATUSES } from "../../shared/constants.mjs";

const SORTABLE = ["loanId", "borrowerName", "amount", "status", "date"];

export const handler = route(["admin"], async (event) => {
  const list = parseListParams(event, { sortable: SORTABLE, defaultSortBy: "date" });
  if (list.error) return list.error;

  const source = parseEnum(event, "source", LOAN_SOURCES);
  if (source.error) return source.error;

  const status = parseEnum(event, "status", LOAN_STATUSES);
  if (status.error) return status.error;

  const filter = buildSearchFilter(list.params.search, ["loanId", "borrowerName"]);
  if (source.value) filter.source = source.value;
  if (status.value) filter.status = status.value;

  const db = await getDb();
  const result = await paginate(db.collection("loans"), filter, list.params);

  return ok({ ...result, data: result.data.map(toLoanRow) });
});