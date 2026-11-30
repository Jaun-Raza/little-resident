const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    person: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      default: null,
      index: true
    },
    type: {
      type: String,
      enum: ["interaction", "introduction", "system", "milestone"],
      required: true
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    occurredAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

eventSchema.index({ occurredAt: -1 });

module.exports = mongoose.model("Event", eventSchema);
