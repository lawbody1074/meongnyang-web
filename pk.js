/* 보호자 화면 링크 데이터(#e=) 읽기 — 이름·날짜 확인용 */
window.PKD = (() => {
  const unb = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  function dec(u) {
    let p = 0;
    const vu = () => { let n = 0, m = 1, x; do { x = u[p++]; if (x === undefined) throw new Error('pk'); n += (x & 127) * m; m *= 128; } while (x & 128); return n; };
    const num = () => { let n = vu(); if (!n) return null; n--; const k = n % 4, z = Math.floor(n / 4), i = z % 2 ? -(z + 1) / 2 : z / 2; return i / Math.pow(10, k); };
    const str = () => { const h = vu(); if (h % 2) return String((h - 1) / 2).padStart(6, '0'); const L = h / 2, s = new TextDecoder().decode(u.subarray(p, p + L)); p += L; return s; };
    const f = u[p++]; if (f >> 5 !== 1) throw new Error('pk');
    return [str(), str(), num()];
  }
  const day = d => { d = String(d || ''); const m = d.match(/^(\d{2})(\d{2})(\d{2})$/); return m ? '20' + m[1] + '-' + m[2] + '-' + m[3] : d; };
  // e 문자열 → {n, d}
  function info(e) { const A = dec(unb(e)); return { n: A[0] || '', d: day(A[1]) }; }
  return { info };
})();
