const Person = require("../models/Person");
const Memory = require("../models/Memory");
const Reminder = require("../models/Reminder");
const DeviceCommand = require("../models/DeviceCommand");
const DeviceEvent = require("../models/DeviceEvent");
const { getDeviceStatus, describeDeviceStatus } = require("./deviceStatus");
const { getRecentEvents, getLastEntered } = require("./deviceEvents");
const { formatKarachi, parseKarachiLocal } = require("./reminderService");
const EmailDraft = require("../models/EmailDraft");
const { emailEnabled, sendCustomEmail } = require("./emailService");
const journal = require("./journal");
const { getJournal } = require("./journal");
const Project = require("../models/Project");
const { findProject } = require("./projectService");
const Contact = require("../models/Contact");
const { keyOf, findContact } = require("./contactService");

const tools = [
  {
    type: "function",
    function: {
      name: "search_memories",
      description: "Search memories belonging to the current person. Use this when asked what the person previously said, likes, prefers, or has worked on.",
      parameters: {
        type: "object",
        properties: {
          query: {
            type: "string",
            description: "A short search phrase describing what to find."
          }
        },
        required: ["query"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_person_profile",
      description: "Get the current person's profile, role, familiarity, and interaction count.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Get the current date, time, and timezone in Karachi, Pakistan.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "get_device_status",
      description: "Get the live status of the physical ESP32 body: whether it is online, and whether it is awake or asleep. Use this when asked about the device, hardware, or physical body.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "send_device_command",
            description: "Send a command to your physical ESP32 body. Use only when the person clearly asks you to greet physically. GREET performs the body's greeting. Commands arrive within about 10 seconds.",
      parameters: {
        type: "object",
        properties: {
                   command: { type: "string", enum: ["GREET"] }
        },
        required: ["command"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_device_history",
      description: "Get the recent history of your physical body: when it last fell asleep, last woke up, went offline, or rebooted. Use when asked about past body events like 'when did you last sleep?'.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "create_reminder",
      description: "Create a reminder for the owner. Use in_minutes for relative times ('in 2 hours' is 120). Use local_datetime for specific times, written as YYYY-MM-DDTHH:mm in Karachi time. Provide exactly one of them. Only claim a reminder exists after this tool returns saved: true. Today in Karachi is given in the world state as todayKarachi. For \"at 6pm\" with no date, use today's date, or tomorrow's if that time has already passed.",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "What to remind about, short." },
          in_minutes: { type: "integer", description: "Minutes from now." },
          local_datetime: { type: "string", description: "Karachi time, YYYY-MM-DDTHH:mm." },
          recurrence: { type: "string", enum: ["none", "daily", "weekly"] }
        },
        required: ["text"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_reminders",
      description: "List the owner's pending reminders with their ids.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "cancel_reminder",
      description: "Cancel a pending reminder by id (get ids from list_reminders).",
      parameters: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "draft_email",
      description: "Write an email draft for the owner to review. This does NOT send anything. Use when the owner asks you to email someone. 'to' is one email address the owner gave you, the name of a saved contact, or the word 'me' for the owner's own address. Write a clear subject and a complete, polite body from the owner's instructions, in the owner's voice, without inventing facts. After this returns, show the owner the full draft and ask them to confirm before sending. If the owner wants it sent at a later time, also give exactly one of in_minutes or local_datetime; the email is then scheduled after they confirm instead of sent right away. Today in Karachi is in the world state as todayKarachi.",
      parameters: {
        type: "object",
        properties: {
          to: { type: "string", description: "One email address, a saved contact's name, or 'me'." },
          subject: { type: "string" },
          body: { type: "string", description: "Plain text email body." },
          in_minutes: { type: "integer", description: "Optional. Send this many minutes from now." },
          local_datetime: { type: "string", description: "Optional. Send at this Karachi time, YYYY-MM-DDTHH:mm." }
        },
        required: ["to", "subject", "body"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "send_email",
      description: "Send the owner's latest pending email draft. Only call this after the owner has seen the draft and clearly confirmed in a later message. Takes no arguments. If the draft has a send time, this schedules it instead of sending (returns scheduled: true). Never claim an email was sent unless this returns sent: true.",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "scheduled_emails",
      description: "List the owner's scheduled emails that have not been sent yet, or cancel one. action 'list' shows them with ids. action 'cancel' cancels by id; if there is only one scheduled email the id can be left out. Owner only.",
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["list", "cancel"] },
          id: { type: "string" }
        },
        required: ["action"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_work_journal",
      description: "Read the backend work journal: what ECHO actually did (reminders fired, emails sent, device events, memory extraction, failures). Use when asked what you have been doing or whether something ran. Owner only.",
      parameters: {
        type: "object",
        properties: {
          hours: { type: "integer", description: "How far back, default 24." }
        },
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "save_project",
      description: "Create an owner project or update its goal, stack or stage. Matches existing projects by name. Set archive true to retire one. Only claim it was saved after this returns ok: true. Owner only.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          goal: { type: "string", description: "One short sentence." },
          stack: { type: "string", description: "Main technologies, short." },
          stage: { type: "string", enum: ["idea", "planning", "building", "paused", "done"] },
          archive: { type: "boolean" }
        },
        required: ["name"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "log_decision",
      description: "Record a clear technical or product decision the owner made about an existing project. Use only when the owner actually decided something, not when brainstorming. Owner only.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "Project name." },
          decision: { type: "string", description: "The decision, one short sentence." }
        },
        required: ["name", "decision"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "get_projects",
      description: "Get the owner's active projects with their full recent decision history. Use when asked about a project or when a new idea may conflict with an earlier decision. Owner only.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "save_contact",
      description: "Manage the owner's email contacts. Use action add when the owner gives a name with an email address to remember (add also updates the address), remove to delete one, list to show all. Only claim it was saved after this returns ok: true. Owner only.",
      parameters: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["add", "remove", "list"] },
          name: { type: "string" },
          email: { type: "string" }
        },
        required: ["action"],
        additionalProperties: false
      }
    }
  }
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function executeTool(name, args, personId, world = {}) {
  switch (name) {
    case "search_memories": {
      const query = typeof args.query === "string"
        ? args.query.trim().slice(0, 100)
        : "";

      if (!query) {
        return { error: "A search query is required." };
      }

      const person = await Person.findById(personId).select("_id");

      if (!person) {
        return { error: "Person not found." };
      }

      let memories = [];

      try {
        memories = await Memory.find({
          person: person._id,
          $text: { $search: query }
        })
          .sort({ importance: -1, createdAt: -1 })
          .limit(5)
          .lean();
      } catch {
        memories = [];
      }

      if (!memories.length) {
        memories = await Memory.find({
          person: person._id,
          content: { $regex: escapeRegex(query), $options: "i" }
        })
          .sort({ importance: -1, createdAt: -1 })
          .limit(5)
          .lean();
      }

      return {
        results: memories.map(memory => ({
          type: memory.type,
          content: memory.content,
          importance: memory.importance,
          confidence: memory.confidence,
          createdAt: memory.createdAt
        }))
      };
    }

    case "get_person_profile": {
      const person = await Person.findById(personId).lean();

      if (!person) {
        return { error: "Person not found." };
      }

      return {
        name: person.displayName,
        role: person.role,
        familiarity: person.familiarity,
        interactionCount: person.interactionCount,
        firstSeenAt: person.createdAt,
        lastSeenAt: person.lastSeenAt
      };
    }

    case "get_current_time": {
      const now = new Date();

      return {
        iso: now.toISOString(),
        localTime: new Intl.DateTimeFormat("en-PK", {
          dateStyle: "full",
          timeStyle: "long",
          timeZone: "Asia/Karachi"
        }).format(now),
        timezone: "Asia/Karachi",
        utcOffset: "+05:00"
      };
    }

    case "get_device_status": {
      const status = await getDeviceStatus();

      return {
        ...status,
        summary: describeDeviceStatus(status)
      };
    }

    case "send_device_command": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return {
          sent: false,
          error: "Only the owner can control the physical body."
        };
      }

      const type = typeof args.command === "string"
        ? args.command.trim().toUpperCase()
        : "";

      if (!["GREET"].includes(type)) {
        return { sent: false, error: "Unknown command." };
      }

      const status = await getDeviceStatus();

      if (!status.online) {
        return {
          sent: false,
          error: "The body is offline, so the command was not sent."
        };
      }



      const existing = await DeviceCommand.findOne({
        deviceId: "resident-esp32",
        type,
        status: "pending",
        expiresAt: { $gt: new Date() }
      }).lean();

      if (existing) {
        return {
          sent: true,
          message: "The same command is already queued and waiting for the body."
        };
      }

      await DeviceCommand.create({
        type,
        expiresAt: new Date(Date.now() + 2 * 60 * 1000)
      });

      return {
        sent: true,
        message: "Command queued. The body collects it within about 10 seconds. Delivery is not confirmed yet."
      };
    }

    case "get_device_history": {
      const fmt = date =>
        date
          ? new Intl.DateTimeFormat("en-PK", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Asia/Karachi"
          }).format(new Date(date))
          : null;

      const [events, lastSlept, lastWoke] = await Promise.all([
        getRecentEvents(10),
        getLastEntered("SLEEPING"),
        DeviceEvent.findOne({
          type: "STATE_CHANGED",
          fromState: "SLEEPING"
        }).sort({ at: -1 }).lean()
      ]);

      return {
        timezone: "Asia/Karachi",
        lastFellAsleep: fmt(lastSlept?.at),
        lastWokeUp: fmt(lastWoke?.at),
        recentEvents: events.map(e => ({
          type: e.type,
          from: e.fromState,
          to: e.toState,
          details: e.details,
          at: fmt(e.at)
        })),
        note: events.length
          ? "History only covers what the backend observed."
          : "No body events have been recorded yet."
      };
    }

    case "create_reminder":
    case "list_reminders":
    case "cancel_reminder": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return { saved: false, error: "Reminders are only available to the owner." };
      }

      if (name === "list_reminders") {
        const items = await Reminder.find({ person: personId, status: "pending" })
          .sort({ dueAt: 1 })
          .limit(15)
          .lean();

        return {
          reminders: items.map((r) => ({
            id: r._id.toString(),
            text: r.text,
            due: formatKarachi(r.dueAt),
            repeats: r.recurrence
          }))
        };
      }

      if (name === "cancel_reminder") {
        let cancelled = null;

        try {
          cancelled = await Reminder.findOneAndUpdate(
            { _id: args.id, person: personId, status: "pending" },
            { $set: { status: "cancelled" } },
            { new: true }
          );
        } catch {
          cancelled = null;
        }

        return cancelled
          ? { cancelled: true, text: cancelled.text }
          : { cancelled: false, error: "No pending reminder with that id." };
      }

      const text = typeof args.text === "string" ? args.text.trim().slice(0, 200) : "";

      if (!text) {
        return { saved: false, error: "Reminder text is required." };
      }

      let due = null;

      if (Number.isInteger(args.in_minutes) && args.in_minutes >= 1 && args.in_minutes <= 525600) {
        due = new Date(Date.now() + args.in_minutes * 60 * 1000);
      } else if (args.local_datetime) {
        due = parseKarachiLocal(args.local_datetime);
      }

      if (!due) {
        return {
          saved: false,
          error: "Could not understand the time. Ask the person for a clear time."
        };
      }

      if (due.getTime() < Date.now() + 30 * 1000) {
        return { saved: false, error: "That time is in the past or too soon." };
      }

      const recurrence = ["daily", "weekly"].includes(args.recurrence) ? args.recurrence : "none";
      const pending = await Reminder.countDocuments({ person: personId, status: "pending" });

      if (pending >= 50) {
        return { saved: false, error: "Too many pending reminders (limit 50)." };
      }

      const reminder = await Reminder.create({
        person: personId,
        text,
        dueAt: due,
        recurrence,
        createdBy: "chat"
      });

      return {
        saved: true,
        id: reminder._id.toString(),
        text: reminder.text,
        due: formatKarachi(reminder.dueAt),
        repeats: recurrence
      };
    }

    case "draft_email":
    case "send_email":
    case "scheduled_emails": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return { ok: false, error: "Only the owner can send email through ECHO." };
      }

      if (!emailEnabled()) {
        return { ok: false, error: "Email is not set up on the backend." };
      }

            if (name === "scheduled_emails") {
        const pending = await EmailDraft.find({ person: personId, status: "scheduled" })
          .sort({ sendAt: 1 })
          .limit(20)
          .lean();

        const show = (d) => ({
          id: d._id.toString(),
          to: d.to,
          subject: d.subject,
          sendAt: formatKarachi(d.sendAt)
        });

        if (args.action !== "cancel") {
          return { ok: true, scheduled: pending.map(show) };
        }

        let target = null;

        if (typeof args.id === "string" && args.id.trim()) {
          target = pending.find((d) => d._id.toString() === args.id.trim());
        } else if (pending.length === 1) {
          target = pending[0];
        } else if (pending.length > 1) {
          return { ok: false, error: "Several emails are scheduled. Ask which one.", scheduled: pending.map(show) };
        }

        if (!target) {
          return { ok: false, error: "No matching scheduled email. It may already be sending or sent." };
        }

        const cancelled = await EmailDraft.findOneAndUpdate(
          { _id: target._id, person: personId, status: "scheduled" },
          { $set: { status: "cancelled" } },
          { new: true }
        );

        if (!cancelled) {
          return { ok: false, error: "It already started sending, so it could not be cancelled." };
        }

        journal.record("email", `Scheduled email to ${cancelled.to} cancelled`, { detail: cancelled.subject });
        return { ok: true, cancelled: show(target) };
      }

      if (name === "draft_email") {
        const asText = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

        let to = asText(args.to, 200).toLowerCase();
        const subject = asText(args.subject, 150).replace(/[\r\n]+/g, " ");
        const body = asText(args.body, 3000);

        if (to === "me" || to === "myself") {
          to = (process.env.REMINDER_EMAIL_TO || process.env.SMTP_USER || "").toLowerCase();
        }

                if (to && !to.includes("@") && to !== "me" && to !== "myself" && !(process.env.REMINDER_EMAIL_TO || process.env.SMTP_USER || "").toLowerCase().includes(to)) {
          const contact = await findContact(personId, to);

          if (!contact) {
            return { ok: false, error: `No unique saved contact named "${to}". Ask the owner for the email address and offer to save it.` };
          }

          to = contact.email;
        }

        if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to)) {
          return { ok: false, error: "Need exactly one valid email address. Ask the owner for it." };
        }

        if (!subject || !body) {
          return { ok: false, error: "Subject and body are required." };
        }

                const hasMinutes = args.in_minutes !== undefined && args.in_minutes !== null;
        const hasLocal = typeof args.local_datetime === "string" && args.local_datetime.trim() !== "";
        let sendAt = null;

        if (hasMinutes && hasLocal) {
          return { ok: false, error: "Give either in_minutes or local_datetime, not both." };
        }

        if (hasMinutes) {
          if (!Number.isInteger(args.in_minutes) || args.in_minutes < 1) {
            return { ok: false, error: "in_minutes must be a whole number of at least 1." };
          }

          sendAt = new Date(Date.now() + args.in_minutes * 60 * 1000);
        } else if (hasLocal) {
          sendAt = parseKarachiLocal(args.local_datetime.trim());

          if (!sendAt) {
            return { ok: false, error: "local_datetime must look like 2026-12-01T09:00 (Karachi time)." };
          }
        }

        if (sendAt) {
          if (sendAt.getTime() < Date.now() + 60 * 1000) {
            return { ok: false, error: "That send time is in the past or less than a minute away. Ask the owner for a later time." };
          }

          if (sendAt.getTime() > Date.now() + 30 * 24 * 60 * 60 * 1000) {
            return { ok: false, error: "Emails can only be scheduled up to 30 days ahead." };
          }

          const waiting = await EmailDraft.countDocuments({ person: personId, status: "scheduled" });

          if (waiting >= 20) {
            return { ok: false, error: "There are already 20 scheduled emails. Cancel one first." };
          }
        }

        await EmailDraft.updateMany(
          { person: personId, status: "draft" },
          { $set: { status: "replaced" } }
        );

        const draft = await EmailDraft.create({ person: personId, to, subject, body, sendAt });

        return {
          ok: true,
          draftId: draft._id.toString(),
          to,
          subject,
          body,
          sendAt: sendAt ? sendAt.toISOString() : null,
          sendAtLocal: sendAt ? formatKarachi(sendAt) : null,
          instruction: sendAt
            ? "NOT SCHEDULED YET. Show the owner the recipient, subject, body and the send time, then ask them to confirm."
            : "NOT SENT. Show the owner the recipient, subject and full body, then ask if they want it sent."
        };
      }

      const draft = await EmailDraft.findOne({
        person: personId,
        status: "draft"
      }).sort({ createdAt: -1 });

      if (!draft) {
        return { sent: false, error: "There is no pending draft to send." };
      }

      if (draft.createdAt.getTime() >= (world.turnStartedAt || Date.now())) {
        return {
          sent: false,
          error: "The owner has not reviewed this draft yet. Show it and ask for confirmation first."
        };
      }

            if (Date.now() - draft.updatedAt.getTime() > 30 * 60 * 1000) {
        draft.status = "replaced";
        await draft.save();
        return { sent: false, error: "That draft expired. Create a new one." };
      }

            if (draft.sendAt) {
        if (draft.sendAt.getTime() < Date.now() + 30 * 1000) {
          draft.status = "replaced";
          await draft.save();
          return {
            sent: false,
            scheduled: false,
            error: "The send time has already passed. Ask the owner for a new time and draft it again."
          };
        }

        draft.status = "scheduled";
        await draft.save();

        journal.record("email", `Email to ${draft.to} scheduled`, {
          detail: `${draft.subject} (send at ${formatKarachi(draft.sendAt)} Karachi)`
        });

        return {
          sent: false,
          scheduled: true,
          to: draft.to,
          subject: draft.subject,
          sendAtLocal: formatKarachi(draft.sendAt)
        };
      }

      const sentToday = await EmailDraft.countDocuments({
        person: personId,
        status: "sent",
        sentAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      });

      if (sentToday >= 10) {
        return { sent: false, error: "Daily email limit (10) reached." };
      }

      try {
        await sendCustomEmail({ to: draft.to, subject: draft.subject, body: draft.body });
        draft.status = "sent";
        draft.sentAt = new Date();
        await draft.save();
        journal.record("email", `Email sent to ${draft.to}`, { detail: draft.subject });
        return { sent: true, to: draft.to, subject: draft.subject };
      } catch (error) {
        console.error("[EMAIL SEND ERROR]", error.message);
        draft.status = "failed";
        draft.error = error.message.slice(0, 200);
        await draft.save();
        journal.record("email", `Email to ${draft.to} failed`, {
          status: "failed",
          detail: error.message
        });
        return { sent: false, error: `Sending failed: ${error.message.slice(0, 120)}` };
      }
    }

    case "get_work_journal": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return { error: "The work journal is only available to the owner." };
      }

      const { hours, entries, summary } = await getJournal({ hours: args.hours, limit: 15 });

      return {
        windowHours: hours,
        summary,
        entries: entries.map((e) => ({
          at: formatKarachi(e.at),
          category: e.category,
          title: e.title,
          detail: e.detail,
          status: e.status
        })),
        note: entries.length ? "Written by the backend, newest first." : "Nothing recorded in this window."
      };
    }

        case "save_project":
    case "log_decision":
    case "get_projects": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return { ok: false, error: "Projects are only available to the owner." };
      }

      if (name === "get_projects") {
        const items = await Project.find({ person: personId, status: "active" })
          .sort({ updatedAt: -1 })
          .limit(10)
          .lean();

        return {
          ok: true,
          projects: items.map((p) => ({
            name: p.name,
            goal: p.goal,
            stack: p.stack,
            stage: p.stage,
            decisions: (p.decisions || []).slice(-10).map((d) => ({
              text: d.text,
              at: formatKarachi(d.at)
            }))
          }))
        };
      }

      const projectName = typeof args.name === "string" ? args.name.trim().slice(0, 80) : "";

      if (!projectName) {
        return { ok: false, error: "A project name is required." };
      }

      if (name === "log_decision") {
        const decision = typeof args.decision === "string" ? args.decision.trim().slice(0, 200) : "";

        if (!decision) {
          return { ok: false, error: "The decision text is required." };
        }

        const existing = await findProject(personId, projectName);

        if (!existing) {
          return { ok: false, error: "No active project with that name. Create it with save_project first." };
        }

        existing.decisions.push({ text: decision });

        if (existing.decisions.length > 30) {
          existing.decisions = existing.decisions.slice(-30);
        }

        await existing.save();
        journal.record("ai", `Decision logged for ${existing.name}`, { detail: decision });

        return { ok: true, project: existing.name, decision, totalDecisions: existing.decisions.length };
      }

      let project = await findProject(personId, projectName);
      const isNew = !project;

      if (isNew) {
        const active = await Project.countDocuments({ person: personId, status: "active" });

        if (active >= 10) {
          return { ok: false, error: "There are already 10 active projects. Archive one first." };
        }

        project = new Project({ person: personId, name: projectName });
      }

      if (typeof args.goal === "string") project.goal = args.goal.trim().slice(0, 300);
      if (typeof args.stack === "string") project.stack = args.stack.trim().slice(0, 200);
      if (["idea", "planning", "building", "paused", "done"].includes(args.stage)) project.stage = args.stage;
      if (args.archive === true) project.status = "archived";

      await project.save();
      journal.record("ai", `Project ${project.name} ${isNew ? "created" : "updated"}`, { detail: project.stage });

      return {
        ok: true,
        saved: true,
        created: isNew,
        name: project.name,
        goal: project.goal,
        stack: project.stack,
        stage: project.stage,
        status: project.status
      };
    }

        case "save_contact": {
      const person = await Person.findById(personId).select("role").lean();

      if (!person || person.role !== "owner") {
        return { ok: false, error: "Contacts are only available to the owner." };
      }

      const action = ["add", "remove", "list"].includes(args.action) ? args.action : "list";

      if (action === "list") {
        const items = await Contact.find({ person: personId }).sort({ nameKey: 1 }).limit(50).lean();
        return { ok: true, contacts: items.map((c) => ({ name: c.name, email: c.email })) };
      }

      const contactName = typeof args.name === "string" ? args.name.trim().slice(0, 60) : "";
      const key = keyOf(contactName);

      if (!key) {
        return { ok: false, error: "A contact name is required." };
      }

      if (action === "remove") {
        const removed = await Contact.findOneAndDelete({ person: personId, nameKey: key });
        return removed
          ? { ok: true, removed: removed.name }
          : { ok: false, error: "No contact with that exact name." };
      }

      const email = typeof args.email === "string" ? args.email.trim().toLowerCase().slice(0, 200) : "";

      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
        return { ok: false, error: "A valid email address is required." };
      }

      const exists = await Contact.exists({ person: personId, nameKey: key });

      if (!exists) {
        const total = await Contact.countDocuments({ person: personId });

        if (total >= 50) {
          return { ok: false, error: "Contact limit (50) reached. Remove one first." };
        }
      }

      const contact = await Contact.findOneAndUpdate(
        { person: personId, nameKey: key },
        { $set: { name: contactName, email } },
        { upsert: true, new: true }
      );

      journal.record("ai", `Contact ${exists ? "updated" : "saved"}: ${contact.name}`);

      return { ok: true, saved: true, name: contact.name, email: contact.email, updated: Boolean(exists) };
    }

    default:
      return { error: "Unknown tool." };
  }
}

module.exports = { tools, executeTool };