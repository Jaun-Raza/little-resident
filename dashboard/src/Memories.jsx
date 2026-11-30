import { useEffect, useState } from "react";
import { api } from "./api";

function asList(data, keys) {
  if (Array.isArray(data)) return data;
  for (const key of keys) {
    if (Array.isArray(data?.[key])) return data[key];
  }
  return [];
}

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium"
  });
}

function Meter({ label, value, max, color }) {
  const pct = Math.max(0, Math.min(100, Math.round(((Number(value) || 0) / max) * 100)));

  return (
    <div className="meter" title={`${label}: ${pct}%`}>
      <span>{label}</span>
      <div className="meter-bar"><i style={{ width: `${pct}%`, background: color }} /></div>
    </div>
  );
}

export default function Memories({ ownerKey }) {
  const [people, setPeople] = useState([]);
  const [personId, setPersonId] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api("/api/people", ownerKey)
      .then((data) => {
        if (cancelled) return;
        const list = asList(data, ["people", "results"]);
        setPeople(list);

        const owner = list.find((p) => p.role === "owner") || list[0];
        if (owner) setPersonId((current) => current || owner._id);
      })
      .catch((err) => !cancelled && setNote(`Could not load people: ${err.message}`));

    return () => {
      cancelled = true;
    };
  }, [ownerKey]);

  useEffect(() => {
    if (!personId) return;

    let cancelled = false;
    setLoading(true);
    setNote("");

    const params = new URLSearchParams({ personId });
    let path = `/api/memories?${params.toString()}`;

    if (submitted) {
      params.set("q", submitted);
      path = `/api/search/memories?${params.toString()}`;
    }

    api(path, ownerKey)
      .then((data) => {
        if (cancelled) return;
        const list = asList(data, ["memories", "results"]);
        setMemories(list.map((item) => item.memory || item));
      })
      .catch((err) => {
        if (!cancelled) {
          setMemories([]);
          setNote(`Could not load memories: ${err.message}`);
        }
      })
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [personId, submitted, ownerKey, reload]);

  async function remove(memory) {
    if (!window.confirm(`Delete this memory?\n\n"${memory.content}"`)) return;

    try {
      await api(`/api/memories/${memory._id}`, ownerKey, { method: "DELETE" });
      setMemories((list) => list.filter((m) => m._id !== memory._id));
    } catch (err) {
      setNote(`Could not delete: ${err.message}`);
    }
  }

  const person = people.find((p) => p._id === personId);
  const types = ["all", ...new Set(memories.map((m) => m.type).filter(Boolean))];
  const shown = memories.filter((m) => typeFilter === "all" || m.type === typeFilter);

  return (
    <div className="card">
      <div className="chat-head">
        <h2>Memory explorer</h2>
        <button className="link" onClick={() => setReload((n) => n + 1)}>Refresh</button>
      </div>

      <select
        className="pick"
        value={personId}
        onChange={(e) => {
          setPersonId(e.target.value);
          setTypeFilter("all");
        }}
      >
        {people.map((p) => (
          <option key={p._id} value={p._id}>
            {p.displayName} ({p.role})
          </option>
        ))}
      </select>

      {person && (
        <div className="profile">
          <div className="avatar">{(person.displayName || "?")[0].toUpperCase()}</div>
          <div className="profile-info">
            <strong>{person.displayName}</strong>
            <span className={`role ${person.role}`}>{person.role}</span>
            <Meter label="Familiarity" value={person.familiarity} max={100} color="#0E7C6B" />
            <small className="muted">
              {person.interactionCount ?? 0} interactions · last seen {formatDate(person.lastSeenAt)}
            </small>
          </div>
        </div>
      )}

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          setSubmitted(query.trim());
        }}
      >
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search memories..."
        />
        <button type="submit">Find</button>
        {submitted && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setQuery("");
              setSubmitted("");
            }}
          >
            Clear
          </button>
        )}
      </form>

      {types.length > 2 && (
        <div className="chips">
          {types.map((t) => (
            <button
              key={t}
              className={`chipbtn ${typeFilter === t ? "on" : ""}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {note && <p className="error">{note}</p>}
      {loading && <p className="muted">Loading...</p>}
      {!loading && !note && shown.length === 0 && (
        <p className="muted">
          {submitted ? "No memories match that search." : "No memories recorded for this person yet."}
        </p>
      )}

      <ul className="memlist">
        {shown.map((m, i) => (
          <li key={m._id || i}>
            <div className="mem-top">
              <span className="tag">{m.type || "memory"}</span>
              <span className="muted">{formatDate(m.createdAt)}</span>
            </div>
            <p>{m.content}</p>
            <div className="mem-meters">
              {m.importance != null && <Meter label="Importance" value={m.importance} max={5} color="#0E7C6B" />}
              {m.confidence != null && <Meter label="Confidence" value={m.confidence} max={1} color="#B7791F" />}
            </div>
            {m._id && (
              <button className="link del" onClick={() => remove(m)}>Delete</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}