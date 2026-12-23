/* HZ Plant - cetak peta rencana / hasil kerja: centang jenis + tahap + periode, gabung/pisah, warna per tahap atau per kelompok;
   lembar peta (kanvas A4) + lembar ringkasan (tabel Aktivitas, tenaga, unit mekanis); PDF/PNG lewat Share */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, C = null;
  var STG = ['pre', 'spot', 'p1', 'p2', 'p3'], NM = ['Pre', 'Spot', 'Post 1', 'Post 2', 'Post 3'];
  var GR = { pre: ['Pre', '#C4B5FD'], spot: ['Spot', '#A5B4FC'], post: ['Post', '#86EFAC'], mek: ['Mekanis', '#FDBA74'] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function dmy(t) { return t ? t.slice(8) + '-' + t.slice(5, 7) + '-' + t.slice(0, 4) : ''; }
  function fmt(n) { return D.fmt(n); }

  // ---------- hitung isi cetakan ----------
  function grpOf(w, k) { return (C.mekSendiri && w.cara === 'mekanis') ? 'mek' : (k === 0 ? 'pre' : k === 1 ? 'spot' : 'post'); }
  function keyOf(w, k) { return C.warna === 'grup' ? grpOf(w, k) : STG[k]; }
  function colOf(key) { return D.isEk(key) ? D.ekCol(key) : C.warna === 'grup' ? GR[key][1] : D.set.stage[key]; }
  function nmOf(key) { return D.isEk(key) ? D.ekName(key) : C.warna === 'grup' ? GR[key][0] : NM[STG.indexOf(key)]; }
  function compute() {
    var out = { krj: {}, rcn: {} }, use = C.filter && HP.filt.active();
    var byBlk = {};
    D.works.forEach(function (w) {
      if (w.tgl < C.from || w.tgl > C.to) return;
      var k = STG.indexOf(w.kat); if (k < 0 || !C.st[k]) return;
      if (w.jenis === 'krj' ? !C.krj : !C.rcn) return;
      w.blok.forEach(function (x) { (byBlk[x.name] = byBlk[x.name] || []).push({ w: w, k: k, ha: +x.ha || 0 }); });
    });
    HP.blocks().forEach(function (b) {
      var L = byBlk[b.name]; if (!L) return;
      if (use && !HP.filt.pass(b, HP.warna.get(b))) return;
      ['krj', 'rcn'].forEach(function (j) {
        var best = null; L.forEach(function (r) { if (r.w.jenis !== j) return; if (!best || r.k > best.k || (r.k === best.k && r.w.tgl > best.w.tgl)) best = r; });
        if (best) out[j][b.name] = { w: best.w, k: best.k, ha: best.ha, key: keyOf(best.w, best.k) };
      });
    });
    return out;
  }
  // Ekstra ("e ...") pada bagian cetak: per kunci -> {blok: catatan}; per blok -> kunci; mengikuti periode, jenis, dan filter
  function ekOf(sec) {
    var use = C.filter && HP.filt.active(), fo = use && HP.filt.ekOn(), sel = fo ? HP.filt.state().ek : null, byK = {}, byB = {}, blk = {};
    HP.blocks().forEach(function (b) { blk[b.name] = b; });
    D.works.forEach(function (w) {
      if (!D.isEk(w.kat) || w.tgl < C.from || w.tgl > C.to) return;
      if (!(sec.id === 'gab' ? (w.jenis === 'krj' ? C.krj : C.rcn) : sec.id === w.jenis)) return;
      if (sel && sel.indexOf(w.kat.slice(2)) < 0) return;
      (w.blok || []).forEach(function (x) { var b = blk[x.name]; if (!b) return; if (use && !HP.filt.pass(b, HP.warna.get(b))) return; (byK[w.kat] = byK[w.kat] || {})[x.name] = w; var l = byB[x.name] = byB[x.name] || []; if (l.indexOf(w.kat) < 0) l.push(w.kat); });
    });
    var keys = Object.keys(byK).sort(), ha = {}; keys.forEach(function (k) { ha[k] = 0; Object.keys(byK[k]).forEach(function (n) { ha[k] += +(blk[n] || {}).ha || 0; }); });
    return { byK: byK, byB: byB, keys: keys, ha: ha };
  }
  // bagian ringkasan: gabung -> 1 bagian, pisah -> 1 per jenis
  function sections(data, gab) { var r = sections0(data, gab); r.forEach(function (sec) { sec.ek = ekOf(sec); }); return r; }
  function sections0(data, gab) {
    if (gab) {
      var it = {}, i; Object.keys(data.rcn).forEach(function (n) { it[n] = data.rcn[n]; it[n].rcn = true; }); Object.keys(data.krj).forEach(function (n) { var k = data.krj[n], pl = it[n]; it[n] = k; k.rcn = false; if (pl) k.pl = pl; });
      var t = C.krj && C.rcn ? 'Rencana dan hasil kerja' : C.krj ? 'Hasil kerja' : 'Rencana kerja';
      return [{ id: 'gab', title: t, items: it, tenaga: !!C.krj }];
    }
    Object.keys(data.rcn).forEach(function (n) { data.rcn[n].rcn = true; }); Object.keys(data.krj).forEach(function (n) { data.krj[n].rcn = false; });
    var r = []; if (C.rcn) r.push({ id: 'rcn', title: 'Rencana kerja', items: data.rcn, tenaga: false }); if (C.krj) r.push({ id: 'krj', title: 'Hasil kerja', items: data.krj, tenaga: true });
    return r;
  }
  function implNm(v) { var r = v; ['implKim', 'implNon'].forEach(function (k) { (D.lists[k] || []).forEach(function (x) { if (x.no === v && x.nama) r = x.nama; }); }); return r; }
  function stats(sec) {
    var names = Object.keys(sec.items), grp = {}, order = [], works = {}, tv = 0, th = 0, mek = {};
    names.forEach(function (n) { var x = sec.items[n]; if (!(x.key in grp)) { grp[x.key] = 0; order.push(x.key); } grp[x.key] += x.ha; works[x.w.id] = x.w; });
    var ord = C.warna === 'grup' ? ['pre', 'spot', 'post', 'mek'] : STG; order.sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); });
    Object.keys(works).forEach(function (id) {
      var w = works[id];
      if (w.jenis === 'krj' && w.cara === 'manual') { if (w.tipe === 'harian') th += +w.tenaga || 0; else tv += +w.tenaga || 0; }
      if (w.cara === 'mekanis') {
        if (w.apl && w.apl.length) w.apl.forEach(function (r, i) { var nm = implNm(r.impl || w.impl || '') || 'Tanpa implemen'; (mek[nm] = mek[nm] || {})[r.unit || (id + ':' + i)] = 1; });
        else { var nm = implNm(w.impl || '') || 'Tanpa implemen'; (mek[nm] = mek[nm] || {})[id] = 1; }
      }
    });
    var ha = 0; order.forEach(function (k) { ha += grp[k]; });
    return { n: names.length, ha: ha, grp: grp, order: order, tv: tv, th: th, mek: Object.keys(mek).sort().map(function (k) { return [k, Object.keys(mek[k]).length]; }) };
  }

  // ---------- gambar ----------
  // ukuran kertas (mm, pendek x panjang). Tata letak digambar pada ruang rancangan 1240 px sisi pendek, lalu diskalakan ke ukuran kertas (A4 = 150 dpi).
  var PAPER = { a4: ['A4', 210, 297], f4: ['F4', 215, 330], a3: ['A3', 297, 420], a2: ['A2', 420, 594], a1: ['A1', 594, 841], a0: ['A0', 841, 1189] };
  function pap() { return PAPER[C.paper] || PAPER.a4; }
  function sz() { var q = pap(), L = Math.round(1240 * q[2] / q[1]); return C.ori === 'l' ? [L, 1240] : [1240, L]; }
  function rr() { var q = pap(); return Math.min(q[1] / 25.4 * 150, 2000) / 1240; }
  function newPage(W, H) { var cv = document.createElement('canvas'), r = rr(); cv.width = Math.round(W * r); cv.height = Math.round(H * r); cv.getContext('2d').scale(cv.width / W, cv.height / H); return cv; }
  function head(ctx, W, auto, sub, useJ) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, 4000); ctx.fillStyle = '#111827'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var t = ((useJ && C.judul) || auto).toUpperCase(), fs = 44; ctx.font = 'bold ' + fs + 'px sans-serif'; while (ctx.measureText(t).width > W - 80 && fs > 24) { fs -= 2; ctx.font = 'bold ' + fs + 'px sans-serif'; }
    var y = 30 + fs; ctx.fillText(t, 40, y);
    if (C.div) { ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#374151'; y += 40; ctx.fillText(C.div, 40, y); }
    ctx.font = '26px sans-serif'; ctx.fillStyle = '#4B5563'; y += 38; ctx.fillText(sub + (C.pw ? '   ·   Pengawas: ' + C.pw : ''), 40, y);
    ctx.fillStyle = '#111827'; ctx.fillRect(40, y + 16, W - 80, 3); return y + 36;
  }
  function foot(ctx, W, H, n, m) {
    var d = new Date(); ctx.font = '18px sans-serif'; ctx.fillStyle = '#6B7280'; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillText('Dicetak ' + p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear(), 40, H - 16); ctx.textAlign = 'center'; ctx.fillText('Dibuat dengan HZ Plant', W / 2, H - 16);
    ctx.textAlign = 'right'; ctx.fillText('Hal ' + n + ' / ' + m, W - 40, H - 16); ctx.textAlign = 'left';
  }
  function legend(ctx, x, y, keys, hatch, grp) {
    ctx.font = '26px sans-serif'; ctx.textBaseline = 'middle'; var yy = y;
    function hl(t, tx, ty) { ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = '#fff'; ctx.strokeText(t, tx, ty); ctx.fillStyle = '#111827'; ctx.fillText(t, tx, ty); ctx.restore(); }
    keys.forEach(function (k) { if (D.isEk(k)) { ctx.save(); ctx.font = 'bold 40px sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.strokeText('e', x + 32, yy + 21); ctx.fillStyle = colOf(k); ctx.fillText('e', x + 32, yy + 21); ctx.restore(); ctx.font = '26px sans-serif'; } else { ctx.fillStyle = colOf(k); ctx.fillRect(x, yy, 64, 40); ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.strokeRect(x, yy, 64, 40); } hl(nmOf(k) + (grp ? '   ' + fmt(grp[k]) + ' ha' : ''), x + 80, yy + 21); yy += 54; });
    if (hatch) { ctx.fillStyle = '#fff'; ctx.fillRect(x, yy, 64, 40); ctx.strokeStyle = '#9CA3AF'; ctx.strokeRect(x, yy, 64, 40); ctx.save(); ctx.beginPath(); ctx.rect(x, yy, 64, 40); ctx.clip(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; for (var i = -40; i < 70; i += 10) { ctx.beginPath(); ctx.moveTo(x + i, yy + 40); ctx.lineTo(x + i + 40, yy); ctx.stroke(); } ctx.restore(); hl('Arsir = rencana (A/B/C)', x + 80, yy + 21); }
    ctx.textBaseline = 'alphabetic';
  }
  function cards(ctx, x, y, w, list) {
    var n = list.length, g = 14, cw = (w - g * (n - 1)) / n, i; ctx.textBaseline = 'alphabetic';
    for (i = 0; i < n; i++) { var cx = x + i * (cw + g); ctx.fillStyle = '#F3F4F6'; ctx.fillRect(cx, y, cw, 84); ctx.fillStyle = '#6B7280'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(list[i][0], cx + 14, y + 28); ctx.fillStyle = '#111827'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(list[i][1], cx + 14, y + 68); }
    return y + 98;
  }
  var ALL = 0; function allHa() { if (!ALL) HP.blocks().forEach(function (b) { ALL += +b.ha || 0; }); return ALL; }
  // ---------- tabel keterangan (legenda) di peta: ukuran, tempat bebas, huruf A/B/C per kelompok ----------
  function legDims(ctx, keys, hasR, grp) {
    var lw = 0; ctx.font = '26px sans-serif';
    keys.forEach(function (k) { lw = Math.max(lw, ctx.measureText(nmOf(k) + '   ' + fmt(grp[k]) + ' ha').width); });
    if (hasR) lw = Math.max(lw, ctx.measureText('Arsir = rencana (A/B/C)').width);
    return { w: lw + 110, h: keys.length * 54 + (hasR ? 54 : 0) + 20 };
  }
  function drawLeg(ctx, x, y, s, d, keys, hasR, grp, col, lwd) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    legend(ctx, 14, 10, keys, hasR, grp); ctx.restore();
  }
  function free(m, x, y, w, h) {
    if (x < m.M - 0.5 || y < m.top - 0.5 || x + w > m.M + m.aw + 0.5 || y + h > m.top + m.ah + 0.5) return false;
    var x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(m.W, Math.ceil(x + w)), y1 = Math.min(m.H, Math.ceil(y + h)), i, j;
    for (j = y0; j < y1; j += 3) for (i = x0; i < x1; i += 3) if (m.data[(j * m.W + i) * 4 + 3] > 20) return false;
    return true;
  }
  function place(m, d, lay) {
    var s = 1, mg = 14, t, i, w, h, cs, x, y;
    if (lay && lay.s) { s = lay.s; x = m.M + lay.fx * m.aw; y = m.top + lay.fy * m.ah; if (free(m, x, y, d.w * s, d.h * s)) return { x: x, y: y, s: s }; }
    for (t = 0; t < 14; t++) {
      w = d.w * s; h = d.h * s;
      cs = [[m.M + mg, m.top + mg], [m.M + m.aw - w - mg, m.top + mg], [m.M + m.aw - w - mg, m.top + m.ah - h - mg], [m.M + mg, m.top + m.ah - h - mg]];
      for (i = 0; i < 4; i++) if (free(m, cs[i][0], cs[i][1], w, h)) return { x: cs[i][0], y: cs[i][1], s: s };
      for (y = m.top + mg; y + h <= m.top + m.ah; y += 30) for (x = m.M + m.aw - w - mg; x >= m.M; x -= 30) if (free(m, x, y, w, h)) return { x: x, y: y, s: s };
      s *= 0.88;
    }
    return { x: m.M + m.aw - d.w * s - mg, y: m.top + mg, s: s };
  }
  function segD(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0, x, y; t = Math.max(0, Math.min(1, t)); x = a[0] + t * dx - p[0]; y = a[1] + t * dy - p[1]; return Math.sqrt(x * x + y * y); }
  function nearP(A, B, tol) { var i, j, n = B.P.length; for (i = 0; i < A.P.length; i++) for (j = 0; j < n; j++) if (segD(A.P[i], B.P[j], B.P[(j + 1) % n]) < tol) return true; return false; }
  function touch(a, b, tol) { if (a.bb[2] + tol < b.bb[0] || b.bb[2] + tol < a.bb[0] || a.bb[3] + tol < b.bb[1] || b.bb[3] + tol < a.bb[1]) return false; return nearP(a, b, tol) || nearP(b, a, tol); }
  function pip(p, P) { var c = false, i, j; for (i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p[1]) !== (P[j][1] > p[1]) && p[0] < (P[j][0] - P[i][0]) * (p[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; }
  // kelompok blok bersentuhan dengan kategori + huruf sama -> satu huruf di tengah kelompok
  function clusters(hit, tol) {
    var gr = {}; hit.forEach(function (h) { if (!h[1].rcn) return; var k = h[1].key + '|' + D.abc(h[1].w.tgl); (gr[k] = gr[k] || []).push(h[0]); });
    var out = [];
    Object.keys(gr).forEach(function (k) {
      var L = gr[k], par = L.map(function (_, i) { return i; }), i, j; function f(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
      for (i = 0; i < L.length; i++) for (j = i + 1; j < L.length; j++) if (f(i) !== f(j) && touch(L[i], L[j], tol)) par[f(i)] = f(j);
      var m = {}; L.forEach(function (it, q) { (m[f(q)] = m[f(q)] || []).push(it); });
      Object.keys(m).forEach(function (r) {
        var M = m[r], mx = 0, my = 0, pt, best = null, bd = 1e30;
        M.forEach(function (it) { mx += it.c[0]; my += it.c[1]; }); pt = [mx / M.length, my / M.length];
        if (!M.some(function (it) { return pip(pt, it.P); })) { M.forEach(function (it) { var d = Math.pow(it.c[0] - pt[0], 2) + Math.pow(it.c[1] - pt[1], 2); if (d < bd) { bd = d; best = it; } }); pt = best.c; }
        out.push({ pt: pt, t: k.split('|')[1], n: M.length, h: M[0].bb[3] - M[0].bb[1] });
      });
    });
    return out;
  }
  function mapPage(G, sec, sub, opt) {
    opt = opt || {};
    var S = sz(), W = S[0], H = S[1], cv = newPage(W, H); var ctx = cv.getContext('2d');
    var st = stats(sec), y0 = head(ctx, W, 'Peta ' + sec.title, sub, true);
    var cl = [['Blok', st.n], ['Luas (ha)', fmt(st.ha)], ['% dari luas seluruh blok', (st.ha / (allHa() || 1) * 100).toFixed(1).replace('.', ',') + '%']];
    if (sec.id === 'gab' && C.krj && C.rcn) { var dn = 0, pl = 0; Object.keys(sec.items).forEach(function (k) { var x = sec.items[k]; if (x.rcn) pl += x.ha; else { dn += x.ha; if (x.pl) pl += x.pl.ha; } }); cl.push(['Selesai / total pekerjaan', fmt(dn) + ' / ' + fmt(dn + pl)]); }
    var top = cards(ctx, 40, y0, W - 80, cl);
    if (opt.base) { ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(40, top, W - 80, H - top - 40); return cv; }
    if (opt.mapOnly) ctx.clearRect(0, 0, W, H);
    var M = 40, bot = 40, aw = W - 2 * M, ah = H - top - bot, items = G.items.filter(function (it) { return !C.fit || sec.items[it.b.name]; });
    if (!items.length) items = G.items;
    var X0 = 1e12, X1 = -1e12, Y0 = 1e12, Y1 = -1e12; items.forEach(function (it) { if (it.bb[0] < X0) X0 = it.bb[0]; if (it.bb[2] > X1) X1 = it.bb[2]; if (it.bb[1] < Y0) Y0 = it.bb[1]; if (it.bb[3] > Y1) Y1 = it.bb[3]; });
    // peta: default menempel kanan-bawah (sisa ruang kiri/atas untuk tabel); bisa digeser dan diatur ukurannya, tetap di dalam kertas
    var bwd = X1 - X0, bhd = Y1 - Y0, s0 = Math.max(bwd / (aw * 0.76), bhd / ah) * 1.02, smin = Math.max(bwd / aw, bhd / ah) * 1.001, mp = opt.mp || C.mp || {};
    var zmax = Math.max(1, s0 / smin), z = Math.max(0.3, Math.min(zmax, +mp.z || 1)), s = s0 / z, rw = bwd / s, rh = bhd / s;
    var rx = mp.fx != null ? M + mp.fx * aw : M + aw - rw, ry = mp.fy != null ? top + mp.fy * ah : top + ah - rh;
    rx = Math.max(M, Math.min(M + aw - rw, rx)); ry = Math.max(top, Math.min(top + ah - rh, ry));
    function px(q) { return [rx + (q[0] - X0) / s, ry + (Y1 - q[1]) / s]; }
    ctx.save(); ctx.beginPath(); ctx.rect(rx, ry, rw, rh); ctx.clip(); ctx.lineJoin = 'round';
    function pathOn(c, it) { c.beginPath(); it.P.forEach(function (q, i) { var p = px(q); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }
    function path(it) { pathOn(ctx, it); }
    var hit = [], used = {}, hasR = false;
    G.items.forEach(function (it) { var x = sec.items[it.b.name]; path(it); if (!x) { ctx.fillStyle = '#FAFAFA'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#D1D5DB'; ctx.stroke(); } else hit.push([it, x]); });
    hit.slice().forEach(function (h) { if (h[1].pl) hit.push([h[0], Object.assign({}, h[1].pl, { rcn: true, ov: true })]); });  // blok berhasil + rencana: arsir rencana di atas warna hasil
    hit.forEach(function (h) {
      var it = h[0], x = h[1], c = colOf(x.key); used[x.key] = 1; path(it);
      if (x.rcn) { hasR = true; if (!x.ov) { ctx.fillStyle = HP.warna.rgba(c, 0.3); ctx.fill(); } ctx.save(); ctx.clip(); ctx.strokeStyle = x.ov ? 'rgba(17,24,39,.75)' : c; ctx.lineWidth = x.ov ? 1.8 : 2; var bb = it.bb, p0 = px([bb[0], bb[3]]), p1 = px([bb[2], bb[1]]); for (var i = p0[0] - (p1[1] - p0[1]); i < p1[0]; i += 7) { ctx.beginPath(); ctx.moveTo(i, p1[1]); ctx.lineTo(i + (p1[1] - p0[1]), p0[1]); ctx.stroke(); } ctx.restore(); path(it); }
      else {
        ctx.fillStyle = HP.warna.rgba(c, 0.85); ctx.fill();
        var AI = HP.warna.info(it.b.name);   // survei Ulang yang belum selesai diulang: arsir tebal arah silang + huruf U
        if (AI && AI.pend[x.k]) { x.ul = true; ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(17,24,39,.7)'; ctx.lineWidth = 4; var b2 = it.bb, q0 = px([b2[0], b2[3]]), q1 = px([b2[2], b2[1]]), hh = q1[1] - q0[1]; for (var j = q0[0]; j < q1[0] + hh; j += 10) { ctx.beginPath(); ctx.moveTo(j, q0[1]); ctx.lineTo(j - hh, q1[1]); ctx.stroke(); } ctx.restore(); path(it); }
      }
      if (!x.ov) { ctx.lineWidth = 1.6; ctx.strokeStyle = '#111827'; ctx.stroke(); }
    });
    hit.forEach(function (h) { if (!h[1].ul) return; var it = h[0], pw = (it.bb[2] - it.bb[0]) / s, ph = (it.bb[3] - it.bb[1]) / s, fz = Math.max(14, Math.min(40, Math.min(pw, ph) * 0.5)), p = px(it.c); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.font = 'bold ' + fz + 'px sans-serif'; ctx.lineWidth = fz / 4; ctx.strokeStyle = '#fff'; ctx.strokeText('U', p[0], p[1]); ctx.fillStyle = '#111827'; ctx.fillText('U', p[0], p[1]); });
    if (C.nomor) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111827'; var fs = Math.max(5, +C.fs || 12); ctx.font = 'bold ' + fs + 'px sans-serif';
      hit.forEach(function (h) { if (h[1].ov) return; var it = h[0], nm = D.nb(it.b.name), pw = (it.bb[2] - it.bb[0]) / s, ph = (it.bb[3] - it.bb[1]) / s; if (ctx.measureText(nm).width > pw * 1.05 || fs * 1.1 > ph) return; var p = px(it.c); ctx.fillText(nm, p[0], p[1]); });
    }
    // huruf A/B/C: satu per kelompok blok bersentuhan, di tengah kelompok (blok sendiri: di tengah blok)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    clusters(hit, 6 * s).forEach(function (q) {
      var p = px(q.pt), fz = Math.max(18, Math.min(40, (q.h / s) * 0.55));
      ctx.font = 'bold ' + fz + 'px sans-serif'; ctx.lineWidth = fz / 4; ctx.strokeStyle = '#fff'; ctx.strokeText(q.t, p[0], p[1]); ctx.fillStyle = '#111827'; ctx.fillText(q.t, p[0], p[1]);
    });
    var EK = sec.ek || { byB: {}, keys: [], ha: {} };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    G.items.forEach(function (it) {
      var ks = EK.byB[it.b.name]; if (!ks) return; var p = px(it.c), fz = Math.max(16, Math.min(34, ((it.bb[3] - it.bb[1]) / s) * 0.4)); ctx.font = 'bold ' + fz + 'px sans-serif';
      ks.forEach(function (k, j) { var ex = p[0] + (j - (ks.length - 1) / 2) * fz * 0.9, ey = p[1] + fz * 0.9; ctx.lineWidth = fz * 0.42; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText('e', ex, ey); ctx.lineWidth = fz * 0.24; ctx.strokeStyle = '#fff'; ctx.strokeText('e', ex, ey); ctx.fillStyle = D.ekCol(k); ctx.fillText('e', ex, ey); });
    });
    ctx.restore(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(M, top, aw, ah);
    // skala batang (kiri bawah) + panah utara (kiri atas)
    var ms = [100, 200, 500, 1000, 2000, 5000], L = ms[0], i2; for (i2 = 0; i2 < ms.length; i2++) if (ms[i2] / s <= rw * 0.25) L = ms[i2];
    var lp = L / s, bx = rx + 24, by = ry + rh - 26, ax = rx + 44, ay = ry + 90;
    // peta penghalang untuk tabel keterangan: semua poligon + skala + panah
    var mk = document.createElement('canvas'); mk.width = W; mk.height = H; var mc = mk.getContext('2d'); mc.fillStyle = '#000'; mc.strokeStyle = '#000'; mc.lineWidth = 3; mc.lineJoin = 'round';
    mc.save(); mc.beginPath(); mc.rect(rx, ry, rw, rh); mc.clip(); G.items.forEach(function (it) { pathOn(mc, it); mc.fill(); mc.stroke(); }); mc.restore();
    mc.fillRect(bx - 10, by - 40, lp + 20, 58); mc.fillRect(ax - 28, ay - 78, 56, 100);
    var m = { M: M, top: top, aw: aw, ah: ah, W: W, H: H, data: mc.getImageData(0, 0, W, H).data };
    var keys = (C.warna === 'grup' ? ['pre', 'spot', 'post', 'mek'] : STG).filter(function (k) { return used[k]; }).concat(EK.keys), lgrp = Object.assign({}, st.grp, EK.ha), d = legDims(ctx, keys, hasR, lgrp);
    cv._m = { m: m, d: d, keys: keys, hasR: hasR, grp: lgrp, R: { x: rx, y: ry, w: rw, h: rh, z: z, zmax: zmax } };
    if (!opt.noLeg) { var pl2 = place(m, d, C.lay); drawLeg(ctx, pl2.x, pl2.y, pl2.s, d, keys, hasR, lgrp); }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(bx - 10, by - 40, lp + 20, 58); ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by - 10); ctx.lineTo(bx, by); ctx.lineTo(bx + lp, by); ctx.lineTo(bx + lp, by - 10); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(L >= 1000 ? (L / 1000) + ' km' : L + ' m', bx + 4, by - 16);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(ax - 28, ay - 78, 56, 100); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(ax, ay - 66); ctx.lineTo(ax + 14, ay); ctx.lineTo(ax, ay - 14); ctx.lineTo(ax - 14, ay); ctx.closePath(); ctx.fill(); ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('U', ax, ay + 18); ctx.textAlign = 'left';
    return cv;
  }
  // tabel sederhana: cols = [{w,al}], rows = [[...],...]; baris pertama = header
  function table(ctx, x, y, cols, rows, opt) {
    var rh = 48, cx = x, i, j; opt = opt || {};
    rows.forEach(function (r, ri) {
      cx = x; var hd = ri === 0 && !opt.noHead, tot = opt.totalLast && ri === rows.length - 1;
      cols.forEach(function (c, ci) {
        ctx.fillStyle = hd ? '#E5E7EB' : tot ? '#DBEAFE' : (ri % 2 === 0 ? '#F9FAFB' : '#fff'); ctx.fillRect(cx, y + ri * rh, c.w, rh); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(cx, y + ri * rh, c.w, rh);
        ctx.fillStyle = '#111827'; ctx.font = (hd || tot ? 'bold ' : '') + '26px sans-serif'; ctx.textBaseline = 'middle';
        var t = String(r[ci] == null ? '' : r[ci]); if (hd) { ctx.textAlign = 'center'; ctx.fillText(t, cx + c.w / 2, y + ri * rh + rh / 2 + 1); } else if (c.al === 'r') { ctx.textAlign = 'right'; ctx.fillText(t, cx + c.w - 12, y + ri * rh + rh / 2 + 1); } else if (c.al === 'c') { ctx.textAlign = 'center'; ctx.fillText(t, cx + c.w / 2, y + ri * rh + rh / 2 + 1); } else { ctx.textAlign = 'left'; ctx.fillText(t, cx + 12, y + ri * rh + rh / 2 + 1); }
        cx += c.w;
      });
    });
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; return y + rows.length * rh;
  }
  function sumPage(secs, sts, sub) {
    var S = sz(), W = S[0], H = S[1], cv = newPage(W, H); var ctx = cv.getContext('2d');
    var y = head(ctx, W, 'Ringkasan pekerjaan', sub, false) + 14;
    secs.forEach(function (sec, si) {
      var st = sts[si], ov = C.ov[sec.id] || {};
      ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#111827'; ctx.fillText(sec.title, 40, y + 10); y += 30;
      legend(ctx, 40, y, st.order, false, null); y += Math.max(1, st.order.length) * 54 + 20;
      var kem = C.kem, rows = [['Aktifitas', 'Luas (Ha)', '% Total', 'Kemampuan/hari (Ha)', 'Pengerjaan (Hari)']];
      st.order.forEach(function (k) { var kv = +kem[k] || 0; rows.push([nmOf(k), fmt(st.grp[k]), (st.grp[k] / (st.ha || 1) * 100).toFixed(1).replace('.', ',') + '%', kv ? fmt(kv) : '', kv ? Math.ceil(st.grp[k] / kv - 1e-9) : '']); });
      rows.push(['Grand Total', fmt(st.ha), '100%', '', '']);
      y = table(ctx, 40, y, [{ w: 280 }, { w: 210, al: 'r' }, { w: 150, al: 'r' }, { w: 270, al: 'r' }, { w: 250, al: 'r' }], rows, { totalLast: true }) + 36;
      var tv = ov.tv != null && ov.tv !== '' ? +ov.tv : st.tv, th = ov.th != null && ov.th !== '' ? +ov.th : st.th, pr = [['Purpose', '', 'Unit', 'Total']], mk = st.mek;
      if (sec.tenaga) { pr.push(['Manual spraying', 'Tenaga vendor', 'Orang', tv]); pr.push(['', 'Tenaga harian', 'Orang', th]); }
      mk.forEach(function (m, i) { pr.push([i ? '' : 'Mekanis', m[0], 'Unit', m[1]]); });
      if (pr.length > 1) {
        var y0 = y, yE = table(ctx, 40, y, [{ w: 300 }, { w: 340 }, { w: 240 }, { w: 280, al: 'r' }], pr);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var sp = sec.tenaga ? [[1, 2], [3, pr.length - 1]] : [[1, pr.length - 1]];
        sp.forEach(function (g) { if (g[1] < g[0]) return; var ya = y0 + g[0] * 48, yb = y0 + (g[1] + 1) * 48; ctx.fillStyle = '#fff'; ctx.fillRect(41, ya + 1, 298, yb - ya - 2); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(40, ya, 300, yb - ya); ctx.fillStyle = '#111827'; ctx.font = '26px sans-serif'; ctx.fillText(pr[g[0]][0], 190, (ya + yb) / 2); });
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; y = yE + 50;
      } else y += 20;
    });
    return cv;
  }
  // urutan daftar: bulan terdekat, lalu A/B/C (rencana) atau tanggal (dikerjakan), lalu no blok
  function listCmp(a, b) {
    var x = a[1], y = b[1], mx = x.w.tgl.slice(0, 7), my = y.w.tgl.slice(0, 7);
    if (mx !== my) return mx < my ? -1 : 1;
    if (!!x.rcn !== !!y.rcn) return x.rcn ? 1 : -1;
    var kx = x.rcn ? D.abc(x.w.tgl) : x.w.tgl, ky = y.rcn ? D.abc(y.w.tgl) : y.w.tgl;
    if (kx !== ky) return kx < ky ? -1 : 1;
    return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  }
  // daftar blok per kategori (pengganti no blok di peta), 4 kolom, bersambung antar lembar
  function listPages(sec, st, sub) {
    var S = sz(), W = S[0], H = S[1], cols = W > H ? 6 : 4, cw = (W - 80) / cols, rh = 36, pages = [], ctx, y;
    var byK = {}; Object.keys(sec.items).forEach(function (n) { var x = sec.items[n]; (byK[x.key] = byK[x.key] || []).push([n, x]); });
    function np(cont) { var cv = newPage(W, H); ctx = cv.getContext('2d'); y = head(ctx, W, 'Daftar blok - ' + sec.title, sub, false) + 14; pages.push(cv); }
    np();
    st.order.forEach(function (k) {
      var L = byK[k].sort(listCmp), i = 0, first = true;
      while (i < L.length) {
        if (y + 60 + rh > H - 60) np();
        ctx.fillStyle = colOf(k); ctx.fillRect(40, y, 40, 30); ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.strokeRect(40, y, 40, 30); ctx.fillStyle = '#111827'; ctx.font = 'bold 28px sans-serif'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(nmOf(k) + '  -  ' + fmt(st.grp[k]) + ' ha  -  ' + L.length + ' blok' + (first ? '' : '  (lanjutan)'), 92, y + 26); y += 72; first = false;
        while (i < L.length && y + rh <= H - 60) {
          for (var c = 0; c < cols && i < L.length; c++, i++) {
            var it = L[i], x = it[1], t = D.nb(it[0]) + '   ' + (x.rcn ? x.w.tgl.slice(5, 7) + '-' + D.abc(x.w.tgl) : dmy(x.w.tgl).slice(0, 5));
            ctx.fillStyle = (Math.floor((y - 100) / rh) % 2) ? '#F9FAFB' : '#fff'; ctx.fillRect(40 + c * cw, y - 26, cw, rh); ctx.fillStyle = '#111827'; ctx.font = '23px sans-serif'; ctx.fillText(t, 48 + c * cw, y);
          }
          y += rh;
        }
        y += 18;
      }
    });
    (sec.ek ? sec.ek.keys : []).forEach(function (k) {
      var L = Object.keys(sec.ek.byK[k]).map(function (n) { return [n, { w: sec.ek.byK[k][n], rcn: sec.ek.byK[k][n].jenis === 'rcn' }]; }).sort(listCmp), i = 0, first = true;
      while (i < L.length) {
        if (y + 60 + rh > H - 60) np();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.strokeText('e', 60, y + 15); ctx.fillStyle = D.ekCol(k); ctx.fillText('e', 60, y + 15); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#111827'; ctx.font = 'bold 28px sans-serif'; ctx.fillText(D.ekName(k) + '  -  ' + fmt(sec.ek.ha[k]) + ' ha  -  ' + L.length + ' blok' + (first ? '' : '  (lanjutan)'), 92, y + 26); y += 72; first = false;
        while (i < L.length && y + rh <= H - 60) {
          for (var c = 0; c < cols && i < L.length; c++, i++) {
            var it = L[i], x = it[1], t = D.nb(it[0]) + '   ' + (x.rcn ? x.w.tgl.slice(5, 7) + '-' + D.abc(x.w.tgl) : dmy(x.w.tgl).slice(0, 5));
            ctx.fillStyle = (Math.floor((y - 100) / rh) % 2) ? '#F9FAFB' : '#fff'; ctx.fillRect(40 + c * cw, y - 26, cw, rh); ctx.fillStyle = '#111827'; ctx.font = '23px sans-serif'; ctx.fillText(t, 48 + c * cw, y);
          }
          y += rh;
        }
        y += 18;
      }
    });
    return pages;
  }
  function build() {
    var data = compute(), secs = sections(data), G = HP.kolase.util.geo(), sub = 'Pengendalian Gulma  ·  ' + dmy(C.from) + ' s/d ' + dmy(C.to), sts = secs.map(stats), pages = [], tot = 0;
    sts.forEach(function (s) { tot += s.n; }); if (!tot) return { pages: [], n: 0 };
    var gs = sections(data, true); if (gs.length) pages.push(mapPage(G, gs[0], sub));
    pages.push(sumPage(secs, sts, sub));
    secs.forEach(function (sec, i) { if (sts[i].n) listPages(sec, sts[i], sub).forEach(function (c) { pages.push(c); }); });
    var S = sz(); pages.forEach(function (cv, i) { foot(cv.getContext('2d'), S[0], S[1], i + 1, pages.length); });
    return { pages: pages, n: tot };
  }

  // ---------- kirim ----------
  function dshort() { var d = new Date(); return p2(d.getDate()) + p2(d.getMonth() + 1) + p2(d.getFullYear() % 100); }
  function clean(t) { return String(t || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim(); }
  function autoFn() { return C.krj && C.rcn ? 'Rencana dan hasil' : C.krj ? 'Hasil kerja' : 'Rencana kerja'; }
  function fname() { return 'hzplant ' + (clean(C.fn) || autoFn()) + ' ' + dshort(); }
  function send(kind) {
    if (!C.krj && !C.rcn) { HP.toast('Centang Rencana atau Hasil kerja'); return; }
    if (!C.st.some(Boolean)) { HP.toast('Centang minimal 1 tahap'); return; }
    HP.toast('Menyiapkan cetakan…', 1500);
    lsSet('hz.kem', C.kem); saveKop();
    setTimeout(function () {
      var o = build(), all = o.pages; if (!o.n) { HP.toast('Tidak ada pekerjaan pada pilihan ini'); return; }
      var U = HP.kolase.util, base = fname(), S = sz(), p;
      if (kind === 'png') p = Promise.all(all.map(function (cv) { return U.blobOf(cv, 'image/png'); })).then(function (bs) { return bs.map(function (b, n) { return { name: base + (all.length > 1 ? ' ' + (n + 1) : '') + '.png', blob: b, mime: 'image/png' }; }); });
      else p = U.jspdf().then(function (J) {
        var q = pap(), d = new J({ unit: 'mm', format: [q[1], q[2]], orientation: C.ori === 'l' ? 'landscape' : 'portrait' }), w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight();
        all.forEach(function (cv, n) { if (n) d.addPage(); d.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h); });
        return [{ name: base + '.pdf', blob: d.output('blob'), mime: 'application/pdf' }];
      });
      p.then(function (fs) { return U.deliver(fs, 'Cetak peta'); }).then(function () { D.logAdd('Cetak peta', base + ' · ' + o.n + ' blok', []); }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; HP.toast('Gagal mencetak: ' + (e && e.message || e), 3000); });
    }, 50);
  }

  // ---------- dialog ----------
  function saveKop() { lsSet('hz.kop', { judul: C.judul || '', div: C.div || '', pw: C.pw || '', fs: C.fs || 12 }); }
  function kopFields() {
    return '<label>Judul cetakan<input data-t="judul" value="' + esc(C.judul) + '" placeholder="otomatis bila kosong" autocomplete="off"></label><label>Nama divisi / kebun<input data-t="div" value="' + esc(C.div) + '" placeholder="mis. Divisi 2" autocomplete="off"></label>';
  }
  function cb(f, label, on, extra) { return '<label class="ck"><input type="checkbox" data-c="' + f + '"' + (on ? ' checked' : '') + '> <span>' + label + '</span></label>'; }
  function view() {
    var data = compute(), secs = sections(data), sts = secs.map(stats), n = 0, ha = 0; sts.forEach(function (s) { n += s.n; ha += s.ha; });
    var h = '<div class="ph">' + HP.ttl('b', 'Cetak peta', 'CTK', 'Peta › Cetak').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb">';
    h += '<div class="gh">Isi cetakan</div><div class="cks">' + cb('rcn', 'Rencana kerja', C.rcn) + cb('krj', 'Hasil kerja', C.krj) + '</div>';
    h += '<div class="gh">Tahap</div><div class="cks">' + NM.map(function (x, i) { return '<label class="ck"><input type="checkbox" data-st="' + i + '"' + (C.st[i] ? ' checked' : '') + '> <span><i class="kd" style="background:' + D.set.stage[STG[i]] + '"></i>' + x + '</span></label>'; }).join('') + '</div>';
    h += '<div class="gh">Periode</div><div class="g2"><label>Dari<input type="date" data-d="from" value="' + C.from + '"></label><label>Sampai<input type="date" data-d="to" value="' + C.to + '"></label></div>';
    h += '<div class="seg" style="margin-top:0.5rem"><button data-o="warna:tahap" class="' + (C.warna === 'tahap' ? 'on' : '') + '">Warna per tahap</button><button data-o="warna:grup" class="' + (C.warna === 'grup' ? 'on' : '') + '">Per kelompok</button></div>';
    h += '<label>Ukuran kertas<select data-t="paper">' + Object.keys(PAPER).map(function (k) { return '<option value="' + k + '"' + (C.paper === k ? ' selected' : '') + '>' + PAPER[k][0] + ' (' + PAPER[k][1] + ' x ' + PAPER[k][2] + ' mm)</option>'; }).join('') + '</select></label>';
    h += '<div class="seg" style="margin-top:0.5rem"><button data-o="ori:p" class="' + (C.ori === 'p' ? 'on' : '') + '">Potret</button><button data-o="ori:l" class="' + (C.ori === 'l' ? 'on' : '') + '">Lanskap</button></div>';
    h += '<div class="cks" style="margin-top:0.5rem">' + (C.warna === 'grup' ? cb('mekSendiri', 'Mekanis sebagai kelompok sendiri', C.mekSendiri) : '') + (HP.filt.active() ? cb('filter', 'Ikut filter peta yang aktif', C.filter) : '') + cb('fit', 'Peta pas ke blok yang tampil', C.fit) + '</div>';
    h += '<div class="gh">Kop dan nomor blok</div>' + kopFields() + '<label>Pengawas penanggung jawab<select data-t="pw"><option value="">(kosong)</option>' + (D.lists.pengawas || []).map(function (v) { return '<option' + (C.pw === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="cks" style="margin-top:0.5rem">' + cb('nomor', 'Tampilkan no blok di peta', C.nomor) + '</div>' + (C.nomor ? '<label>Ukuran angka no blok (px)<input type="number" inputmode="numeric" data-t="fs" min="5" max="30" value="' + esc(C.fs) + '"></label>' : '');
    h += '<div class="gh">Tabel keterangan dan nama file</div><button class="btn sec" data-lay="1">Atur letak peta dan tabel keterangan</button><label>Nama file (boleh diubah)<input data-t="fn" value="' + esc(C.fn) + '" placeholder="' + esc(autoFn()) + '" autocomplete="off"></label><div class="muted">hzplant ' + esc(clean(C.fn) || autoFn()) + ' ' + dshort() + '</div>';
    h += '<div class="muted"><b>' + n + ' blok · ' + fmt(ha) + ' ha</b> pada cetakan</div>';
    secs.forEach(function (sec, si) {
      var st = sts[si], ov = C.ov[sec.id] || {}; h += '<div class="gh">Ringkasan: ' + esc(sec.title) + '</div>';
      if (!st.order.length) { h += '<div class="muted">Tidak ada blok.</div>'; return; }
      h += '<div class="kmp">' + st.order.map(function (k) { return '<label>' + esc(nmOf(k)) + ' · ' + fmt(st.grp[k]) + ' ha<input type="number" inputmode="decimal" data-k="' + k + '" placeholder="Kemampuan ha/hari" value="' + esc(C.kem[k] || '') + '"></label>'; }).join('') + '</div>';
      if (sec.tenaga) h += '<div class="g2"><label>Tenaga vendor (orang)<input type="number" inputmode="numeric" data-tv="' + sec.id + '" placeholder="' + st.tv + '" value="' + esc(ov.tv != null ? ov.tv : '') + '"></label><label>Tenaga harian (orang)<input type="number" inputmode="numeric" data-th="' + sec.id + '" placeholder="' + st.th + '" value="' + esc(ov.th != null ? ov.th : '') + '"></label></div>';
    });
    h += '</div><div class="pf"><div class="g3f"><button class="btn sec" data-close="1">Batal</button><button class="btn sec" data-send="png">PNG</button><button class="btn" data-send="pdf">PDF</button></div></div>';
    return h;
  }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; }
  function close() { if (root) root.remove(); root = null; }
  function onChange(e) {
    var t = e.target, g = function (n) { return t.getAttribute(n); };
    if (g('data-c')) { C[g('data-c')] = t.checked; render(); return; }
    if (g('data-st') != null) { C.st[+g('data-st')] = t.checked; render(); return; }
    if (g('data-d')) { C[g('data-d')] = t.value || C[g('data-d')]; if (C.to < C.from) C.to = C.from; render(); return; }
    if (g('data-t')) { C[g('data-t')] = g('data-t') === 'fs' ? (+t.value || 12) : t.value; return; }
    if (g('data-k')) { C.kem[g('data-k')] = t.value; return; }
    if (g('data-tv')) { (C.ov[g('data-tv')] = C.ov[g('data-tv')] || {}).tv = t.value; return; }
    if (g('data-th')) { (C.ov[g('data-th')] = C.ov[g('data-th')] || {}).th = t.value; return; }
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var o = t.getAttribute('data-o'); if (o) { var a = o.split(':'); C[a[0]] = a[0] === 'gabung' ? a[1] === '1' : a[1]; render(); return; }
    if (t.getAttribute('data-lay')) { layEdit(); return; }
    if (t.getAttribute('data-send')) { send(t.getAttribute('data-send')); return; }
    if (t.getAttribute('data-close')) close();
  }

  // ---------- editor letak tabel keterangan ----------
  var eroot = null;
  function layEdit() {
    if (eroot) return;
    var secs = sections(compute(), true).filter(function (q) { return Object.keys(q.items).length; });
    if (!secs.length) { HP.toast('Belum ada blok pada pilihan ini', 2200); return; }
    HP.toast('Menyiapkan…', 1000);
    setTimeout(function () {
      var G = HP.kolase.util.geo(), sec = secs[0], base = mapPage(G, sec, '', { noLeg: true, base: true }), mpS = Object.assign({}, C.mp || {});
      function mapL(mp) { return mapPage(G, sec, '', { noLeg: true, mapOnly: true, mp: mp }); }
      var ml = mapL(mpS), I = ml._m, m = I.m, L = place(m, I.d, C.lay), R = Object.assign({}, I.R), R0 = Object.assign({}, I.R), SW = 0, SH = 0, KP = 1, drag = null, guides = [], bad = false, act = null;
      var W0 = m.W;
      eroot = document.createElement('div'); eroot.className = 'cfm cep'; eroot.setAttribute('data-bk', 'cetak'); document.body.appendChild(eroot);
      var ik = HP.ik.ik;
      eroot.innerHTML = '<div class="cpw"><div class="cps"><canvas></canvas></div><div class="cpk">' + ik('fold', 'Ciutkan / buka kolom', 'data-fold="1"') + ik('x', 'Batal', 'data-x="1"') + '<div class="ikm"><div class="ikt" hidden>' + ik('minus', 'Perkecil', 'data-z="0.88"') + ik('plus', 'Perbesar', 'data-z="1.14"') + ik('auto', 'Otomatis', 'data-auto="1"') + '</div></div>' + ik('ok', 'Simpan letak', 'data-ok="1"', 'go') + '</div></div>'; HP.ik.tips(eroot);
      var c = eroot.querySelector('canvas'), tb = eroot.querySelector('.ikt'), kc = eroot.querySelector('.cpk');
      function box(x, rx, ry, rw, rh) {   // penanda kotak aktif: garis putus-putus + 4 gagang (hanya di layar, tidak tercetak)
        x.save(); x.scale(KP, KP); x.strokeStyle = bad ? '#DC2626' : '#2563EB'; x.lineWidth = 3 / KP; x.setLineDash([10 / KP, 7 / KP]); x.strokeRect(rx, ry, rw, rh); x.setLineDash([]);
        var g = 16 / KP; x.fillStyle = '#fff'; x.lineWidth = 3 / KP; [[rx, ry], [rx + rw, ry], [rx, ry + rh], [rx + rw, ry + rh]].forEach(function (q) { x.fillRect(q[0] - g / 2, q[1] - g / 2, g, g); x.strokeRect(q[0] - g / 2, q[1] - g / 2, g, g); }); x.restore();
      }
      function paint() {
        var x = c.getContext('2d'), dpr = c.width / SW; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, SW, SH); x.drawImage(base, 0, 0, SW, SH);
        x.drawImage(ml, (R.x - R0.x) * KP, (R.y - R0.y) * KP, SW, SH);
        x.save(); x.scale(KP, KP); drawLeg(x, L.x, L.y, L.s, I.d, I.keys, I.hasR, I.grp); x.restore();
        if (act === 'leg') box(x, L.x, L.y, I.d.w * L.s, I.d.h * L.s); else if (act === 'map') box(x, R.x, R.y, R.w, R.h);
        x.strokeStyle = '#F28C00'; x.lineWidth = 1.5; x.setLineDash([5, 4]); guides.forEach(function (g) { x.beginPath(); if (g[0] === 'x') { x.moveTo(g[1] * KP, 0); x.lineTo(g[1] * KP, SH); } else { x.moveTo(0, g[1] * KP); x.lineTo(SW, g[1] * KP); } x.stroke(); }); x.setLineDash([]);
        tb.hidden = !act;
      }
      function layout() {
        if (!eroot) return; var st = eroot.querySelector('.cps'), r = st.getBoundingClientRect(), ar = m.W / m.H, w = r.width - 16, h = w / ar; if (h > r.height - 16) { h = r.height - 16; w = h * ar; }
        SW = Math.floor(w); SH = Math.floor(h); KP = SW / m.W; var dpr = window.devicePixelRatio || 1; c.style.width = SW + 'px'; c.style.height = SH + 'px'; c.width = SW * dpr; c.height = SH * dpr; paint();
      }
      function ptr(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / KP, (e.clientY - r.top) / KP]; }
      function inR(p, x, y, w, h) { return p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h; }
      c.addEventListener('pointerdown', function (e) {
        var p = ptr(e);
        if (inR(p, L.x, L.y, I.d.w * L.s, I.d.h * L.s)) { act = 'leg'; drag = { dx: p[0] - L.x, dy: p[1] - L.y }; }
        else if (inR(p, R.x, R.y, R.w, R.h)) { act = 'map'; drag = { dx: p[0] - R.x, dy: p[1] - R.y }; }
        else { act = null; drag = null; }
        if (drag) { c.setPointerCapture(e.pointerId); kc.classList.add('dim'); } paint();
      });
      c.addEventListener('pointermove', function (e) {
        if (!drag) return; var p = ptr(e), th = 14 / KP, mg = 14, g = [], i, w, h, x, y, tx, ty;
        if (act === 'leg') {
          w = I.d.w * L.s; h = I.d.h * L.s; x = p[0] - drag.dx; y = p[1] - drag.dy;
          tx = [[m.M + mg, m.M + mg], [m.M + m.aw - w - mg, m.M + m.aw - mg], [m.M + (m.aw - w) / 2, m.M + m.aw / 2]]; ty = [[m.top + mg, m.top + mg], [m.top + m.ah - h - mg, m.top + m.ah - mg], [m.top + (m.ah - h) / 2, m.top + m.ah / 2]];
          for (i = 0; i < 3; i++) if (Math.abs(x - tx[i][0]) < th) { x = tx[i][0]; g.push(['x', tx[i][1]]); break; }
          for (i = 0; i < 3; i++) if (Math.abs(y - ty[i][0]) < th) { y = ty[i][0]; g.push(['y', ty[i][1]]); break; }
          x = Math.max(m.M, Math.min(m.M + m.aw - w, x)); y = Math.max(m.top, Math.min(m.top + m.ah - h, y));
          if (free(m, x, y, w, h)) { L.x = x; L.y = y; bad = false; guides = g; } else { bad = true; guides = []; }
        } else {
          w = R.w; h = R.h; x = p[0] - drag.dx; y = p[1] - drag.dy;
          tx = [[m.M, m.M], [m.M + m.aw - w, m.M + m.aw], [m.M + (m.aw - w) / 2, m.M + m.aw / 2]]; ty = [[m.top, m.top], [m.top + m.ah - h, m.top + m.ah], [m.top + (m.ah - h) / 2, m.top + m.ah / 2]];
          for (i = 0; i < 3; i++) if (Math.abs(x - tx[i][0]) < th) { x = tx[i][0]; g.push(['x', tx[i][1]]); break; }
          for (i = 0; i < 3; i++) if (Math.abs(y - ty[i][0]) < th) { y = ty[i][0]; g.push(['y', ty[i][1]]); break; }
          R.x = Math.max(m.M, Math.min(m.M + m.aw - w, x)); R.y = Math.max(m.top, Math.min(m.top + m.ah - h, y)); bad = false; guides = g;   // tidak melewati batas kertas
        }
        paint();
      });
      function up() { drag = null; kc.classList.remove('dim'); bad = false; guides = []; paint(); }
      c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      function mapZoom(z2) {
        var rt = R.x + R.w, bt = R.y + R.h; mpS = { z: z2, fx: (R.x - m.M) / m.aw, fy: (R.y - m.top) / m.ah };
        ml = mapL(mpS); I = ml._m; m = I.m; R0 = Object.assign({}, I.R); R = { x: Math.max(m.M, Math.min(m.M + m.aw - I.R.w, rt - I.R.w)), y: Math.max(m.top, Math.min(m.top + m.ah - I.R.h, bt - I.R.h)), w: I.R.w, h: I.R.h, z: I.R.z, zmax: I.R.zmax };
        if (!free(m, L.x, L.y, I.d.w * L.s, I.d.h * L.s)) L = place(m, I.d, null);
      }
      eroot.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button'); if (!b) return;
        if (b.getAttribute('data-z')) {
          var f = +b.getAttribute('data-z');
          if (act === 'map') { var z2 = Math.max(0.3, Math.min(R.zmax, R.z * (f > 1 ? 1 / 0.88 : 0.88))); if (z2 === R.z) { HP.toast(f > 1 ? 'Sudah sebesar kertas' : 'Sudah terkecil', 1200); return; } mapZoom(z2); paint(); return; }
          var s2 = Math.max(0.3, Math.min(3, L.s * f));
          if (!free(m, L.x, L.y, I.d.w * s2, I.d.h * s2)) { HP.toast('Tidak ada ruang kosong untuk ukuran itu', 1500); return; } L.s = s2; paint(); return;
        }
        if (b.getAttribute('data-auto')) { if (act === 'map') { mpS = {}; ml = mapL(mpS); I = ml._m; m = I.m; R0 = Object.assign({}, I.R); R = Object.assign({}, I.R); if (!free(m, L.x, L.y, I.d.w * L.s, I.d.h * L.s)) L = place(m, I.d, null); } else L = place(m, I.d, null); paint(); return; }
        if (b.hasAttribute('data-fold')) { kc.classList.toggle('min'); setTimeout(layout, 30); return; }
        if (b.getAttribute('data-x')) { edClose(); return; }
        if (b.getAttribute('data-ok')) { C.mp = { z: R.z, fx: (R.x - m.M) / m.aw, fy: (R.y - m.top) / m.ah }; lsSet('hz.peta2', C.mp); C.lay = { fx: (L.x - m.M) / m.aw, fy: (L.y - m.top) / m.ah, s: L.s }; lsSet('hz.tata2', C.lay); edClose(); HP.toast('Letak peta dan tabel disimpan', 1500); }
      });
      eroot._rs = layout; window.addEventListener('resize', layout); setTimeout(layout, 30);
    }, 40);
  }
  function edClose() { if (eroot) { window.removeEventListener('resize', eroot._rs); eroot.remove(); } eroot = null; }
  var kroot = null;
  function kopClose() { if (kroot) kroot.remove(); kroot = null; }
  function kopOpen() {
    kopClose(); var KP = lsGet('hz.kop', {}); C = C || {}; var sv = C; C = { judul: KP.judul || '', div: KP.div || '', fs: KP.fs || 12 };
    kroot = document.createElement('div'); kroot.className = 'cfm bpf inp cet'; kroot.setAttribute('data-bk', 'cetak'); document.body.appendChild(kroot);
    kroot.innerHTML = '<div><div class="ph">' + HP.ttl('b', 'Kop cetakan', 'KOP', 'Drawer › Kop cetakan').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb">' + kopFields() + '<label>Ukuran angka no blok (px)<input type="number" inputmode="numeric" data-t="fs" min="5" max="30" value="' + esc(C.fs) + '"></label><div class="muted">Tampil di bagian atas setiap cetakan peta. Bisa diubah sementara di dialog Cetak.</div></div><div class="pf"><div class="g2"><button class="btn sec" data-kc="1">Batal</button><button class="btn" data-ks="1">Simpan</button></div></div></div>';
    kroot.addEventListener('change', function (e) { var t = e.target, k = t.getAttribute('data-t'); if (k) C[k] = k === 'fs' ? (+t.value || 12) : t.value; });
    kroot.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (!b) { if (e.target === kroot) { C = sv; kopClose(); } return; } if (b.getAttribute('data-kc')) { C = sv; kopClose(); } if (b.getAttribute('data-ks')) { var a = document.activeElement; if (a && a.blur) a.blur(); saveKop(); C = sv; kopClose(); HP.toast('Kop cetakan disimpan'); } });
  }
  HP.cetak = {
    kop: kopOpen,
    open: function () {
      if (root) close(); var KP = lsGet('hz.kop', {}), n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), 1), z = new Date(n.getFullYear(), n.getMonth() + 1, 0);
      C = { rcn: true, krj: true, st: [true, true, true, true, true], from: ymd(a), to: ymd(z), gabung: false, warna: 'tahap', mekSendiri: true, filter: true, fit: false, ori: 'p', paper: 'a4', mp: lsGet('hz.peta2', null), nomor: false, judul: KP.judul || '', div: KP.div || '', pw: KP.pw || '', fs: KP.fs || 12, kem: lsGet('hz.kem', {}), ov: {}, fn: '', lay: lsGet('hz.tata2', null) };
      root = document.createElement('div'); root.className = 'cfm bpf inp cet'; root.setAttribute('data-bk', 'cetak'); document.body.appendChild(root);
      root.addEventListener('click', onClick); root.addEventListener('change', onChange); render();
    },
    isOpen: function () { return !!root || !!kroot || !!eroot; }, close: function () { if (eroot) { edClose(); return; } if (kroot) { kopClose(); return; } close(); }, build: function (c) { C = c; return build(); }
  };
})();
