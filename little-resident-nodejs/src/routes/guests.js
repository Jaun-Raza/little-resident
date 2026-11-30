const crypto = require("crypto");
const express = require("express");
const Person = require("../models/Person");
const GuestInvite = require("../models/GuestInvite");
const { hashToken } = require("../middleware/guestAuth");
const { asyncHandler, validString } = require("../utils/http");

const router = express.Router();

const INVITE_DAYS = 30;

router.post("/", asyncHandler(async (req, res) => {
  const { displayName } = req.body;

  if (!validString(displayName, 40)) {
    return res.status(400).json({ error: "A guest name (up to 40 characters) is required." });
  }

  const now = new Date();

  const person = await Person.create({
    externalId: `guest-${crypto.randomUUID()}`,
    displayName: displayName.trim(),
    role: "guest",
    familiarity: 0,
    firstSeenAt: now,
    lastSeenAt: now
  });

  const token = crypto.randomBytes(32).toString("hex");

  const invite = await GuestInvite.create({
    person: person._id,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000)
  });

  res.status(201).json({
    guest: { id: invite._id, personId: person._id, name: person.displayName },
    token,
    expiresAt: invite.expiresAt,
    note: "Save this link now. The token is not stored and cannot be shown again."
  });
}));

router.get("/", asyncHandler(async (req, res) => {
  const invites = await GuestInvite.find()
    .sort({ createdAt: -1 })
    .populate("person", "displayName")
    .lean();

  res.json({
    guests: invites.map((i) => ({
      id: i._id,
      name: i.person?.displayName || "(deleted)",
      lastUsedAt: i.lastUsedAt,
      expiresAt: i.expiresAt,
      revoked: Boolean(i.revokedAt),
      expired: new Date(i.expiresAt) < new Date()
    }))
  });
}));

router.delete("/:inviteId", asyncHandler(async (req, res) => {
  const invite = await GuestInvite.findByIdAndUpdate(
    req.params.inviteId,
    { $set: { revokedAt: new Date() } },
    { new: true }
  );

  if (!invite) {
    return res.status(404).json({ error: "Invite not found." });
  }

  res.json({ revoked: true });
}));

module.exports = router;