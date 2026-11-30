const groq = require("../config/groq");
const { getResidentContext } = require("./residentContextService");
const { buildPersonalityPrompt } = require("../config/personality");
const { tools, executeTool } = require("./residentTools");
const { getPendingReminders, formatKarachi } = require("./reminderService");
const { classifyQuickEmail, TIME_HINT } = require("./quickEmail");
const Person = require("../models/Person");
const { emailEnabled } = require("./emailService");
const EmailDraft = require("../models/EmailDraft");
const brain = require("./brain");
const { getProjectSummaries } = require("./projectService");
const { mentionsContact } = require("./contactService");

const MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
const TOOL_RETRIES = 1;

const REMINDER_INTENT =
  /\bremind me\b|\bset (?:a |an )?reminder\b|\bremind\b.*\b(?:at|in|every|tomorrow|tonight|today)\b/i;

const EMAIL_INTENT =
  /\b(?:e-?mail|mail)\b[^.]*(?:@|\bme\b|\bmyself\b)|\bsend (?:an? )?(?:e-?mail|mail)\b/i;

const CONFIRM_SEND =
  /^\s*(?:yes|yep|yeah|yup|y|ok|okay|sure|confirm(?:ed)?|go ahead|do it|send|looks good|lgtm|perfect)\b[\s,.!]*(?:(?:yes|please|pls|send|it|this|that|now|the (?:e-?mail|mail|draft)|go ahead|thanks)\b[\s,.!]*)*$/i;

const STALE_REFUSAL =
  /(don.t|do not|can.t|cannot) have (the ability|a built|any way)|can.t set (a )?remind|unable to set (a )?remind|can.t send (an? )?e-?mail|cannot send (an? )?e-?mail|don.t have .{0,30}send (an? )?e-?mail/i;

const JOURNAL_INTENT =
  /what (?:have|did) you (?:been )?(?:do|done|doing)|what.{0,20}you.{0,10}been up to|work journal|your (?:activity|journal)/i;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const forceTool = (name) => ({ type: "function", function: { name } });
const pick = (...names) => tools.filter((t) => names.includes(t.function.name));

function isToolFormatError(error) {
  if (!error) return false;

  const text = [
    error.code,
    error.error?.error?.code,
    error.error?.code,
    error.message
  ]
    .filter(Boolean)
    .join(" ");

  return (
    text.includes("tool_use_failed") ||
    text.includes("Failed to parse tool call") ||
    /tool call validation failed/i.test(text)
  );
}

function rateLimitWait(error) {
  const match = /try again in ([\d.]+)s/i.exec(error?.message || "");
  const seconds = match ? Number(match[1]) : 5;
  return Math.min(15000, Math.round(seconds * 1000) + 500);
}

function karachiToday() {
  const now = new Date();

  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(now);

  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    weekday: "long"
  }).format(now);

  return { date, weekday };
}

async function callModel(conversation, toolChoice, toolList) {
  const request = {
    model: MODEL,
    messages: conversation,
    temperature: 0.4,
    max_completion_tokens: 1000
  };

  if (toolChoice !== "none") {
    request.tools = toolList;
    request.tool_choice = toolChoice;
  }

  for (let attempt = 0; ; attempt++) {
    try {
      return await groq.chat.completions.create(request);
    } catch (error) {
      if (error.status === 429) {
        if (brain.noteRateLimit(error)) {
          const e = new Error("ECHO hit today's free token limit and is sleeping.");
          e.status = 429;
          e.asleep = true;
          throw e;
        }

        if (attempt < 1) {
          const wait = rateLimitWait(error);
          console.warn(`[AI] Rate limited, waiting ${wait}ms before retrying.`);
          await sleep(wait);
          continue;
        }
      }

      throw error;
    }
  }
}

async function createWithRecovery(conversation, choice, toolList) {
  if (choice === "none") {
    return callModel(conversation, "none", []);
  }

  if (choice !== "auto") {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await callModel(conversation, choice, toolList);
      } catch (error) {
        if (!isToolFormatError(error) && error.status !== 400) throw error;
        console.warn(
          `[AI] Forced tool call failed, attempt ${attempt + 1}/2: ${error.message?.slice(0, 120)}`
        );
      }
    }

    return null;
  }

  for (let attempt = 0; attempt <= TOOL_RETRIES; attempt++) {
    try {
      return await callModel(conversation, "auto", toolList);
    } catch (error) {
      if (!isToolFormatError(error)) throw error;
      console.warn(`[AI] Malformed tool call, retry ${attempt + 1}/${TOOL_RETRIES + 1}`);
    }
  }

  console.warn("[AI] Falling back to a reply without tools.");
  return callModel(conversation, "none", []);
}

function cleanHistory(messages) {
  return messages.filter(
    (m) => !(m.role === "assistant" && STALE_REFUSAL.test(m.content || ""))
  );
}

function directReply(name, result, userText = "") {
  if (name === "draft_email") {
    if (!result.ok) {
      return `I couldn't prepare that email: ${result.error}`;
    }

    if (result.sendAtLocal) {
      return (
        `Here's the draft. Nothing has been scheduled yet.\n\n` +
        `To: ${result.to}\nSubject: ${result.subject}\nSend at: ${result.sendAtLocal} (Karachi time)\n\n${result.body}\n\n` +
        `Reply "yes" to schedule it for that time, or tell me what to change.`
      );
    }

        const hint = TIME_HINT.test(userText)
      ? `\n\nNote: no send time is set, so this goes out right away when you say "yes". ` +
        `If you meant a later time, tell me, for example "send at 2:59 am".`
      : "";

    return (
      `Here's the draft. Nothing has been sent yet.\n\n` +
      `To: ${result.to}\nSubject: ${result.subject}\n\n${result.body}\n\n` +
      `Reply "yes" to send it, or tell me what to change.` + hint
    );
  }

  if (name === "send_email") {
    if (result.scheduled) {
      return (
        `Scheduled. I'll email ${result.to} at ${result.sendAtLocal} (Karachi time) with the subject "${result.subject}". ` +
        `It goes out on its own, even while I'm napping, as long as the backend is running. Ask me to cancel it any time before then.`
      );
    }

    return result.sent
      ? `Sent. I emailed ${result.to} with the subject "${result.subject}".`
      : `I couldn't send it: ${result.error}`;
  }

  if (name === "scheduled_emails") {
    if (!result.ok) {
      return result.scheduled?.length
        ? `${result.error}\n\n` + result.scheduled.map((d) => `- ${d.to}: "${d.subject}" at ${d.sendAt}`).join("\n")
        : result.error;
    }

    if (result.cancelled) {
      return `Cancelled. The email to ${result.cancelled.to} ("${result.cancelled.subject}") will not be sent.`;
    }

    return result.scheduled.length
      ? "Scheduled emails (Karachi time):\n" + result.scheduled.map((d) => `- ${d.to}: "${d.subject}" at ${d.sendAt}`).join("\n")
      : "There are no scheduled emails.";
  }

  return null;
}

function assistant(content) {
  return { role: "assistant", content };
}

async function generateResponse(messages, world = {}, personId) {
    

  if (!personId) {
    throw new Error("personId is required to generate a resident response.");
  }

  const turnStartedAt = Date.now();
  const history = cleanHistory(messages);
  const lastUser = [...history].reverse().find((m) => m.role === "user");
  const lastText = lastUser?.content || "";

  if (CONFIRM_SEND.test(lastText) && lastText.length <= 40) {
    const pending = await EmailDraft.exists({ person: personId, status: "draft" });

    if (pending) {
      console.log("[AI] Confirmation detected, sending the pending draft directly.");
      const result = await executeTool("send_email", {}, personId, { turnStartedAt });
      return { response: assistant(directReply("send_email", result)), context: {} };
    }
  }

    const quick = await quickEmailAction(lastText, personId);

  if (quick) {
    console.log("[AI] Handled an email edit without the model.");
    return { response: assistant(quick), context: {} };
  }

  const today = karachiToday();

  world = {
    ...world,
    emailReminders: emailEnabled(),
    todayKarachi: `${today.weekday}, ${today.date}`
  };

  const toolWorld = { ...world, turnStartedAt };

  const context = await getResidentContext(personId);

  try {
    context.reminders = await getPendingReminders(personId);
  } catch (error) {
    console.error("[REMINDER CONTEXT ERROR]", error.message);
  }

    if (context.person.role === "owner") {
    try {
      context.projects = await getProjectSummaries(personId);
    } catch (error) {
      console.error("[PROJECT CONTEXT ERROR]", error.message);
    }
  }

  const conversation = [
    { role: "system", content: buildPersonalityPrompt(world, context) },
    ...history
  ];

  let firstTool = null;
  if (EMAIL_INTENT.test(lastText) || await mentionsContact(personId, lastText)) firstTool = "draft_email";
  else if (JOURNAL_INTENT.test(lastText)) firstTool = "get_work_journal";
  else if (REMINDER_INTENT.test(lastText)) firstTool = "create_reminder";

  for (let round = 0; round < 3; round++) {
    let choice = "auto";
    let list = tools;

    if (firstTool) {
      choice = round === 0 ? forceTool(firstTool) : "none";
      list = pick(firstTool);

      if (round === 0) console.log(`[AI] Intent detected, requiring ${firstTool}.`);
    }

    const completion = await createWithRecovery(conversation, choice, list);

    if (!completion) {
      return {
        response: assistant("I couldn't do that just now. Please try again in a moment."),
        context
      };
    }

    const assistantMessage = completion.choices[0]?.message;

    if (!assistantMessage) {
      throw new Error("The AI returned an empty response.");
    }

    const toolCalls = assistantMessage.tool_calls || [];

    if (!toolCalls.length) {
      return { response: assistantMessage, context };
    }

    conversation.push(assistantMessage);

    for (const toolCall of toolCalls) {
      const functionName = toolCall.function.name;

      let args = {};

      try {
        args = JSON.parse(toolCall.function.arguments || "{}");
      } catch {
        args = {};
      }

      console.log(`[AI] Tool: ${functionName}`, JSON.stringify(args).slice(0, 300));

      let result;

      try {
        result = await executeTool(functionName, args, personId, toolWorld);
      } catch (error) {
        console.error(`[TOOL ERROR] ${functionName}:`, error.message);
        result = { error: "This tool could not complete the request." };
      }

            const direct = directReply(functionName, result, lastText);

      if (direct) {
        return { response: assistant(direct), context };
      }

      conversation.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result)
      });
    }
  }

  const completion = await callModel(conversation, "none", []);
  const response = completion.choices[0]?.message;

  if (!response) {
    throw new Error("The AI could not produce a final response.");
  }

  return { response, context };
}

async function quickEmailEligible(text, personId) {
  const action = classifyQuickEmail(text);
  if (!action || !emailEnabled()) return null;

  const person = await Person.findById(personId).select("role").lean();
  if (!person || person.role !== "owner") return null;

  const hasDraft = Boolean(await EmailDraft.exists({ person: personId, status: "draft" }));

  if (action.type === "time" && !hasDraft) return null;

  if (action.type === "cancel" && !hasDraft) {
    const hasScheduled = Boolean(await EmailDraft.exists({ person: personId, status: "scheduled" }));
    if (!hasScheduled) return null;
  }

  return { action, hasDraft };
}

async function quickEmailAction(text, personId) {
  const eligible = await quickEmailEligible(text, personId);
  if (!eligible) return null;

  const { action, hasDraft } = eligible;

  if (action.type === "cancel") {
    if (hasDraft) {
      await EmailDraft.updateMany({ person: personId, status: "draft" }, { $set: { status: "replaced" } });
      return "Okay, I dropped that draft. Nothing was sent.";
    }

    const result = await executeTool("scheduled_emails", { action: "cancel" }, personId, {});
    return directReply("scheduled_emails", result);
  }

  const when = action.when;

  if (when.getTime() < Date.now() + 60 * 1000) {
    return "That time has already passed or is less than a minute away. Tell me a later time.";
  }

  if (when.getTime() > Date.now() + 30 * 24 * 60 * 60 * 1000) {
    return "Emails can only be scheduled up to 30 days ahead.";
  }

  const draft = await EmailDraft.findOne({ person: personId, status: "draft" }).sort({ createdAt: -1 });
  draft.sendAt = when;
  await draft.save();

  return directReply("draft_email", {
    ok: true,
    to: draft.to,
    subject: draft.subject,
    body: draft.body,
    sendAtLocal: formatKarachi(when)
  });
}

async function canAnswerWithoutModel(text, personId) {
  if (CONFIRM_SEND.test(text) && text.length <= 40) {
    if (await EmailDraft.exists({ person: personId, status: "draft" })) return true;
  }

  return Boolean(await quickEmailEligible(text, personId));
}
module.exports = { generateResponse, canAnswerWithoutModel };