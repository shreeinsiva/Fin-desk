
import { getDb } from "../../shared/db.mjs";
import { route } from "../../shared/handler.mjs";
import { ok } from "../../shared/response.mjs";

import {
  parseListParams,
  parseEnum,
  buildSearchFilter
} from "../../shared/request.mjs";

import { paginate } from "../../shared/pagination.mjs";

import {
  LOAN_STATUSES,
  LOAN_SOURCES
} from "../../shared/constants.mjs";

export const handler = route(["admin"], async (event) => {

  const parsed = parseListParams(event, {
    sortable: ["loanId", "borrowerName", "amount", "status", "source", "date"],
    defaultSortBy: "date"
  });

  if (parsed.error) {
    return parsed.error;
  }

  const {
    page,
    limit,
    sortBy,
    sortOrder,
    search
  } = parsed.params;

  const sourceResult = parseEnum(event, "source", LOAN_SOURCES);

  if (sourceResult.error) {
    return sourceResult.error;
  }

  const statusResult = parseEnum(event, "status", LOAN_STATUSES);

  if (statusResult.error) {
    return statusResult.error;
  }

  const searchFilter = buildSearchFilter(search, [
    "loanId",
    "borrowerName"
  ]);

  const filter = { ...searchFilter };

  if (sourceResult.value) {
    filter.source = sourceResult.value;
  }

  if (statusResult.value) {
    filter.status = statusResult.value;
  }

  const db = await getDb();

  const result = await paginate(
    db.collection("loans"),
    filter,
    {
      page,
      limit,
      sortBy,
      sortOrder
    }
  );

  const safeData = result.data.map((loan) => ({
    loanId: loan.loanId,
    borrowerName: loan.borrowerName,
    amount: loan.amount,
    status: loan.status,
    source: loan.source,
    date: loan.date
  }));

  return ok({
    ...result,
    data: safeData
  });

});
