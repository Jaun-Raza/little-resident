const mongoose = require("mongoose");

const memorySchema = new mongoose.Schema(
  {
    person: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      index: true
    },
    type: {
      type: String,
      enum: ["fact", "preference", "experience", "note"],
      required: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000
    },
    source: {
      type: String,
      enum: ["owner", "conversation", "resident", "manual"],
      default: "manual"
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 1
    },
    importance: {
      type: Number,
      min: 1,
      max: 5,
      default: 3
    },
    occurredAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

memorySchema.index({ person: 1, createdAt: -1 });
memorySchema.index({
  content: "text"
});

module.exports = mongoose.model("Memory", memorySchema);
