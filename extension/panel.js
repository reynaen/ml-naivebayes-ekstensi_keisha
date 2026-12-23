const $ = (id) => document.getElementById(id);
const LABEL = { bahaya: "Bahaya", curiga: "Curiga", aman: "Aman", gagal: "Gagal diperiksa" };
const pct = (v) => `${Math.round(v * 100)}%`;
let tabId;

async function refresh() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  tabId = tab?.id;
  const stored = (await chrome.storage.session.get(`tab${tabId}`))[`tab${tabId}`];
  const r = stored && stored.url === tab.url ? stored : null;
  $("verdict").className = r?.status || "";
  $("status").textContent = r ? LABEL[r.status] : "Belum diperiksa";
  $("host").textContent = /^https?:/.test(tab?.url) ? new URL(tab.url).hostname : "";
  $("nb").textContent = r?.nb == null ? r?.error || "–" : `Kemungkinan phishing ${pct(r.nb)}`;
  $("gemini").textContent = !r?.gemini ? "–" : r.gemini.ok ? `${pct(r.gemini.risk)}. ${r.gemini.note}` : r.gemini.note;
  $("clues").textContent = r?.clues?.length ? r.clues.map((c) => `"${c}"`).join("  ") : "–";

  const reply = await chrome.runtime.sendMessage({ type: "history" });
  $("history").replaceChildren(...(reply?.ok ? reply.data : []).map((h) =>
    Object.assign(document.createElement("li"), { textContent: `${LABEL[h.status]} · ${h.url}` })));
}

$("scan").onclick = () => chrome.runtime.sendMessage({ type: "rescan", tabId });
chrome.storage.local.get({ gemini: true }).then((s) => ($("useGemini").checked = s.gemini));
$("useGemini").onchange = (e) => chrome.storage.local.set({ gemini: e.target.checked });
chrome.storage.session.onChanged.addListener(refresh);
chrome.tabs.onActivated.addListener(refresh);
refresh();
