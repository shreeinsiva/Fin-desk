
import { getDb } from "../../shared/db.mjs";
import { route } from "../../shared/handler.mjs";
import { ok } from "../../shared/response.mjs";

import {
  parseListParams,
  buildSearchFilter
} from "../../shared/request.mjs";

import { paginate } from "../../shared/pagination.mjs";

export const handler = route(
  ["admin", "marketing"],
  async (event) => {

    // 1. Validate pagination, sorting and search
    const parsed = parseListParams(event, {
      sortable: [
        "id",
        "userName",
        "email",
        "dob",
        "mobileNumber",
        "joinedDate"
      ],
      defaultSortBy: "id",
      defaultSortOrder: "asc"
    });

    if (parsed.error) {
      return parsed.error;
    }

    // 2. Extract the validated parameters
    const {
      page,
      limit,
      sortBy,
      sortOrder,
      search
    } = parsed.params;

    // 3. Build the search filter
    const filter = buildSearchFilter(search, [
      "userName",
      "email",
      "mobileNumber"
    ]);

    // 4. Connect to MongoDB
    const db = await getDb();

    // 5. Select marketing users
    const users = db.collection("marketing_users");

    // 6. Retrieve the requested page
    const result = await paginate(
      users,
      filter,
      {
        page,
        limit,
        sortBy,
        sortOrder
      }
    );

    // 7. Return only the required fields
    const safeData = result.data.map((user) => ({
      id: user.id,
      userName: user.userName,
      email: user.email,
      dob: user.dob,
      mobileNumber: user.mobileNumber
    }));

    // 8. Send the response
    return ok({
      ...result,
      data: safeData
    });

  }
);
