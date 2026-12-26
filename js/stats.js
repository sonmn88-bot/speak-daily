// ===== 홈 탭 + 분석 탭 =====
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const kstHour = t => new Date(t + 9 * 3600000).getUTCHours() + new Date(t + 9 * 3600000).getUTCMinutes() / 60;
const dayLabel = d => (d <= 5 ? `${d}일` : d === 6 ? "주간" : "누적");

// ---------- 홈 ----------
ROUTES.home = el => {
  const t = S.st.today, done = !!t.done, srs = S.st.srs, cnt = t.lessons || (done ? 1 : 0);
  const dueCount = Object.values(srs).filter(it => it.due <= S.st.date && !it.grad).length;
  const weekDone = [1, 2, 3, 4, 5, 6, 7].filter(d => dayN(S.week, d) < S.n).length;
  const resume = (LS && !LS.practice && LS.n === S.n) || loadResume();
  const nerr = netErr(); // 연결 문제로 오늘 자료를 못 받음 → '다 끝냈어요' 대신 다시 시도
  const startLabel = nerr ? "다시 시도" : !S.today ? "준비된 레슨을 모두 끝냈어요" : resume ? "이어서 학습하기" : done ? `레슨 ${S.n} 미리 하기` : `레슨 ${S.n} 시작`;
  const D = S.today || {}, ch = D.chunks || [];
  // 첫 화면의 주인공: 오늘의 첫 표현(학습일) 또는 오늘 대화의 내 첫 표현(복습일)
  const heroEn = ch.length ? ch[0].en : ((D.lines || []).find(l => l.sp === "B" && (l.chunks || []).length) || {}).en || "";
  const heroKo = ch.length ? ch[0].ko : "";
  const heroHTML = heroEn ? (() => { const w = heroEn.replace(/~/g, "…").split(" "), k = Math.max(1, Math.ceil(w.length / 2)); return `${esc(w.slice(0, w.length - k).join(" "))}${w.length > k ? "<br>" : ""}<em>${esc(w.slice(-k).join(" "))}</em>`; })() : "";
  const size = heroEn.length > 34 ? "s" : heroEn.length > 22 ? "m" : "";
  const meta = ch.slice(1, 4).map(c => `<span>${esc(c.en.replace(/[.!?]$/, "").replace(/~/g, "…"))}</span>`).join("");
  el.innerHTML = `${S.st.owner ? `<a class="gear" href="admin.html" aria-label="관리자 페이지">${ic("gear", 22)}</a>` : ""}<a class="hbtn ${S.st.owner ? "o" : ""}" href="#help" aria-label="사용법 도움말">${ic("help", 22)}</a>
    <div class="wkhead" style="padding-right:${S.st.owner ? 96 : 48}px"><span class="wbadge" aria-hidden="true">${S.week}</span><span class="wt"><b>${S.week}주차${(S.weeks[S.week] || {}).theme ? ` · ${esc(S.weeks[S.week].theme)}` : ""}</b>레슨 ${S.n} · ${S.dw <= 5 ? `${S.dw}번째 정거장` : S.week % 4 === 0 ? "한 달 총복습 구간" : "복습 구간"}</span></div>
    <ol class="route" style="--p:${(S.dw - 1) / 6}" aria-label="이번 주 진도 ${S.dw}/7">${[1, 2, 3, 4, 5, 6, 7].map(d => `<li class="${d < S.dw ? "pass" : d === S.dw ? "cur" : ""}"><i></i>${d <= 5 ? d : S.week % 4 === 0 ? "총복습" : "복습"}</li>`).join("")}</ol>
    <section class="hcard">
    <div class="eyebrow">${ch.length ? "Today's line" : "Today"}</div>
    ${nerr ? `<div class="hero ko-hero">${NETERR_T}</div><p class="hero-sub">${NETERR_D}</p>` : `${heroEn ? `<div class="hero ${size}" lang="en">${heroHTML}</div>` : `<div class="hero ko-hero">${esc(D.title || S.st.label)}</div>`}
    <p class="hero-sub">${heroKo ? `<b>${esc(heroKo)}</b> ` : ""}${esc(D.title || S.st.label)}${ch.length ? ` · 표현 ${ch.length}개` : ""}</p>`}
    ${meta ? `<div class="hmeta">비슷하게 ${meta}</div>` : ""}
    <button class="go big" id="start" ${S.today || nerr ? "" : "disabled"}><span>${startLabel}</span><span class="arr">→</span></button>
    </section>
    <p class="muted" style="margin-top:10px">${done ? `오늘 ${cnt}레슨 완료 · 오늘 알림은 더 오지 않아요${cnt >= SOFT_PER_DAY ? " · 몰아서 하기보다 복습을 추천해요" : ""}` : `오늘 과제가 남아 있어요 · 받은 알림 ${t.alarms || 0}번`}</p>
    <div id="gate"></div>
    <div class="stats3"><div><b>${weekDone}/7</b><small>이번 주</small></div><div><b>${dueCount}</b><small>복습할 표현</small></div><div><b>${streak()}</b><small>연속 일수</small></div></div>
    <div class="sec">Next stops</div>
    ${todayRows()}${missionRow()}${S.st.monthly && S.st.monthly[S.st.date.slice(0, 7)] ? "" : rowHTML("mt", "이번 달 기준 테스트", "같은 질문 3개에 답해 녹음 · 달마다 비교 · 약 5분", "→")}
    <div class="sec">On the go</div>
    ${rowHTML("lm", "듣기 모드", "이어폰으로 듣고 내 차례에 먼저 말하기", "→")}${rowHTML("cd", "표현 카드", "배운 표현 넘겨보기", "→")}
    <div class="sec">Mode</div>
    <div class="row seg"><button id="mv" class="${isSilent() ? "" : "sel"}" aria-pressed="${!isSilent()}">소리 모드</button><button id="ms" class="${isSilent() ? "sel" : ""}" aria-pressed="${isSilent()}">조용한 모드</button></div>
    <div id="mconf"></div><p class="muted">밖에서 소리 내기 어려울 땐 조용한 모드(입력·선택으로 진행). 주 3일 이상은 소리 모드를 추천해요.</p>`;
  const mode = v => {
    if (isSilent() === v) return;
    const busy = (LS && !LS.practice && LS.n === S.n) || loadResume();
    const apply = () => { clearResume(); if (LS && !LS.practice) LS = null; setSilent(v); ROUTES.home(el); };
    if (!busy) return apply();
    const box = $("#mconf"); // 진행 중인 레슨이 있으면 먼저 확인
    box.innerHTML = `<p class="muted gate">진행 중인 레슨은 처음부터 다시 시작돼요. 모드를 바꿀까요?</p><div class="row"><button id="mno">그대로 두기</button><button class="go2" id="myes">바꾸기</button></div>`;
    $("#mno").onclick = () => { box.innerHTML = ""; }; $("#myes").onclick = apply;
  };
  $("#mv").onclick = () => mode(false); $("#ms").onclick = () => mode(true);
  $("#cd").onclick = () => location.hash = "cards";
  $("#lm").onclick = () => location.hash = "radio";
  if ($("#mt")) $("#mt").onclick = () => location.hash = "mtest";
  const go = () => {
    if (LS && LS.practice) LS = null;
    if (done && !resume && S.today) { startLesson(); } // 오늘 과제 뒤 미리 하기: 바로 다음 레슨 시작
    location.hash = "learn";
  };
  $("#start").onclick = () => { if (nerr) return retry(); if (resume || !lessonGate($("#gate"), go)) go(); }; // 질문지·3일 체크가 남았으면 시작 전에 한 번 안내
  bindIntro();
  bindPersonaCard();
};

function rowHTML(id, t1, t2, mark, cls = "", attr = "") { return `<button class="lrow ${cls}" id="${id}" ${attr}><span class="lt"><b>${esc(t1)}</b><small>${esc(t2)}</small></span><span class="lm">${mark}</span></button>`; }
function missionRow() {
  const m = [...S.st.history].reverse().find(h => h.stats && h.stats.mission);
  return m ? `<div class="lrow static t"><span class="lt"><b>실전 미션</b><small>“${esc(m.stats.mission)}” ${m.date === S.st.date ? "내일까지" : "다음 학습 전까지"} 한 번 써보기</small></span><span class="lm">MISSION</span></div>` : "";
}
function analyze() {
  const H = S.st.history, srs = S.st.srs, date = S.st.date;
  const res = { O: 0, T: 0, X: 0 };
  H.forEach(h => Object.values(h.results || {}).forEach(r => res[r]++));
  const totalR = res.O + res.T + res.X;
  const listenH = H.filter(h => h.stats && h.stats.listenTries > 0);
  const listen1 = pct(listenH.filter(h => h.stats.listenTries === 1).length, listenH.length);
  const items = Object.entries(srs).filter(([id]) => S.chunks[id]);
  const mastered = items.filter(([, it]) => it.grad).length;
  const risk = items.filter(([, it]) => !it.grad && (it.due < date || it.x >= 2))
    .map(([id, it]) => ({ c: S.chunks[id], it, why: it.due < date ? `복습 ${Math.round((Date.parse(date) - Date.parse(it.due)) / DAYMS)}일 밀림` : `${it.x}번 틀림` }));
  const mins = H.map(h => (h.stats || {}).minutes).filter(x => x > 0 && x < 120); // 이어하기로 생긴 비정상 값 제외
  const alarms = H.map(h => h.alarms || 0);
  const hours = H.filter(h => h.doneAt).map(h => kstHour(h.doneAt));
  const measures = H.filter(h => h.measure).map(h => ({ date: h.date, ...h.measure }));
  const last7 = H.slice(-7), r7 = { O: 0, T: 0, X: 0 };
  last7.forEach(h => Object.values(h.results || {}).forEach(r => r7[r]++));
  const x7 = pct(r7.X, r7.O + r7.T + r7.X);
  const mAns = H.filter(h => h.stats && typeof h.stats.missionPrev === "boolean");
  const mission = { n: mAns.length, used: mAns.filter(h => h.stats.missionPrev).length };
  const last7m = H.slice(-7).map(h => (h.stats || {}).mode || "voice");
  const voice = { all: pct(H.filter(h => ((h.stats || {}).mode || "voice") === "voice").length, H.length), last7: last7m.filter(m => m === "voice").length, n7: last7m.length };
  return { H, res, totalR, listen1, listenN: listenH.length, items, mastered, risk, mins, alarms, hours, measures, x7, mission, voice };
}

function diagnose(a) {
  const out = [];
  if (!a.H.length) return ["첫 학습을 마치면 진단이 시작돼요."];
  const s = streak();
  if (s >= 7) out.push(`${s}일 연속 학습 중이에요. 습관이 자리 잡는 구간이에요.`);
  else if (s === 0) out.push("연속 기록이 끊겼어요. 오늘 한 번만 하면 다시 시작돼요.");
  const overdue = a.risk.filter(r => r.it.due < S.st.date).length;
  if (overdue >= 5) out.push(`복습이 ${overdue}개 밀려 있어요. 밀린 표현은 워밍업에 자동으로 나오니, 하루도 빠지지 않는 게 가장 효과적이에요.`);
  if (a.listenN >= 3 && a.listen1 < 60) out.push(`듣기 첫 시도 정답률이 ${a.listen1}%예요. 대화를 처음 들을 때 핵심 단어 하나만 잡는 데 집중해보세요.`);
  if (a.H.length >= 3 && a.x7 >= 30) out.push(`최근 7일 인출에서 못 한 비율이 ${a.x7}%예요. 섀도잉을 보통 속도로 한 번 더 하고 인출로 넘어가 보세요.`);
  else if (a.H.length >= 3 && a.x7 <= 10) out.push(`최근 7일 인출 실패율이 ${a.x7}%로 낮아요. 즉흥 단계에서 새 표현을 더 섞어보세요.`);
  const am = avg(a.alarms);
  if (a.H.length >= 3 && am >= 2) out.push(`평균 ${am.toFixed(1)}번째 알림쯤 완료하고 있어요. 첫 알림 시간을 실제 학습 시간에 맞추면 알림 부담이 줄어요.`);
  if (a.measures.length >= 2) {
    const f = a.measures[0], l = a.measures[a.measures.length - 1];
    if (l.pauses < f.pauses) out.push(`60초 발화의 멈춤이 ${f.pauses}번에서 ${l.pauses}번으로 줄었어요.`);
    if (l.used > f.used) out.push(`60초 발화에서 쓴 표현이 ${f.used}개에서 ${l.used}개로 늘었어요.`);
  }
  if (a.voice.n7 >= 5 && a.voice.last7 < 3) out.push(`최근 ${a.voice.n7}레슨 중 소리 모드가 ${a.voice.last7}번이에요. 조용한 모드는 기억엔 좋지만 입으로 말하는 연습을 대신하진 못해요. 일주일에 사흘 이상은 소리 모드로 해보세요.`);
  if (a.mission.n >= 3) {
    const r = pct(a.mission.used, a.mission.n);
    out.push(r >= 60 ? `실전 미션을 ${r}% 실천했어요. 배운 표현이 실제 말로 옮겨지고 있어요.` : `실전 미션 실천률이 ${r}%예요. 혼잣말로라도 한 번 써보는 것만으로 기억이 훨씬 오래가요.`);
  }
  if (!out.length) out.push("아직 뚜렷한 약점 신호는 없어요. 지금 흐름을 유지하세요.");
  return out;
}

// ---------- 그래프 (직접 그림) ----------
function stackBar(o, t, x) {
  const n = o + t + x || 1;
  return `<div class="bar"><i style="width:${(o / n) * 100}%;background:var(--o)"></i><i style="width:${(t / n) * 100}%;background:var(--t)"></i><i style="width:${(x / n) * 100}%;background:var(--x)"></i></div>`;
}
function meter(label, v, color) {
  return `<div class="brow"><span>${label}</span><div class="bar"><i style="width:${v}%;background:${color}"></i></div><em>${v}%</em></div>`;
}
function lineChart(series) { // series: [{name, color, values}]
  const all = series.flatMap(s => s.values), max = Math.max(1, ...all), n = series[0].values.length;
  const W = 300, H = 100, x = i => (n === 1 ? W / 2 : (i / (n - 1)) * (W - 20) + 10), y = v => H - 10 - (v / max) * (H - 20);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="주간 측정 추세">${series.map(s =>
    `<polyline fill="none" stroke="${s.color}" stroke-width="3" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>` +
    s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}"/>`).join("")).join("")}</svg>
    <p class="muted">${series.map(s => `<span style="color:${s.color}">●</span> ${s.name}`).join("&nbsp;&nbsp;")}</p>`;
}

// ---------- 분석 탭 ----------
ROUTES.stats = el => {
  const a = analyze();
  const lv = it => (it.grad ? "lvg" : "lv" + it.level);
  let html = `<header><h1>${S.st.date} 기준</h1><h2>분석</h2></header>`;

  // 1. 요약
  html += `<div class="card"><h3>요약</h3><div class="kpi">
    <div><b>${new Set(a.H.map(h => h.date)).size}</b><span>학습한 날 (레슨 ${a.H.length}개)</span></div><div><b>${streak()}</b><span>연속 학습일</span></div>
    <div><b>${a.mastered}/${a.items.length}</b><span>졸업한 표현 / 배운 표현</span></div>
    <div><b>${a.mins.length ? Math.round(avg(a.mins)) : "-"}</b><span>평균 학습 시간(분)</span></div></div></div>`;

  // 9. 진단 (가장 먼저 보이도록 위에 배치)
  html += `<div class="card"><h3>진단</h3><ul class="list">${diagnose(a).map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>`;

  // 2. 숙련도 지도
  html += `<div class="card"><h3>표현 숙련도</h3>`;
  if (!a.items.length) html += `<p class="muted">학습을 마치면 표현이 여기에 쌓여요.</p>`;
  const byWeek = {};
  a.items.forEach(([id, it]) => (byWeek[S.chunks[id].week] = byWeek[S.chunks[id].week] || []).push([id, it]));
  for (const w of Object.keys(byWeek).sort((x, y) => x - y)) {
    html += `<p class="muted">${w}주차 ${esc((S.weeks[w] || {}).theme)}</p><div class="pills">${byWeek[w].map(([id, it]) =>
      `<button class="pill ${lv(it)}" data-id="${id}">${esc(S.chunks[id].en)}</button>`).join("")}</div>`;
  }
  html += `<div id="pd"></div><p class="muted"><span style="color:var(--x)">●</span> 약함 <span style="color:var(--t)">●</span> 익히는 중 <span style="color:var(--o)">●</span> 거의 익힘, 진한 초록은 졸업</p></div>`;

  // 3. 망각 위험
  html += `<div class="card"><h3>망각 위험</h3>${a.risk.length ? `<ul class="list">${a.risk.slice(0, 10).map(r =>
    `<li><b>${esc(r.c.en)}</b> <span class="muted">${esc(r.c.ko)}</span><br><span class="muted">${r.why}</span></li>`).join("")}</ul>` :
    `<p class="muted">밀리거나 반복해서 틀린 표현이 없어요.</p>`}</div>`;

  // 4. 일별 인출 결과
  const recent = a.H.slice(-14).reverse();
  html += `<div class="card"><h3>레슨별 결과 (최근 14회)</h3>${recent.length ? recent.map(h => {
    const c = { O: 0, T: 0, X: 0 }; Object.values(h.results || {}).forEach(r => c[r]++);
    return `<div class="brow"><span>${h.date.slice(5)} L${h.n}</span>${stackBar(c.O, c.T, c.X)}<em>${c.O}/${c.O + c.T + c.X}</em></div>`;
  }).join("") + `<p class="muted"><span style="color:var(--o)">●</span> O <span style="color:var(--t)">●</span> △ <span style="color:var(--x)">●</span> X, 오른쪽 숫자는 O 개수 / 전체</p>` :
    `<p class="muted">아직 기록이 없어요.</p>`}</div>`;

  // 5. 단계별 병목
  html += `<div class="card"><h3>단계별 강약</h3>
    ${meter("듣기", a.listen1, "var(--line)")}${meter("인출 O", pct(a.res.O, a.totalR), "var(--o)")}${meter("인출 X", pct(a.res.X, a.totalR), "var(--x)")}
    <p class="muted">듣기는 맥락 질문을 한 번에 맞힌 비율이에요. 둘 중 낮은 쪽이 지금의 병목이에요.</p></div>`;

  // 6. 주제별 강약
  const themes = Object.keys(byWeek).sort((x, y) => x - y).map(w => ({
    name: `${w}주 ${(S.weeks[w] || {}).theme || ""}`,
    v: Math.round((avg(byWeek[w].map(([, it]) => (it.grad ? 4 : it.level))) / 4) * 100)
  }));
  html += `<div class="card"><h3>주제별 숙련도</h3>${themes.length ? themes.map(t => meter(esc(t.name), t.v, "var(--line)")).join("") :
    `<p class="muted">아직 기록이 없어요.</p>`}</div>`;

  // 7. 주간 측정 추세
  html += `<div class="card"><h3>60초 발화 추세</h3>${a.measures.length >= 2 ? lineChart([
    { name: "멈춤 횟수", color: "var(--x)", values: a.measures.map(m => m.pauses) },
    { name: "사용 표현 수", color: "var(--o)", values: a.measures.map(m => m.used) },
    { name: "자신감", color: "var(--now)", values: a.measures.map(m => m.confidence) }]) :
    `<p class="muted">매주 7일차 측정이 두 번 이상 쌓이면 그래프가 보여요. 지금 ${a.measures.length}번.</p>`}</div>`;

  // 8. 학습 습관
  const ac = [0, 1, 2, 3, 4].map(k => a.alarms.filter(x => (k < 4 ? x === k : x >= 4)).length);
  const avgH = a.hours.length ? avg(a.hours) : null;
  html += `<div class="card"><h3>학습 습관</h3>
    <p class="muted">${avgH === null ? "아직 기록이 없어요." : `평균 완료 시각은 ${Math.floor(Math.round(avgH * 60) / 60) % 24}시 ${String(Math.round(avgH * 60) % 60).padStart(2, "0")}분쯤이에요.`}</p>
    ${a.H.length ? ac.map((c, k) => meter(k === 0 ? "알림 전" : k < 4 ? `${k}번째 뒤` : "4번 이상", pct(c, a.H.length), "var(--now)")).join("") : ""}
    <p class="muted">완료하기 전까지 받은 알림 수 기준이에요.</p>
    ${a.mission.n ? meter("실전 미션", pct(a.mission.used, a.mission.n), "var(--o)") : ""}
    ${a.H.length ? meter("소리 모드", a.voice.all, "var(--line)") : ""}</div>`;
  const df = difficulty();
  html += `<div class="card"><h3>현재 난이도: ${df.lv}</h3><p class="muted">${esc(df.why)}</p></div>`;
  html += monthlyCard();

  // 월간 요약 코드
  html += `<div class="card"><h3>월간 심층 분석</h3><p class="muted">한 달에 한 번 아래 코드를 복사해서 Claude에게 "월간 분석" 요청과 함께 붙여넣으세요. 다음 달 커리큘럼 조정에 써요.</p>
    <button class="go2" id="cp">요약 코드 복사</button><p class="muted" id="cpm"></p></div>`;

  el.innerHTML = html;

  el.querySelectorAll(".pill").forEach(b => b.onclick = () => {
    const c = S.chunks[b.dataset.id], it = S.st.srs[b.dataset.id];
    $("#pd").innerHTML = `<div class="card" style="background:var(--bg)"><p class="ko">${esc(c.en)}</p><p class="muted">${esc(c.ko)}${c.note ? `<br>${esc(c.note)}` : ""}<br>O ${it.o} / △ ${it.t} / X ${it.x}, 다음 복습 ${it.due}</p></div>`;
    stopAudio(); speak(c.en, { who: "B" });
  });
  bindMonthly();
  $("#cp").onclick = async () => {
    const code = JSON.stringify(monthlyCode(a));
    try { await navigator.clipboard.writeText(code); $("#cpm").textContent = "복사했어요."; }
    catch (e) { $("#cpm").innerHTML = `<textarea style="width:100%;height:120px" readonly>${esc(code)}</textarea>`; }
  };
};

function monthlyCode(a) {
  const H30 = a.H.slice(-30), r = { O: 0, T: 0, X: 0 };
  H30.forEach(h => Object.values(h.results || {}).forEach(x => r[x]++));
  const weak = a.items.filter(([, it]) => !it.grad).sort((x, y) => (y[1].x * 2 + y[1].t) - (x[1].x * 2 + x[1].t))
    .slice(0, 12).map(([id, it]) => `${S.chunks[id].en}|O${it.o}T${it.t}X${it.x}`);
  return { v: 1, to: S.st.date, n: S.n, days: H30.length, streak: streak(), res: r, listen1: a.listen1,
    avgMin: Math.round(avg(a.mins)), avgAlarm: +avg(a.alarms).toFixed(1), mastered: a.mastered, seen: a.items.length,
    weak, measures: a.measures.slice(-5).map(m => [m.date, m.pauses, m.used, m.confidence]) };
}

// ---------- 월간 기준 테스트 ----------
const MQ = [
  { en: "Tell me about yourself.", ko: "자기소개를 해주세요." },
  { en: "What did you do last weekend?", ko: "지난 주말에 뭐 했어요?" },
  { en: "If you could change one thing about your daily life, what would it be and why?", ko: "일상에서 하나를 바꿀 수 있다면 무엇을, 왜 바꾸고 싶나요?" },
];
function monthlyCard() {
  const M = S.st.monthly || {}, months = Object.keys(M).sort();
  let h = `<div class="card"><h3>월간 기준 테스트</h3>`;
  if (!months.length) return h + `<p class="muted">매달 같은 질문 3개에 60초씩 답하고 녹음해요. 첫 기록이 기준점이 돼요.</p><button class="go" id="mt2">첫 테스트 하기</button></div>`;
  if (months.length >= 2) h += `<div class="brow"><span></span><em style="width:auto;flex:1;text-align:left">월별 멈춤 합계 → ${months.map(m => M[m].answers.reduce((a, x) => a + (x.pauses || 0), 0)).join(" → ")}</em></div>`;
  h += MQ.map((q, i) => `<p class="muted" style="margin-bottom:4px">${i + 1}. ${esc(q.ko)}</p><div class="pills">${months.map(m =>
    `<button class="pill" data-play="${m}-q${i + 1}">${ic("play", 14)} ${m}</button>`).join("")}</div>`).join("");
  if (!M[S.st.date.slice(0, 7)]) h += `<button class="go" id="mt2">이번 달 테스트 하기</button>`;
  return h + `<p class="muted">같은 질문에 대한 지난달과 이번 달 내 목소리를 비교해 들어보세요.</p></div>`;
}
function bindMonthly() {
  if ($("#mt2")) $("#mt2").onclick = () => location.hash = "mtest";
  document.querySelectorAll("[data-play]").forEach(b => listenBtn(b, () => { const my = PBT; return playRemote(`${API}/api/rec?k=${encodeURIComponent(KEY)}&id=${encodeURIComponent(b.dataset.play)}`, () => my === PBT).catch(() => { b._label = `${esc(b.dataset.play.slice(0, 7))} 재생 실패`; }); }));
}
ROUTES.mtest = el => {
  const month = S.st.date.slice(0, 7), answers = []; let i = 0;
  const show = () => {
    if (i >= MQ.length) return save();
    const q = MQ[i]; let blob = null, rec = null;
    el.innerHTML = `<header><h1>${month} 기준 테스트</h1><h2>질문 ${i + 1} / ${MQ.length}</h2></header>
      <div class="card"><p class="en" style="margin:0">${esc(q.en)}</p><p class="muted">${esc(q.ko)}</p><button id="hq">${ic("speaker")} 질문 듣기</button></div>
      <div class="card"><p class="muted">녹음을 시작하고 60초 동안 답하세요. 완벽하지 않아도 멈추지 말고 계속 말하는 게 중요해요.</p>
      <div class="timer" id="tm">60</div><button class="go" id="rc" aria-pressed="false">${ic("mic")} 녹음 시작</button><button id="pb" disabled>${ic("play")} 내 답 들어보기</button></div>
      <div class="card"><label>3초 넘게 멈춘 횟수<input id="p" type="number" inputmode="numeric" min="0"></label>
      <label>자신감 (1~5)</label><div class="row" id="cf">${[1, 2, 3, 4, 5].map(v => `<button data-v="${v}" aria-pressed="false">${v}</button>`).join("")}</div></div>
      <button id="nx" disabled>다음</button><p class="muted gate" id="msg" role="status" hidden></p>`;
    let conf = 0;
    const check = () => { // 녹음 중엔 다음으로 못 넘어감. 녹음이 생기면 초록 채움이 '녹음'에서 '다음'으로 옮겨감
      $("#nx").disabled = !!rec || !(blob && conf && $("#p").value !== "");
      $("#rc").classList.toggle("go", !blob && !rec); $("#nx").classList.toggle("go", !!blob);
    };
    listenBtn($("#hq"), () => speak(q.en, { who: "A" }));
    $("#p").oninput = check;
    el.querySelectorAll("#cf button").forEach(b => b.onclick = () => { conf = +b.dataset.v; el.querySelectorAll("#cf button").forEach(x => press(x, x === b)); check(); });
    listenBtn($("#pb"), () => (blob ? playBlob(blob) : null));
    const stop = async () => {
      if (!rec) return; const r = rec; rec = null;
      $("#rc").classList.remove("rec"); $("#rc").setAttribute("aria-pressed", "false"); $("#rc").innerHTML = `${ic("mic")} 다시 녹음`;
      blob = await r.stop(); if (!$("#pb")) return; $("#pb").disabled = !blob; check();
    };
    $("#rc").onclick = async () => {
      if (rec) return stop();
      try { stopAudio(); resetPB(); rec = await recStart(); }
      catch (e) { $("#msg").textContent = "마이크가 막혀 있어요. 설정 › Safari › 마이크에서 허용한 뒤 다시 누르세요."; $("#msg").hidden = false; return; }
      $("#msg").hidden = true; $("#rc").classList.add("rec"); $("#rc").setAttribute("aria-pressed", "true"); $("#rc").innerHTML = `${ic("stop")} 녹음 멈추기`; check();
      const r = RUN, me = rec, tm = $("#tm");
      for (let s = 60; s > 0; s--) { if (r !== RUN || rec !== me || !tm.isConnected) return; tm.textContent = s; await sleep(1000); }
      if (rec === me && tm.isConnected) { tm.textContent = "0"; stop(); }
    };
    $("#nx").onclick = async () => { if (rec) await stop(); if (!blob) return; answers.push({ q: q.en, id: `${month}-q${i + 1}`, blob, pauses: +$("#p").value, confidence: conf }); i++; show(); };
  };
  const save = async () => {
    el.innerHTML = `<div class="card"><p class="ko">저장하는 중…</p><p class="muted" id="msg"></p></div>`;
    try {
      for (const a of answers.filter(x => x.blob)) {
        const r = await fetch(`${API}/api/rec?k=${encodeURIComponent(KEY)}&id=${a.id}`, { method: "POST", headers: { "Content-Type": a.blob.type || "audio/mp4" }, body: a.blob });
        if (!r.ok) throw new Error("녹음 " + r.status);
      }
      const r = await fetch(`${API}/api/monthly?k=${encodeURIComponent(KEY)}`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month, answers: answers.map(({ blob, ...x }) => x) }) });
      if (!r.ok) throw new Error(r.status);
      await loadAll();
      el.innerHTML = `<div class="card"><p class="ko">이번 달 기준 테스트 저장 완료</p><p class="muted">다음 달에 같은 질문으로 다시 녹음하면, 분석 탭에서 두 달의 목소리를 비교해 들을 수 있어요.</p></div><button class="go" id="h">분석 보기</button>`;
      $("#h").onclick = () => location.hash = "stats";
    } catch (e) {
      el.innerHTML = `<div class="card"><p class="ko">저장하지 못했어요</p><p class="muted">연결이 끊겼어요. 녹음은 이 화면에 남아 있어요. 연결되면 다시 저장을 눌러주세요.</p><p class="err">오류 코드 ${esc(e.message)}</p></div><button class="go" id="re">다시 저장</button>`;
      $("#re").onclick = save;
    }
  };
  show();
};

// ---------- 주차별 표현 카드 ----------
ROUTES.cards = (el, parts) => {
  const weeks = Object.keys(S.weeks).map(Number).filter(w => dayN(w, 1) <= S.n).sort((a, b) => a - b);
  if (!weeks.length) { el.innerHTML = `<div class="card"><p class="muted">아직 표현이 없어요.</p></div>`; return; }
  const w = weeks.includes(+parts[0]) ? +parts[0] : weeks[weeks.length - 1], weak = parts[1] === "weak", srs = S.st.srs;
  const isWeak = c => srs[c.id] && !srs[c.id].grad && (srs[c.id].level <= 1 || srs[c.id].x > 0);
  let list = S.weeks[w].days.filter(d => dayN(w, d.day) <= S.n).flatMap(d => d.chunks || []);
  if (weak) list = list.filter(isWeak);
  const lv = c => (!srs[c.id] ? "" : srs[c.id].grad ? "lvg" : "lv" + srs[c.id].level);
  el.innerHTML = `<header><h1>주차별 표현</h1><h2>${w}주차 ${esc(S.weeks[w].theme)}</h2></header>
    <div class="pills">${weeks.map(x => `<button class="pill ${x === w ? "sel" : ""}" aria-pressed="${x === w}" data-w="${x}">${x}주차</button>`).join("")}
      <button class="pill ${weak ? "sel" : ""}" aria-pressed="${weak}" id="wk">약한 표현만</button></div>
    <button class="go" id="fl" ${list.length ? "" : "disabled"}>${ic("cards")} 카드로 외우기 (${list.length}개)</button>
    <div class="card" style="margin-top:14px">${list.length ? `<ul class="list">${list.map(c => `<li><span class="pill ${lv(c)}" style="display:inline-block;padding:2px 8px;font-size:11px;margin-right:6px">${srs[c.id] ? (srs[c.id].grad ? "졸업" : "Lv" + srs[c.id].level) : "새"}</span>
      <b>${esc(c.en)}</b> <button class="vbtn iconbtn" aria-label="${esc(c.en)} 듣기" data-s="${esc(c.id)}">${ic("speaker")}</button><br><span class="muted">${esc(c.ko)}${c.sound ? ` · ${ic("wave", 14)} ${esc(c.sound)}` : ""}</span></li>`).join("")}</ul>`
      : `<p class="muted">${weak ? "이 주차에는 약한 표현이 없어요." : "아직 배운 표현이 없어요."}</p>`}</div>`;
  el.querySelectorAll("[data-w]").forEach(b => b.onclick = () => location.hash = `cards/${b.dataset.w}${weak ? "/weak" : ""}`);
  $("#wk").onclick = () => location.hash = `cards/${w}${weak ? "" : "/weak"}`;
  el.querySelectorAll("[data-s]").forEach(b => listenBtn(b, () => speak(S.chunks[b.dataset.s].en, { who: "B" }), true));
  $("#fl").onclick = () => flash(el, list, () => ROUTES.cards(el, parts));
};
function flash(el, list, back) {
  let dir; try { dir = localStorage.getItem("sd_dir") || "ko"; } catch (e) { dir = "ko"; }
  const q = shuffle(list).map(c => ({ c, miss: 0 })); let known = 0, again = 0;
  const show = () => {
    if (!q.length) {
      track("cards", { n: list.length, known, again });
      el.innerHTML = `<div class="card"><p class="ko">카드 ${list.length}장 완료</p><p class="muted">한 번에 안 카드 ${known}장, 다시 본 횟수 ${again}번</p></div>
        <div class="row"><button id="re">다시 하기</button><button class="go" id="bk">목록으로</button></div>`;
      $("#re").onclick = () => flash(el, list, back); $("#bk").onclick = back; return;
    }
    const it = q[0], c = it.c, front = dir === "ko" ? c.ko : c.en;
    el.innerHTML = `<header><h1>카드로 외우기</h1><h2>남은 카드 ${q.length}</h2></header>
      <div class="row" style="margin-top:-6px"><button class="pill ${dir === "ko" ? "sel" : ""}" aria-pressed="${dir === "ko"}" id="dk">한→영</button><button class="pill ${dir === "en" ? "sel" : ""}" aria-pressed="${dir === "en"}" id="de">영→한</button></div>
      <div class="card" style="min-height:200px;margin-top:12px"><p class="ko">${esc(front)}</p>
        ${dir === "ko" && c.use_ko ? `<p class="muted">${ic("pin", 14)} ${esc(c.use_ko)}</p>` : ""}<div id="bk2"></div></div>
      <div id="ctl"><button class="go" id="fp">뒤집기</button></div>`;
    const setDir = d => { dir = d; try { localStorage.setItem("sd_dir", d); } catch (e) {} show(); };
    $("#dk").onclick = () => setDir("ko"); $("#de").onclick = () => setDir("en");
    $("#fp").onclick = () => {
      $("#bk2").innerHTML = `<p class="en">${esc(dir === "ko" ? c.en : c.ko)}</p>
        ${c.sound ? `<p class="muted">${ic("wave", 14)} ${esc(c.sound)}</p>` : ""}<p class="muted">${ic("bulb", 14)} ${esc(c.note || "")}</p><button class="vbtn" id="sp">${ic("speaker")} 듣기</button>`;
      listenBtn($("#sp"), () => speak(c.en, { who: "B" }));
      $("#ctl").innerHTML = `<div class="row"><button class="bX" id="no">몰랐음</button><button class="bO" id="ok">알았음</button></div>`;
      $("#ok").onclick = () => { if (!it.miss) known++; q.shift(); show(); };
      $("#no").onclick = () => { again++; it.miss++; q.shift(); if (it.miss < 4) q.splice(Math.min(3, q.length), 0, it); show(); };
    };
  };
  show();
}

// ---------- 듣기 모드: 화면 없이 이어폰으로 지난 대화 복습 ----------
ROUTES.radio = el => {
  const list = [];
  for (const w of Object.keys(S.weeks).map(Number).sort((a, b) => b - a))
    for (const d of [...S.weeks[w].days].sort((a, b) => b.day - a.day))
      if (d.lines && d.lines.length && dayN(w, d.day) <= S.n) list.push({ w, d, n: dayN(w, d.day), cast: d.cast || S.weeks[w].cast || {} });
  if (!list.length) { el.innerHTML = `<div class="card"><p class="muted">대화가 있는 레슨을 시작하면 듣기 모드를 쓸 수 있어요.</p></div>`; return; }
  let idx = 0, line = 0, mode = "gap", rate = 1, playing = false, subs = true, token = 0;
  // 표현 떠올리기: 배운 표현을 한국어로 듣고 → 잠깐 멈춤 → 영어 정답 (복습일·약한 표현 먼저, 20개)
  const srs = S.st.srs, rk = c => (srs[c.id].due <= S.st.date ? 0 : 10) + (srs[c.id].grad ? 9 : srs[c.id].level), cards = Object.values(S.chunks).filter(c => srs[c.id])
    .sort((a, b) => rk(a) - rk(b))
    .slice(0, 20).map(c => { const l = cuesFor(c, "type").filter(x => x.ko); return { c, cue: l.length ? l[Math.floor(Math.random() * l.length)] : null }; }).filter(x => x.cue);
  let ci = 0;
  try { mode = localStorage.getItem("sd_rmode") || "gap"; subs = localStorage.getItem("sd_rsubs") !== "0"; } catch (e) {}
  const voiceOf = (it, sp) => (sp === "A" && it.cast.A && it.cast.A.gender === "m" ? "C" : sp);
  const draw = () => {
    const modeCard = `<div class="card"><h3>방식</h3><div class="row"><button id="mg" class="${mode === "gap" ? "sel" : ""}" aria-pressed="${mode === "gap"}">내 차례 먼저 말하기</button><button id="ma" class="${mode === "all" ? "sel" : ""}" aria-pressed="${mode === "all"}">대화 그대로</button></div>
        <button id="mc" class="${mode === "chunk" ? "sel" : ""}" aria-pressed="${mode === "chunk"}">표현 떠올리기 (한국어 → 영어)</button>`;
    if (mode === "chunk") {
      const x = cards[Math.min(ci, cards.length - 1)];
      el.innerHTML = `<header><h1>듣기 모드</h1><h2>표현 떠올리기</h2></header>
        <div class="card">${x ? `<div class="count">${Math.min(ci + 1, cards.length)} / ${cards.length}</div><div class="radio-now" aria-live="polite"><span class="cue">${x.cue.kind}</span><div class="ko">${esc(x.cue.ko)}</div>${subs || x.shown ? `<div class="en" id="cen" ${x.shown ? "" : "hidden"}>${esc(x.cue.en)}</div>` : ""}</div>` : `<p class="muted">레슨을 시작하면 배운 표현으로 연습할 수 있어요.</p>`}
        <div class="row"><button id="pv" aria-label="이전 표현">이전</button><button class="go" id="pp" ${x ? "" : "disabled"}>${playing ? `${ic("pause")} 멈춤` : `${ic("play")} 재생`}</button><button id="nx2" aria-label="다음 표현">다음</button></div></div>
        ${modeCard}<p class="muted">한국어를 듣고, 멈춘 사이에 영어로 먼저 소리 내 말한 뒤 정답과 비교하세요. 복습일이 된 표현과 약한 표현이 먼저 나와요.</p>
        <div class="row"><button id="rt">속도 ${rate === 1 ? "1.0배" : "0.85배"}</button><button id="sb">자막 ${subs ? "끄기" : "켜기"}</button></div>
        <p class="muted">iPhone은 화면이 꺼지면 소리가 멈출 수 있어요. 화면을 켠 채로 주머니에 넣어두세요.</p></div>`;
      bind(); $("#pv").onclick = () => { stop(); ci = Math.max(0, ci - 1); draw(); }; $("#nx2").onclick = () => { stop(); ci = Math.min(cards.length - 1, ci + 1); draw(); };
      return;
    }
    const it = list[idx], L = it.d.lines, l = L[Math.min(line, L.length - 1)];
    el.innerHTML = `<header><h1>듣기 모드</h1><h2>레슨 ${it.n} · ${esc(it.d.title)}</h2></header>
      <div class="card"><div class="count">${Math.min(line + 1, L.length)} / ${L.length}</div>
        <div class="radio-now" aria-live="polite">${subs ? `<div class="sp">${l.sp === "A" ? esc((it.cast.A || {}).name || "상대") : "나"}</div><div class="en">${esc(l.en)}</div><div class="muted">${esc(l.ko)}</div>` : `<p class="muted">자막을 끄고 소리에만 집중하는 중이에요.</p>`}</div>
        <div class="row"><button id="pv" aria-label="이전 레슨">이전</button><button class="go" id="pp">${playing ? `${ic("pause")} 멈춤` : `${ic("play")} 재생`}</button><button id="nx2" aria-label="다음 레슨">다음</button></div></div>
      ${modeCard}
        <p class="muted">${mode === "gap" ? "상대 말이 끝나면 잠깐 멈춰요. 그 사이에 내 대사를 속으로(또는 작게) 먼저 말하고, 이어서 나오는 정답과 비교하세요." : "대화를 처음부터 끝까지 이어서 들어요."}</p>
        <div class="row"><button id="rt">속도 ${rate === 1 ? "1.0배" : "0.85배"}</button><button id="sb">자막 ${subs ? "끄기" : "켜기"}</button></div>
        <p class="muted">iPhone은 화면이 꺼지면 소리가 멈출 수 있어요. 화면을 켠 채로 주머니에 넣어두세요.</p></div>`;
    bind();
    $("#pv").onclick = () => { stop(); idx = Math.min(list.length - 1, idx + 1); line = 0; draw(); };
    $("#nx2").onclick = () => { stop(); idx = Math.max(0, idx - 1); line = 0; draw(); };
  };
  function bind() {
    $("#pp").onclick = () => (playing ? stop() : play());
    const setMode = m => { if (mode !== m) stop(); mode = m; try { localStorage.setItem("sd_rmode", mode); } catch (e) {} draw(); };
    $("#mg").onclick = () => setMode("gap"); $("#ma").onclick = () => setMode("all"); $("#mc").onclick = () => setMode("chunk");
    $("#rt").onclick = () => { rate = rate === 1 ? 0.85 : 1; draw(); };
    $("#sb").onclick = () => { subs = !subs; try { localStorage.setItem("sd_rsubs", subs ? "1" : "0"); } catch (e) {} draw(); };
  }
  const stop = () => { playing = false; token++; stopAudio(); draw(); };
  const play = async () => {
    playing = true; const my = ++token, r = RUN; draw(); track("radio", { lesson: list[idx].n, mode });
    while (mode === "chunk" && playing && my === token && r === RUN) {
      if (ci >= cards.length) { playing = false; ci = 0; cards.forEach(x => x.shown = false); draw(); return; }
      const x = cards[ci]; x.shown = false; draw();
      await speak(x.cue.ko, { rate, who: "K" });
      if (!playing || my !== token || r !== RUN) return;
      await sleep(Math.min(7000, 2500 + x.cue.en.split(" ").length * 400) / rate); // 영어로 먼저 말해볼 시간
      if (!playing || my !== token || r !== RUN) return;
      x.shown = true; draw();
      await speak(x.cue.en, { rate, who: "B" }); await sleep(900);
      ci++;
    }
    while (mode !== "chunk" && playing && my === token && r === RUN) {
      const it = list[idx], L = it.d.lines;
      if (line >= L.length) { // 다음(더 예전) 레슨으로 자동 이동
        if (idx >= list.length - 1) { playing = false; line = 0; draw(); return; }
        idx++; line = 0; draw(); await sleep(1500); continue;
      }
      const l = L[line];
      if (line === 0 || !it.pre) { it.pre = true; preloadVoices(L.map(x => [voiceOf(it, x.sp), x.en])); }
      if (mode === "gap" && l.sp === "B") await sleep(Math.min(6000, 1800 + l.en.split(" ").length * 450) / rate); // 내 차례: 먼저 말해볼 시간
      if (!playing || my !== token || r !== RUN) return;
      draw();
      await speak(l.en, { rate, who: voiceOf(it, l.sp) });
      await sleep(350);
      line++;
    }
  };
  draw();
};
