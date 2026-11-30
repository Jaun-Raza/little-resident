import { useEffect, useRef, useState } from "react";
import Echo from "./Echo";
import World, { Front, ROOMS, roomOf } from "./World";
import "./House.css";

const SPEED = 150;
const HALL_Y = 320;

const DESK = { x: 400, y: 240, work: "type" };
const BOARD = { x: 620, y: 246, work: "pin" };
const BELL = { x: 620, y: 246, work: "ring" };
const BOOK = { x: 880, y: 246, work: "browse" };

const SPOTS = {
  sleep: { x: 90, y: 218 },
  winddown: { x: 200, y: 250 },
  rest: { x: 135, y: 505 },
  social: { x: 300, y: 475 },
  observe: { x: 522, y: 252 },
  dock: { x: 90, y: 338 },
  wander: [
    { x: 780, y: 480 }, { x: 600, y: 450 }, { x: 930, y: 520 },
    { x: 680, y: 610 }, { x: 850, y: 610 }, { x: 380, y: 430 },
    { x: 150, y: 250 }, DESK, BOARD, BOOK, DESK, BOARD, BOOK
  ]
};

const TASKS = { email: DESK, reminder: BOARD, alarm: BELL, contact: BOOK };

const ACTIVITY = { type: "email", pin: "pin", ring: "ring", browse: "contact" };
const WORKING = ["type", "pin", "ring", "browse"];

const PHRASES = {
  WANDERING: ["🌿", "Exploring around..."],
  OBSERVING: ["👀", "Watching quietly..."],
  RESTING: ["☕", "Taking a break..."],
  SOCIALIZING: ["😊", "Happy to see you!"],
  WINDING_DOWN: ["🥱", "Getting sleepy..."],
  SLEEPING: ["💤", "Zzz..."],
  OFFLINE: ["⚠️", "I can't feel my body..."],
  UNKNOWN: ["❔", "Waiting for my body..."]
};

const WORK_PHRASES = {
  type: ["✉️", "Typing an email..."],
  pin: ["📝", "Setting a reminder..."],
  ring: ["⏰", "Reminder time!"],
  browse: ["📇", "Checking contacts..."]
};

const EMOTES = {
  greet: ["👋", "Hello there!"],
  blink: ["💡", "Blink blink!"],
  wake: ["☀️", "Good morning!"],
  yawn: ["🥱", "*yaaawn*"],
  cheer: ["🎉", "Yay!"],
  think: ["🤔", "Hmm..."],
  memory: ["🧠", "Saved that to memory!"]
};

const BASE = {
  SLEEPING: "sleep",
  WINDING_DOWN: "yawn",
  RESTING: "sit",
  SOCIALIZING: "cheer",
  OBSERVING: "look",
  WANDERING: "idle",
  OFFLINE: "offline",
  UNKNOWN: "offline"
};

const GLOW = { SLEEPING: "#a78bfa", OFFLINE: "#b8bcc8", UNKNOWN: "#b8bcc8" };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function Typed({ text }) {
  const [n, setN] = useState(0);

  useEffect(() => {
    setN(0);
    const id = setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          clearInterval(id);
          return v;
        }
        return v + 1;
      });
    }, 22);
    return () => clearInterval(id);
  }, [text]);

  return <>{text.slice(0, n)}</>;
}

function karachiHour() {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Karachi"
    }).format(new Date())
  );
}

export default function Scene({ mood, thinking, speech, emote, energy, curiosity, task }) {
  const [pos, setPos] = useState({ x: SPOTS.dock.x, y: SPOTS.dock.y, dur: 0 });
  const [facing, setFacing] = useState(1);
  const [walking, setWalking] = useState(false);
  const [override, setOverride] = useState(null);
  const [stay, setStay] = useState(null);
  const at = useRef({ x: SPOTS.dock.x, y: SPOTS.dock.y });
  const energyRef = useRef(energy);
  energyRef.current = energy;
  const run = useRef(0);

  async function travel(spot, id) {
    const a = ROOMS[roomOf(at.current.x, at.current.y)];
    const b = ROOMS[roomOf(spot.x, spot.y)];
    const path = [];

    setStay(null);

    if (a !== b) {
      if (a) path.push({ x: a.doorX, y: a.inY }, { x: a.doorX, y: HALL_Y });
      if (b) path.push({ x: b.doorX, y: HALL_Y }, { x: b.doorX, y: b.inY });
    }

    path.push({ x: spot.x, y: spot.y });
    setWalking(true);

    for (const p of path) {
      if (run.current !== id) return;

      const dist = Math.hypot(p.x - at.current.x, p.y - at.current.y);
      if (dist < 3) continue;

      const speed = energyRef.current != null && energyRef.current < 30 ? 90 : SPEED;
      const dur = Math.max(350, (dist / speed) * 1000);

      if (Math.abs(p.x - at.current.x) > 2) {
        setFacing(p.x > at.current.x ? 1 : -1);
      }

      at.current = { x: p.x, y: p.y };
      setPos({ x: p.x, y: p.y, dur });
      await sleep(dur);
    }

    if (run.current === id) {
      setWalking(false);
      setStay(spot.work || null);
    }
  }

  const taskKind = task?.kind;
  const taskId = task?.id;

  useEffect(() => {
    const go = (spot) => {
      const id = ++run.current;
      travel(spot, id);
    };

    const away = mood === "SLEEPING" || mood === "OFFLINE" || mood === "UNKNOWN";

    if (taskKind && !away && TASKS[taskKind]) {
      go(TASKS[taskKind]);
      return;
    }

    if (mood === "WANDERING") {
      const pickWander = () => {
        const options = SPOTS.wander.filter(
          (s) => Math.hypot(s.x - at.current.x, s.y - at.current.y) > 60
        );
        go(options[Math.floor(Math.random() * options.length)]);
      };

      pickWander();
      const timer = setInterval(pickWander, 11000);
      return () => clearInterval(timer);
    }

    const target = {
      SLEEPING: SPOTS.sleep,
      WINDING_DOWN: SPOTS.winddown,
      RESTING: SPOTS.rest,
      SOCIALIZING: SPOTS.social,
      OBSERVING: SPOTS.observe,
      OFFLINE: SPOTS.dock,
      UNKNOWN: SPOTS.dock
    }[mood];

    if (target) go(target);
  }, [mood, taskKind, taskId]);

  useEffect(() => {
    if (!emote) return;
    setOverride(emote.name);
    const timer = setTimeout(() => setOverride(null), 3400);
    return () => clearTimeout(timer);
  }, [emote]);

  const asleep = mood === "SLEEPING";
  const gray = mood === "OFFLINE" || mood === "UNKNOWN";
  const working = !walking && !asleep && !gray ? stay : null;

  let action = walking ? "walk" : BASE[mood] || "idle";
  if (speech && !walking && mood !== "SLEEPING") action = "talk";
  if (thinking && mood !== "SLEEPING") action = "think";
  if (working) action = working;
  if (override) action = override;

  let emoji;
  let body;

  if (thinking && !working) {
    emoji = "💭";
    body = <span className="dots"><i /><i /><i /></span>;
  } else if (override && EMOTES[override]) {
    [emoji, body] = EMOTES[override];
    if (emote?.text && emote.name === override) body = emote.text;
  } else if (speech) {
    emoji = "💬";
    body = <Typed text={speech.length > 130 ? `${speech.slice(0, 130)}...` : speech} />;
  } else if (working) {
    [emoji, body] = WORK_PHRASES[working];
  } else {
    [emoji, body] = PHRASES[mood] || PHRASES.UNKNOWN;

    if (mood === "WANDERING" || mood === "OBSERVING") {
      if (energy != null && energy <= 30) {
        emoji = "😴";
        body = "So tired...";
      } else if (curiosity != null && curiosity >= 85) {
        emoji = "✨";
        body = "Everything is so interesting!";
      }
    }
  }

  const hour = karachiHour();
  const night = hour >= 19 || hour < 6;
  const room = roomOf(pos.x, pos.y);
  const roomLabel = ROOMS[room]?.label || "Hallway";
  const face = action === "sleep" || WORKING.includes(action) ? 1 : facing;
  const bx = pos.x < 150 ? -25 : pos.x > 850 ? -75 : -50;
  const activity = working && !override ? ACTIVITY[working] : null;

  return (
    <div className="scene">
      <World night={night} lampOn={asleep} active={room} activity={activity} />

      <div className="chip">📍 {roomLabel}</div>

      <div
        className={`echo-wrap ${gray ? "gray" : ""}`}
        style={{
          left: `${pos.x / 10}%`,
          top: `${pos.y / 6.4}%`,
          transitionDuration: `${pos.dur}ms`
        }}
      >
        <div className="cloud" style={{ transform: `translateX(${bx}%)`, "--tail": `${-bx}%` }}>
          <div className="cloud-in">
            <b>ECHO:</b> {emoji} {body}
          </div>
        </div>

        {(action === "greet" || action === "cheer") && (
          <div className="fx hearts"><i>❤</i><i>❤</i><i>❤</i></div>
        )}
        {action === "blink" && <div className="fx ring" />}
        {action === "wake" && <div className="fx rays">☀️</div>}
        {action === "sleep" && <div className="fx zzz"><b>z</b><b>z</b><b>Z</b></div>}
        {action === "think" && <div className="fx qmark">?</div>}
        {action === "offline" && <div className="fx warn">⚠</div>}
        {action === "memory" && <div className="fx sparkle">✨</div>}
        {action === "type" && <div className="fx work"><i>✉</i><i>⌨</i><i>✉</i></div>}
        {action === "pin" && <div className="fx work"><i>📌</i><i>📝</i><i>📌</i></div>}
        {action === "ring" && <div className="fx work"><i>🔔</i><i>⏰</i><i>🔔</i></div>}
        {action === "browse" && <div className="fx work"><i>📇</i><i>👤</i><i>📞</i></div>}

        <div className="flip" style={{ transform: `scaleX(${face})` }}>
          <Echo action={action} glow={GLOW[mood] || "#3ecf8e"} />
        </div>
      </div>

      <Front activity={activity} />
    </div>
  );
}