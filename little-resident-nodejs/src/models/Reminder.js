const mongoose = require("mongoose");

const reminderSchema = new mongoose.Schema(
    {
        person: { type: mongoose.Schema.Types.ObjectId, ref: "Person", required: true },
        text: { type: String, required: true, maxlength: 200 },
        dueAt: { type: Date, required: true },
        recurrence: { type: String, enum: ["none", "daily", "weekly"], default: "none" },
        status: { type: String, enum: ["pending", "fired", "cancelled"], default: "pending" },
        firedAt: { type: Date, default: null },
        acknowledgedAt: { type: Date, default: null },
        emailPending: { type: Boolean, default: false },
        emailAttempts: { type: Number, default: 0 },
        emailSentAt: { type: Date, default: null },
        createdBy: { type: String, enum: ["chat", "dashboard"], default: "chat" }
    },
    { timestamps: true }
);

reminderSchema.index({ status: 1, dueAt: 1 });
reminderSchema.index({ person: 1, status: 1 });

module.exports = mongoose.model("Reminder", reminderSchema);