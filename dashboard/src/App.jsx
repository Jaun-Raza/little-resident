import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { usePolling } from "./usePolling";
import Scene from "./Scene";
import Chat from "./Chat";
import Sparkline from "./Sparkline";
import "./App.css";
import Memories from "./Memories";
import Feed from "./Feed";
import Guests from "./Guests";
import GuestApp from "./GuestApp";
import Reminders from "./Reminders";
import Journal from "./Journal";
import Contacts from "./Contacts.jsx";
import { speak } from "./voice";
import { Hand, Moon, PartyPopper, Brain } from "lucide-react";

const STATE_LABELS = {
  WANDERING: "Wandering",
  OBSERVING: "Observing",
  RESTING: "Resting",
  SOCIALIZING: "Socializing",
  WINDING_DOWN: "Winding down",
  SLEEPING: "Sleeping",
  OFFLINE: "Offline",
  UNKNOWN: "Unknown"
};

const EVENT_LABELS = {
  FIRST_CONTACT: "First contact",
  STATE_CHANGED: "State changed",
  WENT_OFFLINE: "Went offline",
  CAME_ONLINE: "Came online",
  REBOOTED: "Rebooted",
  COMMAND_DELIVERED: "Command delivered"
};

const REAL_MOVES = [
  { name: "greet", command: "GREET", label: "Greet", Icon: Hand }
];

const PREVIEW_MOVES = [
  { name: "yawn", label: "Yawn", Icon: Moon },
  { name: "cheer", label: "Cheer", Icon: PartyPopper },
  { name: "think", label: "Think", Icon: Brain }
];

function formatTime(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "medium"
  });
}

function formatUptime(seconds) {
  if (seconds == null) return "-";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

function signalBars(rssi) {
  if (rssi == null) return 0;
  if (rssi > -55) return 4;
  if (rssi > -65) return 3;
  if (rssi > -75) return 2;
  return 1;
}

function average(values) {
  if (!values.length) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

function LoginForm({ onLogin }) {
  const [value, setValue] = useState("");

  return (
    <div className="card login">
      <h1>ECHO</h1>
      <p className="muted">Enter your owner key to enter her house.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) onLogin(value.trim());
        }}
      >
        <input
          type="password"
          placeholder="Owner key"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
        <button type="submit">Enter</button>
      </form>
    </div>
  );
}

function Clock() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const time = now.toLocaleTimeString("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit"
  });

    return <span className="clock">{time} PKT</span>;
}

function Stat({ label, value, children }) {
  return (
    <div className="stat">
      <span>{label}</span>
      <strong>{children || value}</strong>
    </div>
  );
}

function Vital({ label, value, color, stale }) {
  const known = typeof value === "number";

  return (
    <div className={`vital ${stale ? "stale" : ""}`}>
      <span>{label}</span>
      <div className="meter-bar">
        <i style={{ width: `${known ? value : 0}%`, background: color }} />
      </div>
      <b>{known ? value : "-"}</b>
    </div>
  );
}

function Moves({ ownerKey, onEmote }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function real(move) {
    onEmote(move.name);
    setBusy(true);
    setMessage("");

    try {
      await api("/api/device/commands", ownerKey, {
        method: "POST",
        body: { type: move.command }
      });
      setMessage(`${move.label} sent`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
      setTimeout(() => setMessage(""), 4000);
    }
  }

  return (
        <div className="moves-bar">
      {REAL_MOVES.map((m) => (
        <button key={m.name} className="icon-btn" title={`${m.label} (sent to her body)`} aria-label={m.label} disabled={busy} onClick={() => real(m)}>
          <m.Icon size={16} strokeWidth={1.8} />
        </button>
      ))}
      <span className="moves-divider" />
      {PREVIEW_MOVES.map((m) => (
        <button key={m.name} className="icon-btn" title={`${m.label} (preview only)`} aria-label={m.label} onClick={() => onEmote(m.name)}>
          <m.Icon size={16} strokeWidth={1.8} />
        </button>
      ))}
      {message && <span className="moves-note">{message}</span>}
    </div>
  );
}

function Timeline({ ownerKey }) {
  const { data, error } = usePolling(
    () => api("/api/device/events?limit=30", ownerKey),
    15000
  );
  const events = data?.events || [];

  return (
    <div className="card">
      <h2>Event log</h2>
      {error && !data && <p className="muted">{error.message}</p>}
      {data && events.length === 0 && <p className="muted">No events yet.</p>}
      <ul className="timeline">
        {events.map((e) => (
          <li key={e._id}>
            <span className="time">{formatTime(e.at)}</span>
            <strong>{EVENT_LABELS[e.type] || e.type}</strong>
            {e.type === "STATE_CHANGED" && (
              <span className="muted">
                {" "}{STATE_LABELS[e.fromState] || e.fromState} to{" "}
                {STATE_LABELS[e.toState] || e.toState}
              </span>
            )}
            {e.type === "COMMAND_DELIVERED" && <span className="muted"> {e.details}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const DOCK_TABS = [
  { id: "reminders", label: "Reminders" },
  { id: "contacts", label: "Contacts" },
  { id: "memories", label: "Memories" },
  { id: "activity", label: "Activity" },
  { id: "guests", label: "Guests" },
  { id: "stats", label: "Stats" }
];

function Dock({ panels }) {
  const [tab, setTab] = useState("reminders");

  return (
    <section className="dock">
      <div className="tabs" role="tablist">
        {DOCK_TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            className={`tab ${tab === t.id ? "on" : ""}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="dock-body">
        {DOCK_TABS.map((t) => (
          <div key={t.id} role="tabpanel" hidden={tab !== t.id}>
            {panels[t.id]}
          </div>
        ))}
      </div>
    </section>
  );
}

function intentOf(text) {
  const t = String(text || "").toLowerCase();
  if (/\b(e-?mail|mail|inbox)\b/.test(t)) return "email";
  if (/\b(remind|reminder|alarm|schedule)\b/.test(t)) return "reminder";
  if (/\b(contact|contacts|phone number|address book)\b/.test(t)) return "contact";
  return null;
}

function Game({ ownerKey, onLogout }) {
  const [thinking, setThinking] = useState(false);
  const [speech, setSpeech] = useState("");
  const [emote, setEmote] = useState(null);
  const [pingHist, setPingHist] = useState([]);
  const [replyHist, setReplyHist] = useState([]);
  const speechTimer = useRef(null);
  const [task, setTask] = useState(null);
  const taskTimer = useRef(null);
  const lastIntent = useRef(null);

  function startTask(kind, ms) {
    clearTimeout(taskTimer.current);
    setTask((t) => (t && t.kind === kind ? t : { kind, id: Date.now() }));
    taskTimer.current = setTimeout(() => setTask(null), ms);
  }

  function handleSend(text) {
    const kind = intentOf(text);
    lastIntent.current = kind;
    if (kind) startTask(kind, 40000);
  }

  function handleThinking(value) {
    setThinking(value);
    if (!value && lastIntent.current) {
      startTask(lastIntent.current, 7000);
      lastIntent.current = null;
    }
  }

  const { data, error } = usePolling(async () => {
    const started = performance.now();
    const result = await api("/api/device/status", ownerKey);
       return { status: result.status, brain: result.brain, latency: Math.round(performance.now() - started) };
  }, 5000);

  useEffect(() => {
    if (error?.status === 401) onLogout();
  }, [error]);

  useEffect(() => {
    if (data) setPingHist((h) => [...h.slice(-29), data.latency]);
  }, [data]);

  const { data: activity, error: activityError } = usePolling(
    () => api("/api/activity?limit=40", ownerKey),
    5000
  );
  const seenIds = useRef(null);
    const greeted = useRef(new Set());
  const lastReact = useRef(0);

  useEffect(() => {
    if (!activity) return;

    const items = activity.items || [];

    if (seenIds.current && Date.now() - lastReact.current > 4000) {
      const added = items.filter((i) => !seenIds.current.has(i.id));
      const away = mood === "OFFLINE" || mood === "UNKNOWN";
      const guestMsg = added.find((i) => i.guestName);
      const delivered = added.find(
        (i) => i.kind === "body" && i.type === "COMMAND_DELIVERED"
      );
      const memory = added.find((i) => i.kind === "memory");

            const commandMoves = { GREET: "greet", WAKE: "wake" };

      if (guestMsg && !away && mood !== "SLEEPING" && !greeted.current.has(guestMsg.guestName)) {
        greeted.current.add(guestMsg.guestName);
        play("greet", `Hello, ${guestMsg.guestName}!`);
        lastReact.current = Date.now();
      } else if (delivered && !away && commandMoves[delivered.detail]) {
        play(commandMoves[delivered.detail]);
        lastReact.current = Date.now();
      } else if (memory && !away && mood !== "SLEEPING") {
        const text = memory.detail
          ? `Remembered: ${memory.detail.slice(0, 60)}`
          : undefined;
        play("memory", text);
        lastReact.current = Date.now();
      }
    }

    seenIds.current = new Set(items.map((i) => i.id));
  }, [activity]);

  const status = data?.status;
  let mood = "UNKNOWN";
  if (status?.known) mood = status.online ? status.state : "OFFLINE";

  function play(name, text) {
    setEmote({ name, text, id: Date.now() });
  }

  function handleReply(text, ms) {
    setReplyHist((h) => [...h.slice(-29), ms]);
    setSpeech(text);
    clearTimeout(speechTimer.current);
    speechTimer.current = setTimeout(() => setSpeech(""), 15000);

    const intent = lastIntent.current;
    lastIntent.current = null;

    if (intent) startTask(intent, 7000);
    else if (/(sent|emailed|drafted)/i.test(text) && /e-?mail|mail/i.test(text)) startTask("email", 7000);
      const commandMoves = { GREET: "greet", WAKE: "wake" };
  }

    function handleDue(item) {
    const message = `Reminder: ${item.text}`;

    setSpeech(message);
    clearTimeout(speechTimer.current);
    speechTimer.current = setTimeout(() => setSpeech(""), 20000);
    play("greet", message);
    startTask("alarm", 10000);

    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification("ECHO reminder", { body: item.text });
    }

    speak(message);
  }

  const bars = signalBars(status?.wifiRssi);
  const lastReply = replyHist[replyHist.length - 1];

      return (
    <div className="layout">
      <header className="hud">
        <h1>ECHO</h1>
        <span className={`pill ${mood.toLowerCase()}`}>{STATE_LABELS[mood]}</span>
        {data?.brain?.asleep && <span className="pill sleeping">token nap</span>}
        <Clock />
        <div className="spacer" />
        <button className="link" onClick={onLogout}>Lock</button>
      </header>

      <div className="grid">
        <div className="col left">
          <Journal ownerKey={ownerKey} />
          <Timeline ownerKey={ownerKey} />
        </div>

        <div className="col center">
          <div className="stage">
            <Moves ownerKey={ownerKey} onEmote={play} />
            <Scene
              mood={mood}
              thinking={thinking}
              speech={speech}
              emote={emote}
              energy={status?.online ? status.energy : null}
              task={task}
              curiosity={status?.online ? status.curiosity : null}
            />
          </div>

          <Dock
            panels={{
              reminders: <Reminders ownerKey={ownerKey} onDue={handleDue} onTask={startTask} />,
              contacts: <Contacts ownerKey={ownerKey} onTask={startTask} />,
              memories: <Memories ownerKey={ownerKey} />,
              activity: <Feed data={activity} error={activityError} />,
              guests: <Guests ownerKey={ownerKey} />,
              stats: (
                <div className="card">
                  <h2>Benchmark</h2>
                  <div className="vitals">
                    <Vital label="Energy" value={status?.energy} color="#B7791F" stale={!status?.online} />
                    <Vital label="Curiosity" value={status?.curiosity} color="#0E7C6B" stale={!status?.online} />
                  </div>
                  <div className="stat wide">
                    <span>API ping · avg {average(pingHist) ?? "-"} ms</span>
                    <strong>{data ? `${data.latency} ms` : "-"}</strong>
                    <Sparkline values={pingHist} color="#0E7C6B" />
                  </div>

                  <div className="stat wide">
                    <span>Reply time · avg {average(replyHist) ? `${(average(replyHist) / 1000).toFixed(1)} s` : "-"}</span>
                    <strong>{lastReply ? `${(lastReply / 1000).toFixed(1)} s` : "-"}</strong>
                    <Sparkline values={replyHist} color="#B7791F" />
                  </div>

                  <div className="stats">
                    <Stat label="Uptime" value={formatUptime(status?.uptimeSeconds)} />
                    <Stat label="Boots" value={status?.bootCount ?? "-"} />
                    <Stat label="Last beat" value={status?.known ? `${status.secondsSinceLastSeen}s ago` : "-"} />
                    <Stat label="Firmware" value={status?.firmwareVersion ?? "-"} />
                    <Stat label="Wi-Fi">
                      <span className="bars">
                        {[1, 2, 3, 4].map((n) => (
                          <i key={n} className={n <= bars ? "on" : ""} style={{ height: 4 + n * 4 }} />
                        ))}
                      </span>
                      {status?.wifiRssi != null && <small> {status.wifiRssi} dBm</small>}
                    </Stat>
                    <Stat label="Body" value={status?.known ? (status.online ? "Online" : "Offline") : "-"} />
                  </div>
                </div>
              )
            }}
          />
        </div>

        <div className="col right">
          <Chat
            ownerKey={ownerKey}
            onThinking={handleThinking}
            onSend={handleSend}
            onReply={handleReply}
            offline={mood === "OFFLINE" || mood === "UNKNOWN"}
            brain={data?.brain}
          />
        </div>
      </div>
    </div>
  );
}

function OwnerApp() {
  const [ownerKey, setOwnerKey] = useState(() => sessionStorage.getItem("ownerKey") || "");

  function login(key) {
    sessionStorage.setItem("ownerKey", key);
    setOwnerKey(key);
  }

  function logout() {
    sessionStorage.removeItem("ownerKey");
    setOwnerKey("");
  }

  if (!ownerKey) return <LoginForm onLogin={login} />;
  return <Game ownerKey={ownerKey} onLogout={logout} />;
}

function readInvite() {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get("guest");

  if (fromUrl) {
    localStorage.setItem("guestToken", fromUrl);
    window.history.replaceState({}, "", window.location.pathname);
  }

  return localStorage.getItem("guestToken") || "";
}

export default function App() {
  const [guestToken, setGuestToken] = useState(readInvite);

  if (guestToken) {
    return (
      <GuestApp
        token={guestToken}
        onLeave={() => {
          localStorage.removeItem("guestToken");
          setGuestToken("");
        }}
      />
    );
  }

  return <OwnerApp />;
}