const mongoose = require("mongoose");

const journalSchema = new mongoose.Schema({
  category: {
    type: String,
    enum: ["reminder", "email", "device", "memory", "ai", "system"],
    required: true
  },
  title: { type: String, required: true, maxlength: 150 },
  detail: { type: String, default: "", maxlength: 500 },
  status: { type: String, enum: ["started", "completed", "failed"], default: "completed" },
  durationMs: { type: Number, default: null },
  at: { type: Date, default: Date.now }
});

journalSchema.index({ at: -1 });
journalSchema.index({ at: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

module.exports = mongoose.model("JournalEntry", journalSchema);