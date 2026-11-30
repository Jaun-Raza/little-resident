import { useEffect, useState } from "react";
import { api } from "./api";

export default function Contacts({ ownerKey, onTask }) {
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");

  async function load() {
    try {
      const data = await api("/api/contacts", ownerKey);
      setItems(data.contacts || []);
    } catch (err) {
      setNote(err.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 20000);
    return () => clearInterval(timer);
  }, [ownerKey]);

  async function add(event) {
    event.preventDefault();

    if (!name.trim() || !email.trim()) return;

    setNote("");

    try {
      await api("/api/contacts", ownerKey, {
        method: "POST",
        body: { name: name.trim(), email: email.trim() }
      });
      setName("");
      setEmail("");
      onTask?.("contact", 7000);
      load();
    } catch (err) {
      setNote(err.message);
    }
  }

  async function remove(id) {
    try {
      await api(`/api/contacts/${id}`, ownerKey, { method: "DELETE" });
      onTask?.("contact", 6000);
      load();
    } catch (err) {
      setNote(err.message);
    }
  }

  return (
    <div className="card">
      <h2>Contacts</h2>

      <form className="remform" onSubmit={add}>
        <div className="remrow">
          <input placeholder="Name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <input placeholder="Email" value={email} maxLength={200} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit">Save</button>
        </div>
      </form>

      {note && <p className="error">{note}</p>}
      {items.length === 0 && <p className="muted">No contacts yet. Saving one lets you say "email Ali".</p>}

      <ul className="contactlist">
        {items.map((c) => (
          <li key={c.id}>
            <div>
              <strong>{c.name}</strong>
              <small className="muted">{c.email}</small>
            </div>
            <button className="link del" onClick={() => remove(c.id)}>Remove</button>
          </li>
        ))}
      </ul>
    </div>
  );
}