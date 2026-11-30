import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { usePolling } from "./usePolling";

import { Cpu, User, MessageSquare, Brain } from "lucide-react";

const ICONS = { body: Cpu, user: User, resident: MessageSquare, memory: Brain };

function KindIcon({ name }) {
  const Icon = ICONS[name] || MessageSquare;
  return <Icon size={15} strokeWidth={1.8} />;
}

function ago(value) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value)) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export default function Feed({ data, error }) {
  const [filter, setFilter] = useState("all");
  const [fresh, setFresh] = useState(new Set());
  const seen = useRef(null);

  const items = data?.items || [];

  useEffect(() => {
    if (!data) return;

    const ids = new Set(items.map((i) => i.id));

    if (seen.current) {
      const added = new Set([...ids].filter((id) => !seen.current.has(id)));
      if (added.size) {
        setFresh(added);
        setTimeout(() => setFresh(new Set()), 2500);
      }
    }

    seen.current = ids;
  }, [data]);

  const shown = items.filter((i) => filter === "all" || i.kind === filter);

  return (
    <div className="card">
      <div className="chat-head">
        <h2>Activity feed</h2>
        <span className="live"><i /> live</span>
      </div>

      <div className="chips">
        {[
          ["all", "All"],
          ["body", "Body"],
          ["user", "You"],
          ["resident", "ECHO"],
          ["memory", "Memory"]
        ].map(([key, label]) => (
          <button
            key={key}
            className={`chipbtn ${filter === key ? "on" : ""}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && !data && <p className="error">{error.message}</p>}
      {data && shown.length === 0 && <p className="muted">Nothing here yet.</p>}

      <ul className="feed">
        {shown.map((item) => (
          <li key={item.id} className={`${item.kind} ${fresh.has(item.id) ? "new" : ""}`}>
            <span className="ficon"><KindIcon name={item.kind} /></span>
            <div>
              <div className="ftop">
                <strong>{item.title}</strong>
                <span className="muted">{ago(item.at)}</span>
              </div>
              {item.detail && <p>{item.detail}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}