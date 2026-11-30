
const express = require("express");
const { buildPersonContext } = require("../services/memoryService");

const router = express.Router();

router.get("/:personId", async (req, res, next) => {
  try {
    const context = await buildPersonContext(req.params.personId, {
      memoryLimit: req.query.memoryLimit,
      eventLimit: req.query.eventLimit
    });

    res.json({
      ok: true,
      context
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
