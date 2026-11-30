import { useEffect, useRef, useState } from "react";
import { api } from "./api";

function defaultTime() {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
}

export default function Reminders({ ownerKey, onDue, onTask }) {
    const [data, setData] = useState({ upcoming: [], recent: [] });
    const [text, setText] = useState("");
    const [when, setWhen] = useState(defaultTime);
    const [repeat, setRepeat] = useState("none");
    const [note, setNote] = useState("");
    const [permission, setPermission] = useState(
        typeof Notification === "undefined" ? "unsupported" : Notification.permission
    );
    const handled = useRef(new Set());
    const onDueRef = useRef(onDue);
    onDueRef.current = onDue;

    async function load() {
        try {
            const result = await api("/api/reminders", ownerKey);
            setData(result);

            for (const item of result.recent) {
                if (item.acknowledged || handled.current.has(item.id)) continue;
                handled.current.add(item.id);

                api(`/api/reminders/${item.id}/ack`, ownerKey, { method: "POST" }).catch(() => { });
                onDueRef.current?.(item);
            }
        } catch (err) {
            setNote(err.message);
        }
    }

    useEffect(() => {
        load();
        const timer = setInterval(load, 10000);
        return () => clearInterval(timer);
    }, [ownerKey]);

    async function add(event) {
        event.preventDefault();
        if (!text.trim()) return;

        setNote("");

        try {
            await api("/api/reminders", ownerKey, {
                method: "POST",
                body: { text: text.trim(), dueAt: new Date(when).toISOString(), recurrence: repeat }
            });
            setText("");
            onTask?.("reminder", 7000);
            load();
        } catch (err) {
            setNote(err.message);
        }
    }

    async function cancel(item) {
        try {
            await api(`/api/reminders/${item.id}`, ownerKey, { method: "DELETE" });
            load();
        } catch (err) {
            setNote(err.message);
        }
    }

    async function enableAlerts() {
        if (typeof Notification === "undefined") return;
        setPermission(await Notification.requestPermission());
    }

    async function testEmail() {
        setNote("Sending test email...");

        try {
            await api("/api/reminders/test-email", ownerKey, { method: "POST" });
            setNote("Test email sent. Check your inbox (and spam).");
        } catch (err) {
            setNote(err.message);
        }
    }

    return (
        <div className="card">
            <div className="chat-head">
                <h2>Reminders</h2>
                {permission === "default" && (
                    <button className="link" onClick={enableAlerts}>Enable alerts</button>
                )}
                <button className="link" onClick={testEmail}>Test email</button>
            </div>

            <form className="remform" onSubmit={add}>
                <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Remind me to..."
                    maxLength={200}
                />
                <div className="remrow">
                    <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
                    <select className="pick" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                        <option value="none">Once</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                    </select>
                    <button type="submit" disabled={!text.trim()}>Add</button>
                </div>
            </form>

            {note && <p className="error">{note}</p>}

            {data.upcoming.length === 0 && <p className="muted">Nothing scheduled.</p>}

            <ul className="guestlist">
                {data.upcoming.map((r) => (
                    <li key={r.id}>
                        <div>
                            <strong>{r.text}</strong>
                            <small className="muted">
                                {" "}{r.dueLocal}{r.recurrence !== "none" ? ` · ${r.recurrence}` : ""}
                            </small>
                        </div>
                        <button className="link del" onClick={() => cancel(r)}>Cancel</button>
                    </li>
                ))}
            </ul>

            {data.recent.length > 0 && (
                <>
                    <h2 className="subhead">Recently fired</h2>
                    <ul className="guestlist">
                        {data.recent.slice(0, 4).map((r) => (
                            <li key={r.id} className="dead">
                                <div>
                                    <strong>{r.text}</strong>
                                    <small className="muted"> {r.dueLocal}</small>
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </div>
    );
}