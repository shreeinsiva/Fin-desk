import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { parseListParams, buildSearchFilter } from "../../shared/request.mjs";
import { paginate } from "../../shared/pagination.mjs";
import { maskBankAccount } from "../../shared/masking.mjs";

const SORTABLE = ["transactionId", "userName", "amount", "rail", "settledDate"];

export const handler = route(["admin", "finance"], async (event) => {
  const list = parseListParams(event, { sortable: SORTABLE, defaultSortBy: "settledDate" });
  if (list.error) return list.error;

  const filter = buildSearchFilter(list.params.search, ["transactionId", "userName"]);

  const db = await getDb();
  const result = await paginate(db.collection("transactions"), filter, list.params);

  const data = result.data.map((row) => ({
    transactionId: row.transactionId,
    userName: row.userName,
    amount: row.amount,
    bankAccountNumber: maskBankAccount(row.bankAccountNumber),
    rail: row.rail,
    settledDate: row.settledDate,
  }));

  return ok({ ...result, data });
});