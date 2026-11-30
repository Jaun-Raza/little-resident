import { useEffect, useRef, useState } from "react";
import { guestApi } from "./api";
import Echo from "./Echo";

const MOODS = {
  SLEEPING: "Sleeping",
  WINDING_DOWN: "Getting sleepy",
  WANDERING: "Awake",
  OBSERVING: "Awake",
  RESTING: "Resting",
  SOCIALIZING: "Happy"
};

export default function GuestApp({ token, onLeave }) {
  const [me, setMe] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    async function loadAll() {
      try {
        const [info, history] = await Promise.all([
          guestApi("/api/guest/me", token),
          guestApi("/api/guest/messages", token)
        ]);
        if (cancelled) return;
        setMe(info);
        setMessages(history.messages || []);
      } catch (err) {
        if (!cancelled) setError(err.status === 401 ? "invalid" : err.message);
      }
    }

    loadAll();

    const timer = setInterval(() => {
      guestApi("/api/guest/me", token).then((info) => !cancelled && setMe(info)).catch(() => {});
    }, 15000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    setSending(true);
    setError("");
    setDraft("");

    try {
      const data = await guestApi("/api/guest/messages", token, {
        method: "POST",
        body: { content }
      });
      setMessages((list) => [...list, data.userMessage, data.residentMessage]);
    } catch (err) {
      setError(err.message);
      setDraft(content);
    } finally {
      setSending(false);
    }
  }

  if (error === "invalid") {
    return (
      <div className="card login">
        <h1>ECHO</h1>
        <p className="muted">This invite link is invalid, expired or was revoked. Ask the owner for a new one.</p>
        <button onClick={onLeave}>Close</button>
      </div>
    );
  }

  const state = me?.body;
  const label = !state ? "..." : !state.known || !state.online ? "Out of reach" : MOODS[state.state] || "Awake";
  const action = !state?.online ? "offline" : state.state === "SLEEPING" ? "sleep" : sending ? "think" : "idle";
  const offline = !state || !state.known || !state.online;
  return (
    <div className="layout guest">
      <header className="hud">
        <div className="guest-echo"><Echo action={action} glow="#3ecf8e" /></div>
        <div>
          <h1>ECHO</h1>
          <span className="muted">Hi {me?.name || "there"} · {label}</span>
        </div>
        <div className="spacer" />
        <button className="link" onClick={onLeave}>Leave</button>
      </header>

      <div className="card">
        <div className="chat-log tall">
          {messages.length === 0 && !sending && (
            <p className="muted">Say hello to ECHO.</p>
          )}
          {messages.map((m) => (
            <div key={m._id} className={`bubble ${m.sender}`}>{m.content}</div>
          ))}
          {sending && <div className="bubble resident typing">Thinking...</div>}
          <div ref={bottomRef} />
        </div>
        {offline && <p className="error">ECHO can't hear you right now. Her body is offline.</p>}
        {error && <p className="error">{error}</p>}

        <form className="chat-form" onSubmit={send}>
                    <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={offline ? "ECHO is out of reach..." : "Message ECHO"}
            maxLength={1000}
            disabled={sending || offline}
          />
          <button type="submit" disabled={sending || offline || !draft.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
}