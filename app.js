/* 멍냥체크 웹 화면. 폰 앱(껍데기) 안에서는 window.Android 다리로 진동·저장·카톡을 씀 */
// 화면이 올라가 있는 주소 (공유 링크·QR에 씀). 앱 안 오프라인 화면일 때는 기본 주소로.
// ---------- 사용 통계 (Firebase/Google 애널리틱스) ----------
// 메뉴 열기·핵심 행동 횟수만 보냄. 이름·측정값 같은 기록 내용은 절대 안 보냄. 설정에서 끌 수 있음.
const GA_ID = 'G-V1CEW5EXK2';
let gaOn = false;
function statsOn() { return !(window.D && D.prefs && D.prefs.stats === false); }
function gaInit() {
  if (gaOn || !statsOn() || !/^https?:$/.test(location.protocol)) return;
  gaOn = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', GA_ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  try { if (window.Android && Android.version) gtag('set', 'user_properties', { app_version: Android.version() }); } catch (e) {}
  const sc = document.createElement('script'); sc.async = true; sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.appendChild(sc);
}
function track(name, params) {
  try { if (!statsOn()) return; gaInit(); if (window.gtag) gtag('event', name, params || {}); } catch (e) {}
}
const SITE = /^https?:$/.test(location.protocol) ? location.href.replace(/[#?].*$/, '').replace(/[^/]*$/, '') : 'https://meongnyang-check.web.app/';
(() => {
'use strict';
const A = window.Android || null;              // 앱 안에서만 있음
// 앱 안에서는 상태바(위)·내비바(아래) 높이만큼 여백 (앱이 알려주면 그 값, 아니면 S23 기준 값)
if (A) {
  let top = 36, bot = 44;
  try { if (A.insets) { const v = String(A.insets()).split(',').map(Number); if (v[0] >= 0) { top = v[0]; bot = v[1]; } } } catch (e) {}
  document.documentElement.style.setProperty('--top', top + 'px');
  document.documentElement.style.setProperty('--bot', bot + 'px');
}
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================= 저장 =================
const DEF = { hospital: { name: '', ch: '' },
  prefs: { dur: 30, vdur: 30, mode: 'tap', guide: false, vnote: false, theme: 'light', big: false } };
const MAX_PETS = 3;
const newPet = (n = '우리 아이') => ({ id: Date.now() + Math.random(), name: n, cat: false, photo: '', recs: [], exams: [] });
function load() {
  let raw = null;
  try { raw = A ? A.load() : localStorage.getItem('mnc'); } catch (e) {}
  let d = {};
  try { d = raw ? JSON.parse(raw) : {}; } catch (e) {}
  let pets = Array.isArray(d.pets) && d.pets.length ? d.pets : null;
  if (!pets) {   // 예전 한 마리 저장 → 첫째로 옮기기
    const p = newPet(d.pet?.name || '우리 아이'); p.cat = !!d.pet?.cat;
    p.recs = Array.isArray(d.recs) ? d.recs : []; p.exams = Array.isArray(d.exams) ? d.exams : [];
    pets = [p];
  }
  pets.forEach(p => { p.recs = p.recs || []; p.exams = p.exams || []; });
  return { pets, ci: Math.min(d.ci || 0, pets.length - 1), hospital: { ...DEF.hospital, ...d.hospital }, prefs: { ...DEF.prefs, ...d.prefs }, memos: Array.isArray(d.memos) ? d.memos : [] };
}
let D = load();
window.D = D;
// D.pet / D.recs / D.exams = 지금 고른 아이 (저장에는 안 들어감)
Object.defineProperties(D, {
  pet: { get: () => D.pets[D.ci] },
  recs: { get: () => D.pets[D.ci].recs, set: v => { D.pets[D.ci].recs = v; } },
  exams: { get: () => D.pets[D.ci].exams, set: v => { D.pets[D.ci].exams = v; } },
});
function save() {
  const s = JSON.stringify({ pets: D.pets, ci: D.ci, hospital: D.hospital, prefs: D.prefs, memos: D.memos || [] });
  try { A ? A.save(s) : localStorage.setItem('mnc', s); } catch (e) {}
}
function applyTheme() {
  const t = D.prefs.theme, dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.body.classList.toggle('dark', dark);
  document.body.classList.toggle('big', !!D.prefs.big);
}
applyTheme();

// ================= 도구 =================
const level = b => b <= 30 ? 0 : b <= 40 ? 1 : 2;
const COL = ['var(--ok)', 'var(--warn)', 'var(--bad)'], BG = ['var(--okbg)', 'var(--warnbg)', 'var(--badbg)'];
const SHORT = ['정상', '조금 높음', '높음'];
const ADVICE = ['', '1시간 뒤 한 번 더 재보세요', '다시 재도 높으면 병원에 연락하세요'];
const pad2 = n => String(n).padStart(2, '0');
function when(t, long) {
  const d = new Date(t), h = d.getHours(), ap = h < 12 ? '오전' : '오후', hh = h % 12 || 12;
  const w = '일월화수목금토'[d.getDay()];
  return long ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${w}) ${ap} ${hh}:${pad2(d.getMinutes())}`
              : `${d.getMonth() + 1}/${d.getDate()} ${ap} ${hh}:${pad2(d.getMinutes())}`;
}
const dayW = (t, long) => { const d = new Date(t), w = '일월화수목금토'[d.getDay()]; return long ? `${d.getMonth() + 1}월 ${d.getDate()}일 (${w})` : `${d.getMonth() + 1}/${d.getDate()} (${w})`; };
const whenF = (f, t, long) => f === 'wt' ? dayW(t, long) : when(t, long);   // 몸무게는 날짜만
function vibrate(ms) { try { A ? A.vibrate(ms) : navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
let wake = null;
function keepOn(on) {
  try { if (A) { A.keepScreenOn(on); return; } } catch (e) {}
  if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => wake = w).catch(() => {});
  else if (wake) { wake.release(); wake = null; }
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }
function avg7() {
  const from = Date.now() - 7 * 864e5, r = D.recs.filter(x => x.t >= from && x.st !== 'awake');
  return r.length ? Math.round(r.reduce((a, x) => a + x.bpm, 0) / r.length) : -1;
}
const last = () => D.recs[D.recs.length - 1];

// ================= 시트 =================
const sheet = $('#sheet'), sheetCard = $('#sheetCard');
let onSheetClose = null;
function openSheet(html, onClose) { sheetCard.innerHTML = html; sheet.hidden = false; onSheetClose = onClose || null; }
function closeSheet() { sheet.hidden = true; const f = onSheetClose; onSheetClose = null; f && f(); }
sheet.addEventListener('click', e => { if (e.target.hasAttribute('data-close')) closeSheet(); });

// ================= 화면 이동 =================
let cleanup = null;
function go(name, opt) {
  if (cleanup) { cleanup(); cleanup = null; }
  document.body.classList.toggle('night', name === 'measure');
  ({ home, measure, records, logs: logRecords, sum: petSummary, memo: memoPage })[name](opt);
  if (name !== 'home') track('page_open', { page: name });
  if (history.state?.s !== name) history.pushState({ s: name }, '');
}
window.addEventListener('popstate', () => {
  if (cropOpen) { cropOpen(); history.pushState({ s: cur }, ''); return; }
  if (!drawer.hidden) { closeDrawer(); history.pushState({ s: cur }, ''); return; }
  if (!sheet.hidden) { closeSheet(); history.pushState({ s: cur }, ''); return; }
  if (cur !== 'home') { if (cleanup) { cleanup(); cleanup = null; } document.body.classList.remove('night'); home(); }
});
let cur = 'home';
window.__mncBack = () => {
  if (cropOpen) { cropOpen(); return true; }
  if (!drawer.hidden) { closeDrawer(); return true; }
  if (!sheet.hidden) { closeSheet(); return true; }
  if (cur !== 'home') { if (cleanup) { cleanup(); cleanup = null; } document.body.classList.remove('night'); home(); return true; }
  return false;
};

// ================= 첫 화면 =================
function home() {
  cur = 'home';
  if (!MENU.includes(D.prefs.feat || 'breath')) D.prefs.feat = 'breath';
  const f = D.prefs.feat || 'breath'; paintFeat();
  const r = last(), a = avg7();
  app.innerHTML = `
  <div class="bar"><button class="ib" id="menu" aria-label="메뉴">☰</button>
    <span class="mode" title="${FEATS[f].name}">${f === 'breath' ? '<img src="ic-sleep.png" alt="">' : f === 'heart' ? IC_HEART : f === 'wt' ? IC_SCALE : f === 'glu' ? IC_DROP : FEATS[f].ic}</span><b class="mname">${FEATS[f].short}</b><span style="flex:1"></span>
    <button class="who" id="who">${avatar(D.pet, 34)}<b>${esc(D.pet.name)}</b><i>▾</i></button></div>
  <div class="body">
    ${f === 'heart' ? heartHome() : f !== 'breath' ? logHome(f) : `<div class="card" id="lastCard">
      <div class="lbl">최근 수면 호흡수 ${r ? '<a>기록 ›</a>' : ''}</div>
      ${r ? `<div class="toprow"><div class="info"><div class="big"><span class="n" style="color:${COL[level(r.bpm)]}">${r.bpm}</span><span class="u">회/분</span></div>
        <span class="chip" style="color:${COL[level(r.bpm)]};background:${BG[level(r.bpm)]}">${SHORT[level(r.bpm)]}</span>
        <div class="mute" style="margin-top:6px">${when(r.t)}${a > 0 ? '<br>7일 평균 ' + a + '회' : ''}</div></div>
        ${miniCal(D.recs.map(x => x.t), '#E9694A')}</div>
        ${selLine(D.recs, x => x.bpm, '회')}
        ${D.recs.length > 1 ? spark(chartWindow(D.recs)) : ''}`
      : `<div style="font-size:17px;font-weight:700">아직 기록이 없어요</div>`}
    </div>
    <button class="cta" id="go">${IC_SLEEP} 호흡수 재기</button>`}
    ${ALARM_FEATS.includes(f) ? alarmCard(f) : ''}
    ${f === 'heart' ? '' : Exam.card()}
  </div>`;
  Exam.bind();
  $('#go').onclick = () => f === 'breath' ? go('measure') : f === 'heart' ? Exam.scan() : addLog(f);
  app.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => Exam.show(D.exams[+b.dataset.ex], false));
  $('#past') && ($('#past').onclick = () => addLog(f, true));
  bindDuo(); bindGlu(home);
  const rl = $('#lastCard .lbl a'); if (rl) rl.onclick = () => f === 'breath' ? go('records') : go('logs', f);
  app.querySelectorAll('#lastCard > svg, #lastCard > .gwrap').forEach(g => { g.style.cursor = 'pointer'; g.onclick = () => rl && rl.onclick(); });
  bindCal();
  $('#alarm') && ($('#alarm').onclick = () => alarmSheet(f));
  $('#who').onclick = () => petUnset() ? petEdit(0) : petPicker();
  $('#menu').onclick = openDrawer;
}

// 기능 목록: 준비 중인 기능은 SHOW_SOON=true일 때만 보임 (출시 버전은 숨김)
const SHOW_SOON = false;
const FEATURES = [
  { id: 'tBreath', ic: '<img class="ic-sl" src="ic-sleep.png" alt="">', name: '호흡수', ready: true },
  { ic: '🩸', name: '혈당' }, { ic: '💊', name: '투약' }, { ic: '📒', name: '건강기록' }];
function tiles() {
  const list = FEATURES.filter(f => f.ready || SHOW_SOON);
  if (list.length < 2) return '';
  return `<div class="row4">${list.map(f => f.ready
    ? `<button class="tile on" id="${f.id}"><span class="ic">${f.ic}</span><b>${f.name}</b></button>`
    : `<button class="tile off" data-soon><span class="ic">${f.ic}</span><b>${f.name}</b></button>`).join('')}</div>`;
}

function spark(rs) {
  const W = 300, H = 46, max = Math.max(50, ...rs.map(r => r.bpm + 4));
  const x = i => rs.length < 2 ? W / 2 : 6 + (W - 12) * i / (rs.length - 1), y = v => H - 4 - (H - 8) * v / max;
  const pts = rs.map((r, i) => `${x(i).toFixed(1)},${y(r.bpm).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:46px;margin-top:8px">
    <line x1="0" x2="${W}" y1="${y(30)}" y2="${y(30)}" stroke="#2E9E6B" stroke-dasharray="4 4" stroke-width="1"/>
    <polyline points="${pts}" fill="none" stroke="#E9694A" stroke-width="2.2" stroke-linejoin="round"/>
    ${rs.map((r, i) => { const on = CAL.sel && dkey(r.t) === CAL.sel;
      return `${on ? `<circle cx="${x(i)}" cy="${y(r.bpm)}" r="8" fill="#E9694A" opacity=".2"/>` : ''}<circle cx="${x(i)}" cy="${y(r.bpm)}" r="${on ? 5 : 3.2}" fill="${['#2E9E6B', '#D9822B', '#C9362B'][level(r.bpm)]}" ${on ? 'stroke="#fff" stroke-width="1.5"' : CAL.sel ? 'opacity=".45"' : ''}/>`; }).join('')}</svg>`;
}


// ================= 작은 달력 (기록한 날에 색연필 동그라미, 누르면 그래프에서 강조) =================
const CAL = { m: null, sel: '' };   // m: 보고 있는 달(1일), sel: 고른 날 'Y-M-D'
const dkey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function crayon(seed, color) {   // 사람이 색연필로 슥 그린 동그라미 (날짜마다 조금씩 다르게)
  let r = seed * 9301 + 49297; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  const n = 11, start = rnd() * 6.28, pts = [];
  for (let k = 0; k <= n + 2; k++) {
    const a = start + k * 6.28 * 1.12 / n, j = 1 + (rnd() - .5) * .18;
    pts.push([12 + Math.cos(a) * 9.5 * j, 11 + Math.sin(a) * 8 * j]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let k = 1; k < pts.length - 1; k++) { const m = [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2]; d += ` Q${pts[k][0].toFixed(1)} ${pts[k][1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`; }
  return `<svg class="cr" viewBox="0 0 24 22"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" opacity=".85" transform="rotate(${(rnd() - .5) * 30} 12 11)"/></svg>`;
}
function miniCal(times, color) {
  const now = new Date();
  if (!CAL.m) CAL.m = new Date(now.getFullYear(), now.getMonth(), 1);
  const y = CAL.m.getFullYear(), mo = CAL.m.getMonth(), first = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
  const has = new Set(times.map(dkey)), today = dkey(now);
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<i></i>';
  for (let d = 1; d <= days; d++) {
    const k = y + '-' + (mo + 1) + '-' + d;
    cells += `<b class="${has.has(k) ? 'h' : ''}${k === today ? ' td' : ''}${k === CAL.sel ? ' sel' : ''}" data-d="${k}">${has.has(k) ? crayon(d + mo * 31, color) : ''}<span>${d}</span></b>`;
  }
  return `<div class="mcal" id="mcal"><div class="mcal-h"><button data-mv="-1">‹</button><span>${mo + 1}월</span><button data-mv="1">›</button></div>
    <div class="mcal-w">${'일월화수목금토'.split('').map(w => `<i>${w}</i>`).join('')}</div><div class="mcal-g">${cells}</div></div>`;
}
function bindCal() {
  const c = $('#mcal'); if (!c) return;
  c.onclick = e => {
    e.stopPropagation();
    const mv = e.target.closest('[data-mv]');
    if (mv) { CAL.m = new Date(CAL.m.getFullYear(), CAL.m.getMonth() + +mv.dataset.mv, 1); return home(); }
    const b = e.target.closest('b.h'); if (!b) return;
    CAL.sel = CAL.sel === b.dataset.d ? '' : b.dataset.d; home();
  };
}
// 그래프에 보일 구간: 고른 날이 있으면 그 날이 들어가게
function selLine(rs, val, unit) {
  if (!CAL.sel) return '';
  const day = rs.filter(r => dkey(r.t) === CAL.sel); if (!day.length) return '';
  const [y, m, d] = CAL.sel.split('-');
  return `<div class="selday">📍 ${m}/${d} · ${day.map(val).join(', ')}${unit}</div>`;
}
function chartWindow(rs, n = 14) {
  if (!CAL.sel) return rs.slice(-n);
  const i = rs.findIndex(r => dkey(r.t) === CAL.sel); if (i < 0) return rs.slice(-n);
  const s = Math.max(0, Math.min(rs.length - n, i - Math.floor(n / 2)));
  return rs.slice(s, s + n);
}

// ================= 아이 사진·고르기 =================
// 기본 아이 그림 (사진이 없을 때): 앱 아이콘의 강아지·고양이 얼굴 (av-dog.png, av-cat.png)
function avatar(p, size) {
  return p.photo ? `<img class="av" src="${p.photo}" style="width:${size}px;height:${size}px" alt="">`
    : `<img class="av av-d" src="${p.cat ? 'av-cat.png' : 'av-dog.png'}" style="width:${size}px;height:${size}px" alt="">`;
}
// 아직 아무것도 안 넣은 상태 (한 마리, 기본 이름, 사진 없음) → 바로 아이 정보 입력
const petUnset = () => D.pets.length === 1 && D.pets[0].name === '우리 아이' && !D.pets[0].photo;
function petPicker() {
  openSheet(`<h2>우리 아이</h2>
    ${D.pets.map((p, i) => `<div class="petrow${i === D.ci ? ' on' : ''}" data-i="${i}">${avatar(p, 46)}<b>${esc(p.name)}</b>
      ${i === D.ci ? '<span class="chk">✓</span>' : ''}<button class="ib edit" data-e="${i}" aria-label="고치기">✎</button></div>`).join('')}
    ${D.pets.length < MAX_PETS ? `<button class="cta light" id="addPet">＋ 아이 추가 (최대 ${MAX_PETS}마리)</button>` : ''}`);
  sheetCard.querySelectorAll('.petrow').forEach(r => r.onclick = e => {
    const ed = e.target.closest('[data-e]');
    if (ed) return petEdit(+ed.dataset.e);
    D.ci = +r.dataset.i; save(); closeSheet(); home();
  });
  const a = $('#addPet'); if (a) a.onclick = () => petEdit(-1);
}
function petEdit(i) {
  const p = i < 0 ? newPet('') : D.pets[i];
  let photo = p.photo, cat = p.cat;
  openSheet(`<h2>${i < 0 ? '아이 추가' : '아이 정보'}</h2>
    <label class="photo" id="ph">${avatar({ photo, cat }, 96)}<span class="ph-t">사진 ${photo ? '바꾸기' : '넣기'}</span>
      <button type="button" class="phx" id="phx" aria-label="사진 지우기"${photo ? '' : ' hidden'}>✕</button>
      <input type="file" accept="image/*" id="phf" hidden></label>
    <div class="radio"><button id="sDog" class="${cat ? '' : 'on'}">🐶 강아지</button><button id="sCat" class="${cat ? 'on' : ''}">🐱 고양이</button></div>
    <input type="text" id="sName" value="${esc(p.name === '우리 아이' ? '' : p.name)}" placeholder="이름을 적어주세요" enterkeyhint="done" autocomplete="off">
    <div class="after-name">
      <button class="cta" id="sOk">저장</button>
      ${i >= 0 && D.pets.length > 1 ? '<button class="linkbtn" id="sDel">정보 삭제</button>' : ''}</div>`);
  // 이름 적는 동안: 이름칸이 키보드 바로 위에 오도록 아래 단추는 잠깐 숨김, 키보드 '완료'로 마침
  const nm = $('#sName');
  nm.onfocus = () => sheetCard.classList.add('typing');
  nm.onblur = () => setTimeout(() => sheetCard.classList.remove('typing'), 60);
  nm.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } };
  const redraw = () => { $('#ph').firstElementChild.outerHTML = avatar({ photo, cat }, 96); $('#ph .ph-t').textContent = photo ? '사진 바꾸기' : '사진 넣기'; $('#phx').hidden = !photo; };
  $('#phx').onclick = e => { e.preventDefault(); e.stopPropagation(); photo = ''; redraw(); toast('사진을 뺐어요'); };
  $('#phf').onchange = e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    cropPhoto(f, url => { photo = url; redraw(); });
  };
  $('#sDog').onclick = () => { cat = false; $('#sDog').classList.add('on'); $('#sCat').classList.remove('on'); redraw(); };
  $('#sCat').onclick = () => { cat = true; $('#sCat').classList.add('on'); $('#sDog').classList.remove('on'); redraw(); };
  $('#sOk').onclick = () => {
    p.name = $('#sName').value.trim() || '우리 아이'; p.cat = cat; p.photo = photo;
    if (i < 0) { D.pets.push(p); D.ci = D.pets.length - 1; }
    save(); closeSheet(); home();
  };
  const del = $('#sDel');
  if (del) del.onclick = () => {
    if (del.dataset.sure) { D.pets.splice(i, 1); D.ci = 0; save(); closeSheet(); home(); toast('지웠어요'); }
    else { del.dataset.sure = 1; del.textContent = `${p.name}의 기록까지 모두 지워져요. 한 번 더 누르면 지워요`; }
  };
}

// 키보드 높이 (앱이 알려줌): 키보드가 떠 있으면 아래 여백 없앰
// 키보드: 떠 있는 창(시트)을 키보드 높이만큼 올려서 입력칸이 키보드 바로 위에 오게
// 방법: 떠 있는 창의 틀을 '지금 눈에 보이는 영역'(키보드 위)에 딱 맞춤 → 창 바닥 = 키보드 윗선
// 폰이 화면을 줄이든, 밀어 올리든, 그냥 덮든 모두 같은 결과가 나오게
let kbNative = 0, fullH = innerHeight;
function applyKb() {
  const vv = window.visualViewport;
  if (kbNative === 0 && (!vv || vv.height > innerHeight - 50)) fullH = Math.max(fullH, innerHeight);
  let top = 0, h = innerHeight;
  if (vv) { top = vv.offsetTop; h = vv.height; }
  // 폰이 화면을 줄이지도 밀지도 않고 키보드가 그냥 덮는 경우에만 앱이 알려준 높이를 뺌
  const untouched = h > innerHeight - 50 && innerHeight > fullH - 50 && top < 5;
  if (kbNative > 0 && untouched) h -= kbNative;
  const typing = kbNative > 0 || h < fullH - 120;
  if (typing) { sheet.style.top = top + 'px'; sheet.style.height = h + 'px'; sheet.style.bottom = 'auto'; }
  else { sheet.style.top = sheet.style.height = sheet.style.bottom = ''; }
  document.body.classList.toggle('ime', typing);
  if (typing && sheet.hidden === false) setTimeout(() => document.activeElement?.scrollIntoView?.({ block: 'nearest' }), 60);
  KBV.top = top; KBV.h = h; KBV.typing = typing;
  if (window.__memoFit) __memoFit();
}
const KBV = { top: 0, h: innerHeight, typing: false };   // 지금 키보드 위로 보이는 영역
window.__mncIme = h => { kbNative = h; applyKb(); setTimeout(applyKb, 250); };
addEventListener('resize', applyKb);
window.visualViewport && visualViewport.addEventListener('scroll', applyKb);
window.visualViewport && visualViewport.addEventListener('resize', applyKb);

// ---- 사진에서 얼굴 위치 고르기: 동그라미를 끌어서 옮기고, 아래 막대로 크기 ----
let cropOpen = null;
function cropPhoto(file, done) {
  const img = new Image(), src = URL.createObjectURL(file);
  img.onload = () => {
    const ov = document.createElement('div'); ov.className = 'crop';
    ov.innerHTML = `<div class="crop-top">얼굴이 동그라미 안에 오게 맞춰주세요</div>
      <div class="crop-stage"><img src="${src}" alt=""><div class="crop-c"></div></div>
      <div class="crop-size"><span>작게</span><input type="range" min="15" max="100" value="60"><span>크게</span></div>
      <div class="crop-btns"><button class="cta light" data-x>취소</button><button class="cta" data-ok>완료</button></div>`;
    document.body.appendChild(ov);
    const st = ov.querySelector('.crop-stage'), im = st.querySelector('img'), c = st.querySelector('.crop-c'), rg = ov.querySelector('input');
    let W, H, d, cx, cy;
    const fit = () => {   // 사진을 화면에 맞추기
      const box = st.getBoundingClientRect(), k = Math.min(box.width / img.width, box.height / img.height);
      W = img.width * k; H = img.height * k; im.style.width = W + 'px'; im.style.height = H + 'px';
      if (cx === undefined) { cx = W / 2; cy = H / 2; }
      draw();
    };
    const draw = () => {
      d = Math.min(W, H) * rg.value / 100;
      cx = Math.max(d / 2, Math.min(W - d / 2, cx)); cy = Math.max(d / 2, Math.min(H - d / 2, cy));
      const ox = (st.clientWidth - W) / 2, oy = (st.clientHeight - H) / 2;
      Object.assign(c.style, { width: d + 'px', height: d + 'px', left: ox + cx - d / 2 + 'px', top: oy + cy - d / 2 + 'px' });
    };
    let drag = null;
    st.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, cx, cy }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (!drag) return; cx = drag.cx + e.clientX - drag.x; cy = drag.cy + e.clientY - drag.y; draw(); });
    st.addEventListener('pointerup', () => drag = null);
    rg.oninput = draw;
    const close = () => { ov.remove(); URL.revokeObjectURL(src); cropOpen = null; };
    ov.querySelector('[data-x]').onclick = close;
    ov.querySelector('[data-ok]').onclick = () => {
      const k = img.width / W, S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
      cv.getContext('2d').drawImage(img, (cx - d / 2) * k, (cy - d / 2) * k, d * k, d * k, 0, 0, S, S);
      done(cv.toDataURL('image/jpeg', .85)); close();
    };
    cropOpen = close;
    requestAnimationFrame(fit);
  };
  img.src = src;
}

// ================= 메뉴 (☰) =================
const drawer = $('#drawer');
function openDrawer() {
  drawer.innerHTML = `<div class="dr-bg" data-dclose></div><nav class="dr">
    <div class="dr-head"><button class="dr-sum" id="dPet">${avatar(D.pet, 44)}<span><b>${esc(D.pet.name)}</b><small>기록 모아보기 ›</small></span></button><button class="dr-sw" id="dSw" aria-label="아이 바꾸기">▾</button></div>
    <div class="dr-lbl">기능</div>
    ${MENU.map(k => `<button class="dr-it main${(D.prefs.feat || 'breath') === k ? ' on' : ''}" data-feat="${k}" style="--fc:${FEATS[k].color};--fb:${FBG[k]}"><span>${featIc(k)}</span>${FEATS[k].name}</button>`).join('')}
    <div class="dr-lbl">병원</div>
    ${D.hospital.name ? `<button class="dr-it hgo" id="dGo"><span>🏥</span><b>${esc(D.hospital.name)}</b><i>${hospLinks().map(u => linkKind(u)[1]).filter((x, i, a) => a.indexOf(x) === i).join('') || '<small>사이트 추가 ›</small>'}</i></button>` : ''}
    <button class="dr-it sub" id="dHos"><span>🏥</span>다니는 병원${D.hospital.name ? `<em>${esc(D.hospital.name)}</em>` : ''}</button>
    <button class="dr-it sub" id="dQr"><span>📷</span>QR로 심장검사 결과 받기</button>
    <button class="dr-it sub" id="dRec"><span>📤</span>기록 병원으로 보내기</button>
    <div class="dr-lbl">앱</div>
    <button class="dr-it sub" id="dMemo"><span>📝</span>메모</button>
    <button class="dr-it sub" id="dSet"><span>⚙️</span>설정</button>
    <div class="dr-foot">멍냥체크${A && A.version ? ' · 앱 ' + esc(A.version()) : A ? ' · 앱 0.9 이하' : ''}</div></nav>`;
  drawer.hidden = false;
  drawer.onclick = e => {
    if (e.target.closest('#dSw')) { closeDrawer(); return petUnset() ? petEdit(0) : petPicker(); }
    if (e.target.closest('#dPet')) { closeDrawer(); return petUnset() ? petEdit(0) : go('sum'); }
    const t = e.target.closest('[data-dclose],.dr-it'); if (!t) return;
    if (t.hasAttribute('data-soon')) return toast('곧 추가될 기능이에요');
    closeDrawer();
    if (t.dataset.feat) { setFeat(t.dataset.feat); go('home'); }
    else if (t.id === 'dQr') Exam.scan();
    else if (t.id === 'dRec') sendRecords();
    else if (t.id === 'dHos') hospitalSet();
    else if (t.id === 'dGo') hospGo();
    else if (t.id === 'dSet') appSettings();
    else if (t.id === 'dMemo') go('memo');
  };
}
function closeDrawer() { drawer.hidden = true; }

// 아는 병원: 이름을 치다가 맞으면 "카톡 주소를 추가할까요?" 물어봄 (목록은 화면에 안 보임)
const HOSPITALS = [
  { keys: ['보듬'], name: '보듬동물병원', area: '가야동', ch: '_UieBxb', logo: 'hosp-bodeum.png' },
];
// 아는 병원의 사이트 (이름이 맞으면 사이드바 '병원 바로가기'에 자동으로 들어감)
const HOSP_LINKS = [
  { keys: ['보듬'], links: ['https://blog.naver.com/bodeum_ah', 'https://www.instagram.com/bodeum_ah/', 'https://www.threads.com/@bodeum_ah'] },
  { keys: ['w동물의료', 'W동물의료', '더블유동물의료'], links: ['https://blog.naver.com/wamc2019'] },
  { keys: ['김현태', '김동민'], links: ['https://blog.naver.com/skyanimalh', 'https://www.instagram.com/khtkdmamc/', 'https://www.threads.com/@khtkdmamc'] },
];
const knownLinks = n => { const q = String(n || '').replace(/\s/g, ''); const h = q.length >= 2 && HOSP_LINKS.find(h => h.keys.some(k => q.toLowerCase().includes(k.toLowerCase()))); return h ? h.links : []; };
const hospLinks = () => { const all = [...knownLinks(D.hospital.name), ...(D.hospital.links || [])]; return all.filter((u, i) => all.indexOf(u) === i); };
function linkKind(u) {
  const h = (String(u).match(/^https?:\/\/([^/?#]+)/i) || [])[1] || '';
  if (/blog\.naver\.com|tistory\.com|blog\.daum/i.test(h)) return ['blog', '📝', '블로그'];
  if (/instagram\.com/i.test(h)) return ['insta', '📷', '인스타그램'];
  if (/threads\.(net|com)/i.test(h)) return ['threads', '🧵', '스레드'];
  if (/youtube\.com|youtu\.be/i.test(h)) return ['youtube', '▶️', '유튜브'];
  if (/pf\.kakao\.com/i.test(h)) return ['kakao', '💬', '카카오톡 채널'];
  if (/map\.naver|naver\.me|place\.map/i.test(h)) return ['map', '📍', '지도'];
  return ['web', '🌐', '홈페이지'];
}
const cleanUrl = v => { v = String(v || '').trim().match(/(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?/i)?.[0] || ''; return v && !/^https?:/i.test(v) ? 'https://' + v : v; };
function openLink(u) {
  track('hospital_link', { type: linkKind(u)[0] });
  try { if (A && A.openUrl) return A.openUrl(u); } catch (e) {}
  window.open(u, '_blank');
}
function hospGo() {
  const L = hospLinks();
  if (!L.length) return hospitalSet();
  if (L.length === 1) return openLink(L[0]);
  openSheet(`<h2>🏥 ${esc(D.hospital.name)}</h2>
    ${L.map((u, i) => { const k = linkKind(u); return `<button class="pick" data-u="${i}"><span>${k[1]}</span><b>${k[2]}<small>${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</small></b><i class="go">열기 ›</i></button>`; }).join('')}
    <button class="cta light" data-close>닫기</button>`);
  sheetCard.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { closeSheet(); openLink(L[+b.dataset.u]); });
}
const nameFrom = t => String(t || '').split(/\n/)[0].replace(/https?:\S+/, '').trim().slice(0, 30);
const chOf = t => { const m = String(t || '').match(/pf\.kakao\.com\/(_[A-Za-z0-9]+)/); return m ? m[1] : ''; };
let hospOpen = null;   // 다니는 병원 창이 열려 있을 때: 복사한 링크 확인용
function connectHosp(ch, name) {
  const h = HOSPITALS.find(h => h.ch === ch);
  D.hospital = h ? { name: h.name, ch, logo: h.logo, area: h.area } : { name: name || D.hospital.name || '', ch, logo: '' };
  save(); vibrate(40); toast('카톡을 연결했어요');
}
// 카톡 채널에서 '공유 → 링크 복사' 하는 모습 (그림 안내)
const KSHOT = `<div class="kshot">
  <div class="ks"><i>1</i><svg viewBox="0 0 120 200">
    <rect x="1" y="1" width="118" height="198" rx="14" fill="#ABC1D1" stroke="#D9CFC9" stroke-width="1.5"/>
    <path d="M12 16 l-4 4 4 4 M8 20 h9" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <text x="24" y="19" font-size="8" font-weight="800" fill="#222">OO동물병원</text>
    <text x="24" y="28" font-size="5.5" fill="#444">보통 2시간 내 응답</text>
    <circle cx="88" cy="20" r="4" fill="none" stroke="#222" stroke-width="1.4"/><path d="M91 23 l3 3" stroke="#222" stroke-width="1.4"/>
    <g stroke="#222" stroke-width="1.6" stroke-linecap="round"><path d="M100 15 h10 M100 20 h10 M100 25 h10"/></g>
    <circle cx="105" cy="20" r="10" fill="none" stroke="#F25C3C" stroke-width="2.2"/>
    <rect x="26" y="40" width="68" height="10" rx="5" fill="#9DB4C5"/>
    <circle cx="13" cy="66" r="8" fill="#fff"/><image href="hosp-bodeum.png" x="6" y="59" width="14" height="14"/>
    <rect x="24" y="62" width="76" height="40" rx="8" fill="#fff"/>
    <rect x="30" y="70" width="60" height="4" rx="2" fill="#DDD"/><rect x="30" y="78" width="50" height="4" rx="2" fill="#DDD"/><rect x="30" y="88" width="56" height="4" rx="2" fill="#DDD"/>
    <rect x="8" y="180" width="104" height="13" rx="6.5" fill="#EEF2F5"/>
  </svg><b>오른쪽 위 ☰</b></div>
  <div class="ks"><i>2</i><svg viewBox="0 0 120 200">
    <rect x="1" y="1" width="118" height="198" rx="14" fill="#F4F4F4" stroke="#D9CFC9" stroke-width="1.5"/>
    <path d="M12 16 l-4 4 4 4 M8 20 h9" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M58 23 q0 -8 5 -8 q5 0 5 8 l1 1 h-12 z" fill="#222"/>
    <path d="M76 15 l1.8 3.6 4 .6 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.6 z" fill="none" stroke="#222" stroke-width="1.2"/>
    <g stroke="#222" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M87 21 v4 h10 v-4"/><path d="M92 22 v-8 M89 16.5 l3 -3 3 3"/></g>
    <circle cx="92" cy="19.5" r="9" fill="none" stroke="#F25C3C" stroke-width="2.2"/>
    <circle cx="108" cy="20" r="4.2" fill="none" stroke="#222" stroke-width="1.4"/><circle cx="108" cy="20" r="1.4" fill="#222"/>
    <rect x="56" y="32" width="60" height="34" rx="7" fill="#fff" stroke="#E6E6E6"/>
    <rect x="58" y="34" width="56" height="15" rx="5" fill="#FFF0EA" stroke="#F25C3C" stroke-width="1.4"/>
    <text x="62" y="44" font-size="6.5" font-weight="800" fill="#F25C3C">URL 복사하기</text>
    <text x="62" y="60" font-size="6" fill="#444">카톡 친구에게 전달</text>
    <text x="60" y="84" font-size="8.5" font-weight="800" text-anchor="middle" fill="#222">OO동물병원</text>
    <rect x="8" y="96" width="104" height="40" rx="8" fill="#fff"/><rect x="14" y="104" width="30" height="5" rx="2.5" fill="#DDD"/>
    <circle cx="20" cy="122" r="5" fill="#EEE"/><rect x="30" y="119" width="40" height="5" rx="2.5" fill="#DDD"/>
    <rect x="8" y="142" width="104" height="26" rx="8" fill="#fff"/><rect x="14" y="152" width="34" height="5" rx="2.5" fill="#DDD"/>
  </svg><b>공유 → URL 복사</b></div>
  <div class="ks"><i>3</i><svg viewBox="0 0 120 200">
    <rect x="1" y="1" width="118" height="198" rx="14" fill="#FFF5EE" stroke="#D9CFC9" stroke-width="1.5"/>
    <rect x="1" y="1" width="118" height="26" rx="14" fill="#F67553"/><rect x="1" y="14" width="118" height="13" fill="#F67553"/>
    <text x="60" y="19" font-size="8" font-weight="800" text-anchor="middle" fill="#fff">멍냥체크</text>
    <rect x="10" y="70" width="100" height="62" rx="10" fill="#fff" stroke="#F1DDD2"/><image href="hosp-bodeum.png" x="17" y="79" width="22" height="22"/>
    <text x="44" y="88" font-size="7" font-weight="800" fill="#222">OO동물병원</text><text x="44" y="98" font-size="6.5" fill="#777">연결할까요?</text>
    <rect x="18" y="108" width="38" height="16" rx="8" fill="#F3E6DC"/><text x="37" y="119" font-size="6.5" text-anchor="middle" fill="#7A6258">아니요</text>
    <rect x="62" y="108" width="40" height="16" rx="8" fill="#F67553"/><text x="82" y="119" font-size="6.5" font-weight="800" text-anchor="middle" fill="#fff">연결</text>
  </svg><b>돌아오면 연결</b></div>
</div>`;
function hospitalSet(offer) {
  let ch = D.hospital.ch || '', asked = '', lastClip = '', lastText = offer ? offer.text : '';
  const draw = () => openSheet(`<h2>다니는 병원</h2>
    <input type="text" id="sHn" value="${esc(D.hospital.name)}" placeholder="병원 이름" autocomplete="off" enterkeyhint="done">
    ${ch ? `<div class="hcard">${D.hospital.logo ? `<img src="${D.hospital.logo}" alt="">` : '<span class="hk">💬</span>'}<span><b>카톡 연결됨</b><small class="mute">병원에 보내기 → 이 병원 대화방</small></span><button class="pill2" id="hx">다른 병원으로</button></div>`
    : `<div class="kguide"><b>💬 병원 카톡 연결 <small class="mute">(안 해도 돼요)</small></b>
        ${KSHOT}
        <div class="hmrow"><input type="text" id="sHc" placeholder="또는 카톡 주소 붙여넣기" autocomplete="off" enterkeyhint="done"><button class="pill2" id="hmok">연결</button></div></div>`}
    <div id="hoffer"></div>
    <div class="hlinks"><b>🔗 병원 사이트 <small class="mute">(블로그·인스타·스레드 등, 안 해도 돼요)</small></b>
      <div id="hlist"></div>
      <div class="hmrow"><input type="text" id="sHl" placeholder="사이트 주소 붙여넣기" autocomplete="off" enterkeyhint="done" inputmode="url"><button class="pill2" id="hlok">추가</button></div></div>
    <button class="cta" id="sOk">저장</button>`);
  const reopen = () => { draw(); bind(); };
  // 복사해 둔 카톡 링크가 있으면 "연결할까요?" 물어보기
  const offerBox = (id, label) => {
    if (!id || id === ch) return;
    const o = $('#hoffer'); if (!o) return;
    const h = HOSPITALS.find(h => h.ch === id);
    o.innerHTML = `<div class="hask">${h ? `<img src="${h.logo}" alt="">` : ''}<div><b>${h ? esc(h.area + ' ' + h.name) : '복사한 병원 카톡'}</b>${label || '이 카톡 채널로 연결할까요?'}</div>
      <div class="hask-b"><button class="cta light" data-n>아니요</button><button class="cta" data-y>연결</button></div></div>`;
    o.querySelector('[data-n]').onclick = () => o.innerHTML = '';
    o.querySelector('[data-y]').onclick = () => { connectHosp(id, $('#sHn').value.trim() || nameFrom(lastText)); ch = id; reopen(); };
  };
  const checkClip = () => {
    if (ch || !A || !A.readClip) return;
    let t = ''; try { t = A.readClip(); } catch (e) {}
    const id = chOf(t); if (id && id !== lastClip) { lastClip = id; lastText = t; offerBox(id); }
  };
  const drawLinks = () => {
    const el = $('#hlist'); if (!el) return;
    const kn = knownLinks($('#sHn').value), my = D.hospital.links || [];
    el.innerHTML = kn.map(u => `<div class="hl"><span>${linkKind(u)[1]}</span><em>${esc(linkKind(u)[2])}</em><small class="mute">자동</small></div>`).join('')
      + my.filter(u => !kn.includes(u)).map(u => `<div class="hl"><span>${linkKind(u)[1]}</span><em>${esc(linkKind(u)[2])}</em><small class="mute">${esc(u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 26))}</small><button data-del="${esc(u)}" aria-label="지우기">×</button></div>`).join('');
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { D.hospital.links = (D.hospital.links || []).filter(x => x !== b.dataset.del); save(); drawLinks(); });
  };
  const bind = () => {
    const inp = $('#sHn');
    inp.addEventListener('input', drawLinks); drawLinks();
    const hl = $('#sHl'), hlok = $('#hlok');
    hl.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); hlok.click(); } };
    hlok.onclick = () => {
      const u = cleanUrl(hl.value);
      if (!u) return toast('https:// 로 시작하는 주소를 넣어주세요');
      if (linkKind(u)[0] === 'kakao') return toast('카톡 주소는 위 카톡 연결에 넣어주세요');
      D.hospital.links = [...(D.hospital.links || []).filter(x => x !== u), u].slice(-6); save();
      hl.value = ''; drawLinks(); toast(linkKind(u)[2] + ' 추가했어요');
    };
    inp.oninput = () => {
      const q = inp.value.replace(/\s/g, '');
      if (q.length < 2) return;
      const h = HOSPITALS.find(h => h.keys.some(k => q.includes(k) || k.includes(q)) || h.name.includes(q));
      if (!h || asked === h.ch || ch === h.ch) return;
      asked = h.ch; inp.blur();
      const box = document.createElement('div'); box.className = 'hask';
      box.innerHTML = `<img src="${h.logo}" alt=""><div><b>${esc(h.area)} ${esc(h.name)}</b>카톡 주소를 자동으로 추가할까요?</div>
        <div class="hask-b"><button class="cta light" data-n>아니요</button><button class="cta" data-y>추가</button></div>`;
      inp.after(box);
      box.querySelector('[data-n]').onclick = () => box.remove();
      box.querySelector('[data-y]').onclick = () => { connectHosp(h.ch); ch = h.ch; reopen(); };
    };
    inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
    const x = $('#hx'); if (x) x.onclick = () => { ch = ''; asked = ''; D.hospital = { name: '', ch: '' }; save(); reopen(); $('#sHn').focus(); };
    const hc = $('#sHc'); if (hc) hc.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#hmok').click(); } };
    const hmok = $('#hmok'); if (hmok) hmok.onclick = () => {
      const v = $('#sHc').value.trim(), id = chOf(v) || (/^_[A-Za-z0-9]+$/.test(v) ? v : '');
      if (!id) return toast('pf.kakao.com/_ 로 시작하는 주소를 넣어주세요');
      connectHosp(id, $('#sHn').value.trim()); ch = id; reopen();
    };
    $('#sOk').onclick = () => {
      const n = $('#sHn').value.trim();
      if (ch && n && n !== D.hospital.name && !HOSPITALS.some(h => h.ch === ch && h.name === n)) { D.hospital = { ...D.hospital, name: n }; }
      else D.hospital.name = n;
      save(); closeSheet(); toast('저장했어요');
    };
    if (offer) { offerBox(chOf(offer.text), '공유받은 카톡 채널로 연결할까요?'); offer = null; }
    else checkClip();
  };
  draw(); bind();
  hospOpen = checkClip;
  onSheetClose = () => { hospOpen = null; };
}
// 카톡으로 갔다가 돌아오면: 병원 창이 열려 있으면 복사한 링크 확인
window.__mncResume = () => { if (hospOpen && !sheet.hidden) setTimeout(hospOpen, 300); };
// 30분 넘게 안 쓰다 돌아오면 홈으로 (열린 창·재던 측정 정리, 오늘 날짜로 새로 그리기)
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  if (!hiddenAt || Date.now() - hiddenAt < 30 * 6e4) return;
  hiddenAt = 0;
  if (cropOpen) cropOpen();
  if (!drawer.hidden) closeDrawer();
  if (!sheet.hidden) { onSheetClose = null; closeSheet(); }
  if (cleanup) { cleanup(); cleanup = null; }
  document.body.classList.remove('night');
  CAL.sel = ''; CAL.m = null; GV.end = 0; GV.span = 0;
  home(); scrollTo(0, 0);
  if (history.state?.s !== 'home') history.pushState({ s: 'home' }, '');
});
// 카톡 '공유 → 멍냥체크'로 받은 병원 링크
function takeShared() {
  let t = ''; try { t = A && A.takeShared ? A.takeShared() : ''; } catch (e) {}
  if (!chOf(t)) return;
  const name = t.split(/\n/)[0].replace(/https?:\S+/, '').trim();
  if (name && !D.hospital.name) { D.hospital.name = name; save(); }
  hospitalSet({ text: t });
}
window.__mncShared = () => { closeDrawer(); takeShared(); };

const qrScan = (t, h) => Exam.scanCore(t, h);
// ---- 기록 QR 보여주기: 지금까지 기록을 QR 하나에 담아 병원 직원 폰으로 넘김 ----
async function packRecords() {
  const p = D.pet, now = Math.floor(Date.now() / 6e4), ago = t => now - Math.floor(t / 6e4), cut = RANGE.from ? ago(RANGE.from) + 1 : Infinity;
  const L = f => (p.logs?.[f] || []).filter(r => ago(r.t) < cut);
  const tagI = { '밥 먹기 전': 1, '밥 먹은 뒤': 2, '인슐린 전': 3 };
  const x = { v: 1, n: p.name, c: p.cat ? 1 : 0, h: D.hospital.name || '', t: now,
    b: p.recs.filter(r => ago(r.t) < cut).slice(-40).map(r => [ago(r.t), r.bpm, r.st === 'awake' ? 1 : 0]),
    tp: L('temp').slice(-15).map(r => [ago(r.t), Math.round(r.v * 10)]),
    w: L('wt').slice(-15).map(r => [ago(r.t), Math.round(r.v * 100)]),
    g: L('glu').slice(-40).map(r => [ago(r.t), Math.round(r.v), { pre: 1, post: 2 }[gluSide(r)] || 0]),
    i: L('ins').slice(-30).map(r => [ago(r.t), Math.round((r.v || 0) * 100)]),
    m: L('meal').slice(-30).map(r => ago(r.t)) };
  let txt = JSON.stringify(x), mark = 'j';
  if (window.CompressionStream) {
    const z = new Uint8Array(await new Response(new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
    let b = ''; z.forEach(c => b += String.fromCharCode(c)); txt = btoa(b); mark = 'z';
  } else txt = btoa(unescape(encodeURIComponent(txt)));
  return { url: SITE + 'v.html#' + mark + txt.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), x };
}
function loadQRGen() {
  return window.qrcode ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'qrcode.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
}
function recordText() {
  const p = D.pet, from = RANGE.from || 0, p2 = pad2;
  const d = t => { const x = new Date(t); return `${x.getMonth() + 1}/${x.getDate()} ${p2(x.getHours())}:${p2(x.getMinutes())}`; };
  const part = (name, unit, rows, val, tag) => {
    rows = rows.filter(r => r.t >= from); if (!rows.length) return '';
    const vs = rows.map(val), avg = vs.reduce((a, b) => a + b, 0) / vs.length, dec = unit === 'kg' ? 2 : unit === '°C' ? 1 : 0;
    return `\n■ ${name} (${unit}) ${rows.length}개 · 평균 ${avg.toFixed(dec)} · 최저 ${Math.min(...vs)} · 최고 ${Math.max(...vs)}\n`
      + rows.slice(-10).reverse().map(r => `${d(r.t)}  ${val(r)}${tag(r) ? ' ' + tag(r) : ''}`).join('\n') + (rows.length > 10 ? '\n…' : '') + '\n';
  };
  const ins = () => { const rows = (p.logs?.ins || []).filter(r => r.t >= from); if (!rows.length) return '';
    return `\n■ 인슐린 주사 ${rows.length}번\n` + rows.slice(-10).reverse().map(r => `${d(r.t)}  💉${r.v ? ' ' + String(+(+r.v).toFixed(2)) + 'U' : ''}`).join('\n') + (rows.length > 10 ? '\n…' : '') + '\n'; };
  const meal = () => { const rows = (p.logs?.meal || []).filter(r => r.t >= from); if (!rows.length) return '';
    return `\n■ 밥 먹은 시간 ${rows.length}번\n` + rows.slice(-10).reverse().map(r => `${d(r.t)}  🍚`).join('\n') + (rows.length > 10 ? '\n…' : '') + '\n'; };
  const body = part('수면 호흡수', '회/분', p.recs, r => r.bpm, r => r.st === 'awake' ? '깨어 있음' : '')
    + part('체온', '°C', p.logs?.temp || [], r => r.v, () => '')
    + part('몸무게', 'kg', p.logs?.wt || [], r => r.v, r => r.src === 'hosp' ? '(병원에서 측정)' : '')
    + part('혈당', 'mg/dL', p.logs?.glu || [], r => r.v, r => gluNote(r))
    + ins() + meal();
  return `[멍냥체크] ${p.name} (${p.cat ? '고양이' : '강아지'}) ${rangeTxt()}\n` + (body || '\n이 기간에는 기록이 없어요\n');
}
// 보낼 기간: 0 = 전체, 아니면 그 날짜 0시부터 지금까지
const RANGE = { from: 0 };
const rangeTxt = () => RANGE.from ? `${dayW(RANGE.from)}부터 지금까지` : '전체 기록';
function sendRecords() {
  const t0 = RANGE.from || new Date(new Date().setHours(0, 0, 0, 0) - 29 * 864e5).getTime();
  openSheet(`<h2>📤 기록 병원으로 보내기</h2>
    <div class="seg2" id="rg"><button data-r="all" class="${RANGE.from ? '' : 'on'}">전체</button><button data-r="from" class="${RANGE.from ? 'on' : ''}">일부만</button></div>
    <div id="rgd"${RANGE.from ? '' : ' hidden'}>${dtField('rf', '언제부터 보낼까요?', t0, true)}</div>
    <button class="pick" id="rK"><span>💬</span><b>카톡으로 보내기</b><i class="go">미리보기 ›</i></button>
    <button class="pick" id="rQ"><span>📋</span><b>QR로 보여주기</b><i class="go">미리보기 ›</i></button>
    <button class="cta light" data-close>닫기</button>`);
  bindDt('rf');
  const pick = () => { const v = $('#rf').value; RANGE.from = $('#rgd').hidden ? 0 : new Date(new Date(v).setHours(0, 0, 0, 0)).getTime(); };
  sheetCard.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
    sheetCard.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); $('#rgd').hidden = b.dataset.r === 'all';
  });
  $('#rK').onclick = () => { pick(); kakaoPreview(recordText()); };
  $('#rQ').onclick = () => { pick(); showRecordQR(); };
}
async function showRecordQR() {
  const [{ url, x }] = await Promise.all([packRecords(), loadQRGen()]);
  const q = qrcode(0, 'L'); q.addData(url); q.make();
  const cnt = [['호흡수', x.b.length], ['체온', x.tp.length], ['몸무게', x.w.length], ['혈당', x.g.length]].filter(c => c[1]);
  track('send_hospital', { via: 'qr' });
  openSheet(`<h2>📋 QR로 보여주기</h2>
    <ol class="steps"><li><span>이 화면을 <b>병원 직원</b>에게 보여줘요</span></li><li><span>직원이 폰 카메라로 찍으면 <b>${esc(D.pet.name)}의 기록</b>이 열려요</span></li></ol>
    <div class="qrshow"><img src="${q.createDataURL(6, 3)}" alt="기록 QR"></div>
    <div class="mute" style="text-align:center">${cnt.length ? rangeTxt() + ' · ' + cnt.map(c => c[0] + ' ' + c[1] + '개').join(' · ') : '아직 기록이 없어요'}</div>
    <button class="cta light" data-close>닫기</button>`);
}

function appSettings() {
  if (D.prefs.stats === undefined) D.prefs.stats = true;
  const seg = (k, opts) => `<div class="seg2">${opts.map(([v, l]) => `<button data-k="${k}" data-v="${v}" class="${String(D.prefs[k]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  openSheet(`<h2>설정</h2>
    <div class="lbl">화면</div>${seg('theme', [['light', '☀️ 밝게'], ['dark', '🌙 어둡게'], ['auto', '📱 폰 따라']])}
    <div class="lbl">글자 크기</div>${seg('big', [[false, '보통'], [true, '크게']])}
    <div class="lbl">사용 통계 보내기</div>${seg('stats', [[true, '보내기'], [false, '안 보내기']])}
    <div class="mute" style="font-size:13px;margin:-2px 2px 4px">어떤 메뉴를 쓰는지 횟수만 보내요. 기록 내용은 보내지 않아요.</div>
    <a class="link" href="privacy.html" style="text-align:center;display:block;padding:8px;color:var(--mute);font-size:14px">개인정보처리방침</a>
    <button class="cta light" data-close>닫기</button>`);
  sheetCard.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k, v = b.dataset.v;
    D.prefs[k] = (k === 'big' || k === 'stats') ? v === 'true' : v; save(); applyTheme();
    if (k === 'stats') window['ga-disable-' + GA_ID] = !D.prefs.stats;
    sheetCard.querySelectorAll(`[data-k="${k}"]`).forEach(x => x.classList.toggle('on', x === b));
  });
}

// ================= 측정 =================
function measure() {
  cur = 'measure';
  app.innerHTML = `
  <div class="bar"><button class="ib" id="back">‹</button><h1>수면 호흡수</h1>
    <button class="ib" id="toRec" title="기록">📊</button><button class="ib" id="help" title="재는 법">?</button></div>
  <div class="mbody">
    <div class="seg"><button data-m="tap">👆 탭</button><button data-m="video">📷 영상 <small style="font-weight:500">베타</small></button></div>
    <div id="mode" style="flex:1;display:flex;flex-direction:column;gap:8px"></div>
  </div>`;
  $('#back').onclick = () => history.back();
  $('#toRec').onclick = () => go('records');
  $('#help').onclick = guide;
  const seg = app.querySelectorAll('.seg button');
  const set = m => {
    if (cleanup) { cleanup(); cleanup = null; }
    D.prefs.mode = m; save();
    seg.forEach(b => b.classList.toggle('on', b.dataset.m === m));
    (m === 'video' ? videoMode : tapMode)($('#mode'));
  };
  seg.forEach(b => b.onclick = () => set(b.dataset.m));
  set(D.prefs.mode === 'video' ? 'video' : 'tap');
  if (!D.prefs.guide) guide();
}

function guide() {
  const pet = D.pet.cat ? '고양이' : '강아지';
  openSheet(`
    <h2>재는 법</h2>
    <div class="card"><div class="step"><span class="e">😴</span><details><summary>푹 잠들었을 때</summary>
      <p>깨어 있을 때, 헥헥거릴 때, 꿈꾸며 움찔거릴 때는 재지 않아요. 하루 한 번 비슷한 시간에 재면 비교하기 좋아요.</p></details></div></div>
    <div class="card"><div class="step"><span class="e">👀</span><details><summary>가슴이 오르내리는 걸 봐요</summary>
      <p>${pet}가 옆으로 누워 잘 때 가슴과 배를 봐요. 불을 너무 밝게 켜거나 만지지 않아요.</p></details></div></div>
    <div class="card"><div class="step"><span class="e">👆</span><details><summary>숨 쉴 때마다 톡</summary>
      <p>가슴이 한 번 올라갔다 내려오면 1번이에요. 첫 숨에 누르면 시간이 시작되고, 계산은 앱이 해요.</p></details></div></div>
    <div class="card leg">
      <i style="background:var(--ok)"></i><b style="color:var(--ok)">30회 이하</b><span>정상</span>
      <i style="background:var(--warn)"></i><b style="color:var(--warn)">31~40회</b><span>다시 재보기</span>
      <i style="background:var(--bad)"></i><b style="color:var(--bad)">40회 넘음</b><span>병원에 연락</span></div>
    <div class="card" style="background:var(--badbg);border:0"><details><summary style="color:var(--bad)">🚨 숨쉬기 힘들어하면 바로 병원</summary>
      <p>· 입을 벌리고 힘들게 숨 쉴 때<br>· 앉아서 목을 빼고 숨 쉴 때<br>· 잇몸·혀가 파랗거나 하얗게 보일 때<br>· 기침이 갑자기 심해지거나 쓰러질 때</p></details></div>
    <button class="cta" data-close>알겠어요</button>`, () => { D.prefs.guide = true; save(); });
}

// ---------- 탭 ----------
// 강아지 3종: 호흡수 화면을 열 때마다 하나를 무작위로 (6장 그림, 숨 쉬는 부분만 부풂)
const PETS = [
  { src: 'pet-dog-breath.webp', w: 659, h: 376, x: 470, y: 80, fs: 64 },   // 엎드린 강아지
  { src: 'pet-dog-side.webp', w: 1074, h: 392, x: 520, y: 70, fs: 95, zoom: 1.4 },    // 옆으로 누운 강아지
  { src: 'pet-dog-belly.webp', w: 922, h: 519, x: 560, y: 140, fs: 88 },   // 발라당 강아지
];
let PET = PETS[0];
// 앱 켜자마자 세 강아지를 미리 받아 두기 (화면 열 때 바로 보이게)
const PET_IMGS = [...PETS, { src: 'ic-sleep.png' }].map(p => { const i = new Image(); i.src = p.src; i.decode?.().catch(() => {}); return i; });
function petSVG(cat) {
  if (!cat) {
    PET = PETS[Math.floor(Math.random() * PETS.length)];
    return `<div class="petwrap" id="pet"${PET.zoom ? ` style="transform:scale(${PET.zoom})"` : ''}><div id="belly" class="sprite" style="background-image:url(${PET.src});aspect-ratio:${PET.w}/${PET.h};height:${Math.min(100, 200 * PET.h / PET.w / 104 * 100).toFixed(1)}%"></div>
    <svg viewBox="0 0 ${PET.w} ${PET.h}"><g id="plus"></g></svg></div>`;
  }
  // 엎드려 자는 아이 (선 그림): 머리는 크고 둥글게, 몸통은 작게. 숨 쉴 때 등이 부풀어 오름
  const L = '#F6D9CC', F = '#4A332C';
  const head = cat
    ? `<path d="M112 97 C116 70 104 40 72 38 C44 36 26 56 26 76 C26 88 32 97 40 97 Z" fill="${F}" stroke="${L}" stroke-width="3.2" stroke-linejoin="round"/>
       <path d="M36 54 L34 30 L56 42 M84 42 L104 30 L104 56" fill="${F}" stroke="${L}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"/>
       <path d="M44 70 q6 5 12 0" stroke="${L}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
       <circle cx="32" cy="78" r="2.6" fill="${L}"/>
       <path d="M30 86 h-10 M30 90 l-9 4" stroke="${L}" stroke-width="1.8" stroke-linecap="round" opacity=".8"/>`
    // 강아지: 크고 둥근 머리 + 짧고 둥근 주둥이 + 동그란 처진 귀 + 감은 눈
    : `<path d="M114 97 C120 66 104 34 70 32 C44 30 28 46 26 62 C16 64 8 72 10 82 C12 92 22 97 34 97 Z" fill="${F}" stroke="${L}" stroke-width="3.2" stroke-linejoin="round"/>
       <path d="M78 40 C100 34 116 52 112 74 C108 90 94 92 88 84 C82 74 84 54 78 40 Z" fill="${F}" stroke="${L}" stroke-width="3" stroke-linejoin="round"/>
       <path d="M42 64 q7 6 14 0" stroke="${L}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
       <ellipse cx="13" cy="76" rx="5.5" ry="4.5" fill="${L}"/>
       <path d="M16 87 q7 4 14 -1" stroke="${L}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  return `<svg class="pet" viewBox="0 0 260 108" id="pet">
    <path d="M4 97 H256" stroke="${L}" stroke-width="2" opacity=".35" stroke-linecap="round"/>
    <path d="M236 94 C252 92 256 102 246 106" stroke="${L}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <g id="belly" style="transform-origin:170px 97px;transition:transform .5s cubic-bezier(.3,1.4,.5,1)">
      <path d="M96 97 C94 66 124 46 170 46 C214 46 240 68 240 97" fill="${F}" stroke="${L}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M196 97 C196 82 218 78 226 97" fill="none" stroke="${L}" stroke-width="3" stroke-linecap="round"/></g>
    ${head}
    <text x="60" y="22" fill="${L}" font-size="14" font-weight="800" opacity=".7" font-family="sans-serif">z<tspan font-size="10" dy="-6">z</tspan><tspan font-size="8" dy="-5">z</tspan>
      <animate attributeName="opacity" values=".8;.2;.8" dur="3s" repeatCount="indefinite"/></text>
    <g id="plus"></g></svg>`;
}
function petBreathe() {
  const b = $('#belly'); if (!b) return;
  const img = b.classList.contains('sprite');
  if (img) { // 0→5→0 장면을 약 0.7초 동안
    const seq = [1, 2, 3, 4, 5, 5, 4, 3, 2, 1, 0]; let i = 0;
    clearInterval(b._t);
    b._t = setInterval(() => { b.style.backgroundPosition = `0 ${seq[i] * 20}%`; if (++i >= seq.length) clearInterval(b._t); }, 60);
  } else {
    b.style.transform = 'scaleY(1.14)';
    setTimeout(() => b.style.transform = 'scaleY(1)', 380);
  }
  const g = $('#plus'), t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  const X = img ? PET.x : 172, Y = img ? PET.y : 36, FS = img ? PET.fs : 17;
  t.setAttribute('x', X + (Math.random() * 20 - 10)); t.setAttribute('y', Y);
  t.setAttribute('fill', '#7FD1A8'); t.setAttribute('font-size', FS); t.setAttribute('font-weight', '800');
  t.textContent = '+1'; g.appendChild(t);
  const st = performance.now();
  (function f(now) { const p = (now - st) / 900; if (p >= 1) { t.remove(); return; }
    t.setAttribute('y', Y - p * (img ? FS * 0.94 : 24)); t.setAttribute('opacity', 1 - p); requestAnimationFrame(f); })(st);
}

function tapMode(el) {
  let dur = 30, taps = [], startAt = 0, timer = null, done = false;   // 열 때마다 기본 30초
  el.innerHTML = `
    <div class="trow"><span class="hint" style="text-align:left">숨 쉴 때마다 톡</span><div class="durs">${[10, 20, 30, 60].map(v => `<button data-dur="${v}" class="${v === dur ? 'on' : ''}">${v}초</button>`).join('')}</div></div>
    <div class="ring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" class="rt"/><circle cx="50" cy="50" r="45" class="rp" id="rp" pathLength="100" stroke-dasharray="0 100"/></svg>
      <div class="timer" id="tm">${dur}</div></div>
    <div class="count" id="ct">0번</div>
    ${petSVG(D.pet.cat)}
    <div class="pad" id="pad">톡</div>`;
  const tm = $('#tm'), ct = $('#ct'), pad = $('#pad');
  el.querySelectorAll('[data-dur]').forEach(b => b.onclick = () => {
    if (startAt) return toast('재는 중에는 바꿀 수 없어요');
    dur = +b.dataset.dur; vibrate(8);
    el.querySelectorAll('[data-dur]').forEach(x => x.classList.toggle('on', x === b)); tm.textContent = dur;
  });
  const est = () => { const n = taps.length; if (n < 3) return -1; const sp = (taps[n - 1] - taps[0]) / 1000; return sp > 0 ? Math.round((n - 1) * 60 / sp) : -1; };
  const irregular = () => {
    const n = taps.length; if (n < 5) return false;
    const iv = []; for (let i = 1; i < n; i++) iv.push(taps[i] - taps[i - 1]);
    const m = iv.reduce((a, b) => a + b) / iv.length, sd = Math.sqrt(iv.reduce((a, b) => a + (b - m) ** 2, 0) / iv.length);
    return sd / m > 0.45;
  };
  function finish() {
    done = true; clearInterval(timer); keepOn(false); vibrate(250);
    if (taps.length < 3) { toast(taps.length + '번만 눌렀어요. 다시 재주세요'); tapMode(el); return; }
    result({ bpm: est(), n: taps.length, s: dur, m: 'tap', irregular: irregular() }, () => tapMode(el));
  }
  pad.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (done) return;
    const now = performance.now();
    if (!startAt) {
      startAt = now; keepOn(true);
      timer = setInterval(() => {
        const left = dur * 1000 - (performance.now() - startAt);
        $('#rp')?.setAttribute('stroke-dasharray', `${Math.min(100, 100 - left / dur / 10)} 100`);
        if (left <= 0) finish(); else tm.textContent = Math.ceil(left / 1000);
      }, 100);
    }
    taps.push(now);
    vibrate(15); petBreathe();
    pad.classList.add('hit'); setTimeout(() => pad.classList.remove('hit'), 90);
    ct.textContent = taps.length + '번';
    const e2 = est(); pad.textContent = e2 > 0 ? '약 ' + e2 + '회/분' : '톡';
  });
  cleanup = () => { clearInterval(timer); keepOn(false); };
}

// ---------- 결과 (자동 저장) ----------
function result(r, again) {
  const rec = { t: Date.now(), bpm: r.bpm, n: r.n, s: r.s, m: r.m, st: 'sleep' };
  D.recs.push(rec); save(); track('measure_done', { kind: 'breath', method: r.m || '' });
  const L = level(r.bpm), hn = D.hospital.name;
  openSheet(`
    <div class="res" style="background:${BG[L]}">
      <div class="mute">${r.m === 'video' ? '📷 영상 · 정확도 ' + Breath.confText(r.conf) : ''}</div>
      <div class="n" style="color:${COL[L]}">${r.bpm}</div>
      <div class="s" style="color:${COL[L]}">회/분 · ${SHORT[L]}</div>
      ${L ? `<div class="a">${ADVICE[L]}</div>` : ''}
    </div>
    ${r.wave ? `<div class="card" style="padding:10px">${waveSVG(r.wave, r.peaks)}
      <details style="margin-top:4px"><summary style="font-size:13.5px;font-weight:500;color:var(--mute)">점 하나 = 숨 한 번</summary>
      <p>봉우리마다 점이 찍혔으면 믿을 만해요. 점이 빠지거나 엉뚱한 곳에 찍혔으면 다시 재주세요.${r.note ? '<br>(' + esc(r.note) + ')' : ''}</p></details></div>` : ''}
    ${r.irregular ? `<div class="card"><details><summary style="color:var(--warn)">⚠ 간격이 고르지 않았어요</summary>
      <p>깨어 있거나 꿈꾸는 중이었을 수 있어요. 푹 잠들었을 때 한 번 더 재면 더 정확해요.</p></details></div>` : ''}
    <div class="sw"><span>깨어 있었어요</span><span class="tg" id="awake"></span></div>
    <button class="cta light" id="again">다시 재기</button>
    <div class="trow"><span class="mute">✓ 자동 저장됨</span><button class="link" id="del">기록 지우기</button></div>`,
    () => { if (again) again(); });
  $('#awake').onclick = e => { const on = !e.currentTarget.classList.contains('on'); e.currentTarget.classList.toggle('on', on); rec.st = on ? 'awake' : 'sleep'; save(); };
  $('#again').onclick = () => closeSheet();
  $('#del').onclick = () => { D.recs = D.recs.filter(x => x !== rec); save(); toast('지웠어요'); closeSheet(); };
}

function waveSVG(w, peaks) {
  const W = 320, H = 90, mx = Math.max(1e-9, ...w.map(Math.abs)), step = Math.max(1, Math.floor(w.length / 320));
  const x = i => 4 + (W - 8) * i / (w.length - 1), y = v => H / 2 - v / mx * (H / 2 - 8);
  let d = ''; for (let i = 0; i < w.length; i += step) d += (d ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(w[i]).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:90px"><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#F1DDD2"/>
    <path d="${d}" fill="none" stroke="#E9694A" stroke-width="2"/>${peaks.map(p => `<circle cx="${x(p)}" cy="${y(w[p])}" r="4.5" fill="#2E9E6B"/>`).join('')}</svg>`;
}

// ---------- 병원에 보내기 ----------
function message(r) {
  const a = avg7();
  return `[멍냥체크] ${D.pet.name} 수면 호흡수\n${r.bpm}회/분 (${SHORT[level(r.bpm)]})\n${when(r.t, true)} · ${r.st === 'awake' ? '깨어 있음' : '자는 중'} · ${r.s}초${r.m === 'video' ? ' 영상측정' : ''}`
    + (a > 0 ? `\n최근 7일 평균: ${a}회/분` : '');
}
function sendHospital(r) { kakaoPreview(message(r)); }
// 카톡 보내기 전에: 실제로 보내질 모습(카톡 대화방 예시) + 순서 안내를 먼저 보여줌
function kakaoPreview(text) {
  const ch = D.hospital.ch, hn = (ch && D.hospital.name) || '보듬동물병원';
  const t = new Date(), hm = `${t.getHours() < 12 ? '오전' : '오후'} ${(t.getHours() % 12) || 12}:${pad2(t.getMinutes())}`;
  openSheet(`<h2>💬 카톡으로 이렇게 보내져요</h2>
    <div class="kmock"><div class="kmock-top">‹ <b>${esc(hn)}</b></div>
      <div class="kmock-body"><div class="kmock-row"><span class="kmock-t">${hm}</span><div class="kmock-bub">${esc(text).replace(/\n/g, '<br>')}</div></div></div>
      <div class="kmock-in"><span>메시지 입력</span><i>전송</i></div></div>
    <ol class="steps">
      <li><span><b>카톡 열기</b>를 누르면 ${ch ? `<b>${esc(hn)}</b> 대화방이 열려요` : '카톡이 열려요. 병원 대화방을 골라요'}</span></li>
      <li><span>글은 이미 복사돼 있어요. 입력창을 <b>길게 눌러 붙여넣기</b></span></li>
      <li><span><b>전송</b>을 누르면 끝!</span></li></ol>
    <button class="cta kakao" id="kgo">💬 카톡 열기</button>
    <button class="cta light" data-close>취소</button>`);
  $('#kgo').onclick = () => { closeSheet(); kakaoSend(text); };
}
function kakaoSend(text) {
  track('send_hospital', { via: 'kakao' });
  const ch = D.hospital.ch;
  if (A) {
    A.sendKakao(text, ch);
    toast(ch ? '문구 복사됨 · 입력창 길게 눌러 붙여넣기' : '병원 대화방을 고르면 돼요');
    return;
  }
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else { navigator.clipboard?.writeText(text); toast('문구를 복사했어요'); }
}

// ---------- 영상 (테스트) ----------
function videoMode(el) {
  let dur = D.prefs.vdur, stream = null, track = null, torch = false, rec = false, raf = 0, t0 = 0, timer = null;
  let roi = { x: .2, y: .3, w: .6, h: .4 }, samples = [], refs = null;
  el.innerHTML = `
    <div class="cam" id="cam"><video id="vid" playsinline muted autoplay></video><canvas id="ov"></canvas>
      <div class="msg" id="vmsg">가슴~배에 네모를 그려주세요</div></div>
    <div class="trow"><button class="pill" id="vdur">${dur}초 ▾</button>
      <span class="timer" id="vtm" style="font-size:30px"></span>
      <button class="torch" id="torch" hidden>${torchIcon(false)}</button></div>
    <button class="cta" id="vgo">녹화하며 재기</button>`;
  const vid = $('#vid'), ov = $('#ov'), msg = $('#vmsg'), go = $('#vgo');
  const work = document.createElement('canvas'), wctx = work.getContext('2d', { willReadFrequently: true });
  const gwork = document.createElement('canvas'), gctx = gwork.getContext('2d', { willReadFrequently: true });
  let gref = null;

  if (!D.prefs.vnote) {
    openSheet(`<h2>영상으로 재기</h2>
      <div class="card" style="font-size:16px;line-height:1.8">📌 폰을 고정하고<br>💡 너무 어둡지 않게<br>🐾 가슴~배가 보이게</div>
      <div class="card"><details><summary>아직 베타 기능이에요</summary><p>
      • 폰이 살짝 흔들리는 건 앱이 보정하지만, 들고 찍으면 틀리기 쉬워요.<br>• 1m 안쪽에서, 옆으로 누운 아이의 가슴~배 옆면을 찍어요.<br>
      • 손전등은 아이가 깰 수 있어요.<br>• 털이 길거나 이불을 덮으면 덜 정확해요.<br>• 움찔·코골이는 숨으로 잘못 셀 수 있어요.<br>
      • 10초는 빠르지만 30초보다 덜 정확해요.<br>• 영상은 저장·전송하지 않아요.</p></details></div>
      <button class="cta" data-close>알겠어요</button>`, () => { D.prefs.vnote = true; save(); });
  }

  navigator.mediaDevices?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false })
    .then(s => {
      stream = s; vid.srcObject = s; track = s.getVideoTracks()[0];
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.torch) $('#torch').hidden = false;
      draw();
    })
    .catch(() => { msg.textContent = '카메라를 열 수 없어요'; });
  if (!navigator.mediaDevices) msg.textContent = '이 화면에서는 카메라를 쓸 수 없어요';

  $('#torch').onclick = () => {
    torch = !torch;
    track?.applyConstraints({ advanced: [{ torch }] }).catch(() => {});
    $('#torch').classList.toggle('on', torch); $('#torch').innerHTML = torchIcon(torch);
    if (torch) toast('빛에 아이가 깰 수 있어요');
  };
  $('#vdur').onclick = () => { if (rec) return; dur = dur === 10 ? 30 : dur === 30 ? 60 : 10; D.prefs.vdur = dur; save(); $('#vdur').textContent = dur + '초 ▾'; };

  // 화면 위 네모(관심 영역) 그리기
  const vbox = () => { // 영상이 실제로 그려지는 영역 (object-fit:contain)
    const cw = ov.clientWidth, ch = ov.clientHeight, vw = vid.videoWidth || 4, vh = vid.videoHeight || 3;
    const s = Math.min(cw / vw, ch / vh), w = vw * s, h = vh * s;
    return { x: (cw - w) / 2, y: (ch - h) / 2, w, h };
  };
  function draw() {
    const dpr = devicePixelRatio || 1;
    ov.width = ov.clientWidth * dpr; ov.height = ov.clientHeight * dpr;
    const c = ov.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const b = vbox(), x = b.x + roi.x * b.w, y = b.y + roi.y * b.h, w = roi.w * b.w, h = roi.h * b.h;
    c.clearRect(0, 0, ov.clientWidth, ov.clientHeight);
    c.fillStyle = 'rgba(0,0,0,.45)';
    c.fillRect(0, 0, ov.clientWidth, y); c.fillRect(0, y + h, ov.clientWidth, ov.clientHeight - y - h);
    c.fillRect(0, y, x, h); c.fillRect(x + w, y, ov.clientWidth - x - w, h);
    c.strokeStyle = rec ? '#E0702F' : '#7FD1A8'; c.lineWidth = 3; c.strokeRect(x, y, w, h);
  }
  vid.addEventListener('loadedmetadata', draw);
  let sx = 0, sy = 0;
  const pt = e => { const r = ov.getBoundingClientRect(), b = vbox(); return [Math.max(0, Math.min(1, (e.clientX - r.left - b.x) / b.w)), Math.max(0, Math.min(1, (e.clientY - r.top - b.y) / b.h))]; };
  ov.addEventListener('pointerdown', e => { if (rec) return; [sx, sy] = pt(e); ov.setPointerCapture(e.pointerId); });
  ov.addEventListener('pointermove', e => {
    if (rec || !e.buttons) return;
    const [x, y] = pt(e);
    if (Math.abs(x - sx) > .1 && Math.abs(y - sy) > .08) { roi = { x: Math.min(sx, x), y: Math.min(sy, y), w: Math.abs(x - sx), h: Math.abs(y - sy) }; draw(); }
  });

  // 측정: 영역을 3x3칸 + 전체로 나눠 가로·세로 밝기 분포 밀림과 밝기
  const G = 3;
  function frame() {
    if (!rec) return;
    const vw = vid.videoWidth, vh = vid.videoHeight;
    if (vw) {
      const sw = roi.w * vw, sh = roi.h * vh, scale = Math.min(1, 180 / Math.max(sw, sh));
      const W = Math.max(24, Math.round(sw * scale)), H = Math.max(24, Math.round(sh * scale));
      if (work.width !== W || work.height !== H) { work.width = W; work.height = H; }
      wctx.drawImage(vid, roi.x * vw, roi.y * vh, sw, sh, 0, 0, W, H);
      const px = wctx.getImageData(0, 0, W, H).data;
      const gray = new Float32Array(W * H);
      for (let i = 0, j = 0; i < gray.length; i++, j += 4) gray[i] = px[j] * .299 + px[j + 1] * .587 + px[j + 2] * .114;
      const prof = [];
      for (let b = 0; b <= G * G; b++) {
        let y0, y1, x0, x1;
        if (b === G * G) { y0 = 0; y1 = H; x0 = 0; x1 = W; }
        else { const by = Math.floor(b / G), bx = b % G; y0 = Math.floor(H * by / G); y1 = Math.floor(H * (by + 1) / G); x0 = Math.floor(W * bx / G); x1 = Math.floor(W * (bx + 1) / G); }
        const rp = new Float32Array(y1 - y0), cp = new Float32Array(x1 - x0); let sum = 0;
        for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const v = gray[yy * W + xx]; rp[yy - y0] += v; cp[xx - x0] += v; sum += v; }
        for (let i = 0; i < rp.length; i++) rp[i] /= cp.length;
        for (let i = 0; i < cp.length; i++) cp[i] /= rp.length;
        prof.push([rp, cp, sum / (rp.length * cp.length)]);
      }
      if (!refs) refs = prof;
      // 흔들림 기준: 화면 전체가 같이 밀린 양 (폰이 움직이면 전체가, 숨 쉬면 몸통만 움직임)
      const GW = 120, GH = Math.max(40, Math.round(GW * vh / vw));
      if (gwork.width !== GW || gwork.height !== GH) { gwork.width = GW; gwork.height = GH; }
      gctx.drawImage(vid, 0, 0, vw, vh, 0, 0, GW, GH);
      const gp = gctx.getImageData(0, 0, GW, GH).data, gr = new Float32Array(GH), gc = new Float32Array(GW);
      for (let yy = 0, j = 0; yy < GH; yy++) for (let xx = 0; xx < GW; xx++, j += 4) { const v = gp[j] * .299 + gp[j + 1] * .587 + gp[j + 2] * .114; gr[yy] += v / GW; gc[xx] += v / GH; }
      if (!gref) gref = [gr, gc];
      const gdy = Breath.shift(gref[0], gr, 6) * vh / GH, gdx = Breath.shift(gref[1], gc, 6) * vw / GW; // 원본 픽셀 단위
      const ky = sh / H, kx = sw / W; // 관심영역 축소 → 원본 픽셀
      const s = [(performance.now() - t0) / 1000];
      prof.forEach((p, b) => {
        const ms = Math.max(3, Math.min(8, Math.floor(Math.min(p[0].length, p[1].length) / 6)));
        // 칸의 움직임에서 화면 전체 흔들림을 뺌 → 몸이 들썩이는 것만 남음
        s.push(Breath.shift(refs[b][0], p[0], ms) * ky - gdy, Breath.shift(refs[b][1], p[1], ms) * kx - gdx, p[2]);
      });
      s.push(gdy, gdx); // 흔들림 자체도 기록 (분석에서 숨 주기가 없으면 자동으로 안 쓰임)
      samples.push(s);
    }
    raf = vid.requestVideoFrameCallback ? vid.requestVideoFrameCallback(frame) : requestAnimationFrame(frame);
  }
  go.onclick = () => {
    if (rec || !stream) return;
    rec = true; samples = []; refs = null; gref = null; t0 = performance.now();
    go.textContent = '재는 중…'; go.style.opacity = .6; msg.textContent = '폰을 움직이지 마세요'; draw(); keepOn(true);
    frame();
    timer = setInterval(() => {
      const left = dur * 1000 - (performance.now() - t0);
      $('#vtm').textContent = Math.max(0, Math.ceil(left / 1000)) + '초';
      if (left <= 0) stop();
    }, 200);
  };
  function stop() {
    rec = false; clearInterval(timer); keepOn(false); vibrate(250);
    $('#vtm').textContent = ''; go.textContent = '녹화하며 재기'; go.style.opacity = 1; draw();
    const t = samples.map(s => s[0]), k = samples.length ? samples[0].length - 1 : 0;
    const sig = []; for (let q = 0; q < k; q++) sig.push(samples.map(s => s[q + 1]));
    const r = Breath.analyze(t, sig);
    if (r.bpm > 0 && r.confidence >= 0.35) {
      result({ bpm: r.bpm, n: r.peaks.length, s: dur, m: 'video', conf: r.confidence, wave: r.wave, peaks: r.peaks, note: r.note });
      msg.textContent = '가슴~배에 네모를 그려주세요';
    } else {
      msg.textContent = '숨을 찾지 못했어요 · 다시 재거나 탭으로 재주세요';
    }
  }
  cleanup = () => {
    rec = false; clearInterval(timer); keepOn(false);
    if (raf && vid.cancelVideoFrameCallback) vid.cancelVideoFrameCallback(raf); else cancelAnimationFrame(raf);
    stream?.getTracks().forEach(t => t.stop());
  };
}
function torchIcon(on) {
  const c = on ? '#3A2A00' : '#F6D9CC';
  return `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M7 3h10l-2 6H9z" fill="${on ? c : 'none'}"/><path d="M9 9h6v11a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1z"/>
    ${on ? '<path d="M12 0.5v1.2M5 1.5l1 1M19 1.5l-1 1"/>' : '<path d="M3 3l18 18"/>'}</svg>`;
}

// ================= 기록 =================
function records(opt) {
  cur = 'records';
  const all = D.recs.slice().reverse(), more = opt && opt.all;
  app.innerHTML = `
  <div class="bar"><button class="ib" id="back">‹</button><h1>호흡수 기록</h1></div>
  <div class="body">
    ${all.length ? `<div class="card">${chart(D.recs.filter(r => r.st !== 'awake').slice(-20))}</div>
    <div class="card" id="list">${all.slice(0, more ? 200 : 5).map((r, i) => `
      <div class="rec" data-i="${D.recs.length - 1 - i}"><i style="background:${COL[level(r.bpm)]}"></i>
        <span>${when(r.t)}${r.m === 'video' ? ' 📷' : ''}${r.st === 'awake' ? ' <small class="mute">깨어 있음</small>' : ''}</span>
        <b style="color:${COL[level(r.bpm)]}">${r.bpm}회</b></div>`).join('')}
      ${all.length > 5 ? `<button class="link" id="more" style="width:100%">${more ? '접기 ▴' : '전체 보기 (' + all.length + ') ▾'}</button>` : ''}</div>
`
    : `<div class="card"><div style="font-size:17px;font-weight:700">아직 기록이 없어요</div></div>`}
    <button class="pastbtn" id="past">🕘 지난 호흡수 넣기</button>
    <button class="cta" id="go"><img class="ic-sl" src="ic-sleep.png" alt=""> 호흡수 재기</button>
    <details class="card"><summary style="font-size:14px;font-weight:500;color:var(--mute)">기록용 앱이에요</summary>
      <p>진단이나 치료를 대신하지 않아요. 걱정되는 점은 담당 수의사와 상의하세요.</p></details>
  </div>`;
  $('#back').onclick = () => history.back();
  $('#go').onclick = () => go('measure');
  $('#past').onclick = () => addLog('breath', true, () => records(opt));
  $('#more') && ($('#more').onclick = () => records({ all: !more }));
  app.querySelectorAll('.rec').forEach(row => row.onclick = () => {
    const r = D.recs[+row.dataset.i];
    openSheet(`<div class="shd"><h2>${when(r.t, true)}</h2><button class="pen" id="re" aria-label="고치기">✏️</button></div>
      <div class="res" style="background:${BG[level(r.bpm)]}"><div class="n" style="color:${COL[level(r.bpm)]};font-size:56px">${r.bpm}</div>
      <div class="s" style="color:${COL[level(r.bpm)]}">회/분 · ${SHORT[level(r.bpm)]}</div></div>
      <button class="cta light" id="rd">지우기</button>`);
    $('#re').onclick = () => addLog('breath', true, () => records(opt), +row.dataset.i);
    $('#rd').onclick = () => { D.recs.splice(+row.dataset.i, 1); save(); closeSheet(); records(opt); };
  });
}
function chart(rs) {
  if (!rs.length) return '';
  const W = 320, H = 230, L = 30, R = W - 8, T = 10, B = H - 22, max = Math.max(60, ...rs.map(r => r.bpm + 5));
  const y = v => B - (B - T) * v / max, x = i => rs.length < 2 ? (L + R) / 2 : L + 6 + (R - L - 12) * i / (rs.length - 1);
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%">
    <rect x="${L}" y="${y(30)}" width="${R - L}" height="${B - y(30)}" fill="#2E9E6B" opacity=".08"/>
    <line x1="${L}" x2="${R}" y1="${y(30)}" y2="${y(30)}" stroke="#2E9E6B" stroke-dasharray="5 4"/>
    <line x1="${L}" x2="${R}" y1="${y(40)}" y2="${y(40)}" stroke="#C9362B" stroke-dasharray="5 4"/>
    ${[0, 20, 30, 40, 60].filter(v => v <= max).map(v => `<text x="${L - 7}" y="${y(v) + 3.5}" font-size="10" fill="var(--mute)" text-anchor="end">${v}</text><line x1="${L - 4}" x2="${L}" y1="${y(v)}" y2="${y(v)}" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/>`).join('')}
    <path d="M${L} ${T} V${B - 6} Q${L} ${B} ${L + 6} ${B} H${R}" fill="none" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/>
    <polyline points="${rs.map((r, i) => x(i) + ',' + y(r.bpm)).join(' ')}" fill="none" stroke="#E9694A" stroke-width="2.4"/>
    ${rs.map((r, i) => `<circle cx="${x(i)}" cy="${y(r.bpm)}" r="4.5" fill="${['#2E9E6B', '#D9822B', '#C9362B'][level(r.bpm)]}"/>`).join('')}
    <text x="${x(0)}" y="${H - 5}" font-size="11" fill="#8C7167" text-anchor="middle">${when(rs[0].t).split(' ')[0]}</text>
    ${rs.length > 1 ? `<text x="${x(rs.length - 1)}" y="${H - 5}" font-size="11" fill="#8C7167" text-anchor="middle">${when(rs[rs.length - 1].t).split(' ')[0]}</text>` : ''}</svg>`;
}

// ================= 기능: 혈당 · 체온 · 몸무게 (+ 재는 시간 알림) =================
const IC_SLEEP = '<img class="ic-sl" src="ic-sleep.png" alt="">';
const FEATS = {
  breath: { name: '수면 호흡수', short: '호흡수', color: '#E9694A', unit: '회/분', dec: 0, ph: '예: 24' },
  temp: { name: '체온', short: '체온', ic: '🌡️', unit: '°C', color: '#DA8423', dec: 1, ph: '예: 38.6' },
  wt: { name: '몸무게', short: '몸무게', ic: '⚖️', unit: 'kg', color: '#3F9A78', dec: 2, ph: '예: 5.4' },
  glu: { name: '혈당', short: '혈당', ic: '🩸', unit: 'mg/dL', color: '#D2476E', dec: 0, ph: '예: 180' },
  heart: { name: '심장검사', short: '심장검사', ic: '', color: '#C8463D' },
};
const MENU = ['breath', 'wt', 'glu', 'heart'];
const FBG = { breath: '#FFB896', wt: '#93E2BE', glu: '#FF9DBE', heart: '#FFA08C', temp: '#FFD08A' };   // 메뉴 아이콘 배경 (밝고 선명하게)   // 메뉴에 보이는 기능 (체온은 숨김 · 기록은 그대로 둠)
const IC_HEART = `<svg class="ic-ht" viewBox="0 0 64 60"><defs>
  <linearGradient id="htg" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#FF7A6E"/><stop offset=".55" stop-color="#EE4E4E"/><stop offset="1" stop-color="#C8343C"/></linearGradient></defs>
  <path d="M32 56 C29 53 6 39 4 22 C2.5 10 11 3 19.5 3 C25.5 3 29.5 6.5 32 11 C34.5 6.5 38.5 3 44.5 3 C53 3 61.5 10 60 22 C58 39 35 53 32 56 Z" fill="url(#htg)" stroke="#5A1418" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M14 13 C10 16 9.5 22 11.5 27" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".55"/>
  <path d="M38 50 C46 44 53 36 55 27" fill="none" stroke="#A92A34" stroke-width="3" stroke-linecap="round" opacity=".35"/></svg>`;
// 혈당: 테두리 있는 피 방울
const IC_DROP = `<svg class="ic-dr" viewBox="0 0 40 52"><defs>
  <linearGradient id="drg" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#FF6F8A"/><stop offset=".6" stop-color="#E8355A"/><stop offset="1" stop-color="#B81E45"/></linearGradient></defs>
  <path d="M20 3 C20 3 5 21 5 33 C5 42 11.7 48.5 20 48.5 C28.3 48.5 35 42 35 33 C35 21 20 3 20 3 Z" fill="url(#drg)" stroke="#5A1424" stroke-width="3.2" stroke-linejoin="round"/>
  <path d="M12.5 31 C12 36 14 40 17.5 42" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".6"/></svg>`;
// 몸무게: 체중계 라인 아이콘
const IC_SCALE = `<svg class="ic-sc" viewBox="3.5 4.5 41 40"><defs>
  <linearGradient id="scg" x1="0" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#7FD3B0"/><stop offset="1" stop-color="#3F9A78"/></linearGradient></defs>
  <rect x="5" y="6" width="38" height="37" rx="10" fill="url(#scg)" stroke="#1F5E47" stroke-width="2.6"/>
  <path d="M10 12 q2 -3 6 -3" stroke="#fff" stroke-width="2.6" stroke-linecap="round" fill="none" opacity=".6"/>
  <path d="M13 21 a11 11 0 0 1 22 0 z" fill="#fff" stroke="#1F5E47" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M17 18 l1.2 1.2 M24 13.5 v1.8 M31 18 l-1.2 1.2" stroke="#1F5E47" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M24 21 l4 -5.5" stroke="#E5533D" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="21" r="1.8" fill="#1F5E47"/>
  <rect x="13" y="32" width="7" height="4" rx="2" fill="#1F5E47" opacity=".55"/><rect x="28" y="32" width="7" height="4" rx="2" fill="#1F5E47" opacity=".55"/></svg>`;
const ALARM_FEATS = ['breath', 'glu'];
const featIc = (f, cls = 'fic') => f === 'breath' ? IC_SLEEP : f === 'heart' ? `<span class="${cls}">${IC_HEART}</span>` : f === 'wt' ? `<span class="${cls}">${IC_SCALE}</span>` : f === 'glu' ? `<span class="${cls}">${IC_DROP}</span>` : `<span class="${cls}">${FEATS[f].ic}</span>`;
const logs = f => { const p = D.pet; p.logs = p.logs || {}; return (p.logs[f] = p.logs[f] || []); };
function setFeat(f) { CAL.sel = ''; CAL.m = null; GV.end = 0; GV.span = 0; D.prefs.feat = MENU.includes(f) ? f : 'breath'; save(); paintFeat(); track('menu_open', { menu: D.prefs.feat }); }
function paintFeat() { document.body.style.setProperty('--navy', FEATS[D.prefs.feat || 'breath'].color); }
// 상태: [단계 0 좋음 / 1 주의 / 2 위험, 짧은 말, 할 일]
function judge(f, v) {
  if (f === 'glu') return v < 60 ? [2, '낮음', '저혈당일 수 있어요. 바로 병원에 연락하세요']
    : v > 400 ? [2, '아주 높음', '병원에 연락하세요'] : v > 250 ? [1, '높음', '다음에 재도 높으면 병원에 알려주세요'] : [0, '괜찮음', ''];
  if (f === 'temp') return v < 36.5 ? [2, '낮음', '몸을 따뜻하게 하고 병원에 연락하세요'] : v < 37.5 ? [1, '조금 낮음', '조금 뒤 다시 재보세요']
    : v > 40.5 ? [2, '높음', '병원에 연락하세요'] : v > 39.3 ? [1, '조금 높음', '조금 뒤 다시 재보세요'] : [0, '정상', ''];
  return null;
}
const fmt = (f, v) => { const s = Number(v).toFixed(FEATS[f].dec); return s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s; };
function miniChart(f, rs, H = 46, big) {
  if (rs.length < 2 && !big) return '';
  const W = 320, vs = rs.map(r => r.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * .2 || (f === 'wt' ? .5 : f === 'temp' ? .5 : 20);
  const a = lo - pad, b = hi + pad, L = big ? 42 : 6, B = H - (big ? 22 : 4), T = 6;
  const x = i => rs.length < 2 ? W / 2 : L + (W - L - 8) * i / (rs.length - 1), y = v => B - (B - T) * (v - a) / (b - a);
  const col = r => { const j = judge(f, r.v); return j ? COL[j[0]] : FEATS[f].color; };
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;margin-top:8px">
    ${big ? `<text x="${L - 11}" y="${y(hi) + 3.5}" font-size="10" fill="var(--mute)" text-anchor="end">${fmt(f, hi)}</text><text x="${L - 11}" y="${y(lo) + 3.5}" font-size="10" fill="var(--mute)" text-anchor="end">${fmt(f, lo)}</text>
      <line x1="${L - 8}" x2="${L - 4}" y1="${y(hi)}" y2="${y(hi)}" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/><line x1="${L - 8}" x2="${L - 4}" y1="${y(lo)}" y2="${y(lo)}" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M${L - 4} ${T - 4} V${B} Q${L - 4} ${B + 6} ${L + 2} ${B + 6} H${W - 4}" fill="none" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/>
      ${rs.length ? `<text x="${x(0)}" y="${H - 2}" font-size="10" fill="var(--mute)" text-anchor="start">${shortWhen(rs[0].t).split(' ')[0]}</text><text x="${x(rs.length - 1)}" y="${H - 2}" font-size="10" fill="var(--mute)" text-anchor="end">${shortWhen(rs.at(-1).t).split(' ')[0]}</text>` : ''}` : ''}
    <polyline points="${rs.map((r, i) => x(i).toFixed(1) + ',' + y(r.v).toFixed(1)).join(' ')}" fill="none" stroke="${FEATS[f].color}" stroke-width="2.2" stroke-linejoin="round"/>
    ${rs.map((r, i) => { const on = !big && CAL.sel && dkey(r.t) === CAL.sel, cx = x(i).toFixed(1), cy = y(r.v).toFixed(1);
      const rr = big ? 4.5 : on ? 5 : 3.2, op = on ? 'stroke="#fff" stroke-width="1.5"' : !big && CAL.sel ? 'opacity=".45"' : '';
      return `${on ? `<circle cx="${cx}" cy="${cy}" r="8" fill="${FEATS[f].color}" opacity=".2"/>` : ''}${r.src === 'hosp'
        ? `<rect x="${cx - rr - 1}" y="${cy - rr - 1}" width="${2 * rr + 2}" height="${2 * rr + 2}" rx="1.5" fill="#fff" stroke="#2F6FB0" stroke-width="2.2"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${col(r)}" ${op}/>`}`; }).join('')}</svg>
    ${f === 'wt' && rs.some(r => r.src === 'hosp') ? '<div class="g-leg"><span><i class="hq"></i>병원에서 측정</span></div>' : ''}`;
}

function logHome(f) {
  const F = FEATS[f], rs = logs(f), r = rs.at(-1), j = r && judge(f, r.v), prev = rs.at(-2);
  const diff = f === 'wt' && r && prev ? r.v - prev.v : null;
  return `<div class="card" id="lastCard">
      <div class="lbl">최근 ${F.name} ${r ? '<a>기록 ›</a>' : ''}</div>
      ${r ? (f === 'glu' ? `<div class="toprow"><div class="info"><div class="big"><span class="n" style="color:${j ? COL[j[0]] : 'var(--ink)'}">${fmt(f, r.v)}</span><span class="u">${F.unit}</span></div>
          ${j ? `<span class="chip" style="color:${COL[j[0]]};background:${BG[j[0]]}">${j[1]}</span>` : ''}
          <div class="mute" style="margin-top:6px">${when(r.t)}${gluNote(r) ? '<br>' + esc(gluNote(r)) : ''}</div></div>
          ${miniCal(rs.map(x => x.t), F.color)}</div>
        ${j && j[2] ? `<div class="advice" style="color:${COL[j[0]]}">${j[2]}</div>` : ''}
        ${selLine(rs, x => fmt(f, x.v), ' ' + F.unit)}
        ${gluBlock(false)}` : `<div class="big"><span class="n" style="color:${j ? COL[j[0]] : 'var(--ink)'}">${fmt(f, r.v)}</span><span class="u">${F.unit}</span>
          ${j ? `<span class="chip" style="color:${COL[j[0]]};background:${BG[j[0]]}">${j[1]}</span>` : ''}
          ${diff !== null && Math.abs(diff) >= .005 ? `<span class="chip">${diff > 0 ? '▲' : '▼'} ${fmt(f, Math.abs(diff))}${F.unit}</span>` : ''}</div>
        <div class="mute" style="margin-top:6px">${whenF(f, r.t)}${r.src === 'hosp' ? ' · 🏥 병원에서 측정' : ''}${r.tag ? ' · ' + esc(r.tag) : ''}</div>
        ${j && j[2] ? `<div class="advice" style="color:${COL[j[0]]}">${j[2]}</div>` : ''}
        ${miniChart(f, rs.slice(-14))}`)
      : `<div style="font-size:17px;font-weight:700">아직 기록이 없어요</div>`}
    </div>
    <button class="pastbtn" id="past">🕘 지난 ${F.short} 넣기</button>
    <button class="cta" id="go">${featIc(f)} ${F.short} 적기</button>
    ${f === 'glu' ? duoCards() : ''}`;
}

// ================= 메모 (아이 상관없이 하나로, 폰에만 저장) =================
// 새 메모 / 지난 메모를 누르면 그 자리에서 아래로 펼쳐지는 메모장 (화면 약 1/3)
function memoWhen(t) {
  const d = new Date(t), now = new Date(), hm = `${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}:${pad2(d.getMinutes())}`;
  if (dkey(t) === dkey(+now)) return '오늘 ' + hm;
  if (dkey(t) === dkey(+now - 864e5)) return '어제';
  return dayW(t);
}
function memoPage() {
  cur = 'memo';
  D.memos = D.memos || [];
  const ms = [...D.memos].sort((a, b) => b.u - a.u);
  const first = t => (t.split('\n').find(l => l.trim()) || '').trim(), rest = t => t.split('\n').filter(l => l.trim()).slice(1).join(' ');
  app.innerHTML = `
  <div class="bar"><button class="ib" id="back">‹</button><h1>메모</h1></div>
  <div class="body">
    <button class="cta" id="mNew">＋ 새 메모</button>
    <div class="mbox" id="mb-new"><div><div class="mpad"></div></div></div>
    ${ms.length ? `<div class="card mlist">${ms.map(m => `<div class="mi" data-id="${m.id}"><button class="mh"><i>${memoWhen(m.u)}</i><b>${esc(first(m.text))}</b>${rest(m.text) ? `<small>${esc(rest(m.text))}</small>` : ''}</button>
      <div class="mbox"><div><div class="mpad"></div></div></div></div>`).join('')}</div>` : ''}
  </div>`;
  let open = null;   // { box, id, ta, orig }
  const saveOpen = quiet => {
    if (!open || !open.ta) return false;
    const v = open.ta.value.replace(/\s+$/, '');
    if (!v.trim() || v === open.orig) return false;
    const now = Date.now();
    if (open.id) { const m = D.memos.find(x => x.id === open.id); if (m) { m.text = v; m.u = now; } }
    else { D.memos.push({ id: now, t: now, u: now, text: v }); track('record_save', { type: 'memo', edit: 0 }); }
    save(); if (!quiet) toast('저장했어요'); open.orig = v; return true;
  };
  // 메모장 크기: 키보드가 올라오면 저장·닫기 버튼까지 키보드 바로 위에 딱 들어오게
  const fit = () => {
    if (!open || !open.ta || !document.body.contains(open.ta)) return;
    const ta = open.ta, btn = open.box.querySelector('.mbtn'), barH = (document.querySelector('.bar')?.offsetHeight || 60);
    const typing = KBV.typing && document.activeElement === ta;
    if (!typing) { ta.style.height = ''; return; }
    const boxTop = open.box.getBoundingClientRect().top;
    if (boxTop < barH || boxTop > KBV.top + KBV.h * .45) { scrollBy(0, boxTop - barH - 8); }
    const r = ta.getBoundingClientRect(), bottom = KBV.top + KBV.h;
    const hgt = bottom - r.top - btn.offsetHeight - 8 - 14 - 10;   // 버튼 줄 + 사이 간격 + 아래 여백
    ta.style.height = Math.max(90, Math.min(hgt, innerHeight * .6)) + 'px';
  };
  window.__memoFit = fit;
  const shut = () => { if (!open) return; const b = open.box; b.classList.remove('open'); open = null; setTimeout(() => { if (!b.classList.contains('open')) b.querySelector('.mpad').innerHTML = ''; }, 320); };
  const editor = (box, id, text) => {
    box.querySelector('.mpad').innerHTML = `<textarea class="mta">${esc(text)}</textarea>
      <div class="mbtn"><button data-a="close">닫기</button><button data-a="save" class="pri">저장</button></div>`;
    const ta = box.querySelector('textarea'); open = { box, id, ta, orig: text };
    ta.onfocus = () => { setTimeout(fit, 80); setTimeout(fit, 350); };
    setTimeout(() => { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); fit(); }, 320);
  };
  const viewer = (box, m) => {
    box.querySelector('.mpad').innerHTML = `<div class="mview">${esc(m.text)}</div>
      <div class="mbtn"><button data-a="del" class="del">지우기</button><button data-a="close">닫기</button><button data-a="edit" class="pri">수정</button></div>`;
    open = { box, id: m.id, ta: null };
  };
  const toggle = (box, fill) => {
    if (open && open.box === box) { saveOpen(); shut(); return; }
    if (open) { saveOpen(); shut(); }
    fill(); requestAnimationFrame(() => box.classList.add('open'));
  };
  $('#back').onclick = () => history.back();
  $('#mNew').onclick = () => { const b = $('#mb-new'); toggle(b, () => editor(b, 0, '')); };
  app.querySelectorAll('.mi').forEach(el => {
    const id = +el.dataset.id, box = el.querySelector('.mbox');
    el.querySelector('.mh').onclick = () => toggle(box, () => viewer(box, D.memos.find(x => x.id === id)));
  });
  app.querySelector('.body').addEventListener('click', e => {
    const a = e.target.closest('[data-a]'); if (!a || !open) return;
    const act = a.dataset.a;
    if (act === 'save') { if (saveOpen()) memoPage(); else if (!open.ta.value.trim()) toast('글자를 적어주세요'); else shut(); }
    else if (act === 'close') {
      if (open.ta && open.ta.value.trim() && open.ta.value.replace(/\s+$/, '') !== open.orig && !a.dataset.sure) { a.dataset.sure = 1; a.textContent = '저장 안 하고 닫기'; return; }
      shut();
    }
    else if (act === 'edit') { const m = D.memos.find(x => x.id === open.id); const box = open.box; editor(box, m.id, m.text); }
    else if (act === 'del') {
      if (!a.dataset.sure) { a.dataset.sure = 1; a.textContent = '한 번 더 누르면 지워요'; return; }
      D.memos = D.memos.filter(x => x.id !== open.id); save(); toast('지웠어요'); memoPage();
    }
  });
  cleanup = () => { window.__memoFit = null; if (saveOpen(true)) toast('메모를 저장했어요'); };   // 화면을 나가면 쓰던 메모 저절로 저장
}

// ================= 기록 모아보기 (메뉴 맨 위 아이 이름) =================
// 아래 버튼 3개: 한눈에(타일) · 건강 수첩(달력+요약) · 일기장(시간순)
const SUM = { tab: 'a', m: null, f: 'all' };
const FCOL = { breath: '#E9694A', glu: '#D2476E', wt: '#3F9A78', ins: '#7B66D9', meal: '#B08D6E', heart: '#C8463D' };
function sparkSVG(vals, col) {
  if (vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * 120).toFixed(1)},${(22 - (v - lo) / r * 18).toFixed(1)}`).join(' ');
  return `<svg viewBox="-2 0 124 26" class="tl-sp"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function allEvents() {   // 모든 기록을 한 줄씩 (일기장·달력용)
  const p = D.pet, L = f => p.logs?.[f] || [], E = [];
  p.recs.forEach(r => E.push({ t: r.t, k: 'breath', txt: '수면 호흡수', v: r.bpm + '회', c: COL[level(r.bpm)] }));
  L('glu').forEach(r => { const n = gluNote(r), j = judge('glu', r.v); E.push({ t: r.t, k: 'glu', txt: '혈당' + (n ? ' · ' + n : ''), v: fmt('glu', r.v), c: j ? COL[j[0]] : '' }); });
  L('wt').forEach(r => E.push({ t: r.t, k: 'wt', txt: '몸무게' + (r.src === 'hosp' ? ' · 🏥 병원에서 측정' : ''), v: fmt('wt', r.v) + 'kg', day: 1 }));
  L('ins').forEach(r => E.push({ t: r.t, k: 'ins', txt: '인슐린', v: r.v ? fmtU(r.v) + 'U' : '', c: '#7B66D9' }));
  L('meal').forEach(r => E.push({ t: r.t, k: 'meal', txt: '밥', v: '' }));
  (D.exams || []).forEach(x => { const t = new Date((x.d || '') + 'T12:00').getTime(); if (t) E.push({ t, k: 'heart', txt: '심장검사' + (x.h ? ' · ' + x.h : ''), v: '', day: 1 }); });
  return E.sort((a, b) => b.t - a.t);
}
const evIc = k => k === 'breath' ? '<img src="ic-sleep.png" alt="">' : k === 'wt' ? IC_SCALE : k === 'heart' ? IC_HEART : k === 'glu' ? IC_DROP : { ins: '💉', meal: '🍚' }[k];
function petSummary(tab) {
  cur = 'sum'; if (tab) SUM.tab = tab;
  const p = D.pet, L = f => p.logs?.[f] || [], now = Date.now(), day = 864e5;
  const head = `<div class="card sm-prof">${avatar(p, 52)}<div><b>${esc(p.name)}</b><small>${p.cat ? '고양이' : '강아지'}${L('wt').length ? ' · ' + fmt('wt', L('wt').at(-1).v) + 'kg' : ''}</small></div><button class="sm-ed" id="smEd">✏️ 정보</button></div>`;
  let body = '';
  if (SUM.tab === 'a') {
    const rb = p.recs, g = L('glu'), w = L('wt'), ex = (D.exams || []).at(-1);
    const wk = rb.filter(r => r.t > now - 7 * day), avg = wk.length ? Math.round(wk.reduce((a, r) => a + r.bpm, 0) / wk.length) : 0;
    const lb = rb.at(-1), lg = g.at(-1), lw = w.at(-1), wOld = w.filter(r => r.t < now - 25 * day).at(-1);
    const tile = (k, ic, name, main, sub, sp) => `<button class="sm-t" data-go="${k}"><div class="h"><span class="dot" style="background:${FBG[k]}">${ic}</span>${name}</div>${main}<div class="s">${sub}</div>${sp || ''}</button>`;
    const today = allEvents().filter(e => e.t >= new Date().setHours(0, 0, 0, 0));
    const cnt = k => today.filter(e => e.k === k).length;
    body = `<div class="sm-grid">
      ${tile('breath', '<img src="ic-sleep.png" alt="">', '수면 호흡수', lb ? `<div class="n">${lb.bpm}<small>회/분</small><span class="chip lv${level(lb.bpm)}">${SHORT[level(lb.bpm)]}</span></div>` : '<div class="n e">–</div>', lb ? `${avg ? '7일 평균 ' + avg + ' · ' : ''}${shortWhen(lb.t).split(' ')[0]}` : '', sparkSVG(rb.slice(-10).map(r => r.bpm), FCOL.breath))}
      ${tile('glu', IC_DROP, '혈당', lg ? `<div class="n" style="color:${COL[judge('glu', lg.v)[0]]}">${fmt('glu', lg.v)}<small>mg/dL</small></div>` : '<div class="n e">–</div>', lg ? (gluNote(lg) || shortWhen(lg.t)) : '', sparkSVG(g.slice(-10).map(r => r.v), FCOL.glu))}
      ${tile('wt', IC_SCALE, '몸무게', lw ? `<div class="n">${fmt('wt', lw.v)}<small>kg</small></div>` : '<div class="n e">–</div>', lw ? (wOld ? `한 달 전보다 ${lw.v - wOld.v >= 0 ? '+' : ''}${fmt('wt', +(lw.v - wOld.v).toFixed(2))}` : dayW(lw.t)) : '', sparkSVG(w.slice(-10).map(r => r.v), FCOL.wt))}
      ${tile('heart', IC_HEART, '심장검사', ex ? `<div class="n" style="font-size:19px;margin-top:8px">${esc((ex.d || '').slice(5).replace('-', '/'))}</div>` : '<div class="n e">–</div>', ex ? esc(ex.h || '') : '')}
    </div>
    ${today.length ? `<div class="card sm-today"><b>오늘</b>${[['ins', '💉'], ['meal', '🍚'], ['glu', '🩸'], ['breath', '😴']].filter(([k]) => cnt(k)).map(([k, i]) => `<span>${i} ${cnt(k)}번</span>`).join('')}</div>` : ''}`;
  } else if (SUM.tab === 'c') {
    const m = SUM.m || new Date(new Date().getFullYear(), new Date().getMonth(), 1), y = m.getFullYear(), mo = m.getMonth();
    const ev = allEvents(), byDay = {};
    ev.forEach(e => { const k = dkey(e.t); (byDay[k] = byDay[k] || new Set()).add(e.k); });
    const first = new Date(y, mo, 1).getDay(), n = new Date(y, mo + 1, 0).getDate(), td = dkey(now);
    let cells = '<i></i>'.repeat(first);
    for (let d = 1; d <= n; d++) { const k = `${y}-${mo + 1}-${d}`, ks = [...(byDay[k] || [])].filter(x => x !== 'meal');
      cells += `<span class="${k === td ? 'td' : ''}${new Date(y, mo, d) > now ? ' fut' : ''}">${d}<em>${ks.slice(0, 4).map(x => `<i style="background:${FCOL[x]}"></i>`).join('')}</em></span>`; }
    const wk = t => t > now - 7 * day, rb = p.recs.filter(r => wk(r.t)), g = L('glu').filter(r => wk(r.t));
    const avg = rb.length ? Math.round(rb.reduce((a, r) => a + r.bpm, 0) / rb.length) : 0, ex = (D.exams || []).at(-1);
    const row = (a, b) => `<div class="sm-st"><span>${a}</span><b>${b}</b></div>`;
    body = `<div class="card sm-cal"><div class="sm-ch"><button data-mv="-1">‹</button><b>${y !== new Date().getFullYear() ? y + '년 ' : ''}${mo + 1}월</b><button data-mv="1" ${new Date(y, mo + 1, 1) > now ? 'disabled' : ''}>›</button></div>
      <div class="sm-w">${[...'일월화수목금토'].map(c => `<i>${c}</i>`).join('')}</div><div class="sm-g">${cells}</div>
      <div class="g-leg">${[['breath', '호흡수'], ['glu', '혈당'], ['wt', '몸무게'], ['ins', '인슐린'], ['heart', '심장검사']].map(([k, l]) => `<span><i style="background:${FCOL[k]};width:7px;height:7px"></i>${l}</span>`).join('')}</div></div>
      <div class="card" style="padding:4px 14px">
        ${row('이번 주 평균 호흡수', avg ? `${avg}회 <span class="chip lv${level(avg)}">${SHORT[level(avg)]}</span>` : '–')}
        ${row('이번 주 혈당 (낮음~높음)', g.length ? `${Math.min(...g.map(r => r.v))} ~ ${Math.max(...g.map(r => r.v))}` : '–')}
        ${row('이번 주 인슐린 · 밥', `${L('ins').filter(r => wk(r.t)).length}번 · ${L('meal').filter(r => wk(r.t)).length}번`)}
        ${row('몸무게', L('wt').length ? fmt('wt', L('wt').at(-1).v) + 'kg' : '–')}
        ${row('마지막 심장검사', ex ? esc((ex.d || '').slice(5).replace('-', '/')) : '–')}
      </div>`;
  } else {
    const F = [['all', '전체'], ['breath', '호흡수'], ['glu', '혈당'], ['wt', '몸무게']];
    const ev = allEvents().filter(e => SUM.f === 'all' || e.k === SUM.f || (SUM.f === 'glu' && (e.k === 'ins' || e.k === 'meal'))).slice(0, 200);
    let last = '', rows = '';
    const today = dkey(now), yest = dkey(now - day);
    ev.forEach(e => { const k = dkey(e.t);
      if (k !== last) { last = k; rows += `<div class="sm-day">${k === today ? '오늘 ' : k === yest ? '어제 ' : ''}${dayW(e.t)}</div>`; }
      const d = new Date(e.t), tm = e.day ? '' : `${d.getHours() < 12 ? '오전' : '오후'} ${d.getHours() % 12 || 12}:${pad2(d.getMinutes())}`;
      rows += `<div class="sm-r"><span class="t">${tm}</span><span class="ic" style="background:${FBG[e.k] || '#F3E6DC'}">${evIc(e.k)}</span><span class="x">${esc(e.txt)}</span><b style="color:${e.c || 'var(--ink)'}">${esc(e.v)}</b></div>`; });
    body = `<div class="seg2 sm-f">${F.map(([k, l]) => `<button data-f="${k}" class="${SUM.f === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="card sm-tl">${rows || '<div style="padding:14px 0;font-weight:700">아직 기록이 없어요</div>'}</div>`;
  }
  app.innerHTML = `
  <div class="bar" style="background:var(--navy)"><button class="ib" id="back">‹</button><h1>${esc(p.name)} 기록 모아보기</h1></div>
  <div class="body sm-body">${head}${body}</div>
  <nav class="sm-tabs">${[['a', '<svg viewBox="0 0 24 24" width="21" height="21"><rect x="3" y="3" width="8" height="8" rx="2.2" fill="#F08A6A"/><rect x="13" y="3" width="8" height="8" rx="2.2" fill="#F5B53D"/><rect x="3" y="13" width="8" height="8" rx="2.2" fill="#4FB287"/><rect x="13" y="13" width="8" height="8" rx="2.2" fill="#E06A92"/></svg>', '한눈에'], ['c', '📅', '건강 수첩'], ['b', '📖', '일기장']].map(([k, i, l]) => `<button data-tab="${k}" class="${SUM.tab === k ? 'on' : ''}"><span>${i}</span>${l}</button>`).join('')}</nav>`;
  $('#back').onclick = () => history.back();
  $('#smEd').onclick = () => petEdit(D.ci);
  app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { SUM.tab = b.dataset.tab; petSummary(); scrollTo(0, 0); });
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { setFeat(b.dataset.go); go('home'); });
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { SUM.f = b.dataset.f; petSummary(); });
  app.querySelectorAll('.sm-ch [data-mv]').forEach(b => b.onclick = () => { const m = SUM.m || new Date(new Date().getFullYear(), new Date().getMonth(), 1); SUM.m = new Date(m.getFullYear(), m.getMonth() + +b.dataset.mv, 1); petSummary(); });
}

// ---- 심장검사 (병원 QR 결과가 모이는 곳 · 지금은 자리만) ----
function heartHome() {
  const ex = (D.exams || []).map((e, i) => ({ e, i })).reverse();
  return `<div class="card" id="lastCard">
      <div class="lbl">심장검사 결과</div>
      ${ex.length ? ex.map(({ e, i }) => `<button class="rec exr" data-ex="${i}"><i style="background:#C8463D"></i><span>${esc(e.d)}${e.h ? ` <small class="mute">${esc(e.h)}</small>` : ''}</span><b>보기 ›</b></button>`).join('')
        : `<div class="ht-empty">${IC_HEART}<div><b>아직 받은 결과가 없어요</b><div class="mute">병원에서 심장검사 후 QR을 찍으면<br>여기에 모여요</div><div class="mute" style="font-size:12.5px;margin-top:4px">※ 멍냥체크와 연동된 일부 병원에서만 받을 수 있어요</div></div></div>`}
    </div>
    <button class="cta" id="go">📷 QR로 결과 받기</button>`;
}

// ---- 인슐린 주사 · 밥 시간 ----
const fmtU = v => String(+(+v).toFixed(2));
const isoLoc = t => { const d = new Date(t); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const shortWhen = t => { const d = new Date(t), h = d.getHours(); return `${d.getMonth() + 1}/${d.getDate()} ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${pad2(d.getMinutes())}`; };
function duoCards() {
  const i = logs('ins').at(-1), m = logs('meal').at(-1);
  return `<div class="duo">
    <button class="card duo-b" id="ins"><span class="bell">💉</span><b>인슐린 적기</b>${i ? `<small class="mute">${shortWhen(i.t) + (i.v ? ' · ' + fmtU(i.v) + 'U' : '')}</small>` : ''}</button>
    <button class="card duo-b" id="meal"><span class="bell">🍚</span><b>밥 적기</b>${m ? `<small class="mute">${shortWhen(m.t)}</small>` : ''}</button></div>`;
}
function bindDuo(after) {
  $('#ins') && ($('#ins').onclick = () => insLog(after));
  $('#meal') && ($('#meal').onclick = () => mealLog(after));
}
function timeSheet(kind, after, idx) {   // kind: 'ins' | 'meal'
  const L = logs(kind), r = idx != null ? L[idx] : null, now = isoLoc(Date.now());
  const ins = kind === 'ins';
  openSheet(`<h2>${r ? '✏️ ' : ''}${ins ? '💉 인슐린' : '🍚 밥'} ${r ? '고치기' : '적기'}</h2>
    ${dtField('it', ins ? '언제 주사했나요?' : '언제 먹었나요?', r ? r.t : Date.now(), false, r ? '' : ins ? '방금 했어요' : '방금 먹었어요')}
    ${ins ? `<div class="numin"><input id="iu" type="text" inputmode="decimal" placeholder="예: 2 (안 적어도 돼요)" autocomplete="off" enterkeyhint="done" value="${r && r.v ? fmtU(r.v) : ''}"><span>U</span></div>${SYRINGE}` : ''}
    <button class="cta" id="iok">저장</button>`);
  const iu = $('#iu'); bindDt('it');
  if (iu) {
    iu.onfocus = () => sheetCard.classList.add('typing');
    iu.onblur = () => setTimeout(() => sheetCard.classList.remove('typing'), 60);
    iu.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#iok').click(); } };
    const sy = () => syrFill(parseFloat(iu.value.replace(',', '.'))); iu.addEventListener('input', sy); sy();
  }
  $('#iok').onpointerdown = e => e.preventDefault();
  $('#iok').onclick = () => {
    const t = $('#it').dataset.quick ? Date.now() : Math.min(Date.now(), new Date($('#it').value).getTime() || Date.now()), o = { t };
    if (ins) { const u = parseFloat(iu.value.replace(',', '.')); o.v = isFinite(u) && u > 0 ? u : 0; }
    if (r) L[idx] = o; else L.push(o);
    L.sort((a, b) => a.t - b.t); save();
    closeSheet(); vibrate(30); toast('저장했어요'); (after || home)();
  };
}
const insLog = (after, i) => timeSheet('ins', after, i);
const mealLog = (after, i) => timeSheet('meal', after, i);

// ---- 날짜·시간 고르기 (작은 달력 + 동그란 시계) ----
const IC_CLOCK = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
const IC_CAL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
function dtField(id, label, t, dateOnly, quick) {
  return `<div class="when dt" data-dt="${id}"><span>${label}</span>
    ${quick ? `<div class="dt-q"><button type="button" class="dt-now"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M4.5 12.5 l5 5 L19.5 7" fill="none" stroke="var(--navy)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>${quick}</button><button type="button" class="dt-pk">시간 고르기</button></div>` : ''}
    <div class="dt-row${dateOnly ? ' one' : ''}"${quick ? ' hidden' : ''}><button type="button" class="dt-c" data-p="d">${IC_CAL}<b></b></button>${dateOnly ? '' : `<button type="button" class="dt-c" data-p="t">${IC_CLOCK}<b></b></button>`}</div>
    <div class="dt-pan"></div><input type="hidden" id="${id}" value="${isoLoc(t)}"${quick ? ' data-quick="1"' : ''}></div>`;
}
function bindDt(id) {
  const box = sheetCard.querySelector(`[data-dt="${id}"]`), inp = box.querySelector('input[type=hidden]'), pan = box.querySelector('.dt-pan');
  const [cD, cT] = box.querySelectorAll('.dt-c');
  let v = new Date(inp.value), open = '', vm = new Date(v.getFullYear(), v.getMonth(), 1);
  const W = '일월화수목금토', ap = d => d.getHours() < 12 ? '오전' : '오후', h12 = d => d.getHours() % 12 || 12;
  const chips = () => {
    cD.querySelector('b').textContent = `${v.getMonth() + 1}월 ${v.getDate()}일 (${W[v.getDay()]})`;
    if (cT) cT.querySelector('b').textContent = `${ap(v)} ${h12(v)}:${pad2(v.getMinutes())}`;
    cD.classList.toggle('on', open === 'd'); cT && cT.classList.toggle('on', open === 't');
    inp.value = isoLoc(+v);
  };
  const calPane = () => {
    const y = vm.getFullYear(), m = vm.getMonth(), first = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    let g = '';
    for (let i = 0; i < first; i++) g += '<i></i>';
    for (let d = 1; d <= n; d++) {
      const t = new Date(y, m, d).getTime(), sel = v.getFullYear() === y && v.getMonth() === m && v.getDate() === d;
      g += `<button type="button" data-day="${d}" class="${sel ? 'sel' : ''}${t === today ? ' td' : ''}" ${t > today ? 'disabled' : ''}>${d}</button>`;
    }
    const nextOk = new Date(y, m + 1, 1) <= now;
    pan.innerHTML = `<div class="dc"><div class="dc-h"><button type="button" data-mv="-1">‹</button><b>${y}년 ${m + 1}월</b><button type="button" data-mv="1" ${nextOk ? '' : 'disabled'}>›</button></div>
      <div class="dc-w">${[...W].map(c => `<i>${c}</i>`).join('')}</div><div class="dc-g">${g}</div></div>`;
    pan.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { vm = new Date(y, m + +b.dataset.mv, 1); calPane(); });
    pan.querySelectorAll('[data-day]').forEach(b => b.onclick = () => {
      v = new Date(y, m, +b.dataset.day, v.getHours(), v.getMinutes()); vibrate(10);
      if (cT) { open = 't'; chips(); clockPane(); } else { open = ''; pan.innerHTML = ''; chips(); }
    });
  };
  const clockPane = () => {
    const nums = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n, i) => { const a = i * Math.PI / 6;
      return `<text x="${100 + 62 * Math.sin(a)}" y="${104 - 62 * Math.cos(a)}" text-anchor="middle" font-size="${n % 3 ? 12 : 15}" font-weight="${n % 3 ? 500 : 800}" fill="var(--${n % 3 ? 'mute' : 'ink'})">${n}</text>`; }).join('');
    const ticks = Array.from({ length: 60 }, (_, i) => { const a = i * Math.PI / 30, r1 = i % 5 ? 82 : 78;
      return `<line x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + 86 * Math.sin(a)}" y2="${100 - 86 * Math.cos(a)}" stroke="var(--line)" stroke-width="${i % 5 ? 1 : 2}"/>`; }).join('');
    pan.innerHTML = `<div class="ck">
      <div class="ck-ap"><button type="button" data-ap="0">오전</button><button type="button" data-ap="1">오후</button></div>
      <svg viewBox="0 0 200 200" class="ck-f"><circle cx="100" cy="100" r="92" fill="var(--card)" stroke="var(--navy)" stroke-width="2.5"/>
        <circle cx="100" cy="100" r="84" fill="none" stroke="var(--soft)" stroke-width="14"/>${ticks}${nums}
        <line id="hh" x1="100" y1="100" x2="100" y2="58" stroke="var(--ink)" stroke-width="5" stroke-linecap="round"/>
        <line id="mh" x1="100" y1="100" x2="100" y2="34" stroke="var(--navy)" stroke-width="3" stroke-linecap="round"/>
        <circle id="hk" cx="100" cy="16" r="9" fill="var(--navy)" opacity=".9"/><circle cx="100" cy="100" r="5" fill="var(--ink)"/></svg>
      <div class="ck-in"><input id="ckh" inputmode="numeric" maxlength="2" autocomplete="off"><span>:</span><input id="ckm" inputmode="numeric" maxlength="2" autocomplete="off"></div>
</div>`;
    const svg = pan.querySelector('svg'), hI = $('#ckh'), mI = $('#ckm');
    const hands = full => {
      const mins = (v.getHours() % 12) * 60 + v.getMinutes(), ha = mins / 720 * 2 * Math.PI, ma = v.getMinutes() / 60 * 2 * Math.PI;
      const P = (a, r) => [100 + r * Math.sin(a), 100 - r * Math.cos(a)];
      const [hx, hy] = P(ha, 44), [mx, my] = P(ma, 66), [kx, ky] = P(ha, 84);
      svg.querySelector('#hh').setAttribute('x2', hx); svg.querySelector('#hh').setAttribute('y2', hy);
      svg.querySelector('#mh').setAttribute('x2', mx); svg.querySelector('#mh').setAttribute('y2', my);
      svg.querySelector('#hk').setAttribute('cx', kx); svg.querySelector('#hk').setAttribute('cy', ky);
      pan.querySelectorAll('[data-ap]').forEach(b => b.classList.toggle('on', +b.dataset.ap === (v.getHours() >= 12 ? 1 : 0)));
      if (full) { hI.value = h12(v); mI.value = pad2(v.getMinutes()); }
      chips();
    };
    const pick = e => {
      const r = svg.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
      let a = Math.atan2(dx, -dy); if (a < 0) a += 2 * Math.PI;
      const mins = Math.round(a / (2 * Math.PI) * 720) % 720, pm = v.getHours() >= 12;
      v = new Date(v.getFullYear(), v.getMonth(), v.getDate(), Math.floor(mins / 60) + (pm ? 12 : 0), mins % 60); hands(true);
    };
    let drag = false;
    svg.onpointerdown = e => { drag = true; svg.setPointerCapture(e.pointerId); pick(e); vibrate(8); };
    svg.onpointermove = e => drag && pick(e);
    svg.onpointerup = svg.onpointercancel = () => drag = false;
    pan.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => {
      const h = v.getHours() % 12 + (+b.dataset.ap ? 12 : 0); v = new Date(v.getFullYear(), v.getMonth(), v.getDate(), h, v.getMinutes()); hands(true);
    });
    const typed = () => {
      let h = parseInt(hI.value, 10), m = parseInt(mI.value, 10); if (!isFinite(h) || h < 1 || h > 12) return; if (!isFinite(m) || m < 0 || m > 59) m = 0;
      const pm = v.getHours() >= 12; v = new Date(v.getFullYear(), v.getMonth(), v.getDate(), (h % 12) + (pm ? 12 : 0), m); hands(false);
    };
    [hI, mI].forEach(el => {
      el.oninput = typed; el.onfocus = () => { sheetCard.classList.add('typing'); el.select(); };
      el.onblur = () => { setTimeout(() => sheetCard.classList.remove('typing'), 60); hands(true); };
    });
    hI.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); mI.focus(); } };
    mI.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); mI.blur(); } };
    hands(true);
  };
  const show = p => { open = open === p ? '' : p; if (open === 'd') { vm = new Date(v.getFullYear(), v.getMonth(), 1); calPane(); } else if (open === 't') clockPane(); else pan.innerHTML = ''; chips(); };
  cD.onclick = () => show('d'); if (cT) cT.onclick = () => show('t');
  chips();
  // '방금 했어요 | 시간 고르기' → 시간 고르기를 누르면 그 버튼이 두 칸(날짜·시간)으로 갈라지며 나타남
  const q = box.querySelector('.dt-q');
  if (q) {
    const nb = q.querySelector('.dt-now');
    nb.onclick = () => { vibrate(12); nb.classList.remove('tap'); void nb.offsetWidth; nb.classList.add('tap'); };
    q.querySelector('.dt-pk').onclick = () => {
      vibrate(8); q.classList.add('go');
      setTimeout(() => {
        q.remove(); delete inp.dataset.quick; v = new Date(); chips();
        const row = box.querySelector('.dt-row'); row.hidden = false; row.classList.add('split');
      }, 230);
    };
  }
}
// 인슐린 주사기 그림 (병원에서 쓰는 1mL = 100U 인슐린 주사기 모양): 적은 U만큼 약이 차고 고무마개가 따라 움직임
const SYR = { n: 100, x0: 40, x1: 270 };
const SYRINGE = (() => {
  const { n, x0, x1 } = SYR, dx = (x1 - x0) / n, top = 14, bot = 26;
  let tk = '';
  for (let i = 2; i <= n; i += 2) { const x = x0 + i * dx, big = i % 10 === 0;
    tk += `<line x1="${x}" x2="${x}" y1="${top + .8}" y2="${top + (big ? 6.5 : i % 10 === 5 ? 4.8 : 3.4)}" stroke="#1E1A18" stroke-width="${big ? .9 : .5}"/>`
      + (big ? `<text x="${x}" y="${bot + 9}" font-size="7" font-weight="700" text-anchor="middle" fill="#6B5048">${i}</text>` : ''); }
  return `<div class="syr"><svg viewBox="0 0 320 40">
    <defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#EEF5F8"/><stop offset="1" stop-color="#D7E3E8"/></linearGradient></defs>
    <line x1="2" x2="${x0 - 9}" y1="20" y2="20" stroke="#9AA4A8" stroke-width="1"/>
    <path d="M${x0 - 10} 18.5 h6 l4 -2.5 v8 l-4 -2.5 h-6 z" fill="#E6ECEE" stroke="#9AA4A8" stroke-width=".7"/>
    <rect x="${x0}" y="${top}" width="${x1 - x0}" height="${bot - top}" rx="2" fill="url(#sg)" stroke="#9AA4A8" stroke-width="1"/>
    <rect id="syf" x="${x0}" y="${top + 1}" width="${dx}" height="${bot - top - 2}" fill="#F3A35C" opacity=".55" style="transition:width .25s"/>
    <rect id="syr-rod" x="${x0 + dx + 6}" y="${top + 4.5}" width="${x1 - x0 - dx - 6}" height="3" fill="#E9EFF1" stroke="#C3CDD1" stroke-width=".5" opacity=".7" style="transition:x .25s,width .25s"/>
    <g id="syp" style="transition:transform .25s">
      <rect x="${x0 + dx}" y="${top + .8}" width="3.5" height="${bot - top - 1.6}" rx="1" fill="#2A2523"/>
    </g>
    ${tk}
    <rect x="${x1}" y="${top - 2.5}" width="2.4" height="${bot - top + 5}" rx="1" fill="#C3CDD1"/>
    <rect x="${x1 + 3}" y="${top + 4.5}" width="26" height="3" fill="#F7FAFB" stroke="#C3CDD1" stroke-width=".6"/>
    <rect x="${x1 + 29}" y="${top - 3}" width="6" height="${bot - top + 6}" rx="2" fill="#F27A1A"/>
    
  </svg><div class="syr-t" id="syt"></div></div>`;
})();
function syrFill(u) {
  const { n, x0, x1 } = SYR, dx = (x1 - x0) / n, f = $('#syf'), pl = $('#syp'), rod = $('#syr-rod'), t = $('#syt'); if (!f) return;
  const ok = isFinite(u) && u > 0, v = ok ? Math.min(u, n) : 1;
  f.setAttribute('width', dx * v); pl.style.transform = `translateX(${dx * (v - 1)}px)`;
  rod.setAttribute('x', x0 + dx * v + 3.5); rod.setAttribute('width', Math.max(0, x1 - x0 - dx * v - 3.5));
  const note = '<small>(1mL = 100U 인슐린 주사기)</small>';
  t.innerHTML = !ok ? `<b style="color:#E07B1E">■ 1U</b> = 눈금 반 칸 · 아주 적은 양이에요 ${note}`
    : u > n ? `<b style="color:#C9362B">${fmtU(u)}U</b> · 주사기 한 개(100U)를 넘어요 ${note}`
    : `<b style="color:#E07B1E">${fmtU(u)}U</b> 만큼 찼어요 ${note}`;
}

// 기록 화면 혈당 그래프: 두 손가락 벌리기/모으기 = 확대/축소 (최소 1시간), 한 손가락 좌우 = 옮기기
function bindZoom(redraw) {
  const w = $('#gw'); if (!w) return;
  const P = new Map(); let g0 = null, moved = false;
  const L = 34, Rr = 312, MIN = 36e5, MAX = 31 * 864e5;
  const LV = [1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24, 30, 36, 48, 72, 96, 120, 168, 240, 336, 504, 720].map(h => h * 36e5);
  const snap = ms => LV.reduce((a, b) => Math.abs(Math.log(b / ms)) < Math.abs(Math.log(a / ms)) ? b : a);
  const frac = cx => { const r = w.getBoundingClientRect(); return ((cx - r.left) / r.width * 320 - L) / (Rr - L); };
  const begin = () => { const [f, t] = gluWindow(true); g0 = { f, t, xs: [...P.values()] }; };
  const paint = () => { const [f, t] = gluWindow(true); w.innerHTML = gluChart(f, t, true); const g = $('#grng'); if (g) g.textContent = rngTxt(f, t);
    const z = $('.g-zoom'); if (z && GV.span) z.innerHTML = `<b id="gzl">${spanTxt(GV.span)}</b>`; };
  w.onpointerdown = e => { P.set(e.pointerId, e.clientX); try { w.setPointerCapture(e.pointerId); } catch (x) {} begin(); };
  w.onpointermove = e => {
    if (!P.has(e.pointerId) || !g0) return; P.set(e.pointerId, e.clientX);
    const xs = [...P.values()], span0 = g0.t - g0.f; let from, span;
    if (xs.length >= 2 && g0.xs.length >= 2) {
      const d0 = Math.abs(g0.xs[0] - g0.xs[1]) || 1, d = Math.abs(xs[0] - xs[1]) || 1;
      span = snap(Math.min(MAX, Math.max(MIN, span0 * d0 / d)));
      if (span !== GV.span) vibrate(6);
      const tm = g0.f + span0 * frac((g0.xs[0] + g0.xs[1]) / 2);
      from = tm - span * frac((xs[0] + xs[1]) / 2);
    } else {
      const dx = frac(xs[0]) - frac(g0.xs[0]); if (Math.abs(dx) < .02 && !moved) return;
      span = span0; from = g0.f - dx * span0;
    }
    moved = true;
    let end = Math.min(Date.now(), from + span);
    GV.span = span; GV.end = end >= Date.now() - 6e4 ? 0 : end; paint();
  };
  const up = e => { P.delete(e.pointerId); if (P.size) begin(); else { g0 = null; if (moved) { moved = false; redraw(); } } };
  w.onpointerup = w.onpointercancel = up;
}

// ---- 혈당 그래프 (시간 축 · 하루/이틀/일주일 · 정상 범위 · 밥 시간 세로 점선) ----
const GV = { end: 0, span: 0 };   // span: 두 손가락으로 확대했을 때 보이는 길이(ms)   // 기록 화면에서 ‹ › 로 옮긴 끝 시각 (0 = 자동)
const GSPAN = [[1, '하루'], [7, '일주일'], [30, '한달']];
const gluRef = () => D.pet.cat ? [71, 159] : [74, 143];   // 정상 범위 (mg/dL)
const preTag = t => t === '밥 먹기 전' || t === '인슐린 전', postTag = t => t === '밥 먹은 뒤';
// 밥 시간 기준 자동 표시: 가장 가까운 밥(6시간 이내)으로 '밥 먹기 32분 전' / '밥 먹고 42분 후'
const durTxt = m => m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ' ' + (m % 60) + '분' : ''}`;
function mealRel(t) {
  let best = null;
  logs('meal').forEach(m => { const d = t - m.t; if (Math.abs(d) <= 6 * 36e5 && (!best || Math.abs(d) < Math.abs(best))) best = d; });
  if (best === null) return null;
  const mn = Math.round(Math.abs(best) / 6e4);
  return best < 0 ? { pre: true, txt: `밥 먹기 ${durTxt(mn)} 전` } : { pre: false, txt: mn === 0 ? '밥 먹을 때' : `밥 먹고 ${durTxt(mn)} 후` };
}
const gluSide = r => { const m = mealRel(r.t); return m ? (m.pre ? 'pre' : 'post') : preTag(r.tag) ? 'pre' : postTag(r.tag) ? 'post' : ''; };
const gluNote = r => { const m = mealRel(r.t); return m ? m.txt : r.tag || ''; };
function gluWindow(big) {
  if (![1, 7, 30].includes(D.prefs.gspan)) D.prefs.gspan = 1;
  const S = D.prefs.gspan, day = 864e5, rs = logs('glu');
  if (!big && CAL.sel) {   // 달력에서 고른 날
    const [y, m, d] = CAL.sel.split('-').map(Number), e = new Date(y, m - 1, d + 1).getTime();
    return [e - S * day, e];
  }
  if (big && GV.span) { const end = GV.end || Date.now(); return [end - GV.span, end]; }
  let end = big && GV.end ? GV.end : Date.now();
  if (!(big && GV.end)) { const last = rs.at(-1); if (last && last.t < end - S * day) end = last.t + 2 * 36e5; }
  return [end - S * day, end];
}
// 거꾸로 세운 얇은 주사기: 바늘 끝(x, y)이 그래프 선에 닿음
const syrIc = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${.5 * k} ${k})">
  <line x1="0" y1="0" x2="0" y2="-7" stroke="#6E6A70" stroke-width="2"/>
  <rect x="-3.6" y="-21" width="7.2" height="14" rx="1.6" fill="#fff" stroke="#7B66D9" stroke-width="1.4"/>
  <rect x="-2.4" y="-14" width="4.8" height="5.5" rx=".8" fill="#7B66D9" opacity=".55"/>
  <rect x="-5" y="-23.4" width="10" height="2.4" rx="1" fill="#7B66D9"/>
  <rect x="-1" y="-27" width="2" height="3.6" fill="#7B66D9"/><rect x="-3.8" y="-29.2" width="7.6" height="2.4" rx="1.2" fill="#F27A1A"/></g>`;
function gluChart(from, to, big) {
  const inW = r => r.t >= from && r.t <= to, rs = logs('glu').filter(inW), meals = logs('meal').filter(inW), inss = logs('ins').filter(inW);
  const [lo, hi] = gluRef(), W = 320, H = big ? 260 : 150, L = big ? 34 : 28, Rr = W - 8, T = big ? 22 : 12, B = H - (big ? 22 : 18);
  const vs = rs.map(r => r.v), ystep = Math.max(300, ...vs) > 400 ? 100 : 50;
  const a = 0, b = Math.ceil(Math.max(300, ...vs.map(v => v + 20)) / ystep) * ystep;
  const x = t => L + (Rr - L) * (t - from) / (to - from), y = v => B - (B - T) * (v - a) / (b - a);
  const col = r => COL[judge('glu', r.v)[0]], S = (to - from) / 864e5;
  // 시간 눈금
  let ticks = '', fs = big ? 10 : 9;
  for (let v = 0; v <= b; v += ystep) ticks += `<line x1="${L}" x2="${Rr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width=".6" opacity="${v ? .6 : 0}"/><line x1="${L - 4}" x2="${L}" y1="${y(v)}" y2="${y(v)}" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/><text x="${L - 7}" y="${y(v) + 3.5}" font-size="${fs}" fill="var(--mute)" text-anchor="end">${v}</text>`;
  {
    const hrs = (to - from) / 36e5;
    const stepM = hrs <= 1.5 ? 15 : hrs <= 3 ? 30 : hrs <= 6 ? 60 : hrs <= 12 ? 120 : hrs <= 26 ? 360 : hrs <= 50 ? 720 : 1440;
    const skip = d => hrs > 24 * 8 && d.getDate() % 5;
    const d0 = new Date(from); d0.setMinutes(0, 0, 0);
    for (let t = d0.getTime(); t <= to; t += 15 * 6e4) {
      const d = new Date(t), h = d.getHours(), mi = d.getMinutes(), tm = h * 60 + mi;
      if (t < from || tm % stepM || (stepM >= 1440 && skip(d))) continue;
      const lb = tm === 0 ? `${d.getMonth() + 1}/${d.getDate()}` : mi ? `${h}:${pad2(mi)}` : `${h}시`;
      ticks += `<line x1="${x(t)}" x2="${x(t)}" y1="${B}" y2="${B + 4}" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/><text x="${x(t)}" y="${H - 6}" font-size="${fs}" fill="var(--mute)" text-anchor="middle" font-weight="${tm ? 400 : 700}">${lb}</text>`;
    }
  }
  const pts = rs.map(r => `${x(r.t).toFixed(1)},${y(r.v).toFixed(1)}`).join(' ');
  const lineY = t => { if (!rs.length) return (T + B) / 2; if (t <= rs[0].t) return y(rs[0].v); if (t >= rs.at(-1).t) return y(rs.at(-1).v);
    for (let i = 0; i < rs.length - 1; i++) if (t >= rs[i].t && t <= rs[i + 1].t) { const q = (t - rs[i].t) / (rs[i + 1].t - rs[i].t || 1); return y(rs[i].v + q * (rs[i + 1].v - rs[i].v)); } return B; };
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:${H}px;margin-top:6px">
    <rect x="${L}" y="${y(hi)}" width="${Rr - L}" height="${y(lo) - y(hi)}" fill="#2E9E6B" opacity=".1"/>
    <line x1="${L}" x2="${Rr}" y1="${y(hi)}" y2="${y(hi)}" stroke="#2E9E6B" stroke-dasharray="4 4" opacity=".7"/>
    <line x1="${L}" x2="${Rr}" y1="${y(lo)}" y2="${y(lo)}" stroke="#2E9E6B" stroke-dasharray="4 4" opacity=".7"/>
    ${big ? `<text x="${Rr - 2}" y="${y(hi) - 3}" font-size="9" fill="#2E9E6B" text-anchor="end">${hi}</text><text x="${Rr - 2}" y="${y(lo) + 10}" font-size="9" fill="#2E9E6B" text-anchor="end">${lo}</text>` : ''}
    ${ticks}
    <path d="M${L} ${T - 6} V${B - 6} Q${L} ${B} ${L + 6} ${B} H${Rr}" fill="none" stroke="var(--axis)" stroke-width="1.2" stroke-linecap="round"/>
    ${big ? `<text x="${L - 7}" y="${T - 9}" font-size="8.5" font-weight="700" fill="var(--mute)" text-anchor="end">mg/dL</text>` : ''}
    ${(S > 7 ? [] : meals).map(m => { const r = big ? 8.5 : 7;
      return `<line x1="${x(m.t)}" x2="${x(m.t)}" y1="${T}" y2="${B - 2 * r - 2}" stroke="#B08D6E" stroke-width="1.4" stroke-dasharray="2 3"/><circle cx="${x(m.t)}" cy="${B - r - 1.5}" r="${r}" fill="var(--rice)" stroke="#EAD7C7"/><text x="${x(m.t)}" y="${B - r + (big ? 2.2 : 1.8)}" font-size="${big ? 10 : 8.5}" text-anchor="middle">🍚</text>`; }).join('')}
    ${(S > 7 ? [] : inss).map(m => { const ix = x(m.t), iy = lineY(m.t), k = big ? 1.15 : .95;
      return syrIc(ix, iy - 3, k) + (big && m.v ? `<text x="${ix + 5}" y="${iy - 23 * k}" font-size="9" font-weight="800" fill="#7B66D9">${fmtU(m.v)}U</text>` : ''); }).join('')}
    ${rs.length > 1 ? `<polyline points="${pts}" fill="none" stroke="${FEATS.glu.color}" stroke-width="2" stroke-linejoin="round" opacity=".85"/>` : ''}
    ${rs.map(r => { const cx = x(r.t).toFixed(1), cy = y(r.v).toFixed(1), c = col(r), R = (big ? 5.5 : 4.5) - (S > 7 ? 1.5 : 0);
      const sd = gluSide(r);
      return sd === 'pre' ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="var(--card)" stroke="${c}" stroke-width="2.4"/>`
        : sd === 'post' ? `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${c}"/>`
        : `<circle cx="${cx}" cy="${cy}" r="${R - 1.5}" fill="${c}" opacity=".55"/>`; }).join('')}
    ${rs.length ? '' : `<text x="${(L + Rr) / 2}" y="${(T + B) / 2 + 4}" font-size="12" fill="var(--mute)" text-anchor="middle">이 기간엔 혈당 기록이 없어요</text>`}
  </svg>`;
}
const spanTxt = ms => { const h = Math.round(ms / 36e5); return h < 48 ? `🔍 ${h}시간` : `🔍 ${Math.round(h / 24)}일`; };
const rngTxt = (from, to) => { const a = new Date(from), b = new Date(to), md = d => `${d.getMonth() + 1}/${d.getDate()}`, hm = d => `${d.getHours()}:${pad2(d.getMinutes())}`;
  return to - from < 864e5 * 1.5 && (to - from) % 864e5 ? `${md(a)} ${hm(a)} ~ ${md(a) === md(b) ? '' : md(b) + ' '}${hm(b)}` : `${md(a)} ~ ${md(b)}`; };
function gluBlock(big) {
  const [from, to] = gluWindow(big), S = D.prefs.gspan || 1;
  const rng = big ? `<div class="g-nav"><button data-gm="-1">‹</button><span id="grng">${rngTxt(from, to)}</span><button data-gm="1" ${GV.end ? '' : 'disabled'}>›</button></div>` : '<span></span>';
  return `<div class="g-top">${rng}<div class="gseg">${GSPAN.map(([n, l]) => `<button data-gs="${n}" class="${n === S && !(big && GV.span) ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="gwrap"${big ? ' id="gw"' : ''}>${gluChart(from, to, big)}</div>
    ${big ? `<div class="g-zoom">${GV.span ? `<b id="gzl">${spanTxt(GV.span)}</b> <button id="gz0">↺ 원래 크기</button>` : ''}</div>` : ''}
    <div class="g-leg"><span><i class="o"></i>밥 먹기 전</span><span><i class="f"></i>밥 먹은 뒤</span><span><i class="m"></i>밥</span><span><i class="in"></i>인슐린</span><span><i class="z"></i>정상</span></div>`;
}
function bindGlu(redraw, big) {
  app.querySelectorAll('[data-gs]').forEach(b => b.onclick = e => { e.stopPropagation(); D.prefs.gspan = +b.dataset.gs; save(); GV.end = 0; GV.span = 0; redraw(); });
  $('#gz0') && ($('#gz0').onclick = () => { GV.span = 0; GV.end = 0; redraw(); });
  bindZoom(redraw);
  app.querySelectorAll('[data-gm]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const [from, to] = gluWindow(true), S = to - from;
    GV.end = to + S * +b.dataset.gm; if (GV.end >= Date.now()) GV.end = 0; redraw();
  });
}

function addLog(f, past, after, edit) {
  const F = FEATS[f], loc = isoLoc(Date.now());
  const er = edit == null ? null : f === 'breath' ? D.recs[edit] : logs(f)[edit];
  if (er) past = true;
  const tags = [];
  openSheet(`<h2>${er ? '✏️ ' + F.short + ' 고치기' : featIc(f) + ' ' + (past ? '지난 ' + F.short + ' 넣기' : F.name + ' 적기')}</h2>
    ${past ? dtField('lt', f === 'wt' ? '언제 쟀나요?' : '언제 기록인가요?', er ? er.t : Date.now(), f === 'wt') : ''}
    ${f === 'wt' ? `<div class="seg2" id="wm"${past ? ' hidden' : ''}><button data-m="0">⚖️ 혼자 재기</button><button data-m="1">🤗 안고 재기</button></div>
      <div id="hold" hidden>
        <div class="hrow"><span>함께 잰 무게</span><input id="wa" type="text" inputmode="decimal" placeholder="예: 65.4" autocomplete="off"><em>kg</em></div>
        <div class="hrow" id="gb"><span>보호자 무게</span><input id="wb" type="text" inputmode="decimal" placeholder="예: 60" autocomplete="off"><em>kg</em></div>
        <div class="hline"></div>
        <div class="hrow res"><span>아이 몸무게</span><b id="wr">–</b><em>kg</em></div></div>` : ''}
    <div class="numin" id="lvbox"><input id="lv" type="text" inputmode="decimal" placeholder="${F.ph}" autocomplete="off" enterkeyhint="done"><span>${F.unit}</span></div>
    ${tags.length ? `<div class="tags">${tags.map(t => `<button data-t="${t}">${t}</button>`).join('')}</div>` : ''}
    <button class="cta" id="lok">저장</button>`);
  past && bindDt('lt');
  let tag = er && er.tag || '';
  if (er) { $('#lv').value = fmt(f, f === 'breath' ? er.bpm : er.v); sheetCard.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === tag)); }
  sheetCard.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    tag = tag === b.dataset.t ? '' : b.dataset.t;
    sheetCard.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x.dataset.t === tag));
  });
  const inp = $('#lv');
  inp.onfocus = () => sheetCard.classList.add('typing');
  inp.onblur = () => setTimeout(() => sheetCard.classList.remove('typing'), 60);
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#lok').click(); } };
  // 몸무게: 안고 재기 = 함께 잰 무게 − 보호자 무게 (보호자 무게는 계산에만 쓰고 어디에도 저장 안 함)
  if (f === 'wt') {
    const wa = $('#wa'), wb = $('#wb');
    const num = el => parseFloat(el.value.replace(',', '.'));
    const calc = () => {
      const a = num(wa), b = num(wb);
      inp.value = isFinite(a) && isFinite(b) && a > b ? String(+(a - b).toFixed(2)) : '';
      $('#wr').textContent = inp.value || '–';
    };
    const mode = (m, keep) => {
      if (!keep) { D.prefs.wtHold = m; save(); }
      sheetCard.querySelectorAll('#wm button').forEach(b => b.classList.toggle('on', +b.dataset.m === m));
      $('#hold').hidden = !m; $('#lvbox').hidden = !!m;
      if (past) return;
      if (m) { inp.value = ''; setTimeout(() => wa.focus(), 50); } else setTimeout(() => inp.focus(), 50);
    };
    sheetCard.querySelectorAll('#wm button').forEach(b => b.onclick = () => mode(+b.dataset.m));
    [wa, wb].forEach(el => {
      el.oninput = calc;
      el.onfocus = () => sheetCard.classList.add('typing');
      el.onblur = () => setTimeout(() => sheetCard.classList.remove('typing'), 60);
    });
    wa.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); wb.focus(); } };
    wb.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#lok').click(); } };
    past ? mode(0, true) : mode(D.prefs.wtHold ? 1 : 0);
  } else if (!past) setTimeout(() => inp.focus(), 250);
  $('#lok').onpointerdown = e => e.preventDefault();   // 키보드 떠 있어도 한 번에 눌리게
  $('#lok').onclick = () => {
    const v = parseFloat(inp.value.replace(',', '.'));
    const hold = f === 'wt' && !$('#hold').hidden;
    if (!isFinite(v) || v <= 0) { toast(hold ? '두 무게를 적어주세요' : '숫자를 적어주세요'); return (hold ? $('#wa') : inp).focus(); }
    const t = Math.min(Date.now(), (past && new Date($('#lt').value).getTime()) || Date.now());
    if (er) { if (f === 'breath') er.bpm = Math.round(v); else { er.v = v; if (f !== 'glu') er.tag = tag; } er.t = t; (f === 'breath' ? D.recs : logs(f)).sort((a, b) => a.t - b.t); }
    else if (f === 'breath') { D.recs.push({ t, bpm: Math.round(v), s: 60, st: 'sleep', m: 'manual' }); D.recs.sort((a, b) => a.t - b.t); }
    else { logs(f).push({ t, v, tag }); logs(f).sort((a, b) => a.t - b.t); }
    save(); closeSheet(); vibrate(30); track('record_save', { type: f, edit: er ? 1 : 0 });
    const j = judge(f, v); toast(j && j[0] ? `${fmt(f, v)}${F.unit} · ${j[1]}` : '저장했어요'); (after || home)();
  };
}

function logRecords(f) {
  cur = 'logs';
  const F = FEATS[f], rs = logs(f), glu = f === 'glu', ins = glu ? logs('ins') : [], meal = glu ? logs('meal') : [];
  const all = rs.map((r, i) => ({ r, i, k: 'v' })).concat(ins.map((r, i) => ({ r, i, k: 'ins' })), meal.map((r, i) => ({ r, i, k: 'meal' }))).sort((a, b) => b.r.t - a.r.t);
  const again = () => logRecords(f);
  const row = ({ r, i, k }) => {
    if (k === 'ins') return `<div class="rec" data-k="ins" data-i="${i}"><i style="background:#8B7BD8"></i><span>${when(r.t)} <small class="mute">💉 인슐린</small></span><b style="color:#8B7BD8">${r.v ? fmtU(r.v) + 'U' : '💉'}</b></div>`;
    if (k === 'meal') return `<div class="rec" data-k="meal" data-i="${i}"><i style="background:#B08D6E"></i><span>${when(r.t)} <small class="mute">🍚 밥</small></span><b style="color:#B08D6E">🍚</b></div>`;
    const j = judge(f, r.v);
    return `<div class="rec" data-i="${i}"><i style="background:${r.src === 'hosp' ? '#2F6FB0' : j ? COL[j[0]] : F.color}"></i>
      <span>${whenF(f, r.t)}${r.src === 'hosp' ? ' <small class="hosp">🏥 병원에서 측정</small>' : ''}${(glu ? gluNote(r) : r.tag) ? ` <small class="mute">${esc(glu ? gluNote(r) : r.tag)}</small>` : ''}</span><b style="color:${j ? COL[j[0]] : 'var(--ink)'}">${fmt(f, r.v)}</b></div>`;
  };
  app.innerHTML = `
  <div class="bar"><button class="ib" id="back">‹</button><h1>${F.name} 기록</h1></div>
  <div class="body">
    ${glu ? `<div class="card">${gluBlock(true)}</div>` : rs.length ? `<div class="card">${miniChart(f, rs.slice(-30), 230, true)}</div>` : ''}
    ${all.length ? `<div class="card">${all.slice(0, 150).map(row).join('')}</div>
`
    : `<div class="card"><div style="font-size:17px;font-weight:700">아직 기록이 없어요</div></div>`}
    <button class="pastbtn" id="past">🕘 지난 ${F.short} 넣기</button>
    <button class="cta" id="go">${featIc(f)} ${F.short} 적기</button>
    ${glu ? duoCards() : ''}
  </div>`;
  $('#back').onclick = () => history.back();
  $('#go').onclick = () => addLog(f, false, again);
  $('#past').onclick = () => addLog(f, true, again);
  bindDuo(again); bindGlu(again);
  app.querySelectorAll('.rec').forEach(el => el.onclick = () => {
    const i = +el.dataset.i, k = el.dataset.k, list = k === 'ins' ? ins : k === 'meal' ? meal : rs, r = list[i];
    const big = k === 'ins' ? `<div class="n" style="font-size:52px">💉</div><div class="s">인슐린 주사${r.v ? ' · ' + fmtU(r.v) + 'U' : ''}</div>`
      : k === 'meal' ? `<div class="n" style="font-size:52px">🍚</div><div class="s">밥 먹은 시간</div>`
      : `<div class="n" style="font-size:52px">${fmt(f, r.v)}</div><div class="s">${F.unit}${(glu ? gluNote(r) : r.tag) ? ' · ' + esc(glu ? gluNote(r) : r.tag) : ''}</div>${r.src === 'hosp' ? `<div class="hosp-l">🏥 ${esc(r.h || '병원')}에서 측정</div>` : ''}`;
    openSheet(`<div class="shd"><h2>${k ? when(r.t, true) : whenF(f, r.t, true)}</h2><button class="pen" id="re" aria-label="고치기">✏️</button></div>
      <div class="res">${big}</div>
      <button class="cta light" id="rd">지우기</button>`);
    $('#re').onclick = () => k === 'ins' ? insLog(again, i) : k === 'meal' ? mealLog(again, i) : addLog(f, true, again, i);
    $('#rd').onclick = () => { list.splice(i, 1); save(); closeSheet(); again(); };
  });
}

// ---- 재는 시간 알림 ----
const hm = a => pad2(a.h) + ':' + pad2(a.m);
function alarmCard(f) {
  const list = (D.pet.alarms || {})[f] || [], on = list.filter(a => a.on);
  return `<button class="card alarm" id="alarm"><span class="bell">⏰</span><span class="al-t"><b>재는 시간 알림</b>
    <small class="mute">${on.length ? on.map(hm).join(' · ') : '꺼짐'}</small></span><i>›</i></button>`;
}
function alarmSheet(f) {
  const p = D.pet; p.alarms = p.alarms || {}; const list = (p.alarms[f] = p.alarms[f] || []);
  const draw = () => {
    openSheet(`<h2>⏰ ${FEATS[f].short} 재는 시간 알림</h2>
      ${list.map((a, i) => `<div class="alrow"><b>${hm(a)}</b>
        <button class="tg${a.on ? ' on' : ''}" data-tg="${i}" aria-label="켜기"></button><button class="ib x" data-del="${i}">✕</button></div>`).join('')}
      ${list.length < 4 ? `<label class="cta light addt">＋ 시간 추가<input type="time" id="nt"></label>` : ''}
      ${A ? '' : '<div class="mute" style="text-align:center">알림은 앱에서만 와요</div>'}
      <button class="cta" data-close>다 했어요</button>`);
    sheetCard.querySelectorAll('[data-tg]').forEach(b => b.onclick = () => { list[+b.dataset.tg].on = !list[+b.dataset.tg].on; done(); });
    sheetCard.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { list.splice(+b.dataset.del, 1); done(); });
    const nt = $('#nt');
    if (nt) nt.onchange = () => { if (!/^\d+:\d+/.test(nt.value)) return; const [h, m] = nt.value.split(':').map(Number); if (isFinite(h) && isFinite(m)) { list.push({ h, m, on: true }); list.sort((a, b) => a.h * 60 + a.m - b.h * 60 - b.m); done(); } };
  };
  const done = () => { save(); syncAlarms(); draw(); };
  draw();
  onSheetClose = () => home();
}
function syncAlarms() {
  const out = [];
  D.pets.forEach(p => ALARM_FEATS.forEach(f => ((p.alarms || {})[f] || []).filter(a => a.on).forEach(a => out.push({
    feat: f, h: a.h, m: a.m, title: `${p.name} ${FEATS[f].short} 잴 시간이에요`,
    body: f === 'breath' ? '푹 잘 때 1분만 세어주세요' : '재고 나서 앱에 적어주세요' }))));
  try { A && A.setAlarms && A.setAlarms(JSON.stringify(out)); } catch (e) {}
}
window.__mncOpen = f => { if (FEATS[f]) { closeSheet(); closeDrawer(); setFeat(f); home(); } };

// ================= 검사 결과 받기 (QR, 테스트) =================
// QR 내용: https://lawbody1074.github.io/meongnyang-web/#r=<base64url(JSON)>
// JSON: { v:1, d:'2026-12-05', h:'병원', n:'이름', s:'한 줄 요약', m:[[이름, 값, 단위, 정상최소, 정상최대, 칸(LA/LV/RA/RV)]] }
// 사진은 절대 담지 않음

// 병원 QR에 몸무게(w, kg)가 있으면 몸무게 기록에 '병원' 표시로 넣음 (같은 날·같은 값이면 한 번만)
function addHospWeight(x) {
  const w = parseFloat(x && x.w); if (!isFinite(w) || w <= 0) return;
  const d = new Date((x.d || '') + 'T12:00'), t = isNaN(d) ? Date.now() : Math.min(Date.now(), d.getTime());
  const L = logs('wt'); if (L.some(r => r.src === 'hosp' && dkey(r.t) === dkey(t) && r.v === w)) return;
  L.push({ t, v: w, tag: '', src: 'hosp', h: x.h || '' }); L.sort((a, b) => a.t - b.t); save();
}
const Exam = (() => {
  const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
  // 보호자 화면 데이터(e) → 저장 형태 {v:2, e, n, d, h, w}
  function v2(e, h, w) {
    try { const i = PKD.info(e); if (!i.d) return null; return { v: 2, e, n: i.n, d: i.d, h: h || '', w: +w > 0 ? +w : undefined }; } catch (er) { return null; }
  }
  function decode(text) {
    text = String(text);
    const pe = text.match(/[#&?]e=([A-Za-z0-9_\-]+)/);
    if (pe) {   // QR: e.html#e=…&h=병원&w=몸무게
      const g = k => { const m = text.match(new RegExp('[#&?]' + k + '=([^&#]*)')); try { return m ? decodeURIComponent(m[1]) : ''; } catch (er) { return ''; } };
      return v2(pe[1], g('h'), g('w'));
    }
    const m = text.match(/[#&?]r=([A-Za-z0-9_\-]+)/);
    if (!m) return null;
    try {
      const x = JSON.parse(b64d(m[1]));
      if (x && x.v === 2 && x.e) return v2(x.e, x.h, x.w);
      return x && x.v === 1 && Array.isArray(x.m) ? x : null;
    } catch (e) { return null; }
  }
  const state = (row) => { const [, v, , lo, hi] = row; return v > hi ? 'hi' : v < lo ? 'lo' : 'ok'; };
  const WORD = { hi: '커요', lo: '작아요', ok: '정상' };

  function heart(x) {
    // 테스트용 4칸 모식도 (나중에 보호자 화면 그림으로 교체)
    const ab = {}; x.m.forEach(r => { if (r[5] && state(r) !== 'ok') ab[r[5]] = 1; });
    const cell = (id, X, Y, lbl) => `<g class="ch${ab[id] ? ' ab' : ''}" style="transform-origin:${X + 55}px ${Y + 45}px">
      <rect x="${X}" y="${Y}" width="110" height="90" rx="26"/><text x="${X + 55}" y="${Y + 52}">${lbl}</text></g>`;
    return `<svg class="exheart" viewBox="0 0 250 210">
      ${cell('RA', 10, 10, '우심방')}${cell('LA', 130, 10, '좌심방')}${cell('RV', 10, 110, '우심실')}${cell('LV', 130, 110, '좌심실')}</svg>`;
  }

  function view(x) {
    if (x.v === 2) return `<iframe class="exframe" src="h.html#e=${x.e}" title="심장 검사 결과"></iframe>
      ${x.w ? `<div class="mute" style="text-align:center;margin-top:8px">🏥 병원에서 측정한 몸무게 <b style="color:var(--ink)">${x.w}kg</b> · 몸무게 기록에 넣었어요</div>` : ''}`;
    const rows = x.m.map(r => { const st = state(r);
      return `<div class="exrow"><span>${esc(r[0])}</span><b class="${st}">${WORD[st]}</b><span class="mute">${r[1]}${esc(r[2] || '')}</span></div>`; }).join('');
    return `<div class="exhead"><div class="mute">${esc(x.d)} · ${esc(x.h || '')}</div>
        <div style="font-size:19px;font-weight:800">${esc(x.n || D.pet.name)} 심장 검사</div></div>
      ${heart(x)}
      ${x.w ? `<div class="mute" style="text-align:center">🏥 병원에서 측정한 몸무게 <b style="color:var(--ink)">${x.w}kg</b> · 몸무게 기록에 넣었어요</div>` : ''}
      ${x.s ? `<div class="card" style="margin:8px 0">${esc(x.s)}</div>` : ''}
      <details class="card"><summary>수치</summary>${rows}<p class="mute" style="font-size:12.5px">정상 범위를 벗어난 칸은 색으로 표시돼요. 자세한 설명은 담당 선생님께 들어주세요.</p></details>`;
  }

  function store(x) {
    addHospWeight(x);
    D.exams = D.exams || [];
    const key = x.d + '|' + x.n;   // 같은 날 같은 환자 검사는 하나만 (여러 번 찍어도 중복 안 됨)
    if (!D.exams.some(e => e.d + '|' + e.n === key)) { track('exam_received'); D.exams.push(x); D.exams.sort((a, b) => a.d < b.d ? -1 : 1); save(); return true; }
    return false;
  }

  function show(x, isNew) {
    openSheet(`${view(x)}
      <div class="mute" style="text-align:center;margin-top:8px">${isNew ? '✓ 기록에 저장됨' : '이미 저장된 결과예요'}</div>
      <button class="cta light" data-close>닫기</button>`);
  }

  function loadJsQR() {
    return window.jsQR ? Promise.resolve() : new Promise((ok, no) => {
      const s = document.createElement('script'); s.src = 'jsqr.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    });
  }

  function scan() {
    openSheet(`<h2>📷 QR로 심장검사 결과 받기</h2>
      <div class="mute" style="text-align:center;font-size:13px;margin:-4px 0 8px">멍냥체크와 연동된 일부 병원에서만 받을 수 있어요.<br>다니는 병원에 QR 결과를 주는지 먼저 물어보세요.</div>
      <div class="qrhow">
        <div class="qstep"><i>1</i><svg viewBox="0 0 120 110"><rect x="0" y="0" width="120" height="110" rx="12" fill="#F3E6DC"/>
          <rect x="28" y="14" width="64" height="80" rx="4" fill="#fff" stroke="#3B2A23" stroke-width="2.5" transform="rotate(-3 60 54)"/>
          <rect x="44" y="9" width="32" height="10" rx="2" fill="#F6D58E" opacity=".9" transform="rotate(-3 60 14)"/>
          <g transform="rotate(-3 60 54)"><rect x="37" y="23" width="46" height="46" fill="#fff"/><path transform="translate(39 25) scale(2)" fill="#2A1C18" shape-rendering="crispEdges" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM12 0h1v1h-1zM14 0h1v1h-1zM15 0h1v1h-1zM16 0h1v1h-1zM17 0h1v1h-1zM18 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM17 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM14 3h1v1h-1zM16 3h1v1h-1zM17 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM17 4h1v1h-1zM18 4h1v1h-1zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM11 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM16 6h1v1h-1zM17 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM20 6h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM12 7h1v1h-1zM0 8h1v1h-1zM1 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM9 8h1v1h-1zM11 8h1v1h-1zM15 8h1v1h-1zM17 8h1v1h-1zM18 8h1v1h-1zM19 8h1v1h-1zM20 8h1v1h-1zM0 9h1v1h-1zM2 9h1v1h-1zM5 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM11 9h1v1h-1zM12 9h1v1h-1zM15 9h1v1h-1zM17 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM11 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM1 11h1v1h-1zM3 11h1v1h-1zM8 11h1v1h-1zM9 11h1v1h-1zM10 11h1v1h-1zM13 11h1v1h-1zM14 11h1v1h-1zM16 11h1v1h-1zM19 11h1v1h-1zM1 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM12 12h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM18 12h1v1h-1zM8 13h1v1h-1zM9 13h1v1h-1zM10 13h1v1h-1zM12 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM18 13h1v1h-1zM19 13h1v1h-1zM20 13h1v1h-1zM0 14h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM4 14h1v1h-1zM5 14h1v1h-1zM6 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM18 14h1v1h-1zM19 14h1v1h-1zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM11 15h1v1h-1zM12 15h1v1h-1zM15 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM18 16h1v1h-1zM19 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h1v1h-1zM3 17h1v1h-1zM4 17h1v1h-1zM6 17h1v1h-1zM9 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM15 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM20 17h1v1h-1zM0 18h1v1h-1zM2 18h1v1h-1zM3 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM18 18h1v1h-1zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h1v1h-1zM9 19h1v1h-1zM10 19h1v1h-1zM13 19h1v1h-1zM14 19h1v1h-1zM16 19h1v1h-1zM18 19h1v1h-1zM0 20h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM5 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM12 20h1v1h-1zM13 20h1v1h-1zM14 20h1v1h-1zM18 20h1v1h-1zM20 20h1v1h-1z"/>
          <rect x="40" y="74" width="40" height="4" rx="2" fill="#E9694A"/><rect x="46" y="82" width="28" height="3" rx="1.5" fill="#C9B4A8"/></g></svg>
          <b>병원에서 QR을 보여줘요</b></div>
        <div class="qarrow">›</div>
        <div class="qstep"><i>2</i><svg viewBox="0 0 120 110"><rect x="0" y="0" width="120" height="110" rx="12" fill="#F3E6DC"/>
          <rect x="38" y="10" width="44" height="88" rx="9" fill="#3B2A23"/><rect x="42" y="18" width="36" height="70" rx="4" fill="#1C120F"/>
          <rect x="46" y="30" width="28" height="28" fill="#fff"/><path transform="translate(47.5 31.5) scale(1.19)" fill="#2A1C18" shape-rendering="crispEdges" d="M0 0h1v1h-1zM1 0h1v1h-1zM2 0h1v1h-1zM3 0h1v1h-1zM4 0h1v1h-1zM5 0h1v1h-1zM6 0h1v1h-1zM8 0h1v1h-1zM9 0h1v1h-1zM10 0h1v1h-1zM11 0h1v1h-1zM12 0h1v1h-1zM14 0h1v1h-1zM15 0h1v1h-1zM16 0h1v1h-1zM17 0h1v1h-1zM18 0h1v1h-1zM19 0h1v1h-1zM20 0h1v1h-1zM0 1h1v1h-1zM6 1h1v1h-1zM8 1h1v1h-1zM10 1h1v1h-1zM12 1h1v1h-1zM14 1h1v1h-1zM20 1h1v1h-1zM0 2h1v1h-1zM2 2h1v1h-1zM3 2h1v1h-1zM4 2h1v1h-1zM6 2h1v1h-1zM8 2h1v1h-1zM14 2h1v1h-1zM16 2h1v1h-1zM17 2h1v1h-1zM18 2h1v1h-1zM20 2h1v1h-1zM0 3h1v1h-1zM2 3h1v1h-1zM3 3h1v1h-1zM4 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM9 3h1v1h-1zM10 3h1v1h-1zM11 3h1v1h-1zM14 3h1v1h-1zM16 3h1v1h-1zM17 3h1v1h-1zM18 3h1v1h-1zM20 3h1v1h-1zM0 4h1v1h-1zM2 4h1v1h-1zM3 4h1v1h-1zM4 4h1v1h-1zM6 4h1v1h-1zM12 4h1v1h-1zM14 4h1v1h-1zM16 4h1v1h-1zM17 4h1v1h-1zM18 4h1v1h-1zM20 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM9 5h1v1h-1zM11 5h1v1h-1zM14 5h1v1h-1zM20 5h1v1h-1zM0 6h1v1h-1zM1 6h1v1h-1zM2 6h1v1h-1zM3 6h1v1h-1zM4 6h1v1h-1zM5 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM15 6h1v1h-1zM16 6h1v1h-1zM17 6h1v1h-1zM18 6h1v1h-1zM19 6h1v1h-1zM20 6h1v1h-1zM9 7h1v1h-1zM10 7h1v1h-1zM11 7h1v1h-1zM12 7h1v1h-1zM0 8h1v1h-1zM1 8h1v1h-1zM4 8h1v1h-1zM5 8h1v1h-1zM6 8h1v1h-1zM9 8h1v1h-1zM11 8h1v1h-1zM15 8h1v1h-1zM17 8h1v1h-1zM18 8h1v1h-1zM19 8h1v1h-1zM20 8h1v1h-1zM0 9h1v1h-1zM2 9h1v1h-1zM5 9h1v1h-1zM8 9h1v1h-1zM9 9h1v1h-1zM11 9h1v1h-1zM12 9h1v1h-1zM15 9h1v1h-1zM17 9h1v1h-1zM19 9h1v1h-1zM20 9h1v1h-1zM0 10h1v1h-1zM1 10h1v1h-1zM5 10h1v1h-1zM6 10h1v1h-1zM7 10h1v1h-1zM8 10h1v1h-1zM9 10h1v1h-1zM10 10h1v1h-1zM11 10h1v1h-1zM14 10h1v1h-1zM15 10h1v1h-1zM16 10h1v1h-1zM17 10h1v1h-1zM18 10h1v1h-1zM19 10h1v1h-1zM1 11h1v1h-1zM3 11h1v1h-1zM8 11h1v1h-1zM9 11h1v1h-1zM10 11h1v1h-1zM13 11h1v1h-1zM14 11h1v1h-1zM16 11h1v1h-1zM19 11h1v1h-1zM1 12h1v1h-1zM3 12h1v1h-1zM4 12h1v1h-1zM5 12h1v1h-1zM6 12h1v1h-1zM7 12h1v1h-1zM12 12h1v1h-1zM13 12h1v1h-1zM14 12h1v1h-1zM18 12h1v1h-1zM8 13h1v1h-1zM9 13h1v1h-1zM10 13h1v1h-1zM12 13h1v1h-1zM13 13h1v1h-1zM14 13h1v1h-1zM18 13h1v1h-1zM19 13h1v1h-1zM20 13h1v1h-1zM0 14h1v1h-1zM1 14h1v1h-1zM2 14h1v1h-1zM3 14h1v1h-1zM4 14h1v1h-1zM5 14h1v1h-1zM6 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM13 14h1v1h-1zM18 14h1v1h-1zM19 14h1v1h-1zM0 15h1v1h-1zM6 15h1v1h-1zM8 15h1v1h-1zM9 15h1v1h-1zM11 15h1v1h-1zM12 15h1v1h-1zM15 15h1v1h-1zM17 15h1v1h-1zM19 15h1v1h-1zM20 15h1v1h-1zM0 16h1v1h-1zM2 16h1v1h-1zM3 16h1v1h-1zM4 16h1v1h-1zM6 16h1v1h-1zM8 16h1v1h-1zM10 16h1v1h-1zM11 16h1v1h-1zM14 16h1v1h-1zM15 16h1v1h-1zM16 16h1v1h-1zM18 16h1v1h-1zM19 16h1v1h-1zM20 16h1v1h-1zM0 17h1v1h-1zM2 17h1v1h-1zM3 17h1v1h-1zM4 17h1v1h-1zM6 17h1v1h-1zM9 17h1v1h-1zM11 17h1v1h-1zM12 17h1v1h-1zM15 17h1v1h-1zM17 17h1v1h-1zM19 17h1v1h-1zM20 17h1v1h-1zM0 18h1v1h-1zM2 18h1v1h-1zM3 18h1v1h-1zM4 18h1v1h-1zM6 18h1v1h-1zM10 18h1v1h-1zM11 18h1v1h-1zM14 18h1v1h-1zM15 18h1v1h-1zM16 18h1v1h-1zM17 18h1v1h-1zM18 18h1v1h-1zM0 19h1v1h-1zM6 19h1v1h-1zM8 19h1v1h-1zM9 19h1v1h-1zM10 19h1v1h-1zM13 19h1v1h-1zM14 19h1v1h-1zM16 19h1v1h-1zM18 19h1v1h-1zM0 20h1v1h-1zM1 20h1v1h-1zM2 20h1v1h-1zM3 20h1v1h-1zM4 20h1v1h-1zM5 20h1v1h-1zM6 20h1v1h-1zM8 20h1v1h-1zM12 20h1v1h-1zM13 20h1v1h-1zM14 20h1v1h-1zM18 20h1v1h-1zM20 20h1v1h-1z"/>
          <path d="M45 33v-4h4 M71 29h4v4 M75 55v4h-4 M49 59h-4v-4" stroke="#7BE0A8" stroke-width="2" fill="none"/>
          <circle cx="60" cy="78" r="6" fill="#E9694A"/><circle cx="60" cy="78" r="9" fill="none" stroke="#E9694A" stroke-width="1.5" opacity=".5"/>
          <path d="M57 79 q-1 -6 4 -6 q4 0 4 5 l1 8 q9 -1 14 4 q5 6 4 16 l-1 6 h-22 q-4 -8 -8 -14 q-3 -5 1 -7 q3 -1 5 2 z" fill="#FFE1CC" stroke="#3B2A23" stroke-width="2" stroke-linejoin="round"/>
          <path d="M66 88 v6 M72 89 v6" stroke="#3B2A23" stroke-width="1.4" stroke-linecap="round" opacity=".6"/></svg>
          <b>앱에서 QR을 찍어요</b></div>
        <div class="qarrow">›</div>
        <div class="qstep"><i>3</i><svg viewBox="0 0 120 110"><rect x="0" y="0" width="120" height="110" rx="12" fill="#F3E6DC"/>
          <rect x="8" y="12" width="104" height="88" rx="8" fill="#fff" stroke="#3B2A23" stroke-width="2"/>
          <g transform="translate(14 25) scale(.5)" stroke="#2A1C18" stroke-width="6" stroke-linejoin="round" stroke-linecap="round">
            <path d="M46 34 v-16 q0 -6 6 -6 h4 q6 0 6 6 v12" fill="#7EC8F2"/>
            <path d="M64 32 v-12 q0 -8 9 -8 q9 0 9 8 v14" fill="#F25C5C"/>
            <path d="M50 34 c-22 -8 -44 6 -44 34 c0 30 26 50 42 62 c4 3 8 3 12 0 c18 -14 40 -34 38 -64 c-2 -26 -26 -38 -48 -32 z" fill="#F25C5C"/>
            <path d="M44 40 c-18 0 -30 12 -30 30 c0 16 10 30 22 40 c-6 -14 -10 -26 -8 -40 c2 -14 8 -24 16 -30 z" fill="#F7908A" stroke="none"/>
            <path d="M50 34 c-22 -8 -44 6 -44 34 c0 30 26 50 42 62 c4 3 8 3 12 0 c18 -14 40 -34 38 -64 c-2 -26 -26 -38 -48 -32 z" fill="none"/>
            <path d="M22 60 q-2 10 2 20" fill="none" stroke="#fff" stroke-width="5"/>
          </g>
          <g font-size="0"><circle cx="78" cy="34" r="2.6" fill="#D2352B"/><rect x="83" y="32" width="16" height="4" rx="2" fill="#C9B4A8"/><rect x="101" y="32" width="6" height="4" rx="2" fill="#D2352B"/>
          <circle cx="78" cy="46" r="2.6" fill="#E8733B"/><rect x="83" y="44" width="14" height="4" rx="2" fill="#C9B4A8"/><rect x="100" y="44" width="7" height="4" rx="2" fill="#E8733B"/>
          <circle cx="78" cy="58" r="2.6" fill="#E8733B"/><rect x="83" y="56" width="12" height="4" rx="2" fill="#C9B4A8"/><rect x="99" y="56" width="8" height="4" rx="2" fill="#E8733B"/>
          <circle cx="78" cy="70" r="2.6" fill="#E3A12F"/><rect x="83" y="68" width="15" height="4" rx="2" fill="#C9B4A8"/><rect x="101" y="68" width="6" height="4" rx="2" fill="#E3A12F"/>
          <rect x="75" y="78" width="32" height="15" rx="3" fill="#fff" stroke="#2F4A70" stroke-width="1.4"/><rect x="78" y="82" width="18" height="3" rx="1.5" fill="#2F4A70"/><rect x="78" y="87" width="24" height="2.5" rx="1.2" fill="#C9B4A8"/></g>
          <circle cx="106" cy="14" r="9" fill="#3F9A78"/><path d="M101.5 14 l3.5 3.5 l6 -7" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>
          <b>심장 검사 요약이 저장돼요</b><small>그림과 설명만 (사진 X)</small></div>
      </div>
      <div class="qrnote"><details><summary></summary>
        <p>병원에서 선생님이 <b>멍냥체크 QR</b>을 보여줄 때 찍으면, 그날 설명 들은 <b>심장 검사 요약</b>이 아이 기록에 저장돼요.</p>
        <p>오늘 받은 모든 검사가 자동으로 오는 건 아니에요. 초음파·엑스레이 사진, 혈액검사, 진료 기록은 받을 수 없어요.</p></details></div>
      <button class="cta" id="qgo">📷 QR 찍기</button>
      <button class="cta light" data-close>닫기</button>`);
    $('#qgo').onclick = scanNow;
  }
  function scanNow() {
    scanCore('병원에서 보여준 QR을 비춰주세요', text => {
      const x = decode(text); if (!x) return false;
      return () => { show(x, store(x)); home(); };
    }, `<div class="qrnote">🫀 <b>심장 검사 요약</b>(그림·설명)만 받을 수 있어요</div>`);
  }
  function scanCore(title, handle, note) {
    let stream = null, stop = false, bad = '';
    openSheet(`<div style="font-size:17px;font-weight:800;text-align:center">${title}</div>
      <div class="qrbox"><video id="qv" playsinline muted></video><div class="qrframe"></div></div>
      ${note || ''}
      <button class="cta light" data-close>취소</button>`,
      () => { stop = true; stream && stream.getTracks().forEach(t => t.stop()); });
    const v = $('#qv'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    Promise.all([loadJsQR(), navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false })])
      .then(([, s]) => {
        stream = s; if (stop) return s.getTracks().forEach(t => t.stop());
        v.srcObject = s; v.play();
        (function tick() {
          if (stop) return;
          if (v.readyState >= 2) {
            const w = 480, h = Math.round(480 * v.videoHeight / v.videoWidth); cv.width = w; cv.height = h;
            cx.drawImage(v, 0, 0, w, h);
            const q = jsQR(cx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
            if (q) {
              const act = handle(q.data);   // 맞는 QR이면 할 일(함수)을 돌려줌
              if (act) { vibrate(60); stop = true; stream.getTracks().forEach(t => t.stop()); onSheetClose = null; closeSheet(); act(); return; }
              if (bad !== q.data) { bad = q.data; toast('맞는 QR이 아니에요'); }
            }
          }
          setTimeout(tick, 150);
        })();
      })
      .catch(() => { toast('카메라를 열 수 없어요'); closeSheet(); });
  }

  // 휴대폰 기본 카메라로 찍어서 웹으로 열린 경우
  function fromUrl() {
    const x = decode(location.hash); if (!x) return;
    history.replaceState(null, '', location.pathname + location.search);
    const isNew = store(x); if (isNew) setFeat('heart'); home(); show(x, isNew);
  }

  function card() {
    const e = (D.exams || []).at(-1);
    if (!e) return '';
    return `<div class="card" id="exCard"><div class="lbl">검사 결과 <a>보기 ›</a></div>
      <div style="font-size:16px;font-weight:700">${esc(e.d)} · ${esc(e.h || '')}</div></div>`;
  }
  function bind() {
    const c = $('#exCard'); if (c) c.onclick = () => show(D.exams.at(-1), false);
  }
  // 앱으로 넘어온 결과 (QR → e.html → 앱, 또는 플레이스토어 설치 후 이어받기)
  function fromApp() {
    let r = ''; try { r = A && A.takeExam ? A.takeExam() : ''; } catch (e) {}
    const x = r && decode('#r=' + r); if (!x) return;
    closeDrawer(); const isNew = store(x);
    if (isNew) setFeat('heart');
    home(); show(x, isNew);
  }
  return { decode, scan, scanCore, show, card, bind, fromUrl, fromApp };
})();

// ================= 시작 =================
history.replaceState({ s: 'home' }, '');
try { const lf = A && A.takeLaunch ? A.takeLaunch() : ''; if (FEATS[lf]) D.prefs.feat = lf; } catch (e) {}
home();
Exam.fromUrl();
Exam.fromApp();
window.__mncExam = () => Exam.fromApp();

// ================= 앱 업데이트 안내 =================
// 플레이스토어에 올린 가장 최신 앱 버전. 새 AAB를 올리고 승인되면 이 숫자만 올리면 됨.
const LATEST_APP = '0.20';
const PLAY = 'https://play.google.com/store/apps/details?id=com.lawbody.meongnyang';
const verNum = v => String(v || '0').split('.').reduce((a, x, i) => a + (+x || 0) / Math.pow(1000, i), 0);
function updateNotice() {
  if (!A || !A.version) return;
  const v = A.version(); if (!v || verNum(v) >= verNum(LATEST_APP)) return;
  if (D.prefs.updSkip === LATEST_APP) return;
  const b = document.createElement('div'); b.className = 'upd';
  b.innerHTML = `<span>새 버전이 나왔어요</span><button class="go">업데이트</button><button class="x" aria-label="닫기">✕</button>`;
  b.querySelector('.go').onclick = () => { if (A.openUrl) A.openUrl(PLAY); else toast('플레이스토어에서 멍냥체크를 업데이트해 주세요'); };
  b.querySelector('.x').onclick = () => { D.prefs.updSkip = LATEST_APP; save(); b.remove(); };
  document.body.appendChild(b);
}
setTimeout(updateNotice, 1500);

syncAlarms();
takeShared();
window.__mnc = { go, D, setFeat, result, Exam, hospitalSet, showRecordQR, sendRecords, recordText, packRecords, openDrawer, petPicker, petEdit, appSettings }; // 화면 확인용
})();
