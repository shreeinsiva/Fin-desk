import { fakerEN_IN as faker } from "@faker-js/faker";
import { getDb, closeDb } from "../src/shared/db.mjs";

faker.seed(2026);

const pad = (n) => String(n).padStart(6, "0");
const isoDay = (d) => d.toISOString().slice(0, 10);

function makeLoans(count) {
  return Array.from({ length: count }, (_, i) => ({
    loanId: `LN-${pad(i + 1)}`,
    borrowerName: `${faker.person.firstName()} ${faker.person.lastName()}`,
    amount: faker.number.int({ min: 50, max: 5000, multipleOf: 5 }) * 1000,
    status: faker.helpers.weightedArrayElement([
      { weight: 35, value: "Disbursed" },
      { weight: 20, value: "Approved" },
      { weight: 20, value: "Pending Review" },
      { weight: 15, value: "Underwriting" },
      { weight: 10, value: "Rejected" },
    ]),
    source: i % 5 < 3 ? "live" : "dummy",
    date: isoDay(faker.date.between({ from: "2024-01-01", to: "2026-12-10" })),
    product: faker.helpers.arrayElement(["Personal Loan", "Home Loan", "Auto Loan", "Business Loan", "Education Loan"]),
    tenureMonths: faker.helpers.arrayElement([12, 24, 36, 48, 60, 120, 240]),
    interestRate: faker.number.float({ min: 8, max: 18, fractionDigits: 2 }),
    reviewNote: "",
  }));
}
const db = await getDb();
const loans = db.collection("loans");

await loans.createIndex({ loanId: 1 }, { unique: true });

const documents = makeLoans(1000);

const result = await loans.bulkWrite(
  documents.map((loan) => ({
    updateOne: {
      filter: { loanId: loan.loanId },
      update: { $setOnInsert: loan },
      upsert: true
    }
  })),
  { ordered: false }
);

await loans.createIndex({ source: 1, date: -1 });
await loans.createIndex({ status: 1 });

console.log("New loans inserted:", result.upsertedCount);
console.log("Total loans:", await loans.countDocuments());
console.log("Live loans:", await loans.countDocuments({ source: "live" }));

await closeDb();