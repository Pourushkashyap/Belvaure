import mongoose from "mongoose";
import { DB_NAME } from "../constant.js";

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI environment variable is not set");
  const base = uri.endsWith("/") ? uri.slice(0, -1) : uri;
  // Append DB name only if the URI path does not already contain one.
  const hasDb = /mongodb(\+srv)?:\/\/[^/]+\/.+/.test(base);
  const connection = await mongoose.connect(hasDb ? base : `${base}/${DB_NAME}`);
  console.log(`MongoDB connected: ${connection.connection.host}/${connection.connection.name}`);
  return connection;
};
export { connectDB as connectdb };
