
const express = require("express");
const Person = require("../models/Person");
const { searchPersonMemories } = require("../services/searchService");

const router = express.Router();

router.get("/memories", async (req, res, next) => {
  try {
    const { personId, q } = req.query;

    if (!personId || !q) {
      return res.status(400).json({
        ok: false,
        message: "personId and q are required"
      });
    }

    const person = await Person.findById(personId).select("_id");

    if (!person) {
      return res.status(404).json({
        ok: false,
        message: "Person not found"
      });
    }

    const memories = await searchPersonMemories(personId, q, {
      limit: req.query.limit
    });

    res.json({
      ok: true,
      count: memories.length,
      memories
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
