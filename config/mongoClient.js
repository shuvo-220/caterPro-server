import "dotenv/config";
import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGODB_URI);

export const connectMongoClient = async () => {
  await client.connect();
  console.log("Better Auth MongoDB Client Connected");
};

export const authDB = client.db(process.env.DB_NAME);