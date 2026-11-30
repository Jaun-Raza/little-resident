const Contact = require("../models/Contact");

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const keyOf = (value) =>
  String(value || "").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 60);

async function findContact(personId, name) {
  const key = keyOf(name);

  if (!key) return null;

  const exact = await Contact.findOne({ person: personId, nameKey: key }).lean();

  if (exact) return exact;

  const partial = await Contact.find({
    person: personId,
    nameKey: { $regex: `^${escapeRegex(key)}\\b` }
  })
    .limit(2)
    .lean();

  return partial.length === 1 ? partial[0] : null;
}

async function mentionsContact(personId, text) {
  if (!/\b(?:e-?mail|mail)\b/i.test(text)) return false;

  const contacts = await Contact.find({ person: personId }).select("name").lean();

  return contacts.some((c) => new RegExp(`\\b${escapeRegex(c.name)}\\b`, "i").test(text));
}

module.exports = { keyOf, findContact, mentionsContact };