const mongoose = require("mongoose");

const personSchema = new mongoose.Schema(
  {
    externalId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      immutable: true
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80
    },
    role: {
      type: String,
      enum: ["owner", "guest"],
      required: true,
      immutable: true
    },
    familiarity: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },
    firstSeenAt: {
      type: Date,
      default: Date.now,
      immutable: true
    },
    lastSeenAt: {
      type: Date,
      default: Date.now
    },
    interactionCount: {
      type: Number,
      min: 0,
      default: 0
    },
    notes: {
      type: String,
      maxlength: 1000,
      default: ""
    }
  },
  { timestamps: true }
);

personSchema.index({ role: 1, lastSeenAt: -1 });

module.exports = mongoose.model("Person", personSchema);
