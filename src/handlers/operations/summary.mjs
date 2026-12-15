import { ok } from "../../shared/response.mjs";
import { route } from "../../shared/handler.mjs";
import { getDb } from "../../shared/db.mjs";

export const handler = route(["admin", "operations"], async () => {
  const kyc = (await getDb()).collection("kyc");

  const [totalProfiles, verifiedCount, pendingCount, flaggedCount] = await Promise.all([
    kyc.countDocuments({}),
    kyc.countDocuments({ kycStatus: "Verified" }),
    kyc.countDocuments({ kycStatus: "Pending" }),
    kyc.countDocuments({ kycStatus: "Flagged" }),
  ]);

  return ok({ totalProfiles, verifiedCount, pendingCount, flaggedCount });
});