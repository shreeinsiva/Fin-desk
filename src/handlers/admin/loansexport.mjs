import { csv, badRequest } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import {
  parseSortSearch,
  parseEnum,
  buildSearchFilter
} from "../../shared/request.mjs";
import { toLoanRow } from "../../shared/rows.mjs";
import { toCsv } from "../../shared/csv.mjs";
import {
  LOAN_SOURCES,
  LOAN_STATUSES,
  MAX_EXPORT_ROWS
} from "../../shared/constants.mjs";

const SORTABLE = ["loanId", "borrowerName", "amount", "status", "date"];

const COLUMNS = [
  { key: "loanId", header: "Loan ID" },
  { key: "borrowerName", header: "Borrower Name" },
  { key: "amount", header: "Amount" },
  { key: "status", header: "Status" },
  { key: "source", header: "Source" },
  { key: "date", header: "Date" },
  { key: "product", header: "Product" },
  { key: "tenureMonths", header: "Tenure Months" },
  { key: "interestRate", header: "Interest Rate" },
  { key: "reviewNote", header: "Review Note" }
];

export const handler = route(["admin"], async (event) => {
  const list = parseSortSearch(event, {
    sortable: SORTABLE,
    defaultSortBy: "date"
  });

  if (list.error) return list.error;

  const source = parseEnum(event, "source", LOAN_SOURCES);
  if (source.error) return source.error;

  const status = parseEnum(event, "status", LOAN_STATUSES);
  if (status.error) return status.error;

  const filter = buildSearchFilter(
    list.params.search,
    ["loanId", "borrowerName"]
  );

  if (source.value) filter.source = source.value;
  if (status.value) filter.status = status.value;

  const db = await getDb();

  const direction = list.params.sortOrder === "asc" ? 1 : -1;

  const documents = await db.collection("loans")
    .find(filter, { projection: { _id: 0 } })
    .sort({ [list.params.sortBy]: direction, _id: 1 })
    .limit(MAX_EXPORT_ROWS + 1)
    .toArray();

  if (documents.length > MAX_EXPORT_ROWS) {
    return badRequest(
      `Export is limited to ${MAX_EXPORT_ROWS} records. Please apply filters.`
    );
  }

  const rows = documents.map(toLoanRow);

  const text = toCsv(COLUMNS, rows);

  return csv("loans.csv", text);
});