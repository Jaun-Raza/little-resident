const JournalEntry = require("../models/JournalEntry");

const clip = (value, max) => String(value || "").slice(0, max);

async function record(category, title, { detail = "", status = "completed", durationMs = null } = {}) {
  try {
    await JournalEntry.create({
      category,
      title: clip(title, 150),
      detail: clip(detail, 500),
      status,
      durationMs
    });
  } catch (error) {
    console.error("[JOURNAL ERROR]", error.message);
  }
}

async function begin(category, title, detail = "") {
  try {
    const entry = await JournalEntry.create({
      category,
      title: clip(title, 150),
      detail: clip(detail, 500),
      status: "started"
    });
    return { id: entry._id, startedAt: Date.now() };
  } catch (error) {
    console.error("[JOURNAL ERROR]", error.message);
    return null;
  }
}

async function finish(handle, status, detail = "") {
  if (!handle) return;

  try {
    await JournalEntry.updateOne(
      { _id: handle.id },
      {
        $set: {
          status,
          detail: clip(detail, 500),
          durationMs: Date.now() - handle.startedAt
        }
      }
    );
  } catch (error) {
    console.error("[JOURNAL ERROR]", error.message);
  }
}

async function getJournal({ hours = 24, category, status, limit = 50 } = {}) {
  const span = Math.min(Math.max(Number(hours) || 24, 1), 720);
  const since = new Date(Date.now() - span * 60 * 60 * 1000);

  const filter = { at: { $gte: since } };
  if (category) filter.category = category;
  if (status) filter.status = status;

  const [entries, counts] = await Promise.all([
    JournalEntry.find(filter).sort({ at: -1 }).limit(Math.min(limit, 200)).lean(),
    JournalEntry.aggregate([
      { $match: { at: { $gte: since } } },
      { $group: { _id: { category: "$category", status: "$status" }, n: { $sum: 1 } } }
    ])
  ]);

  const summary = { total: 0, completed: 0, failed: 0, started: 0, byCategory: {} };

  for (const row of counts) {
    summary.total += row.n;
    summary[row._id.status] += row.n;
    summary.byCategory[row._id.category] = (summary.byCategory[row._id.category] || 0) + row.n;
  }

  return { hours: span, entries, summary };
}

module.exports = { record, begin, finish, getJournal };