const express = require("express");
const Person = require("../models/Person");
const Contact = require("../models/Contact");
const { keyOf } = require("../services/contactService");
const { asyncHandler, validString } = require("../utils/http");

const router = express.Router();

async function getOwnerId() {
  const owner = await Person.findOne({ role: "owner" }).select("_id").lean();
  return owner ? owner._id : null;
}

router.get("/", asyncHandler(async (req, res) => {
  const owner = await getOwnerId();

  if (!owner) {
    return res.status(404).json({ error: "Owner profile not found." });
  }

  const items = await Contact.find({ person: owner }).sort({ nameKey: 1 }).limit(100).lean();

  res.json({ contacts: items.map((c) => ({ id: c._id, name: c.name, email: c.email })) });
}));

router.post("/", asyncHandler(async (req, res) => {
  const owner = await getOwnerId();

  if (!owner) {
    return res.status(404).json({ error: "Owner profile not found." });
  }

  const { name, email } = req.body;

  if (!validString(name, 60)) {
    return res.status(400).json({ error: "A name (up to 60 characters) is required." });
  }

  const address = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(address) || address.length > 200) {
    return res.status(400).json({ error: "A valid email address is required." });
  }

  const key = keyOf(name);
  const exists = await Contact.exists({ person: owner, nameKey: key });

  if (!exists && (await Contact.countDocuments({ person: owner })) >= 50) {
    return res.status(400).json({ error: "Contact limit (50) reached." });
  }

  const contact = await Contact.findOneAndUpdate(
    { person: owner, nameKey: key },
    { $set: { name: name.trim(), email: address } },
    { upsert: true, new: true }
  );

  res.status(201).json({ contact: { id: contact._id, name: contact.name, email: contact.email } });
}));

router.delete("/:id", asyncHandler(async (req, res) => {
  const owner = await getOwnerId();
  const removed = await Contact.findOneAndDelete({ _id: req.params.id, person: owner });

  if (!removed) {
    return res.status(404).json({ error: "Contact not found." });
  }

  res.json({ removed: true });
}));

module.exports = router;