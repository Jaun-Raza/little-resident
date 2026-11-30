import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { onSpeaking } from "./voice";
import { Mic, MicOff, ArrowUp } from "lucide-react";

function formatTime(value) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function ConversationPicker({ ownerKey, onPick }) {
  const [list, setList] = useState([]);
  const [manualId, setManualId] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let cancelled = false;

    api("/api/conversations", ownerKey)
      .then((data) => {
        if (cancelled) return;
        const items = Array.isArray(data) ? data : data?.conversations || [];
        setList(items);
      })
      .catch(() => {
        if (!cancelled) setNote("Could not load the conversation list.");
      });

    return () => {
      cancelled = true;
    };
  }, [ownerKey]);

  async function createNew() {
    setNote("");
    try {
      const data = await api("/api/conversations", ownerKey, {
        method: "POST",
        body: {}
      });
      const conversation = data?.conversation || data;
      if (conversation?._id) {
        onPick(conversation._id);
      } else {
        setNote("Created, but the response had no ID. Paste one below.");
      }
    } catch (error) {
      setNote(`Could not create: ${error.message}`);
    }
  }

  return (
    <div>
      {list.length > 0 && (
        <ul className="convo-list">
          {list.map((c) => (
            <li key={c._id}>
              <button className="link" onClick={() => onPick(c._id)}>
                {c.title || c._id}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="buttons">
        <button onClick={createNew}>New conversation</button>
      </div>

      <form
        className="manual"
        onSubmit={(e) => {
          e.preventDefault();
          if (manualId.trim()) onPick(manualId.trim());
        }}
      >
        <input
          placeholder="Or paste a conversation ID"
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
        />
        <button type="submit">Open</button>
      </form>

      {note && <p className="muted">{note}</p>}
    </div>
  );
}

const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
const WAKE = /\b(?:echo|eco|ecko)\b[\s,.:;!?-]*/i;
const ARM_MS = 8000;

export default function Chat({ ownerKey, onThinking, onReply, onSend, offline, brain }) {
  const [conversationId, setConversationId] = useState(
    () => localStorage.getItem("conversationId") || ""
  );
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);
  const [micOn, setMicOn] = useState(() => localStorage.getItem("micOn") !== "false");
  const [armed, setArmed] = useState(false);
  const armedUntil = useRef(0);
  const speakingRef = useRef(false);
  const sendRef = useRef(null);
  sendRef.current = sendText;
  const [waiting, setWaiting] = useState(false);

  function pick(id) {
    localStorage.setItem("conversationId", id);
    setConversationId(id);
  }

  function leave() {
    localStorage.removeItem("conversationId");
    setConversationId("");
    setMessages([]);
    setError("");
  }

  useEffect(() => {
    if (!conversationId) return;
    let cancelled = false;

    api(`/api/messages/${conversationId}`, ownerKey)
      .then((data) => {
        if (!cancelled) {
          const list = data.messages || [];
          setMessages(list);
          setWaiting(list.length > 0 && list[list.length - 1].sender === "user");
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          if (err.status === 404 || err.status === 400) leave();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [conversationId, ownerKey]);


  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    if (!waiting || !conversationId) return;

    const timer = setInterval(async () => {
      try {
        const data = await api(`/api/messages/${conversationId}`, ownerKey);
        const list = data.messages || [];
        setMessages(list);
        if (list[list.length - 1]?.sender === "resident") setWaiting(false);
      } catch {

      }
    }, 15000);

    return () => clearInterval(timer);
  }, [waiting, conversationId, ownerKey]);

  async function sendText(content) {
    if (!content || sending || offline) return;

    setSending(true);
    onSend?.(content);
    onThinking?.(true);
    setError("");
    setDraft("");
    const started = performance.now();

    try {
      const data = await api(`/api/messages/${conversationId}`, ownerKey, {
        method: "POST",
        body: { content }
      });

      if (data.queued) {
        setMessages((prev) => [...prev, data.userMessage]);
        setWaiting(true);
        return;
      }

      setMessages((prev) => [...prev, data.userMessage, data.residentMessage]);
      onReply?.(data.residentMessage.content, Math.round(performance.now() - started));
    } catch (err) {
      setError(err.message);
      setDraft(content);
    } finally {
      setSending(false);
      onThinking?.(false);
    }
  }

  function toggleMic() {
    const next = !micOn;
    localStorage.setItem("micOn", String(next));
    setMicOn(next);
    setError("");
  }

  useEffect(() => {
    if (!SpeechRec || !micOn || !conversationId || offline) {
      setListening(false);
      return;
    }

    let stopped = false;
    let live = false;
    let rec = null;
    let restart = null;

    const handle = (heard) => {
      if (!heard) return;

      const match = WAKE.exec(heard);
      let command = "";

      if (match) {
        command = heard.slice(match.index + match[0].length).trim();

        if (!command) {
          armedUntil.current = Date.now() + ARM_MS;
          setArmed(true);
          setTimeout(() => {
            if (Date.now() >= armedUntil.current) setArmed(false);
          }, ARM_MS + 100);
          return;
        }
      } else if (Date.now() < armedUntil.current) {
        command = heard;
      } else {
        return;
      }

      armedUntil.current = 0;
      setArmed(false);
      sendRef.current(command);
    };

    const begin = () => {
      if (stopped || live || speakingRef.current) return;

      live = true;
      rec = new SpeechRec();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = false;

      rec.onstart = () => setListening(true);

      rec.onresult = (event) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) handle(event.results[i][0].transcript.trim());
        }
      };

      rec.onerror = (event) => {
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
          stopped = true;
          setMicOn(false);
          setError("Mic permission is blocked. Allow it in the browser address bar.");
        }
      };

      rec.onend = () => {
        live = false;
        setListening(false);
        if (!stopped) restart = setTimeout(begin, 400);
      };

      try {
        rec.start();
      } catch {
        live = false;
        restart = setTimeout(begin, 1000);
      }
    };

    const unsubscribe = onSpeaking((on) => {
      speakingRef.current = on;

      if (on) {
        rec?.abort();
      } else {
        clearTimeout(restart);
        restart = setTimeout(begin, 600);
      }
    });

    begin();

    return () => {
      stopped = true;
      clearTimeout(restart);
      unsubscribe();
      rec?.abort();
      setListening(false);
    };
  }, [micOn, conversationId, offline, ownerKey]);
  if (!conversationId) {
    return (
      <div className="card">
        <h2>Chat</h2>
        <ConversationPicker ownerKey={ownerKey} onPick={pick} />
      </div>
    );
  }

  return (
    <div className="card">
      <div className="chat-head">
        <h2>Talk to ECHO</h2>
        <button className="link" onClick={leave}>Switch</button>
      </div>

      <div className="chat-log">
        {messages.length === 0 && !sending && (
          <p className="muted">No messages yet. Say hello.</p>
        )}

        {messages.map((m) => (
          <div key={m._id} className={`bubble ${m.sender}`}>
            <div>{m.content}</div>
            <span className="stamp">{formatTime(m.createdAt)}</span>
          </div>
        ))}

        {sending && <div className="bubble resident typing">Thinking...</div>}
        <div ref={bottomRef} />
      </div>
      {offline && <p className="error">ECHO can't hear you. Her body is offline.</p>}
      {brain?.asleep && (
        <p className="napnote">
          😴 ECHO is sleeping (daily token limit). Back around{" "}
          {new Date(brain.resumeAt).toLocaleTimeString("en-PK", {
            timeZone: "Asia/Karachi",
            hour: "2-digit",
            minute: "2-digit"
          })}
          . Messages you send now are queued and answered when she wakes.
        </p>
      )}
      {error && <p className="error">{error}</p>}

      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          sendText(draft.trim());
        }}
      >
        <button
          type="button"
          className={`mic ${micOn ? "on" : ""} ${listening ? "live" : ""}`}
          onClick={toggleMic}
          disabled={offline}
          aria-label={micOn ? "Turn mic off" : "Turn mic on"}
          title={micOn ? "Mic is on. Say Echo, then your command." : "Mic is off"}
        >
          {micOn ? <Mic size={17} strokeWidth={1.8} /> : <MicOff size={17} strokeWidth={1.8} />}
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={offline ? "ECHO's body is offline..." : armed ? "Listening for your command..." : micOn ? "Say \"Echo\" then your command, or type" : "Message ECHO"}
          maxLength={5000}
          disabled={sending || offline}
        />
        <button type="submit" disabled={sending || offline || !draft.trim()}>Send</button>
      </form>
    </div>
  );
}