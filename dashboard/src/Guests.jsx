import { useEffect, useState } from "react";
import { api } from "./api";

function when(value) {
  if (!value) return "never";
  return new Date(value).toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "medium",
    timeStyle: "short"
  });
}

export default function Guests({ ownerKey }) {
  const [guests, setGuests] = useState([]);
  const [name, setName] = useState("");
  const [base, setBase] = useState(
    () => localStorage.getItem("inviteBase") || window.location.origin
  );
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const data = await api("/api/guests", ownerKey);
      setGuests(data.guests || []);
    } catch (err) {
      setNote(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [ownerKey]);

  async function create(event) {
    event.preventDefault();
    if (!name.trim() || busy) return;

    setBusy(true);
    setNote("");
    setLink("");

    try {
      localStorage.setItem("inviteBase", base);
      const data = await api("/api/guests", ownerKey, {
        method: "POST",
        body: { displayName: name.trim() }
      });
      setLink(`${base.replace(/\/$/, "")}/?guest=${data.token}`);
      setName("");
      load();
    } catch (err) {
      setNote(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function revoke(guest) {
    if (!window.confirm(`Revoke ${guest.name}'s link? They will be locked out.`)) return;

    try {
      await api(`/api/guests/${guest.id}`, ownerKey, { method: "DELETE" });
      load();
    } catch (err) {
      setNote(err.message);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch {
      setNote("Copy failed. Select the link and copy it manually.");
    }
  }

  return (
    <div className="card">
      <h2>Guests</h2>

      <label className="muted">Address guests will open (use your laptop's LAN IP for phones)</label>
      <input
        className="full"
        value={base}
        onChange={(e) => setBase(e.target.value)}
        placeholder="http://192.168.1.xx:5173"
      />

      <form className="chat-form" onSubmit={create}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Guest name"
          maxLength={40}
        />
        <button type="submit" disabled={busy || !name.trim()}>Invite</button>
      </form>

      {link && (
        <div className="invite">
          <p className="muted">Send this link to your guest. It is shown only once:</p>
          <input className="full" readOnly value={link} onFocus={(e) => e.target.select()} />
          <button onClick={copy}>Copy link</button>
        </div>
      )}

      {note && <p className="muted">{note}</p>}

      <ul className="guestlist">
        {guests.map((g) => (
          <li key={g.id} className={g.revoked || g.expired ? "dead" : ""}>
            <div>
              <strong>{g.name}</strong>
              <small className="muted">
                {" "}
                {g.revoked ? "revoked" : g.expired ? "expired" : `last seen ${when(g.lastUsedAt)}`}
              </small>
            </div>
            {!g.revoked && !g.expired && (
              <button className="link del" onClick={() => revoke(g)}>Revoke</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}