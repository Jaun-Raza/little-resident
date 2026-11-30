const express = require("express");
const {
  searchPersonMemories
} = require("../services/memorySearchService");

const router = express.Router();

router.get("/:personId", async (req, res, next) => {
  try {
    const result = await searchPersonMemories(req.params.personId, {
      query: req.query.q,
      type: req.query.type,
      limit: req.query.limit
    });

    res.json({
      ok: true,
      result
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;