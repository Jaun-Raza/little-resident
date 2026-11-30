const express = require("express");
const Message = require("../models/Message");
const Memory = require("../models/Memory");
const DeviceEvent = require("../models/DeviceEvent");
const { asyncHandler } = require("../utils/http");
const Conversation = require("../models/Conversation");

const router = express.Router();

const BODY_TITLES = {
    FIRST_CONTACT: "Body connected for the first time",
    STATE_CHANGED: "Body changed state",
    WENT_OFFLINE: "Body went offline",
    CAME_ONLINE: "Body came online",
    REBOOTED: "Body restarted",
    COMMAND_DELIVERED: "Command delivered to body"
};

function short(text, max = 90) {
    const value = String(text || "").trim();
    return value.length > max ? `${value.slice(0, max)}...` : value;
}

router.get(
    "/",
    asyncHandler(async (req, res) => {
        const limit = Math.min(Number(req.query.limit) || 40, 100);

        const [events, messages, memories] = await Promise.all([
            DeviceEvent.find().sort({ at: -1 }).limit(20).lean(),
            Message.find({ sender: { $in: ["user", "resident"] } })
                .sort({ createdAt: -1 })
                .limit(20)
                .populate({
                    path: "conversation",
                    select: "person",
                    populate: { path: "person", select: "displayName role" }
                })
                .lean(),
            Memory.find()
                .sort({ createdAt: -1 })
                .limit(15)
                .populate("person", "displayName")
                .lean()
        ]);

        const items = [];

        for (const e of events) {
            let detail = e.details || "";

            if (e.type === "STATE_CHANGED") {
                detail = `${e.fromState} to ${e.toState}`;
            }

            items.push({
                id: `d-${e._id}`,
                kind: "body",
                type: e.type,
                at: e.at,
                title: BODY_TITLES[e.type] || e.type,
                detail
            });
        }

        for (const m of messages) {
            const who = m.conversation?.person;
            const guestName = who?.role === "guest" ? who.displayName : null;

            items.push({
                id: `m-${m._id}`,
                kind: m.sender === "user" ? "user" : "resident",
                at: m.createdAt,
                title:
                    m.sender === "user"
                        ? guestName ? `${guestName} said` : "You said"
                        : guestName ? `ECHO replied to ${guestName}` : "ECHO replied",
                detail: short(m.content),
                guestName: m.sender === "user" ? guestName : null
            });
        }

        for (const memory of memories) {
            items.push({
                id: `r-${memory._id}`,
                kind: "memory",
                at: memory.createdAt,
                title: `Memory saved${memory.person?.displayName ? ` for ${memory.person.displayName}` : ""}`,
                detail: short(memory.content)
            });
        }

        items.sort((a, b) => new Date(b.at) - new Date(a.at));

        res.json({ ok: true, items: items.slice(0, limit) });
    })
);

module.exports = router;