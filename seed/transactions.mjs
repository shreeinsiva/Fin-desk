import { faker, pad, personName, recentDate } from "./common.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

function makeTransactions(count) {
  return Array.from({ length: count }, (_, i) => ({
    transactionId: `TXN-${pad(i + 1)}`,
    userName: personName(),
    amount: faker.number.int({ min: 500, max: 500000 }),
    bankAccountNumber: faker.string.numeric({ length: 12, allowLeadingZeros: false }),
    rail: faker.helpers.arrayElement(["UPI", "NEFT", "IMPS", "RTGS"]),
    settledDate: recentDate("2025-06-01"),
  }));
}

const db = await getDb();
const transactions = db.collection("transactions");
await transactions.deleteMany({});
await transactions.insertMany(makeTransactions(1000));

await transactions.createIndex({ transactionId: 1 }, { unique: true });
await transactions.createIndex({ settledDate: -1 });
await transactions.createIndex({ amount: 1 });

console.log("transactions saved:", await transactions.countDocuments());
await closeDb();