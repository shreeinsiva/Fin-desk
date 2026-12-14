
import { getDb } from "../../shared/db.mjs";
import { route } from "../../shared/handler.mjs";
import { ok } from "../../shared/response.mjs";
import { LOAN_STATUSES } from "../../shared/constants.mjs";

export const handler = route(["admin"], async () => {

  // 1. Connect to MongoDB
  const db = await getDb();

  // 2. Select the loans collection
  const loans = db.collection("loans");

  // 3. Count all department records concurrently
  const [
    totalAccounts,
    totalLoans,
    liveLoans,
    dummyLoans,
    totalMarketingUsers,
    totalTransactions,
    totalKyc,
    ...statusCounts
  ] = await Promise.all([

    db.collection("users").countDocuments(),

    loans.countDocuments(),

    loans.countDocuments({ source: "live" }),

    loans.countDocuments({ source: "dummy" }),

    db.collection("marketing_users").countDocuments(),

    db.collection("transactions").countDocuments(),

    db.collection("kyc").countDocuments(),

    ...LOAN_STATUSES.map((status) =>
      loans.countDocuments({ status })
    )

  ]);

  // 4. Connect each loan status with its count
  const loansByStatus = Object.fromEntries(
    LOAN_STATUSES.map((status, index) => [
      status,
      statusCounts[index]
    ])
  );

  // 5. Return the dashboard summary
  return ok({

    authenticationUsers: {
      total: totalAccounts
    },

    loans: {
      total: totalLoans,
      live: liveLoans,
      dummy: dummyLoans,
      byStatus: loansByStatus
    },

    marketing: {
      totalUsers: totalMarketingUsers
    },

    finance: {
      totalTransactions: totalTransactions
    },

    operations: {
      totalKycRecords: totalKyc
    }

  });

});
