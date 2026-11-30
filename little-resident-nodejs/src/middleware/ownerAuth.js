function ownerAuth(req, res, next) {
  const expected = process.env.OWNER_API_KEY;
  const supplied = req.get("x-owner-key");

  if (!expected) {
    return res.status(503).json({
      error: "Owner API key is not configured. Set OWNER_API_KEY in .env."
    });
  }

  if (!supplied || supplied !== expected) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  next();
}

module.exports = ownerAuth;
