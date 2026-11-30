const mongoose = require("mongoose");

const deviceCommandSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      default: "resident-esp32"
    },
    type: {
      type: String,
      enum: ["BLINK", "GREET", "WAKE", "SLEEP"],
      required: true
    },
    status: {
      type: String,
      enum: ["pending", "delivered"],
      default: "pending"
    },
    deliveredAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  { timestamps: true }
);

deviceCommandSchema.index({ status: 1, expiresAt: 1, createdAt: 1 });

module.exports = mongoose.model("DeviceCommand", deviceCommandSchema);