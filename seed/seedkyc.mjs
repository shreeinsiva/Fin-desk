import { faker, pad, personName, birthDate, emailFor } from "./common.mjs";
import { getDb, closeDb } from "../src/shared/db.mjs";

const letter = () => faker.string.alpha({ length: 1, casing: "upper" });

function makeKyc(count) {
  return Array.from({ length: count }, (_, i) => {
    const name = personName();
    return {
      id: `KYC-${pad(i + 1)}`,
      userName: name,
      email: emailFor(name, i + 1),
      dob: birthDate(),
      aadhaarNumber: String(faker.number.int({ min: 2, max: 9 })) + faker.string.numeric(11),
      panNumber: faker.string.alpha({ length: 3, casing: "upper" }) + "P" + letter() + faker.string.numeric(4) + letter(),
      kycStatus: faker.helpers.weightedArrayElement([
        { weight: 60, value: "Verified" },
        { weight: 28, value: "Pending" },
        { weight: 12, value: "Flagged" },
      ]),
      reviewNote: "",
    };
  });
}

const db = await getDb();
const kyc = db.collection("kyc");
await kyc.deleteMany({});
await kyc.insertMany(makeKyc(1000));

await kyc.createIndex({ id: 1 }, { unique: true });
await kyc.createIndex({ kycStatus: 1 });

console.log("kyc saved:", await kyc.countDocuments());
await closeDb();