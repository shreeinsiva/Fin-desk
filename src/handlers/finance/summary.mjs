import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";
import { HIGH_VALUE_THRESHOLD } from "../../shared/constants.mjs";

export const handler = route(["admin", "finance"], async () => {
  const transactions = (await getDb()).collection("transactions");

  const [stats, highValueCount] = await Promise.all([
    transactions
      .aggregate([
        {
          $group: {
            _id: null,
            totalTransactions: { $sum: 1 },
            totalVolume: { $sum: "$amount" },
            avgAmount: { $avg: "$amount" },
          },
        },
      ])
      .toArray(),
    transactions.countDocuments({ amount: { $gte: HIGH_VALUE_THRESHOLD } }),
  ]);

  const s = stats[0] ?? { totalTransactions: 0, totalVolume: 0, avgAmount: 0 };

  return ok({
    totalTransactions: s.totalTransactions,
    totalVolume: s.totalVolume,
    avgAmount: Math.round(s.avgAmount * 100) / 100,
    highValueCount,
  });
});