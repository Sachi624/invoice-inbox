import mongoose from "mongoose";

export async function connectDb(uri: string) {
  await mongoose.connect(uri);
  await mongoose.syncIndexes();
  console.log("MongoDB connected");
}
