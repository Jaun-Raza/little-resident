
const express = require("express");
const { registerInteraction } = require("../services/interactionService");

const router = express.Router();

router.post("/", async (req, res, next) => {
  try {
    const { personId, description, channel } = req.body;

    if (!personId) {
      return res.status(400).json({
        ok: false,
        message: "personId is required"
      });
    }

    const result = await registerInteraction(personId, {
      description,
      channel
    });

    return res.status(201).json({
      ok: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
