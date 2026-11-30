const Project = require("../models/Project");

async function findProject(personId, name) {
  const escaped = String(name || "")
    .trim()
    .slice(0, 80)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  if (!escaped) return null;

  return Project.findOne({
    person: personId,
    status: "active",
    name: { $regex: `^${escaped}$`, $options: "i" }
  });
}

async function getProjectSummaries(personId) {
  const projects = await Project.find({ person: personId, status: "active" })
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean();

  return projects.map((p) => {
    const goal = p.goal ? `: ${p.goal.slice(0, 100)}` : "";
    const last = (p.decisions || [])
      .slice(-3)
      .map((d) => d.text.slice(0, 80))
      .join("; ");

    return `${p.name} [${p.stage}]${goal}${last ? ` | decisions: ${last}` : ""}`;
  });
}

module.exports = { findProject, getProjectSummaries };