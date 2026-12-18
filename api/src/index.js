// Cloudflare Worker: tiny JSON API backed by Workers KV.
// Routes:
//   GET  /api/hello   -> greeting + visit counter (stored in KV)
//   GET  /api/guests  -> last 10 names that said hello
//   POST /api/greet   -> { "name": "Asha" } -> personal greeting, saves name in KV

const CORS = {
  "Access-Control-Allow-Origin": "*", // tighten to your Pages origin for production
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

async function getGuests(env) {
  return (await env.HELLO_KV.get("guests", "json")) || [];
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    if (url.pathname === "/api/hello" && request.method === "GET") {
      // Note: KV is eventually consistent, so this counter is approximate.
      // Use D1 (SQLite) or a Durable Object when you need exact counts.
      const visits = Number((await env.HELLO_KV.get("visits")) || 0) + 1;
      await env.HELLO_KV.put("visits", String(visits));
      return json({ message: "Hello, World!", visits, servedAt: new Date().toISOString() });
    }

    if (url.pathname === "/api/guests" && request.method === "GET") {
      return json({ guests: await getGuests(env) });
    }

    if (url.pathname === "/api/greet" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Body must be JSON" }, 400);
      }
      const name = String(body.name || "").trim().slice(0, 40);
      if (!name) return json({ error: "name is required" }, 400);

      const guests = [{ name, at: new Date().toISOString() }, ...(await getGuests(env))].slice(0, 10);
      await env.HELLO_KV.put("guests", JSON.stringify(guests));
      return json({ message: `Hello, ${name}!`, guests });
    }

    if (url.pathname === "/") return json({ ok: true, routes: ["/api/hello", "/api/guests", "/api/greet"] });

    return json({ error: "Not found" }, 404);
  },
};
