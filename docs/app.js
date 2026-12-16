(() => {
  const API = "https://tokens-magic-api.chumbada-oficial.workers.dev";
  const MIN = 10, PRICE = 5;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const brl = n => "R$ " + n.toLocaleString("pt-BR");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  const COLORS = ["#ff3ea5", "#ffc83d", "#c6ff3d", "#33d6ff", "#ff7a2f", "#b98cff"];
  const colorFor = name => { let h = 0; for (const c of norm(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
  const initials = name => name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

  let TOKENS = [], entries = [], current = null, filter = "all";
  const owned = JSON.parse(localStorage.getItem("tk_owned") || "{}");
  let adminKey = localStorage.getItem("tk_admin") || "";
  const saveOwned = () => localStorage.setItem("tk_owned", JSON.stringify(owned));

  /* ---------- dados ---------- */
  const openOf = id => entries.filter(e => e.token === id && e.batch == null);
  const countOf = id => openOf(id).reduce((s, e) => s + e.qty, 0);
  const batchesOf = id => {
    const m = new Map();
    entries.filter(e => e.token === id && e.batch != null).forEach(e => m.set(e.batch, (m.get(e.batch) || 0) + e.qty));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  };

  async function api(path, opts = {}) {
    const headers = { ...(opts.body ? { "Content-Type": "application/json" } : {}), ...(opts.headers || {}) };
    const res = await fetch(API + path, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Falha na conexão.");
    return data;
  }
  async function load() {
    try { const d = await api("/api/state"); setEntries(d.entries); }
    catch { toast("Não consegui carregar a lista. Tentando de novo…"); }
  }
  function setEntries(list) {
    const before = new Map(TOKENS.map(t => [t.id, countOf(t.id)]));
    entries = list;
    // limpa chaves de pedidos que não existem mais
    for (const id of Object.keys(owned)) if (!entries.some(e => e.id === id)) delete owned[id];
    saveOwned();
    render(before);
  }

  /* ---------- render ---------- */
  function cardHTML(t) {
    return `<article class="card" tabindex="0" data-id="${t.id}" aria-label="${esc(t.name)} ${t.edition}">
      <div class="card-media"><img src="img/${t.id}-thumb.webp" alt="Mockup ${esc(t.name)} ${t.edition}" loading="lazy" width="760" height="507"><div class="glare"></div>
        <span class="badge" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>Mínimo atingido</span>
        <span class="badge badge-batch" hidden></span>
      </div>
      <div class="card-body">
        <div class="card-top"><h3>${esc(t.name)}</h3><span class="ed">${t.edition}</span></div>
        <div class="bar"><i></i><span class="bar-over"></span></div>
        <div class="card-meta"><span class="left"></span><span><b class="cnt">0</b> / ${MIN}</span></div>
      </div>
    </article>`;
  }
  function buildGrid() {
    $("#grid").innerHTML = TOKENS.map(cardHTML).join("");
    $$(".card").forEach(c => {
      c.addEventListener("click", () => openModal(c.dataset.id));
      c.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openModal(c.dataset.id); } });
      if (!reduce && matchMedia("(hover:hover)").matches) tilt(c);
    });
  }
  function render(before = new Map()) {
    let cards = 0, done = 0;
    const people = new Set();
    for (const t of TOKENS) {
      const n = countOf(t.id), el = $(`.card[data-id="${t.id}"]`);
      cards += n; if (n >= MIN) done++;
      openOf(t.id).forEach(e => people.add(norm(e.name)));
      el.classList.toggle("done", n >= MIN);
      el.dataset.n = n;
      $(".bar i", el).style.width = Math.min(100, n / MIN * 100) + "%";
      $(".cnt", el).textContent = n;
      $(".left", el).textContent = n >= MIN ? (n > MIN ? `✓ Mínimo atingido · +${n - MIN} extra` : "✓ Mínimo atingido") : n === 0 ? "Ninguém pediu ainda" : `Faltam ${MIN - n}`;
      $(".badge", el).hidden = n < MIN;
      const b = batchesOf(t.id), bb = $(".badge-batch", el);
      bb.hidden = !b.length; if (b.length) bb.textContent = `${b.length} lote${b.length > 1 ? "s" : ""} produzido${b.length > 1 ? "s" : ""}`;
      const prev = before.get(t.id);
      if (prev != null && prev < MIN && n >= MIN && !reduce) gsap.fromTo($(".badge", el), { scale: 0, rotate: -20 }, { scale: 1, rotate: 0, ease: "back.out(2.5)", duration: .7 });
    }
    applyFilter();
    countUp("cards", cards); countUp("done", done); countUp("people", people.size); countUp("money", cards * PRICE, true);
    renderPeople(); renderMine();
    if (current) fillModal(current, false);
    if (adminKey) renderAdmin();
  }
  const shown = {};
  function countUp(k, v, money) {
    const el = $(`.stat-n[data-k="${k}"]`), from = shown[k] || 0; shown[k] = v;
    if (reduce || from === v) { el.textContent = money ? brl(v) : v; return; }
    const o = { v: from };
    gsap.to(o, { v, duration: 1.2, ease: "power2.out", onUpdate: () => el.textContent = money ? brl(Math.round(o.v)) : Math.round(o.v) });
  }
  function applyFilter() {
    $$(".card").forEach(c => {
      const n = +c.dataset.n;
      const ok = filter === "all" || (filter === "done" && n >= MIN) || (filter === "close" && n > 0 && n < MIN) || (filter === "empty" && n === 0);
      c.classList.toggle("empty-filtered", !ok);
    });
  }
  function renderPeople() {
    const map = new Map();
    for (const e of entries) {
      if (e.batch != null) continue;
      const k = norm(e.name);
      if (!map.has(k)) map.set(k, { name: e.name, items: new Map(), total: 0 });
      const p = map.get(k), t = TOKENS.find(x => x.id === e.token);
      const label = `${t.name} · ${t.edition.replace("Edição ", "Ed. ")}`;
      p.items.set(label, (p.items.get(label) || 0) + e.qty); p.total += e.qty;
    }
    const list = [...map.values()].sort((a, b) => b.total - a.total);
    $("#people").innerHTML = list.length ? list.map(p => `<div class="person">
      <div class="person-head"><div class="person-name"><span class="avatar" style="background:${colorFor(p.name)}">${esc(initials(p.name))}</span><span>${esc(p.name)}</span></div>
      <div class="person-total">${p.total} carta${p.total > 1 ? "s" : ""}<b>${brl(p.total * PRICE)}</b></div></div>
      <ul>${[...p.items].map(([l, q]) => `<li><span>${esc(l)}</span><span class="q">×${q}</span></li>`).join("")}</ul></div>`).join("")
      : `<p class="empty">Ninguém entrou na lista ainda. Seja a primeira pessoa!</p>`;
  }
  function renderMine() {
    const mine = entries.filter(e => owned[e.id] && e.batch == null);
    const n = mine.reduce((s, e) => s + e.qty, 0);
    $("#minePill").hidden = !n;
    $("#mineCount").textContent = n; $("#mineTotal").textContent = brl(n * PRICE);
  }

  /* ---------- modal ---------- */
  const modal = $("#modal"), sheet = $(".sheet", modal), backdrop = $(".modal-backdrop", modal);
  function fillModal(id, fresh = true) {
    const t = TOKENS.find(x => x.id === id), n = countOf(id);
    if (fresh) {
      $("#mMockup").src = `img/${id}-mockup.webp`; $(".view-mockup").style.setProperty("--mbg", `url(img/${id}-thumb.webp)`); $("#mMockup").alt = `Mockup frente e verso: ${t.name}`;
      $("#mArtA").src = `img/${id}-a.webp`; $("#mArtA").alt = `Arte completa: ${t.faceA}`; $("#mCapA").textContent = t.faceA;
      $("#mArtB").src = `img/${id}-b.webp`; $("#mArtB").alt = `Arte completa: ${t.faceB}`; $("#mCapB").textContent = t.faceB;
      $("#mTitle").textContent = t.name; $("#mEdition").textContent = `${t.edition} · token dupla-face`;
      setView("mockup"); $("#formMsg").textContent = "";
    }
    $("#mCount").textContent = n;
    $("#mRing").classList.toggle("done", n >= MIN);
    $(".ring-fg").style.strokeDashoffset = 326.7 * (1 - Math.min(1, n / MIN));
    $("#mStatus").innerHTML = n >= MIN
      ? `<strong class="ok">✓ Mínimo atingido</strong>Essa arte já vai pro próximo lote. Ainda dá pra pedir mais.`
      : n === 0 ? `<strong>Ninguém pediu ainda</strong>Faltam ${MIN} cartas pra fechar o mínimo.`
      : `<strong>Faltam ${MIN - n} carta${MIN - n > 1 ? "s" : ""}</strong>Chama a galera pra fechar o mínimo de ${MIN}.`;
    const open = openOf(id);
    $("#mEntries").innerHTML = open.length ? open.map(e => `<li><span class="avatar" style="background:${colorFor(e.name)}">${esc(initials(e.name))}</span>
        <span class="nm">${esc(e.name)}${owned[e.id] ? "<small>você</small>" : ""}</span><span class="q">×${e.qty}</span>
        ${owned[e.id] || adminKey ? `<button class="rm" data-rm="${e.id}">remover</button>` : ""}</li>`).join("")
      : `<li class="none">Lista vazia neste lote</li>`;
    $("#mBatches").innerHTML = batchesOf(id).map(([b, q]) => `<div class="batch"><b>Lote ${b} enviado pra produção</b> · ${q} cartas</div>`).join("");
    $("#mAdmin").hidden = !adminKey;
  }
  function openModal(id) {
    current = id; fillModal(id);
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.body.classList.add("locked");
    const name = localStorage.getItem("tk_name"); if (name) $("#fName").value = name;
    $("#fQty").value = 1; updatePrice();
    history.replaceState(null, "", "#t/" + id);
    if (reduce) { backdrop.style.opacity = 1; sheet.style.opacity = 1; return; }
    gsap.killTweensOf([backdrop, sheet]);
    gsap.to(backdrop, { opacity: 1, duration: .35 });
    gsap.fromTo(sheet, { opacity: 0, y: 60, scale: .96 }, { opacity: 1, y: 0, scale: 1, duration: .6, ease: "expo.out" });
    gsap.from(".sheet-body > *", { opacity: 0, y: 20, stagger: .05, duration: .5, delay: .12, ease: "power3.out" });
  }
  function closeModal() {
    if (!current) return;
    current = null; document.body.classList.remove("locked");
    history.replaceState(null, "", location.pathname + (adminKey ? "#admin" : ""));
    const done = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); };
    if (reduce) { backdrop.style.opacity = 0; sheet.style.opacity = 0; return done(); }
    gsap.to(backdrop, { opacity: 0, duration: .3 });
    gsap.to(sheet, { opacity: 0, y: 40, scale: .97, duration: .3, ease: "power2.in", onComplete: done });
  }
  $$("[data-close]", modal).forEach(b => b.addEventListener("click", closeModal));
  addEventListener("keydown", e => { if (e.key === "Escape") { if ($("#lightbox").classList.contains("open")) closeLB(); else closeModal(); } });

  function setView(v) {
    $$(".vt").forEach(b => b.classList.toggle("active", b.dataset.v === v));
    $$(".view").forEach(el => el.classList.toggle("active", el.classList.contains("view-" + v)));
    if (v === "art" && !reduce) gsap.fromTo(".art", { rotateY: -90, opacity: 0 }, { rotateY: 0, opacity: 1, stagger: .12, duration: .7, ease: "back.out(1.4)", transformPerspective: 900 });
    if (v === "mockup" && !reduce) gsap.fromTo("#mMockup", { scale: 1.08, opacity: .4 }, { scale: 1, opacity: 1, duration: .7, ease: "power3.out" });
  }
  $$(".vt").forEach(b => b.addEventListener("click", () => setView(b.dataset.v)));
  $$(".art").forEach(f => f.addEventListener("click", () => openLB($("img", f).src, $("img", f).alt)));

  const lb = $("#lightbox");
  function openLB(src, alt) { $("#lbImg").src = src; $("#lbImg").alt = alt; lb.classList.add("open"); lb.setAttribute("aria-hidden", "false"); }
  function closeLB() { lb.classList.remove("open"); lb.setAttribute("aria-hidden", "true"); }
  lb.addEventListener("click", closeLB);

  /* ---------- pedido ---------- */
  const qty = $("#fQty");
  const clampQty = () => { let v = parseInt(qty.value, 10); if (!(v >= 1)) v = 1; if (v > 50) v = 50; qty.value = v; return v; };
  const updatePrice = () => $("#fPrice").textContent = brl((parseInt(qty.value, 10) || 0) * PRICE);
  $$(".stepper button").forEach(b => b.addEventListener("click", () => { qty.value = (parseInt(qty.value, 10) || 0) + +b.dataset.d; clampQty(); updatePrice(); }));
  qty.addEventListener("input", updatePrice); qty.addEventListener("blur", () => { clampQty(); updatePrice(); });

  $("#orderForm").addEventListener("submit", async ev => {
    ev.preventDefault();
    const name = $("#fName").value.trim(), q = clampQty(), msg = $("#formMsg"), btn = $(".btn-add");
    if (name.length < 2) { msg.className = "form-msg err"; msg.textContent = "Coloca seu nome pra galera saber quem pediu."; $("#fName").focus(); return; }
    const token = current, before = countOf(token);
    btn.disabled = true; msg.className = "form-msg"; msg.textContent = "Enviando…";
    try {
      const d = await api("/api/entries", { method: "POST", body: JSON.stringify({ token, name, qty: q }) });
      owned[d.id] = d.owner; localStorage.setItem("tk_name", name);
      setEntries(d.entries);
      const after = countOf(token);
      msg.textContent = `Pronto! ${q} carta${q > 1 ? "s" : ""} no seu nome.`;
      if (before < MIN && after >= MIN) { confetti(); toast("Mínimo atingido! Essa arte vai pra produção 🎉"); }
      else toast(`${name.split(" ")[0]} entrou na lista com ${q}×`);
      qty.value = 1; updatePrice();
    } catch (e) { msg.className = "form-msg err"; msg.textContent = e.message; }
    btn.disabled = false;
  });

  $("#mEntries").addEventListener("click", async e => {
    const b = e.target.closest("[data-rm]"); if (!b) return;
    const id = b.dataset.rm;
    if (!confirm("Remover esse pedido da lista?")) return;
    b.disabled = true;
    try {
      const headers = owned[id] ? { "X-Owner-Key": owned[id] } : { "X-Admin-Key": adminKey };
      const d = await api("/api/entries/" + id, { method: "DELETE", headers });
      delete owned[id]; setEntries(d.entries); toast("Pedido removido");
    } catch (err) { toast(err.message); b.disabled = false; }
  });

  /* ---------- admin ---------- */
  async function tryAdmin() {
    if (location.hash !== "#admin") return;
    if (!adminKey) {
      const k = prompt("Chave de admin:"); if (!k) return;
      try { await api("/api/admin/check", { method: "POST", headers: { "X-Admin-Key": k } }); adminKey = k; localStorage.setItem("tk_admin", k); }
      catch { alert("Chave errada."); return; }
    }
    renderAdmin(); $("#adminPanel").scrollIntoView();
  }
  function renderAdmin() {
    $("#adminPanel").hidden = false;
    const ready = TOKENS.filter(t => countOf(t.id) >= MIN);
    $("#adminList").innerHTML = ready.length ? ready.map(t => `<div class="admin-row"><span><b>${esc(t.name)}</b> · ${t.edition} — <b>${countOf(t.id)}</b> cartas</span>
      <button class="btn btn-primary" data-close-batch="${t.id}">Enviar lote</button></div>`).join("")
      : `<p class="empty">Nenhuma arte com mínimo atingido no lote atual.</p>`;
  }
  async function adminPost(path, token) {
    try { const d = await api(path, { method: "POST", headers: { "X-Admin-Key": adminKey }, body: JSON.stringify({ token }) }); setEntries(d.entries); return true; }
    catch (e) { toast(e.message); return false; }
  }
  $("#adminList").addEventListener("click", async e => {
    const b = e.target.closest("[data-close-batch]"); if (!b) return;
    const t = TOKENS.find(x => x.id === b.dataset.closeBatch);
    if (confirm(`Fechar o lote de ${t.name} (${t.edition}) com ${countOf(t.id)} cartas?`) && await adminPost("/api/admin/close-batch", t.id)) toast("Lote enviado pra produção ✓");
  });
  $("#closeBatch").addEventListener("click", async () => {
    if (confirm(`Fechar o lote atual com ${countOf(current)} cartas e zerar a contagem?`) && await adminPost("/api/admin/close-batch", current)) toast("Lote enviado pra produção ✓");
  });
  $("#reopenBatch").addEventListener("click", async () => {
    if (confirm("Desfazer o último lote fechado desta arte? Os pedidos voltam pra lista aberta.") && await adminPost("/api/admin/reopen-batch", current)) toast("Lote reaberto");
  });
  $("#copyReady").addEventListener("click", () => {
    const lines = TOKENS.filter(t => countOf(t.id) >= MIN).map(t => `${t.name} (${t.edition}): ${countOf(t.id)} un.`);
    navigator.clipboard.writeText(lines.join("\n") || "Nenhuma arte pronta.").then(() => toast("Lista copiada"));
  });
  $("#adminLogout").addEventListener("click", () => { adminKey = ""; localStorage.removeItem("tk_admin"); $("#adminPanel").hidden = true; history.replaceState(null, "", location.pathname); render(); });

  /* ---------- efeitos ---------- */
  let toastT;
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 2800); }

  function tilt(card) {
    const media = $(".card-media", card), glare = $(".glare", card);
    card.addEventListener("pointermove", e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      gsap.to(card, { rotateY: (x - .5) * 10, rotateX: (.5 - y) * 8, transformPerspective: 900, duration: .4, ease: "power2.out" });
      glare.style.setProperty("--gx", x * 100 + "%"); glare.style.setProperty("--gy", y * 100 + "%");
    });
    card.addEventListener("pointerleave", () => gsap.to(card, { rotateY: 0, rotateX: 0, duration: .7, ease: "elastic.out(1,.5)" }));
  }

  function confetti() {
    if (reduce) return;
    const c = $("#confetti"), ctx = c.getContext("2d"), dpr = devicePixelRatio || 1;
    c.width = innerWidth * dpr; c.height = innerHeight * dpr; ctx.scale(dpr, dpr);
    const P = Array.from({ length: 160 }, () => ({ x: innerWidth / 2, y: innerHeight * .55, vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 6, s: Math.random() * 8 + 5, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: COLORS[Math.random() * COLORS.length | 0] }));
    let f = 0;
    (function step() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      P.forEach(p => { p.vy += .45; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); ctx.restore(); });
      if (++f < 160) requestAnimationFrame(step); else ctx.clearRect(0, 0, innerWidth, innerHeight);
    })();
  }

  function intro() {
    const names = [...new Set(TOKENS.flatMap(t => [t.faceA, t.faceB]))];
    const seq = names.map(n => `<span>${esc(n)}</span><span>✦</span>`).join("");
    $("#marquee").innerHTML = seq + seq;
    addEventListener("scroll", () => $(".topbar").classList.toggle("scrolled", scrollY > 20), { passive: true });
    if (reduce) return;
    gsap.registerPlugin(ScrollTrigger);
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from(".eyebrow", { y: 20, opacity: 0, duration: .8 })
      .from(".hero-title .line > span", { yPercent: 110, rotate: 4, duration: 1.1, stagger: .1 }, "-=.6")
      .from(".hero-sub, .hero-cta", { y: 24, opacity: 0, duration: .9, stagger: .1 }, "-=.7")
      .from(".float-card", { y: 140, opacity: 0, rotate: i => [-4, -16, 14][i], duration: 1.4, stagger: .12 }, .2);
    gsap.set(".c1", { rotate: -4 }); gsap.set(".c2", { rotate: -12 }); gsap.set(".c3", { rotate: 10 });
    $$(".float-card").forEach((c, i) => gsap.to(c, { y: "+=" + (14 + i * 6), duration: 2.6 + i * .5, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 1.4 }));
    const stage = $("#heroStage");
    if (matchMedia("(hover:hover)").matches) addEventListener("pointermove", e => {
      const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5;
      $$(".float-card").forEach((c, i) => gsap.to(c, { x: x * (30 + i * 18), rotateY: x * 14, rotateX: -y * 10, duration: 1, ease: "power3.out" }));
    });
    gsap.to(stage, { yPercent: 18, ease: "none", scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });
    gsap.from(".stat", { y: 40, opacity: 0, stagger: .08, duration: .9, ease: "power3.out", scrollTrigger: { trigger: ".stats", start: "top 85%" } });
    gsap.from(".steps li", { y: 60, opacity: 0, stagger: .12, duration: 1, ease: "power3.out", scrollTrigger: { trigger: ".steps", start: "top 85%" } });
    $$(".section-title").forEach(t => gsap.from(t, { y: 40, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: t, start: "top 90%" } }));
    ScrollTrigger.batch(".card", { start: "top 92%", once: true, onEnter: b => gsap.from(b, { y: 70, opacity: 0, scale: .95, stagger: .08, duration: 1, ease: "power3.out", clearProps: "opacity,scale,y" }) });
  }

  $$("#filters .chip").forEach(c => c.addEventListener("click", () => {
    filter = c.dataset.f; $$("#filters .chip").forEach(x => x.classList.toggle("active", x === c)); applyFilter();
    if (!reduce) gsap.from(".card:not(.empty-filtered)", { y: 24, opacity: 0, stagger: .04, duration: .5, ease: "power2.out", clearProps: "all" });
    window.ScrollTrigger?.refresh();
  }));
  $("#minePill").addEventListener("click", () => $("#resumo").scrollIntoView());

  /* ---------- start ---------- */
  fetch("tokens.json").then(r => r.json()).then(async t => {
    TOKENS = t; buildGrid(); intro(); render();
    await load();
    const m = location.hash.match(/^#t\/(.+)$/); if (m && TOKENS.some(x => x.id === m[1])) openModal(m[1]);
    tryAdmin();
    setInterval(() => { if (!document.hidden) load(); }, 20000);
    addEventListener("focus", load);
    addEventListener("hashchange", tryAdmin);
  });
})();
