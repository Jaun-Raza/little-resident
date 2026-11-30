const crypto = require("crypto");
const GuestInvite = require("../models/GuestInvite");

function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

async function guestAuth(req, res, next) {
  try {
    const token = req.headers["x-guest-token"];

    if (typeof token !== "string" || token.length < 20 || token.length > 200) {
      return res.status(401).json({ error: "Guest access required." });
    }

    const invite = await GuestInvite.findOne({
      tokenHash: hashToken(token),
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    }).populate("person");

    if (!invite || !invite.person || invite.person.role !== "guest") {
      return res.status(401).json({ error: "This invite is invalid or has expired." });
    }

    invite.lastUsedAt = new Date();
    await invite.save();

    req.guest = { invite, person: invite.person };
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = { guestAuth, hashToken };