
const mongoose = require("mongoose");

const deviceStateSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      default: "resident-esp32"
    },
    state: {
      type: String,
      enum: [
        "WANDERING",
        "OBSERVING",
        "RESTING",
        "SOCIALIZING",
        "WINDING_DOWN",
        "SLEEPING"
      ],
      required: true
    },
    uptimeSeconds: {
      type: Number,
      default: 0,
      min: 0
    },
    wifiRssi: {
      type: Number,
      default: null
    },
    bootCount: {
      type: Number,
      default: 0,
      min: 0
    },
    firmwareVersion: {
      type: String,
      default: "unknown"
    },
    lastSeenAt: {
      type: Date,
      required: true
    },
    energy: {
      type: Number,
      default: null,
      min: 0,
      max: 100
    },
    curiosity: {
      type: Number,
      default: null,
      min: 0,
      max: 100
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("DeviceState", deviceStateSchema);
