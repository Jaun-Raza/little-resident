
const express = require("express");
const { asyncHandler, validString } = require("../utils/http");
const { extractMemories } = require("../services/automaticMemoryService");

const router = express.Router();

router.post("/", asyncHandler(async (req, res) => {
  const { personId, messages } = req.body;

  if (!validString(personId, 100)) {
    return res.status(400).json({
      error: "personId is required."
    });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({
      error: "messages must be a non-empty array."
    });
  }

  if (
    messages.length > 30 ||
    messages.some(message =>
      !message ||
      !["user", "assistant"].includes(message.role) ||
      !validString(message.content, 5000)
    )
  ) {
    return res.status(400).json({
      error: "Invalid messages. Maximum 30 user/assistant messages allowed."
    });
  }

  const memories = await extractMemories(messages, personId);

  res.json({
    ok: true,
    count: memories.length,
    memories
  });
}));

module.exports = router;
