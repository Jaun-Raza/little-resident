const mongoose = require("mongoose");

const brainSchema = new mongoose.Schema({
  key: { type: String, default: "brain", unique: true },
  asleep: { type: Boolean, default: false },
  sleptAt: { type: Date, default: null },
  resumeAt: { type: Date, default: null },
  reason: { type: String, default: "" }
});

module.exports = mongoose.model("BrainState", brainSchema);