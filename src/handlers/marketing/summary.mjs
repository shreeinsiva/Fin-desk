import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

export const handler = route(["admin", "marketing"], async () => {
  const users = (await getDb()).collection("marketing_users");
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [totalUsers, recentSignups, organicCount, referralCount] = await Promise.all([
    users.countDocuments({}),
    users.countDocuments({ joinedDate: { $gte: since } }),
    users.countDocuments({ channel: "Organic" }),
    users.countDocuments({ channel: "Referral" }),
  ]);

  return ok({ totalUsers, recentSignups, organicCount, referralCount });
});