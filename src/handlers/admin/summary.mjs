import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

export const handler = route(["admin"], async () => {
  const loans = (await getDb()).collection("loans");

  const [totalLoans, liveLoansCount, dummyLoansCount, disbursedCount, pendingReviewCount, live] =
    await Promise.all([
      loans.countDocuments({}),
      loans.countDocuments({ source: "live" }),
      loans.countDocuments({ source: "dummy" }),
      loans.countDocuments({ status: "Disbursed" }),
      loans.countDocuments({ status: "Pending Review" }),
      loans
        .aggregate([
          { $match: { source: "live" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
        .toArray(),
    ]);

  return ok({
    totalLoans,
    liveLoansCount,
    dummyLoansCount,
    liveVolume: live[0]?.total ?? 0,
    disbursedCount,
    pendingReviewCount,
  });
});