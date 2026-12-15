import { csv, badRequest } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

import {
  parseSortSearch,
  buildSearchFilter
} from "../../shared/request.mjs";

import { toCsv } from "../../shared/csv.mjs";
import { MAX_EXPORT_ROWS } from "../../shared/constants.mjs";

const SORTABLE = [
  "id",
  "userName",
  "email",
  "dob",
  "mobileNumber",
  "joinedDate"
];

const COLUMNS = [
  { key: "id", header: "User ID" },
  { key: "userName", header: "Username" },
  { key: "email", header: "Email" },
  { key: "dob", header: "Date of Birth" },
  { key: "mobileNumber", header: "Mobile Number" }
];

export const handler = route(
  ["admin", "marketing"],
  async (event) => {

    const list = parseSortSearch(event, {
      sortable: SORTABLE,
      defaultSortBy: "id",
      defaultSortOrder: "asc"
    });

    if (list.error) return list.error;

    const filter = buildSearchFilter(
      list.params.search,
      ["userName", "email", "mobileNumber"]
    );

    const db = await getDb();

    const direction = list.params.sortOrder === "asc" ? 1 : -1;

    const documents = await db.collection("marketing_users")
      .find(filter, { projection: { _id: 0 } })
      .sort({ [list.params.sortBy]: direction, _id: 1 })
      .limit(MAX_EXPORT_ROWS + 1)
      .toArray();

    if (documents.length > MAX_EXPORT_ROWS) {
      return badRequest(
        `Export is limited to ${MAX_EXPORT_ROWS} records. Please apply filters.`
      );
    }

    const rows = documents.map((user) => ({
      id: user.id,
      userName: user.userName,
      email: user.email,
      dob: user.dob,
      mobileNumber: user.mobileNumber
    }));

    const text = toCsv(COLUMNS, rows);

    return csv("marketing-users.csv", text);

  }
);