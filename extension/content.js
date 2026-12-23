// Mengirim judul dan teks terlihat (tanpa isi form), lalu menutup halaman bila berbahaya.
(() => {
  if (window.__tameng) return;
  window.__tameng = true;
  let overlay, allowedUrl;

  function visibleText() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let out = "";
    for (let n = walker.nextNode(); n && out.length < 4000; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script,style,noscript,input,textarea,select,[contenteditable]:not([contenteditable=false])")) continue;
      if (el.checkVisibility && !el.checkVisibility({ checkVisibilityCSS: true })) continue;
      const t = n.textContent.trim();
      if (t) out += t + " ";
    }
    return out.slice(0, 4000);
  }

  function unblock() {
    overlay?.remove();
    overlay = null;
    document.body.inert = false;
  }

  function block(result) {
    unblock();
    overlay = document.createElement("tameng-blokir");
    overlay.style.cssText = "position:fixed;inset:0;z-index:2147483647";
    const root = overlay.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      div{position:fixed;inset:0;background:#0b1f3a;color:#f1f6fc;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:14px;padding:8vw;font:16px/1.6 system-ui,sans-serif;overflow:auto}
      h1{margin:0;font-size:clamp(28px,5vw,52px);line-height:1.1;color:#60a5fa}p{margin:0;max-width:60ch}
      button{font:600 15px system-ui;padding:11px 18px;border:2px solid #60a5fa;background:#60a5fa;color:#0b1f3a;cursor:pointer}
      button+button{background:none;color:#f1f6fc;border-color:#52657f}</style>
      <div role="alertdialog" aria-labelledby="h"><h1 id="h">TAMENG menahan halaman ini</h1>
      <p>Terindikasi phishing. Jangan isi kata sandi, PIN, atau OTP.</p><p id="why"></p>
      <button id="back">Kembali</button><button id="go">Tetap buka (berisiko)</button></div>`;
    const why = [`Skor Naive Bayes ${Math.round(result.nb * 100)}%.`];
    if (result.gemini.ok) why.push(`Gemini ${Math.round(result.gemini.risk * 100)}%: ${result.gemini.note}`);
    root.getElementById("why").textContent = why.join(" ");
    root.getElementById("back").onclick = () => (history.length > 1 ? history.back() : location.replace("about:blank"));
    root.getElementById("go").onclick = () => { allowedUrl = location.href; unblock(); };
    document.documentElement.append(overlay);
    document.body.inert = true; // isian di belakang tidak bisa difokus
    root.getElementById("back").focus();
  }

  const isGmail = location.hostname === "mail.google.com";
  let lastMail = "", danger = false, note;

  function banner(text, color) {
    note?.remove();
    note = document.createElement("div");
    note.style.cssText = `position:fixed;top:12px;right:12px;z-index:2147483647;max-width:340px;padding:14px;border-radius:6px;font:14px/1.5 system-ui;white-space:pre-wrap;color:#fff;background:${color}`;
    note.textContent = text;
    document.documentElement.append(note);
  }

  async function scanMail(force) {
    const subject = document.querySelector("h2.hP"), from = document.querySelector("span.gD"), body = document.querySelector("div.a3s");
    if (!subject || !from || !body) { lastMail = ""; danger = false; note?.remove(); return; }
    const id = location.hash + subject.textContent;
    if (id === lastMail && !force) return;
    lastMail = id;
    danger = true; // link ditahan selama diperiksa
    banner("TAMENG memeriksa email...", "#475569");
    const links = [...body.querySelectorAll("a[href]")].map((a) => a.href).join(" ");
    const { gemini = true } = await chrome.storage.local.get("gemini").catch(() => ({}));
    const reply = await chrome.runtime.sendMessage({ type: "email", email: {
      sender: (from.getAttribute("email") || from.textContent).slice(0, 300),
      subject: subject.textContent.slice(0, 300),
      body: `${body.innerText.slice(0, 3000)} ${links}`.slice(0, 4000), use_gemini: gemini } });
    if (id !== lastMail) return;
    const r = reply?.data;
    const status = r?.status || "gagal";
    danger = status === "bahaya";
    const [title, color] = { bahaya: ["Bahaya: link diblokir", "#b91c1c"], curiga: ["Curiga: hati-hati", "#a16207"],
      aman: ["Tidak terdeteksi phishing", "#166534"], gagal: ["Belum bisa diperiksa", "#475569"] }[status];
    const pct = (v) => (typeof v === "number" ? `${Math.round(v * 100)}%` : "-");
    banner(`${title}\nNaive Bayes: ${pct(r?.nb)} | Gemini: ${pct(r?.gemini?.risk)}\n${r?.gemini?.note || r?.error || ""}`, color);
  }

  async function scan(force) {
    if (isGmail) return scanMail(force);
    const url = location.href;
    const reply = await chrome.runtime.sendMessage({
      type: "page", force,
      page: { title: document.title.slice(0, 300), text: visibleText(), has_password: !!document.querySelector("input[type=password]") },
    });
    if (location.href !== url) return;
    if (reply?.data?.status === "bahaya" && allowedUrl !== url) block(reply.data);
    else unblock();
  }

  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (sender.id === chrome.runtime.id && msg.type === "rescan") scan(msg.force);
  });
  if (!isGmail) return void scan(false);
  for (const type of ["click", "auxclick"]) {
    window.addEventListener(type, (e) => {
      if (danger && e.target.closest?.("div.a3s a[href]")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        alert("Link diblokir TAMENG.");
      }
    }, true);
  }
  setInterval(() => scanMail(false), 1500);
})();
