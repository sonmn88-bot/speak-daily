// ===== 공통: 서버 연결, 음성, 화면 전환 =====
const API = "https://speak-daily.sonmn88.workers.dev";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAYMS = 86400000;

const qs = new URLSearchParams(location.search);
let KEY = qs.get("k");
try { if (KEY) localStorage.setItem("sd_k", KEY); else KEY = localStorage.getItem("sd_k"); } catch (e) {}

const S = {};     // 서버 상태와 콘텐츠
let LS = null;    // 진행 중인 학습 세션 (learn.js)
let RUN = 0;      // 화면이 바뀌면 진행 중인 재생·타이머를 멈추는 토큰

// ---------- 데이터 ----------
async function loadAll() {
  const r = await fetch(`${API}/api/state?k=${encodeURIComponent(KEY)}`);
  if (!r.ok) throw new Error(r.status);
  S.st = await r.json();
  S.st.history = S.st.history || []; S.st.srs = S.st.srs || {}; S.st.today = S.st.today || {};
  S.st.mine = { ...loadMineLocal(), ...(S.st.mine || {}) }; S.st.tests = S.st.tests || {}; // 내 문장: 서버 우선, 이 기기 사본으로 보완
  S.n = S.st.n; S.week = Math.ceil(S.n / 7); S.dw = ((S.n - 1) % 7) + 1;
  S.monthly = S.week % 4 === 0 && S.dw >= 6;
  S.weeks = {}; S.chunks = {};
  const ws = Array.from({ length: S.week }, (_, i) => i + 1); // 주차 파일을 동시에 받아 시작 속도 유지
  const errs = new Set(); // 연결 실패(오류·5xx)와 '아직 안 올라옴(404)'을 구분하려고 기록
  const get = (w, url) => fetch(url, { cache: "no-cache" }).then(r => (r.ok ? r.json() : (r.status >= 500 && errs.add(w), null))).catch(() => { errs.add(w); return null; });
  const pub = w => get(w, `content/w${String(w).padStart(2, "0")}.json`);
  // 맞춤 레슨: 서버가 비공개 저장소에서 내 레슨을 주면 그걸 쓰고, 없으면 공개 레슨
  const mine = w => get(w, `${API}/api/week?k=${encodeURIComponent(KEY)}&w=${w}`);
  const got = await Promise.all(ws.map(async w => (S.st.privateContent && (await mine(w))) || pub(w)));
  S.loadErr = ws.filter((w, i) => !got[i] && errs.has(w)); // 받지 못한 주차 (연결 문제)
  got.forEach((d, i) => {
    if (!d) return; const w = ws[i]; S.weeks[w] = d;
    for (const dd of d.days) for (const c of dd.chunks || []) S.chunks[c.id] = { ...c, week: w };
  });
  S.today = (S.weeks[S.week] || { days: [] }).days.find(x => x.day === S.dw) || null;
}
const dayN = (w, d) => (w - 1) * 7 + d;
const dateOfN = n => new Date(Date.parse(S.st.date) - (S.n - n) * DAYMS).toISOString().slice(0, 10);
function streak() {
  const ds = new Set(S.st.history.map(h => h.date));
  let d = Date.parse(S.st.date);
  if (!ds.has(S.st.date)) d -= DAYMS; // 오늘 아직 안 했으면 어제부터 셈
  let c = 0;
  while (ds.has(new Date(d).toISOString().slice(0, 10))) { c++; d -= DAYMS; }
  return c;
}

// ---------- 음성 ----------
let VA = null, VB = null, VC = null; // A=상대(여), B=나, C=상대(남)
const BAD = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Good News|Jester|Organ|Superstar|Trinoids|Whisper|Wobble|Zarvox|Grandpa|Grandma|Eddy|Flo|Reed|Rocko|Sandy|Shelley|Fred|Junior|Ralph|Kathy/i;
const FEMALE = ["Ava", "Samantha", "Allison", "Zoe", "Susan", "Nicky", "Joelle", "Noelle", "Karen", "Moira", "Kate", "Serena"];
const MALE = ["Evan", "Nathan", "Tom", "Aaron", "Alex", "Daniel", "Oliver", "Arthur", "Lee"];
const enVoices = () => speechSynthesis.getVoices().filter(x => /^en/i.test(x.lang) && !BAD.test(x.name));
function vScore(v, names) {
  let s = 0; const i = names.findIndex(n => v.name.includes(n));
  if (i >= 0) s += 100 - i;
  if (/Premium/i.test(v.name)) s += 50; else if (/Enhanced/i.test(v.name)) s += 30;
  if (/en-US/i.test(v.lang)) s += 10;
  return s;
}
function pickVoices() {
  const v = enVoices();
  const best = names => v.slice().sort((a, b) => vScore(b, names) - vScore(a, names))[0] || null;
  VA = best(FEMALE); VB = best(MALE);
  if (VB === VA) VB = v.find(x => x !== VA) || VA;
  VC = v.slice().sort((a, b) => vScore(b, MALE) - vScore(a, MALE)).find(x => x !== VB && x !== VA) || VB;
  try {
    const a = localStorage.getItem("sd_va"), b = localStorage.getItem("sd_vb");
    if (a) VA = v.find(x => x.name === a) || VA;
    if (b) VB = v.find(x => x.name === b) || VB;
  } catch (e) {}
}
if ("speechSynthesis" in window) { pickVoices(); speechSynthesis.onvoiceschanged = pickVoices; }

// 음성 재생은 전부 speak()를 거침: AI 음성 파일(서버 /api/voice)이 먼저, 없거나 늦으면 기기 음성(deviceSpeak)
const VMAP = new Map(), VREQ = new Map(); // 받은 음성 (id → 주소, 서버에 없으면 null) · 받는 중
let SPT = 0; // 멈추기·새 재생이 들어오면 기다리던 재생은 취소
// 내 목소리 남(B)/여(F). 전에 기기 음성에서 여자 목소리를 골라 뒀으면 여자로 시작
let MYV = "B";
try { MYV = localStorage.getItem("sd_myv") || (FEMALE.some(n => (localStorage.getItem("sd_vb") || "").includes(n)) ? "F" : "B"); } catch (e) {}
const voiceOfMe = who => (who === "B" ? MYV : who);
function voiceId(v, text) { // speak-content tools/voice.py의 voice_id와 반드시 같은 계산
  const s = `1|${v}|${text}`; let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(16).padStart(14, "0");
}
function loadVoice(id) {
  if (VMAP.has(id)) return Promise.resolve(VMAP.get(id));
  if (!VREQ.has(id)) VREQ.set(id, fetch(`${API}/api/voice?k=${encodeURIComponent(KEY)}&id=${id}`)
    .then(async r => { if (r.ok) VMAP.set(id, URL.createObjectURL(await r.blob())); else if (r.status === 404) VMAP.set(id, null); return VMAP.get(id) || null; })
    .catch(() => null).finally(() => VREQ.delete(id)));
  return VREQ.get(id);
}
// 레슨을 열 때 미리 받아 두기: [[who, 문장], ...] (한 번에 4개씩). 받아 두면 느린 곳·끊긴 곳에서도 바로 나옴
async function preloadVoices(list) {
  const ids = [...new Set(list.filter(x => x[1]).map(([w, t]) => voiceId(voiceOfMe(w), t)))].filter(id => !VMAP.has(id));
  await Promise.all([0, 1, 2, 3].map(async () => { while (ids.length) await loadVoice(ids.shift()); }));
}
// 아이폰은 손으로 누른 순간 한 번 재생한 플레이어만 나중에 혼자 재생할 수 있어서, 플레이어 하나를 열어 두고 계속 씀
const VEL = new Audio(); let VOPEN = false;
document.addEventListener("click", () => {
  if (VOPEN || isSilent() || CUR_AUDIO || !/^#(learn|radio|cards|mtest|stats)/.test(location.hash)) return;
  VOPEN = true; VEL.src = "data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YaAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"; VEL.play().catch(e => { if (e.name === "NotAllowedError") VOPEN = false; });
}, true);
function cutAudio() { // 나오던 소리(기기 음성·파일)를 끊고 그 재생을 끝냄
  try { speechSynthesis.cancel(); } catch (e) {}
  if (CUR_AUDIO) { const a = CUR_AUDIO; CUR_AUDIO = null; try { a.pause(); } catch (e) {} a._end(); }
}
function playVoice(url, rate, instead) {
  return new Promise(res => {
    cutAudio();
    let done = false, at = -1, stuck = 0;
    const t = setInterval(() => { if (VEL.currentTime !== at) { at = VEL.currentTime; stuck = 0; } else if (++stuck >= 6) end(); }, 500); // 전화 등으로 3초 멈춰 있으면 다음으로
    const fin = f => { if (done) return; done = true; clearInterval(t); if (VEL._end === end) { VEL.onended = VEL.onerror = VEL.onloadedmetadata = null; if (CUR_AUDIO === VEL) CUR_AUDIO = null; } f(); };
    const end = () => fin(res), bad = () => fin(() => instead().then(res));
    VEL._end = VEL.onended = end; VEL.onerror = bad;
    VEL.onloadedmetadata = () => { VEL.playbackRate = rate; };
    VEL.src = url; VEL.defaultPlaybackRate = VEL.playbackRate = rate; VEL.preservesPitch = VEL.webkitPreservesPitch = true;
    CUR_AUDIO = VEL; VEL.play().catch(e => (e.name === "AbortError" ? end() : bad()));
  });
}
function speak(text, o = {}) {
  const { rate = 1, who = "A" } = o, my = ++SPT;
  const dev = () => { if (my !== SPT) return Promise.resolve(); if (CUR_AUDIO) cutAudio(); return deviceSpeak(text, o); };
  if (who === "K" || !KEY) return dev();
  const id = voiceId(voiceOfMe(who), text), go = url => (my !== SPT ? null : url ? playVoice(url, rate, dev) : dev());
  if (VMAP.has(id)) return Promise.resolve(go(VMAP.get(id)));
  return Promise.race([loadVoice(id), sleep(2500)]).then(go);
}
function deviceSpeak(text, { rate = 1, who = "A" } = {}) {
  return new Promise(res => {
    if (!("speechSynthesis" in window)) return res();
    const u = new SpeechSynthesisUtterance(text);
    const ko = who === "K"; // K = 한국어 안내 음성
    u.lang = ko ? "ko-KR" : "en-US"; u.rate = rate;
    const v = ko ? speechSynthesis.getVoices().find(x => /^ko/i.test(x.lang)) : who === "B" ? VB : who === "C" ? VC : VA; if (v) u.voice = v;
    const t = setTimeout(res, 2000 + (ko ? text.length * 180 : text.split(" ").length * 700) / rate); // iOS onend 누락 대비
    u.onend = u.onerror = () => { clearTimeout(t); res(); };
    speechSynthesis.speak(u);
  });
}
// ---------- 내 문장 (표현으로 직접 만든 문장): 서버에 저장 + 이 기기에 사본 ----------
const MKEY = () => "sd_mine_" + String(KEY || "").slice(0, 10);
function loadMineLocal() { try { return JSON.parse(localStorage.getItem(MKEY()) || "{}") || {}; } catch (e) { return {}; } }
async function saveMine(id, text) {
  S.st.mine = S.st.mine || {}; if (text) S.st.mine[id] = text; else delete S.st.mine[id];
  try { localStorage.setItem(MKEY(), JSON.stringify(S.st.mine)); } catch (e) {}
  try { const r = await fetch(`${API}/api/mine?k=${encodeURIComponent(KEY)}`, { method: "POST", body: JSON.stringify({ id, text }) }); return r.ok; } catch (e) { return false; }
}
let CUR_AUDIO = null; // 재생 중인 녹음 (멈추기용)
const stopAudio = () => { SPT++; cutAudio(); };
// 듣기 버튼: 누르면 하던 소리를 끊고 재생, 재생 중엔 '멈추기'(다시 누르면 멈춤), 끝나면 원래대로
let PB = null, PBT = 0;
function resetPB() {
  const b = PB; PB = null; if (!b) return;
  b.setAttribute("aria-pressed", "false"); if (b.isConnected) b.innerHTML = b._label;
}
function listenBtn(b, play, compact = false) {
  if (!b) return;
  if (PB !== b) b._label = b.innerHTML;
  b.setAttribute("aria-pressed", PB === b ? "true" : "false");
  b.onclick = async () => {
    if (PB === b) { PBT++; stopAudio(); resetPB(); return; }
    stopAudio(); resetPB();
    const my = ++PBT; PB = b; b.setAttribute("aria-pressed", "true");
    b.innerHTML = compact ? ic("stop") : `${ic("stop")} 멈추기`;
    try { await play(); } catch (e) {}
    if (my === PBT) resetPB();
  };
}
const press = (b, on) => { b.classList.toggle("sel", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }; // 고르는 버튼 상태
const scrollMode = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
// 보기 고른 뒤: 정답·내 답은 또렷하게(테두리·아이콘·읽어주는 글자), 나머지만 흐리게
function settleOpt(x, right, mine) {
  x.disabled = true;
  if (!right && !mine) return;
  x.classList.add(right ? "right" : "wrong");
  x.insertAdjacentHTML("beforeend", `<span class="mk">${ic(right ? "check" : "x")}<span class="sr">${right ? (mine ? "정답, 내 답" : "정답") : "내 답"}</span></span>`);
}
// 조용한 모드: 말하기 대신 단어 조각 맞추기, 자동 재생 끔
const isSilent = () => { try { return localStorage.getItem("sd_silent") === "1"; } catch (e) { return false; } };
const setSilent = v => { try { localStorage.setItem("sd_silent", v ? "1" : "0"); } catch (e) {} };
const auto = (text, w) => (LS && LS.silent ? Promise.resolve() : speak(text, { who: w }));

// ---------- 녹음 (발음 비교·월간 테스트) ----------
let CUR_REC = null;
async function recStart() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mr = new MediaRecorder(stream), parts = [];
  mr.ondataavailable = e => e.data.size && parts.push(e.data);
  mr.start();
  const rec = {
    stop: () => new Promise(res => {
      if (mr.state === "inactive") return res(null);
      mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); CUR_REC = null; res(new Blob(parts, { type: mr.mimeType || "audio/mp4" })); };
      mr.stop();
    })
  };
  CUR_REC = rec;
  return rec;
}
function playUrl(url) {
  return new Promise(res => {
    const a = new Audio(url), end = () => { if (CUR_AUDIO === a) CUR_AUDIO = null; res(); };
    a.onended = a.onerror = end; a._end = end; CUR_AUDIO = a; a.play().catch(end);
  });
}
const playBlob = blob => playUrl(URL.createObjectURL(blob));
// 서버에 저장된 녹음: iPhone은 범위 요청 없는 오디오 주소를 재생 못 할 수 있어서 먼저 받아서 재생
// still(): 받는 사이 멈추기를 눌렀으면 재생하지 않음
const playRemote = (url, still = () => true) => fetch(url).then(r => (r.ok ? r.blob() : Promise.reject(r.status))).then(b => (still() ? playBlob(b) : null));

// ---------- 아이콘 (선 아이콘, 글자색을 따름) ----------
const IC = {
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.2a2.8 2.8 0 0 1 5.4 1c0 1.9-2.7 2.6-2.7 4"/><path d="M12 17.4h.01"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  speaker: '<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  play: '<path d="M7 5l12 7-12 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5V16h8v-2.5A6 6 0 0 0 12 3z"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2"/>', book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  slow: '<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2 2"/>', cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1"/><rect x="17" y="14" width="4" height="6" rx="1"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
};
const ic = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ""}</svg>`;

function voicePanel(box) {
  if (box.innerHTML) { box.innerHTML = ""; return; }
  box.innerHTML = `<div class="card"><label>내 목소리<select id="sm"><option value="B">남자</option><option value="F">여자</option></select></label>
    <div class="row"><button id="t1">${ic("play")} 상대</button><button id="t2">${ic("play")} 나</button></div>
    <p class="muted">AI가 만든 음성이에요. 직접 만든 내 문장이나 연결이 느릴 때는 아래 기기 음성이 나와요.</p></div><div id="dv"></div>`;
  $("#sm").value = MYV; $("#sm").onchange = () => { MYV = $("#sm").value; try { localStorage.setItem("sd_myv", MYV); } catch (e) {} if (LS) LS.pre = false; };
  listenBtn($("#t1"), () => speak("Hey! Long time no see. How've you been?", { who: "A" }));
  listenBtn($("#t2"), () => speak("No way! Good for you!", { who: "B" }));
  box = $("#dv");
  const all = enVoices();
  if (!all.length) return;
  const opts = sel => all.map(v => `<option value="${esc(v.name)}"${v === sel ? " selected" : ""}>${esc(v.name)} (${esc(v.lang)})</option>`).join("");
  box.innerHTML = `<div class="card"><label>기기 음성 · 상대<select id="sa">${opts(VA)}</select></label><button id="ta">${ic("play")} 미리듣기</button>
    <label>기기 음성 · 나<select id="sb">${opts(VB)}</select></label><button id="tb">${ic("play")} 미리듣기</button>
    <p class="muted">이 브라우저에서 쓸 수 있는 음성 ${all.length}개. 고른 음성은 이 기기에 저장돼요.</p></div>`;
  const set = (id, key, isA) => { const v = all.find(x => x.name === $(id).value); if (isA) VA = v; else VB = v; try { localStorage.setItem(key, v.name); } catch (e) {} };
  $("#sa").onchange = () => set("#sa", "sd_va", true);
  $("#sb").onchange = () => set("#sb", "sd_vb", false);
  listenBtn($("#ta"), () => deviceSpeak("Hey! Long time no see. How've you been?", { who: "A" }));
  listenBtn($("#tb"), () => deviceSpeak("No way! Good for you!", { who: "B" }));
}

// ---------- 행동 기록 (관리자 분석용) ----------
let EVQ = [];
function track(type, data = {}) { EVQ.push({ t: Date.now(), type, ...data }); if (EVQ.length >= 40) flush(); }
function flush() { // text/plain 전송이라 페이지를 닫는 순간에도 보내짐
  if (!EVQ.length || !KEY) return;
  const url = `${API}/api/events?k=${encodeURIComponent(KEY)}`, body = JSON.stringify({ events: EVQ }); EVQ = [];
  try { if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) fetch(url, { method: "POST", body, keepalive: true }); } catch (e) {}
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "hidden") return;
  if (LS && !LS.practice) track("leave", { lesson: LS.n, step: (LS.steps[LS.step] || [""])[0] });
  flush();
});
function device() {
  const ua = navigator.userAgent;
  const d = /iPhone/.test(ua) ? "iPhone" : /iPad|Macintosh.*Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /Android/.test(ua) ? "Android" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : "기타";
  const app = /KAKAOTALK/i.test(ua) ? "카톡" : navigator.standalone || matchMedia("(display-mode: standalone)").matches ? "홈앱" : "브라우저";
  return { dev: d, app };
}

// ---------- 화면 전환 ----------
const ROUTES = {};
// 오류 화면: 할 일 한 줄 + 다시 시도, 개발용 코드는 작게
function fail(msg, desc = "", code = "", canRetry = true) {
  $("#view").innerHTML = `<div class="card"><p class="ko">${esc(msg)}</p>${desc ? `<p class="muted">${esc(desc)}</p>` : ""}
    ${canRetry ? `<button class="go" id="retry">다시 시도</button>` : ""}${code ? `<p class="err">오류 코드 ${esc(code)}</p>` : ""}</div>`;
  if (canRetry) $("#retry").onclick = retry;
}
const SKEL = `<div class="skel" role="status" aria-label="불러오는 중"><div class="sk-head"><span class="sk-b"></span><span class="sk-l"></span></div><div class="sk-c"></div></div>`;
function retry() { stopAudio(); window.scrollTo(0, 0); $("#view").innerHTML = SKEL; boot(true); }
// 레슨 자료를 연결 문제로 못 받았을 때 (홈·학습 탭 공통)
const netErr = () => !S.today && (S.loadErr || []).includes(S.week);
const NETERR_T = "레슨 자료를 못 받았어요", NETERR_D = "와이파이나 데이터를 확인해 주세요. 진도는 그대로예요.";
function route() {
  stopAudio(); RUN++;
  if (CUR_REC) CUR_REC.stop();
  const parts = (location.hash.slice(1) || "home").split("/");
  const name = ROUTES[parts[0]] ? parts[0] : "home";
  const tabOf = { cards: "home", radio: "home", mtest: "home", profile: "home", checkin: "home", note: "home", help: "home", test: "home", me: "home" }[name] || name;
  document.querySelectorAll(".tab").forEach(t => { const on = t.dataset.r === tabOf; t.classList.toggle("on", on); on ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current"); });
  track("view", { r: name });
  ROUTES[name]($("#view"), parts.slice(1));
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);

async function boot(again) {
  if (!KEY) return fail("카톡 알림 속 버튼을 눌러 열어주세요", "한 번 열면 이 기기에 저장돼서, 다음부터는 바로 열려요.", "", false);
  try { await loadAll(); }
  catch (e) {
    if (/^40[13]$/.test(e.message)) return fail("접속 정보가 맞지 않아요", "카톡 알림 속 버튼으로 다시 열어주세요.", e.message, false);
    return fail("서버에 연결하지 못했어요", NETERR_D, e.message);
  }
  if (!again) { track("open", { src: qs.get("src") || "direct", lesson: S.n, ...device() }); flush(); }
  route();
}
