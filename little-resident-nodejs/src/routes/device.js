
const express = require("express");
const DeviceState = require("../models/DeviceState");
const deviceAuth = require("../middleware/deviceAuth");
const ownerAuth = require("../middleware/ownerAuth");
const DeviceCommand = require("../models/DeviceCommand");
const { getDeviceStatus } = require("../services/deviceStatus");
const { asyncHandler } = require("../utils/http");
const brain = require("../services/brain");
const {
    logEvent,
    recordHeartbeatEvents,
    getRecentEvents
} = require("../services/deviceEvents");

const router = express.Router();

const VALID_STATES = [
    "WANDERING",
    "OBSERVING",
    "RESTING",
    "SOCIALIZING",
    "WINDING_DOWN",
    "SLEEPING"
];

router.post(
    "/heartbeat",
    deviceAuth,
    asyncHandler(async (req, res) => {
        const {
            state,
            uptimeSeconds,
            wifiRssi,
            bootCount,
            firmwareVersion,
            energy,
            curiosity
        } = req.body;

        if (!VALID_STATES.includes(state)) {
            return res.status(400).json({
                ok: false,
                message: "Invalid device state."
            });
        }

        if (!Number.isInteger(uptimeSeconds) || uptimeSeconds < 0) {
            return res.status(400).json({
                ok: false,
                message: "uptimeSeconds must be a non-negative integer."
            });
        }

        if (
            wifiRssi !== undefined &&
            (!Number.isInteger(wifiRssi) || wifiRssi < -120 || wifiRssi > 0)
        ) {
            return res.status(400).json({
                ok: false,
                message: "Invalid Wi-Fi signal strength."
            });
        }

        if (
            bootCount !== undefined &&
            (!Number.isInteger(bootCount) || bootCount < 0)
        ) {
            return res.status(400).json({
                ok: false,
                message: "bootCount must be a non-negative integer."
            });
        }

        for (const [name, value] of [["energy", energy], ["curiosity", curiosity]]) {
            if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > 100)) {
                return res.status(400).json({
                    ok: false,
                    message: `${name} must be an integer between 0 and 100.`
                });
            }
        }

        const previous = await DeviceState.findOne({
            deviceId: "resident-esp32"
        }).lean();

        const device = await DeviceState.findOneAndUpdate(
            { deviceId: "resident-esp32" },
            {
                $set: {
                    state,
                    uptimeSeconds,
                    wifiRssi: wifiRssi ?? null,
                    bootCount: bootCount ?? 0,  
                    energy: energy ?? null,
                    curiosity: curiosity ?? null,
                    firmwareVersion:
                        typeof firmwareVersion === "string"
                            ? firmwareVersion.slice(0, 40)
                            : "unknown",
                    lastSeenAt: new Date()
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        await recordHeartbeatEvents(
            previous,
            { state, uptimeSeconds },
            device.lastSeenAt
        );

        res.json({
            ok: true,
            message: "Heartbeat received.",
            device: {
                deviceId: device.deviceId,
                state: device.state,
                lastSeenAt: device.lastSeenAt
            }
        });
    })
);

// This route is mounted before global ownerAuth in server.js,
// so authentication is applied explicitly here.
router.get(
    "/status",
    ownerAuth,
    asyncHandler(async (req, res) => {
        const status = await getDeviceStatus();
            res.json({ ok: true, status, brain: brain.status() });
    })
);

const VALID_COMMANDS = ["GREET"];
const COMMAND_LIFETIME_MS = 2 * 60 * 1000;

router.post(
    "/commands",
    ownerAuth,
    asyncHandler(async (req, res) => {
        const type =
            typeof req.body.type === "string"
                ? req.body.type.trim().toUpperCase()
                : "";

        if (!VALID_COMMANDS.includes(type)) {
            return res.status(400).json({
                ok: false,
                message: `type must be one of: ${VALID_COMMANDS.join(", ")}`
            });
        }

        const command = await DeviceCommand.create({
            type,
            expiresAt: new Date(Date.now() + COMMAND_LIFETIME_MS)
        });

        res.status(201).json({
            ok: true,
            command: {
                id: command._id,
                type: command.type,
                status: command.status,
                expiresAt: command.expiresAt
            }
        });
    })
);

router.get(
    "/commands/next",
    deviceAuth,
    asyncHandler(async (req, res) => {
        const command = await DeviceCommand.findOneAndUpdate(
            {
                deviceId: "resident-esp32",
                status: "pending",
                expiresAt: { $gt: new Date() }
            },
            {
                $set: {
                    status: "delivered",
                    deliveredAt: new Date()
                }
            },
            {
                sort: { createdAt: 1 },
                new: true
            }
        );

        if (command) {
            await logEvent("COMMAND_DELIVERED", {
                details: command.type
            });
        }

        res.json({
            ok: true,
            command: command
                ? { id: command._id, type: command.type }
                : null
        });
    })
);

router.get(
    "/events",
    ownerAuth,
    asyncHandler(async (req, res) => {
        const limit = Math.min(Number(req.query.limit) || 20, 100);
        const events = await getRecentEvents(limit);
        res.json({ ok: true, count: events.length, events });
    })
);

module.exports = router;
