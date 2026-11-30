import { useState } from "react";
import { api } from "./api";
import { usePolling } from "./usePolling";

import { Bell, Mail, Cpu, Brain, MessageSquare, Settings } from "lucide-react";

const ICONS = { reminder: Bell, email: Mail, device: Cpu, memory: Brain, ai: MessageSquare, system: Settings };

function CategoryIcon({ name }) {
  const Icon = ICONS[name] || Settings;
  return <Icon size={15} strokeWidth={1.8} />;
}
function stamp(value) {
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "short",
    timeStyle: "short"
  });
}

export default function Journal({ ownerKey }) {
  const [hours, setHours] = useState(24);
  const [category, setCategory] = useState("all");
  const [failedOnly, setFailedOnly] = useState(false);

  const { data, error } = usePolling(() => {
    const params = new URLSearchParams({ hours: String(hours), limit: "60" });
    if (category !== "all") params.set("category", category);
    if (failedOnly) params.set("status", "failed");
    return api(`/api/journal?${params.toString()}`, ownerKey);
  }, 15000);

  const entries = data?.entries || [];
  const s = data?.summary;

  return (
    <div className="card">
      <div className="chat-head">
        <h2>Work journal</h2>
        <select className="pick slim" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
          <option value={6}>6 hours</option>
          <option value={24}>24 hours</option>
          <option value={168}>7 days</option>
        </select>
      </div>

      {s && (
        <p className="muted">
          {s.total} entries · {s.completed} done · {s.failed} failed · {s.started} running
        </p>
      )}

      <div className="chips">
        {["all", "reminder", "email", "device", "memory", "ai"].map((c) => (
          <button key={c} className={`chipbtn ${category === c ? "on" : ""}`} onClick={() => setCategory(c)}>
            {c}
          </button>
        ))}
        <button className={`chipbtn ${failedOnly ? "on" : ""}`} onClick={() => setFailedOnly((v) => !v)}>
          failed only
        </button>
      </div>

      {error && !data && <p className="error">{error.message}</p>}
      {data && entries.length === 0 && <p className="muted">Nothing recorded in this window.</p>}

      <ul className="feed">
        {entries.map((e) => (
          <li key={e._id} className={`jr ${e.status}`}>
            <span className="ficon"><CategoryIcon name={e.category} /></span>
            <div>
              <div className="ftop">
                <strong>{e.title}</strong>
                <span className="muted">{stamp(e.at)}</span>
              </div>
              {e.detail && <p>{e.detail}</p>}
              {e.status !== "completed" && <small className="jstatus">{e.status}</small>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}