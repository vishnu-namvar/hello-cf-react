import { useEffect, useState } from "react";

// Set at build time: VITE_API_URL=https://hello-api.<you>.workers.dev
const API = (import.meta.env.VITE_API_URL || "http://localhost:8787").replace(/\/$/, "");

async function api(path, body) {
  const res = await fetch(API + path, body
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
    : undefined);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export default function App() {
  const [hello, setHello] = useState(null);
  const [guests, setGuests] = useState([]);
  const [name, setName] = useState("");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api("/api/hello"), api("/api/guests")])
      .then(([h, g]) => { setHello(h); setGuests(g.guests); })
      .catch((e) => setError(`Can't reach the API at ${API} (${e.message})`));
  }, []);

  async function greet(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true); setError("");
    try {
      const r = await api("/api/greet", { name });
      setReply(r.message); setGuests(r.guests); setName("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <h1>{hello ? hello.message : "Loading…"}</h1>
      <p className="sub">React on GitHub Pages · API on Cloudflare Workers · data in KV</p>

      {hello && (
        <div className="card stat">
          <span className="big">{hello.visits}</span>
          <span>visits counted by the Worker</span>
        </div>
      )}

      <form className="card" onSubmit={greet}>
        <label htmlFor="name">Say hello</label>
        <div className="row">
          <input id="name" value={name} maxLength={40} placeholder="Your name"
                 onChange={(e) => setName(e.target.value)} />
          <button disabled={busy}>{busy ? "…" : "Greet"}</button>
        </div>
        {reply && <p className="reply">{reply}</p>}
      </form>

      <div className="card">
        <h2>Recent guests</h2>
        {guests.length === 0 ? <p className="muted">No one yet. Be the first!</p> : (
          <ul>{guests.map((g, i) => (
            <li key={i}><b>{g.name}</b><span>{new Date(g.at).toLocaleString()}</span></li>
          ))}</ul>
        )}
      </div>

      {error && <p className="err">{error}</p>}
    </main>
  );
}
