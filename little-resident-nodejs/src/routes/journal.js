const express = require("express");
const { getJournal } = require("../services/journal");
const { asyncHandler } = require("../utils/http");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  const { category, status } = req.query;

  const data = await getJournal({
    hours: req.query.hours,
    category: ["reminder", "email", "device", "memory", "ai", "system"].includes(category) ? category : undefined,
    status: ["started", "completed", "failed"].includes(status) ? status : undefined,
    limit: Number(req.query.limit) || 50
  });

  res.json({ ok: true, ...data });
}));

module.exports = router;