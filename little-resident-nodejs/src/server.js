require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const connectDatabase = require("./config/database");
const Person = require("./models/Person");
const ownerAuth = require("./middleware/ownerAuth");

const healthRoutes = require("./routes/health");
const residentRoutes = require("./routes/resident");
const peopleRoutes = require("./routes/people");
const memoryRoutes = require("./routes/memories");
const interactionRoutes = require("./routes/interactions");
const contextRoutes = require("./routes/context");
const memorySearchRoutes = require("./routes/memorySearch");
const searchRoutes = require("./routes/search");
const extractionRoutes = require("./routes/extraction");
const conversationRoutes = require("./routes/conversations");
const messageRoutes = require("./routes/messages");
const automaticMemoryRoutes = require("./routes/automaticMemory");
const deviceRoutes = require("./routes/device");
const activityRoutes = require("./routes/activity");
const guestRoutes = require("./routes/guests");
const guestChatRoutes = require("./routes/guestChat");
const { guestAuth } = require("./middleware/guestAuth");
const reminderRoutes = require("./routes/reminders");
const { startReminderScheduler } = require("./services/reminderService");
const { startBrainScheduler } = require("./services/queueService");
const journalRoutes = require("./routes/journal");
const contactRoutes = require("./routes/contacts");

const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "100kb" }));

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Origin not allowed by CORS."));
  }
}));

const deviceLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 400,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1500,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

const guestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false
});

app.get("/", (req, res) => {
  res.json({ service: "Little Resident API", docs: "See README.md for endpoints." });
});

app.use("/api/health", healthRoutes);

app.use("/api/device", deviceLimiter, deviceRoutes);
app.use("/api/guest", guestLimiter, guestAuth, guestChatRoutes);

app.use("/api", apiLimiter, ownerAuth);
app.use("/api/journal", journalRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/reminders", reminderRoutes);
app.use("/api/resident", residentRoutes);
app.use("/api/people", peopleRoutes);
app.use("/api/memories", memoryRoutes);
app.use("/api/interactions", interactionRoutes);
app.use("/api/context", contextRoutes);
app.use("/api/search/memories", memorySearchRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/extraction", extractionRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/automatic-memory", automaticMemoryRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/guests", guestRoutes);


app.use((req, res) => {
  res.status(404).json({ error: "Route not found." });
});

app.use((err, req, res, next) => {
  console.error("[error]", err.message);

  if (err.code === 11000) {
    return res.status(409).json({ error: "A person with that externalId already exists." });
  }

  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ error: err.message });
  }

  if (err.message === "Origin not allowed by CORS.") {
    return res.status(403).json({ error: err.message });
  }

  res.status(500).json({
    error: process.env.NODE_ENV === "production" ? "Internal server error." : err.message
  });
});

async function start() {
  await connectDatabase();

  const ownerId = process.env.OWNER_ID || "owner";
  const ownerName = process.env.OWNER_NAME || "Owner";

  await Person.findOneAndUpdate(
    { externalId: ownerId },
    {
      $setOnInsert: {
        externalId: ownerId,
        displayName: ownerName,
        role: "owner",
        familiarity: 100,
        firstSeenAt: new Date(),
        lastSeenAt: new Date()
      }
    },
    { upsert: true, new: true, runValidators: true }
  );

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, () => {
    console.log(`[server] Little Resident API listening on port ${port}`);
    console.log(`[resident] Owner identity initialized: ${ownerName}`);
    startReminderScheduler();
    startBrainScheduler();
  });
}

start().catch((error) => {
  console.error("[startup] Could not start server:", error.message);
  process.exit(1);
});
