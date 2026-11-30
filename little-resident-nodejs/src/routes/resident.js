const express = require("express");
const Person = require("../models/Person");
const Event = require("../models/Event");
const Memory = require("../models/Memory");
const { asyncHandler } = require("../utils/http");

const router = express.Router();

router.get("/status", asyncHandler(async (req, res) => {
  const [peopleCount, memoryCount, latestEvent] = await Promise.all([
    Person.countDocuments(),
    Memory.countDocuments(),
    Event.findOne().sort({ occurredAt: -1 }).lean()
  ]);

  res.json({
    resident: {
      name: process.env.RESIDENT_NAME || "Little Resident",
      ownerId: process.env.OWNER_ID || "owner",
      timezone: "Asia/Karachi"
    },
    totals: { people: peopleCount, memories: memoryCount },
    latestEvent
  });
}));

module.exports = router;
