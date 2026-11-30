const mongoose = require("mongoose");

const queuedSchema = new mongoose.Schema(
  {
    person: { type: mongoose.Schema.Types.ObjectId, ref: "Person", required: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
    content: { type: String, maxlength: 5000 },
    status: { type: String, enum: ["pending", "done", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 },
    note: { type: String, default: "" }
  },
  { timestamps: true }
);

queuedSchema.index({ status: 1, conversation: 1 });
queuedSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

module.exports = mongoose.model("QueuedTask", queuedSchema);