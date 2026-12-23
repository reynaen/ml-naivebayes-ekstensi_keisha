const API = "http://127.0.0.1:5001";
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

async function api(path, body) {
  const res = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "X-Tameng": "extension" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function check(tabId, page, force) {
  const { gemini = true } = await chrome.storage.local.get("gemini");
  let result;
  try {
    result = await api(page.subject === undefined ? "/check" : "/email", { ...page, use_gemini: gemini, force });
  } catch (e) {
    result = { status: "gagal", error: `Backend tidak terhubung (${e.message}). Halaman belum diperiksa.` };
  }
  result.url = page.url;
  await chrome.storage.session.set({ [`tab${tabId}`]: result });
  const badge = { bahaya: ["!", "#b91c1c"], curiga: ["?", "#a16207"], aman: ["OK", "#166534"], gagal: ["-", "#6b7280"] }[result.status];
  await chrome.action.setBadgeText({ tabId, text: badge[0] }).catch(() => {});
  await chrome.action.setBadgeBackgroundColor({ tabId, color: badge[1] }).catch(() => {});
  return result;
}

async function rescan(tabId, force) {
  const message = { type: "rescan", force };
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
    await chrome.tabs.sendMessage(tabId, message).catch(() => {});
  }
}

// Halaman aplikasi satu-laman (SPA): URL berubah tanpa memuat ulang.
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.url && tab.status === "complete" && /^https?:/.test(change.url)) rescan(tabId, false).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(`tab${tabId}`));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  const fromPanel = sender.url === chrome.runtime.getURL("panel.html");
  let job;
  // URL diambil dari Chrome (sender), bukan dari isi pesan halaman.
  if (msg.type === "page" && sender.tab) job = check(sender.tab.id, { ...msg.page, url: sender.url }, msg.force);
  else if (msg.type === "email" && sender.tab && sender.url.startsWith("https://mail.google.com/"))
    job = check(sender.tab.id, { ...msg.email, url: sender.tab.url }, false);
  else if (msg.type === "rescan" && fromPanel) job = rescan(msg.tabId, true);
  else if (msg.type === "history" && fromPanel) job = api("/history");
  else return;
  job.then((data) => reply({ ok: true, data }), (e) => reply({ ok: false, error: e.message }));
  return true;
});
