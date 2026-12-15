import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { parseListParams, parseEnum, buildSearchFilter } from "../../shared/request.mjs";
import { paginate } from "../../shared/pagination.mjs";
import { toKycRow } from "../../shared/rows.mjs";
import { KYC_STATUSES } from "../../shared/constants.mjs";

const SORTABLE = ["id", "userName", "email", "dob", "kycStatus"];

export const handler = route(["admin", "operations"], async (event) => {
  const list = parseListParams(event, { sortable: SORTABLE, defaultSortBy: "id", defaultSortOrder: "asc" });
  if (list.error) return list.error;

  const status = parseEnum(event, "kycStatus", KYC_STATUSES);
  if (status.error) return status.error;

  const filter = buildSearchFilter(list.params.search, ["id", "userName", "email"]);
  if (status.value) filter.kycStatus = status.value;

  const db = await getDb();
  const result = await paginate(db.collection("kyc"), filter, list.params);

  return ok({ ...result, data: result.data.map(toKycRow) });
});