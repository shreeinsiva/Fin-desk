import { csv, badRequest } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

import {
  parseSortSearch,
  parseEnum,
  buildSearchFilter
} from "../../shared/request.mjs";

import { toKycRow } from "../../shared/rows.mjs";
import { toCsv } from "../../shared/csv.mjs";
import { KYC_STATUSES, MAX_EXPORT_ROWS } from "../../shared/constants.mjs";

const SORTABLE = [
  "id",
  "userName",
  "email",
  "dob",
  "kycStatus"
];

const COLUMNS = [
  { key: "id", header: "KYC ID" },
  { key: "userName", header: "Username" },
  { key: "email", header: "Email" },
  { key: "dob", header: "Date of Birth" },
  { key: "aadhaarNumber", header: "Aadhaar Number" },
  { key: "panNumber", header: "PAN Number" },
  { key: "kycStatus", header: "KYC Status" },
  { key: "reviewNote", header: "Review Note" }
];

export const handler = route(
  ["admin", "operations"],
  async (event) => {
    const list = parseSortSearch(event, {
      sortable: SORTABLE,
      defaultSortBy: "id",
      defaultSortOrder: "asc"
    });

    if (list.error) return list.error;

    const status = parseEnum(event, "kycStatus", KYC_STATUSES);
    if (status.error) return status.error;

    const filter = buildSearchFilter(
      list.params.search,
      ["id", "userName", "email"]
    );

    if (status.value) {
      filter.kycStatus = status.value;
    }

    const db = await getDb();

    const direction = list.params.sortOrder === "asc" ? 1 : -1;

    const documents = await db.collection("kyc")
      .find(filter, { projection: { _id: 0 } })
      .sort({ [list.params.sortBy]: direction, _id: 1 })
      .limit(MAX_EXPORT_ROWS + 1)
      .toArray();

    if (documents.length > MAX_EXPORT_ROWS) {
      return badRequest(
        `Export is limited to ${MAX_EXPORT_ROWS} records. Please apply filters.`
      );
    }

    const rows = documents.map(toKycRow);

    const text = toCsv(COLUMNS, rows);

    return csv("operations-kyc.csv", text);
  }
);