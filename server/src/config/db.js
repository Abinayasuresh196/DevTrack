import mongoose from "mongoose";

export async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured");
  }

  try {
    await mongoose.connect(mongoUri);
    console.log("MongoDB connected successfully");
  } catch {
    throw new Error(
      "MongoDB connection failed. Check MONGODB_URI and Atlas network access.",
    );
  }
}

export async function disconnectDatabase() {
  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  } catch {
    throw new Error("MongoDB disconnect failed");
  }
}
