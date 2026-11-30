const SKIP_ASSISTANT = /^(?:here's the draft|sent\. i emailed|i couldn't (?:send|prepare))/i;
const SKIP_USER = /\bremind me\b|\be-?mail\b|\bsend (?:a )?mai?l\b|^\s*(?:yes|yep|ok|okay|sure|send(?: it)?|go ahead)\b/i;

function filterForExtraction(rows) {
  return rows
    .filter((m) =>
      m.sender === "resident"
        ? !SKIP_ASSISTANT.test(m.content)
        : !SKIP_USER.test(m.content)
    )
    .map((m) => ({
      role: m.sender === "user" ? "user" : "assistant",
      content: m.content
    }));
}

module.exports = { filterForExtraction };