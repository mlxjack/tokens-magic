// Backend da lista de pedidos de tokens. Um único Durable Object guarda tudo (consistente, sem corrida).
const TOKENS = new Set(["food-blood-1","food-blood-2","food-blood-3","goblin-saproling-1","goblin-saproling-2","goblin-saproling-3","clue-treasure-1","treasure-clue-2","treasure-clue-3","eldrazi-spirit-1","eldrazi-spirit-2","bird-squirrel-1","squirrel-bird-2","bird-squirrel-3","monarch-manapool-1","monarch-manapool-2","zombie-soldier-1","zombie-soldier-2","dragon-5-6-1","dragon-6-5-2","elf-ninja-1"]);
const ORIGINS = ["https://mlxjack.github.io"];
const MAX_QTY = 50;

function cors(req) {
  const o = req.headers.get("Origin") || "";
  const ok = ORIGINS.includes(o) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
  return {
    "Access-Control-Allow-Origin": ok ? o : ORIGINS[0],
    "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,X-Owner-Key,X-Admin-Key",
    "Vary": "Origin",
  };
}
const json = (data, status, h) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...h } });

export default {
  async fetch(req, env) {
    const h = cors(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404, h);
    if (req.method !== "GET") {
      const ip = req.headers.get("CF-Connecting-IP") || "x";
      const { success } = await env.RATE_LIMITER.limit({ key: ip });
      if (!success) return json({ error: "Muitas tentativas, espera um minutinho." }, 429, h);
    }
    const stub = env.BOARD.get(env.BOARD.idFromName("main"));
    const res = await stub.fetch(req);
    const body = await res.text();
    return new Response(body, { status: res.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...h } });
  },
};

function clean(s, max) { return String(s ?? "").replace(/[\u0000-\u001f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max); }
function randKey() { const b = new Uint8Array(18); crypto.getRandomValues(b); return [...b].map(x => x.toString(16).padStart(2, "0")).join(""); }
function eq(a, b) { if (!a || !b || a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; }

export class Board {
  constructor(state, env) {
    this.env = env;
    this.sql = state.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY, token TEXT NOT NULL, name TEXT NOT NULL, qty INTEGER NOT NULL,
      owner TEXT NOT NULL, batch INTEGER, created INTEGER NOT NULL)`);
  }
  isAdmin(req) { return eq(req.headers.get("X-Admin-Key") || "", this.env.ADMIN_KEY || ""); }

  state() {
    const rows = this.sql.exec("SELECT id, token, name, qty, batch, created FROM entries ORDER BY created").toArray();
    return { entries: rows, serverTime: Date.now() };
  }

  async fetch(req) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (req.method === "GET" && p === "/api/state") return json(this.state(), 200);

      if (req.method === "POST" && p === "/api/entries") {
        const b = await req.json();
        const token = String(b.token || "");
        const name = clean(b.name, 40);
        const qty = Number(b.qty);
        if (!TOKENS.has(token)) return json({ error: "Token inválido." }, 400);
        if (name.length < 2) return json({ error: "Coloca seu nome (mín. 2 letras)." }, 400);
        if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return json({ error: `Quantidade entre 1 e ${MAX_QTY}.` }, 400);
        const count = this.sql.exec("SELECT COUNT(*) c FROM entries").one().c;
        if (count > 3000) return json({ error: "Lista cheia." }, 400);
        const id = randKey().slice(0, 12), owner = randKey();
        this.sql.exec("INSERT INTO entries (id, token, name, qty, owner, batch, created) VALUES (?,?,?,?,?,NULL,?)", id, token, name, qty, owner, Date.now());
        return json({ ok: true, id, owner, ...this.state() }, 200);
      }

      const m = p.match(/^\/api\/entries\/([a-f0-9]{12})$/);
      if (req.method === "DELETE" && m) {
        const row = this.sql.exec("SELECT owner, batch FROM entries WHERE id = ?", m[1]).toArray()[0];
        if (!row) return json({ error: "Pedido não encontrado." }, 404);
        const admin = this.isAdmin(req);
        if (!admin && !eq(req.headers.get("X-Owner-Key") || "", row.owner)) return json({ error: "Sem permissão." }, 403);
        if (!admin && row.batch != null) return json({ error: "Esse pedido já foi pra produção." }, 400);
        this.sql.exec("DELETE FROM entries WHERE id = ?", m[1]);
        return json({ ok: true, ...this.state() }, 200);
      }

      if (req.method === "POST" && p === "/api/admin/check") {
        return this.isAdmin(req) ? json({ ok: true }, 200) : json({ error: "Chave errada." }, 403);
      }

      // Fecha o lote atual de um token: os pedidos abertos viram "lote N" (enviado pra produção) e a contagem recomeça.
      if (req.method === "POST" && p === "/api/admin/close-batch") {
        if (!this.isAdmin(req)) return json({ error: "Sem permissão." }, 403);
        const { token } = await req.json();
        if (!TOKENS.has(token)) return json({ error: "Token inválido." }, 400);
        const open = this.sql.exec("SELECT COUNT(*) c FROM entries WHERE token = ? AND batch IS NULL", token).one().c;
        if (!open) return json({ error: "Nenhum pedido aberto." }, 400);
        const next = (this.sql.exec("SELECT MAX(batch) m FROM entries WHERE token = ?", token).one().m || 0) + 1;
        this.sql.exec("UPDATE entries SET batch = ? WHERE token = ? AND batch IS NULL", next, token);
        return json({ ok: true, ...this.state() }, 200);
      }

      // Desfaz o último lote fechado (caso tenha clicado sem querer).
      if (req.method === "POST" && p === "/api/admin/reopen-batch") {
        if (!this.isAdmin(req)) return json({ error: "Sem permissão." }, 403);
        const { token } = await req.json();
        const last = this.sql.exec("SELECT MAX(batch) m FROM entries WHERE token = ?", token).one().m;
        if (!last) return json({ error: "Nenhum lote fechado." }, 400);
        this.sql.exec("UPDATE entries SET batch = NULL WHERE token = ? AND batch = ?", token, last);
        return json({ ok: true, ...this.state() }, 200);
      }

      return json({ error: "not found" }, 404);
    } catch (e) {
      return json({ error: "Erro no servidor." }, 500);
    }
  }
}
