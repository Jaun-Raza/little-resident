
const crypto = require("crypto");

function deviceAuth(req, res, next) {
  const expected = process.env.DEVICE_API_KEY;
  const provided = req.headers["x-device-key"];

  if (!expected || !provided) {
    return res.status(401).json({
      ok: false,
      message: "Device authentication required."
    });
  }

  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (
    expectedBuffer.length !== providedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    return res.status(401).json({
      ok: false,
      message: "Invalid device key."
    });
  }

  next();
}

module.exports = deviceAuth;
