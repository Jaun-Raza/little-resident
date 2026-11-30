
const express = require("express");
const { extractMemories } = require("../services/memoryExtractionService");

const router = express.Router();

router.post("/", async (req, res, next) => {
  try {
    const { personId, memories } = req.body;

    if (!personId) {
      return res.status(400).json({
        ok: false,
        message: "personId is required"
      });
    }

    const result = await extractMemories(personId, memories);

    return res.status(201).json({
      ok: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
