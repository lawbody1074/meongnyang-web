/* 영상 움직임 신호 → 호흡수 (Breath.java를 옮긴 것) */
(function (root) {
  const FS = 15;

  function movingAvg(x, w) {
    const n = x.length, h = Math.floor(w / 2), pre = new Float64Array(n + 1), o = new Float64Array(n);
    for (let i = 0; i < n; i++) pre[i + 1] = pre[i] + x[i];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - h), b = Math.min(n, i + h + 1); o[i] = (pre[b] - pre[a]) / (b - a); }
    return o;
  }
  function clip(x) { // 움찔처럼 튄 값 자르기
    for (let rep = 0; rep < 2; rep++) {
      let m = 0, sd = 0;
      for (const v of x) m += v; m /= x.length;
      for (const v of x) sd += (v - m) ** 2; sd = Math.sqrt(sd / x.length);
      if (sd < 1e-12) return;
      const lim = 2 * sd;
      for (let i = 0; i < x.length; i++) x[i] = Math.max(m - lim, Math.min(m + lim, x[i])) - m;
    }
  }
  function resample(t, s) {
    const n0 = t.length, dur = t[n0 - 1] - t[0], n = Math.floor(dur * FS) + 1, x = new Float64Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const tt = t[0] + i / FS;
      while (j < n0 - 2 && t[j + 1] < tt) j++;
      const a = t[j], b = t[j + 1], w = b > a ? Math.max(0, Math.min(1, (tt - a) / (b - a))) : 0;
      x[i] = s[j] * (1 - w) + s[j + 1] * w;
    }
    return x;
  }
  function prep(t, s) { // 재샘플 → 드리프트 제거 → 정규화 → 튀는 값 자르기
    let x = resample(t, s);
    const tr = movingAvg(x, Math.round(4 * FS));
    for (let i = 0; i < x.length; i++) x[i] -= tr[i];
    let sd = 0; for (const v of x) sd += v * v; sd = Math.sqrt(sd / x.length);
    if (sd < 1e-9) return null;
    for (let i = 0; i < x.length; i++) x[i] /= sd;
    clip(x);
    return x;
  }
  function acorr(x, lo, hi) {
    const n = x.length, r = new Float64Array(hi + 2);
    for (let l = lo - 1; l <= hi + 1; l++) {
      let num = 0, a2 = 0, b2 = 0;
      for (let i = 0; i + l < n; i++) { num += x[i] * x[i + l]; a2 += x[i] * x[i]; b2 += x[i + l] * x[i + l]; }
      r[l] = num / Math.sqrt(a2 * b2 + 1e-12);
    }
    return r;
  }

  function analyzeX(x) { // x: 이미 prep된 균일 신호
    const n = x.length;
    let y = movingAvg(x, Math.max(1, Math.round(0.3 * FS)));
    let sd = 0; for (const v of y) sd += v * v; sd = Math.sqrt(sd / n);
    if (sd < 1e-9) return null;
    y = y.map(v => v / sd);
    const lo = Math.round(0.6 * FS), hi = Math.min(Math.round(6 * FS), Math.floor(n / 2));
    if (hi <= lo + 2) return null;
    const r = acorr(y, lo, hi);
    let gmax = -1; for (let l = lo; l <= hi; l++) gmax = Math.max(gmax, r[l]);
    let lag = -1;
    for (let l = lo; l <= hi; l++) if (r[l] >= r[l - 1] && r[l] >= r[l + 1] && r[l] >= 0.85 * gmax) { lag = l; break; }
    if (lag < 0) return null;
    const den = r[lag - 1] - 2 * r[lag] + r[lag + 1];
    const lagF = lag + (Math.abs(den) > 1e-9 ? 0.5 * (r[lag - 1] - r[lag + 1]) / den : 0);
    const bpmAc = 60 / (lagF / FS);
    const minGap = Math.max(2, Math.round(0.55 * lagF)), peaks = [];
    for (let i = 1; i < n - 1; i++) {
      if (y[i] > 0.2 && y[i] >= y[i - 1] && y[i] > y[i + 1]) {
        if (peaks.length && i - peaks[peaks.length - 1] < minGap) { if (y[i] > y[peaks[peaks.length - 1]]) peaks[peaks.length - 1] = i; }
        else peaks.push(i);
      }
    }
    let conf = Math.max(0, r[lag]), bpm, note = '';
    if (peaks.length >= 3) {
      const bpmPk = (peaks.length - 1) * 60 / ((peaks[peaks.length - 1] - peaks[0]) / FS);
      if (Math.abs(bpmPk - bpmAc) / bpmAc < 0.2) bpm = Math.round(bpmPk);
      else { bpm = Math.round(bpmAc); conf *= 0.7; note = '봉우리 수와 주기가 조금 달라요'; }
    } else { bpm = Math.round(bpmAc); conf *= 0.6; note = '숨이 몇 번 안 잡혔어요'; }
    return { bpm, confidence: conf, wave: Array.from(y), peaks, note };
  }

  function analyze(t, sig) {
    let skip = 0; while (skip < t.length && t[skip] - t[0] < 0.8) skip++;
    if (t.length - skip >= 10) { t = t.slice(skip); sig = sig.map(s => s.slice(skip)); }
    if (t.length < 10 || t[t.length - 1] - t[0] < 6) return { bpm: -1, confidence: 0, note: '너무 짧아요' };
    const rows = [];
    let best = null;
    for (const s of sig) {
      const x = prep(t, s);
      if (!x) continue;
      rows.push(x);
      const r = analyzeX(x);
      if (r && (!best || r.confidence > best.confidence)) best = r;
    }
    const pc = principal(rows);
    if (pc) { const r = analyzeX(pc); if (r && (!best || r.confidence > best.confidence - 0.02)) { r.combined = true; best = r; } }
    return best || { bpm: -1, confidence: 0, note: '움직임을 거의 찾지 못했어요' };
  }

  function principal(rows) { // 숨 주기가 잘 보이는 신호만 골라 함께 움직이는 성분 뽑기
    if (rows.length < 2) return null;
    const n = rows[0].length;
    if (rows.length > 4) {
      const lo = Math.round(0.6 * FS), hi = Math.min(Math.round(6 * FS), Math.floor(n / 2));
      const sc = rows.map(x => { const y = movingAvg(x, Math.max(1, Math.round(0.3 * FS))); const r = acorr(y, lo, hi); let b = -1; for (let l = lo; l <= hi; l++) b = Math.max(b, r[l]); return b; });
      const cut = [...sc].sort((a, b) => a - b)[Math.floor(sc.length * 0.7)];
      const keep = rows.filter((_, i) => sc[i] >= cut);
      if (keep.length >= 2) rows = keep;
    }
    const k = rows.length, C = [];
    for (let a = 0; a < k; a++) { C.push(new Float64Array(k)); }
    for (let a = 0; a < k; a++) for (let b = a; b < k; b++) { let s = 0; for (let i = 0; i < n; i++) s += rows[a][i] * rows[b][i]; C[a][b] = C[b][a] = s / n; }
    let v = new Float64Array(k).fill(1 / Math.sqrt(k));
    for (let it = 0; it < 60; it++) {
      const nv = new Float64Array(k);
      for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) nv[a] += C[a][b] * v[b];
      let norm = 0; for (const q of nv) norm += q * q; norm = Math.sqrt(norm);
      if (norm < 1e-12) return null;
      v = nv.map(q => q / norm);
    }
    const pc = new Float64Array(n);
    for (let a = 0; a < k; a++) for (let i = 0; i < n; i++) pc[i] += v[a] * rows[a][i];
    let sd = 0; for (const q of pc) sd += q * q; sd = Math.sqrt(sd / n);
    if (sd < 1e-9) return null;
    for (let i = 0; i < n; i++) pc[i] /= sd;
    return pc;
  }

  function shift(ref, cur, maxS) { // 1차원 밝기 분포 밀림(소수점 픽셀)
    const n = Math.min(ref.length, cur.length);
    if (n < 2 * maxS + 4) return 0;
    let mr = 0, mc = 0; for (let i = 0; i < n; i++) { mr += ref[i]; mc += cur[i]; } mr /= n; mc /= n;
    const e = new Float64Array(2 * maxS + 1);
    for (let s = -maxS; s <= maxS; s++) {
      let acc = 0, c = 0;
      for (let i = maxS; i < n - maxS; i++) { const d = (cur[i + s] - mc) - (ref[i] - mr); acc += d * d; c++; }
      e[s + maxS] = acc / c;
    }
    let bi = 0; for (let i = 1; i < e.length; i++) if (e[i] < e[bi]) bi = i;
    let sub = 0;
    if (bi > 0 && bi < e.length - 1) { const den = e[bi - 1] - 2 * e[bi] + e[bi + 1]; if (Math.abs(den) > 1e-12) sub = 0.5 * (e[bi - 1] - e[bi + 1]) / den; }
    return bi - maxS + sub;
  }

  const confText = c => c >= 0.6 ? '높음' : c >= 0.4 ? '보통' : '낮음';
  const api = { FS, analyze, shift, confText };
  if (typeof module !== 'undefined') module.exports = api; else root.Breath = api;
})(this);
