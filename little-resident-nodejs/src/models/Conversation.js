
const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    person: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Person",
      required: true,
      index: true
    },
    title: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "New conversation"
    },
    status: {
      type: String,
      enum: ["active", "closed"],
      default: "active"
    },
    startedAt: {
      type: Date,
      default: Date.now
    },
    lastMessageAt: {
      type: Date,
      default: Date.now
    }
  },
  { timestamps: true }
);

conversationSchema.index({
  person: 1,
  lastMessageAt: -1
});

module.exports = mongoose.model(
  "Conversation",
  conversationSchema
);
