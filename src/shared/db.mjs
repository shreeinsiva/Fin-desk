import {MongoClient} from "mongodb";

let clientPromise;

export async function getDb() {
  if (!clientPromise) {
    const uri = process.env.MONGO_URI;
    if (!uri) throw new Error("MONGO_URI is missing");
    const client = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 5000 });
    clientPromise = client.connect().catch((err) => { clientPromise = undefined; throw err; });
  }
  const client = await clientPromise;
  return client.db(process.env.DB_NAME || "findesk");
}

export async function closeDb() {
  if (clientPromise) {
    const client = await clientPromise;
    await client.close();
    clientPromise = undefined;
  }
}