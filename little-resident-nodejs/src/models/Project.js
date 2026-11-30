const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    person: { type: mongoose.Schema.Types.ObjectId, ref: "Person", required: true },
    name: { type: String, required: true, maxlength: 80 },
    goal: { type: String, default: "", maxlength: 300 },
    stack: { type: String, default: "", maxlength: 200 },
    stage: {
      type: String,
      enum: ["idea", "planning", "building", "paused", "done"],
      default: "planning"
    },
    status: { type: String, enum: ["active", "archived"], default: "active" },
    decisions: [
      {
        text: { type: String, maxlength: 200 },
        at: { type: Date, default: Date.now },
        _id: false
      }
    ]
  },
  { timestamps: true }
);

projectSchema.index({ person: 1, status: 1 });

module.exports = mongoose.model("Project", projectSchema);