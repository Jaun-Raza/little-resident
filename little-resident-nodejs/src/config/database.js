const mongoose = require("mongoose");

async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is missing. Copy .env.example to .env and configure it.");
  }

  mongoose.set("strictQuery", true);
  await mongoose.connect(uri);
  console.log("[database] MongoDB connected");
}

module.exports = connectDatabase;
