const mongoose = require("mongoose");

const emailDraftSchema = new mongoose.Schema(
  {
    person: { type: mongoose.Schema.Types.ObjectId, ref: "Person", required: true },
    to: { type: String, required: true, maxlength: 200 },
    subject: { type: String, required: true, maxlength: 150 },
    body: { type: String, required: true, maxlength: 3000 },
       status: {
      type: String,
      enum: ["draft", "scheduled", "sending", "sent", "failed", "replaced", "cancelled"],
      default: "draft"
    },
    sendAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    error: { type: String, default: "" },
    sentAt: { type: Date, default: null }
  },
  { timestamps: true }
);

emailDraftSchema.index({ person: 1, status: 1, createdAt: -1 });
emailDraftSchema.index({ status: 1, sendAt: 1 });

module.exports = mongoose.model("EmailDraft", emailDraftSchema);