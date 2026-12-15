import { csv, badRequest } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

import {
  parseSortSearch,
  buildSearchFilter
} from "../../shared/request.mjs";

import { maskBankAccount } from "../../shared/masking.mjs";
import { toCsv } from "../../shared/csv.mjs";
import { MAX_EXPORT_ROWS } from "../../shared/constants.mjs";

const SORTABLE = [
  "transactionId",
  "userName",
  "amount",
  "rail",
  "settledDate"
];

const COLUMNS = [
  { key: "transactionId", header: "Transaction ID" },
  { key: "userName", header: "Username" },
  { key: "amount", header: "Amount" },
  { key: "bankAccountNumber", header: "Bank Account" },
  { key: "rail", header: "Payment Rail" },
  { key: "settledDate", header: "Settlement Date" }
];

export const handler = route(
  ["admin", "finance"],
  async (event) => {

    const list = parseSortSearch(event, {
      sortable: SORTABLE,
      defaultSortBy: "settledDate"
    });

    if (list.error) return list.error;

    const filter = buildSearchFilter(
      list.params.search,
      ["transactionId", "userName"]
    );

    const db = await getDb();

    const direction =
      list.params.sortOrder === "asc" ? 1 : -1;

    const documents = await db.collection("transactions")
      .find(filter, { projection: { _id: 0 } })
      .sort({ [list.params.sortBy]: direction, _id: 1 })
      .limit(MAX_EXPORT_ROWS + 1)
      .toArray();

    if (documents.length > MAX_EXPORT_ROWS) {
      return badRequest(
        `Export is limited to ${MAX_EXPORT_ROWS} records. Please apply filters.`
      );
    }

    const rows = documents.map((row) => ({
      transactionId: row.transactionId,
      userName: row.userName,
      amount: row.amount,
      bankAccountNumber: maskBankAccount(row.bankAccountNumber),
      rail: row.rail,
      settledDate: row.settledDate
    }));

    const text = toCsv(COLUMNS, rows);

    return csv("finance-transactions.csv", text);
  }
);