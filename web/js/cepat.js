/* HZ Plant - cetak cepat dari panel Filter peta: PDF VEKTOR.
   PDF asli (HP.pdfsrc) dibuka dengan pdf-lib, lapisan yang dibuang saat impor tetap disembunyikan, halaman dipotong ke area kebun,
   lalu poligon blok yang cocok filter (warna + arsir + huruf), Legenda dan Judul digambar di atasnya sebagai vektor.
   Legenda/Judul diatur di layar "Atur tata letak": geser halus dengan magnet ke tepi/tengah, tidak boleh menutupi poligon berwarna. */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, X = null, T = null;
  var STG = ['pre', 'spot', 'p1', 'p2', 'p3'], R = 6378137;
  var PAPER = { A4: [595, 842], F4: [609, 935], A3: [842, 1191], A2: [1191, 1684], A1: [1684, 2384], A0: [2384, 3370] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  var IC = {
    x: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M5 12l5 5L20 7"/>', fold: '<path d="M9 6l6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    auto: '<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/>', paper: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6"/>', file: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 13h7M9 17h5"/>',
    jdl: '<path d="M5 6h14M12 6v13"/>', div: '<path d="M12 21s-6-5.5-6-10a6 6 0 0 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>', leg: '<rect x="4" y="5" width="4" height="4"/><rect x="4" y="14" width="4" height="4"/><path d="M11 7h9M11 16h9"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', lbl: '<path d="M4 7h9M4 12h6M4 17h5"/><path d="M12 19l1-3.5 6-6 2.5 2.5-6 6z"/>'
  };
  function ik(n, title, att, cls) { return '<button class="ik ' + (cls || '') + '" ' + (att || '') + ' title="' + title + '" aria-label="' + title + '"><svg viewBox="0 0 24 24">' + IC[n] + '</svg></button>'; }
  function tips(r) {   // tap lama pada ikon menampilkan namanya
    var tm = null; r.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('.ik'); if (!b) return; clearTimeout(tm); tm = setTimeout(function () { HP.toast(b.getAttribute('title') || '', 1200); }, 500); });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(function (n) { r.addEventListener(n, function () { clearTimeout(tm); }); });
  }
  HP.ik = { ik: ik, tips: tips, IC: IC };
  function p2(n) { return ('0' + n).slice(-2); }
  function loadLib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'vendor/pdf-lib.min.js'; s.onload = function () { res(window.PDFLib); }; s.onerror = function () { rej(new Error('pustaka PDF belum terpasang')); }; document.head.appendChild(s); });
  }
  function merc(q) { return [R * q[1] * Math.PI / 180, R * Math.log(Math.tan(Math.PI / 4 + q[0] * Math.PI / 360))]; }
  function hexRgb(h) { h = String(h || '#111827'); if (h.charAt(0) !== '#') return [0.07, 0.09, 0.15]; if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }
  function fmt(n) { return D.fmt(n); }

  // ---------- siapkan: koordinat halaman PDF, blok tercat, legenda, judul ----------
  function prepare() {
    var meta = HP.pdf.info();
    return HP.pdfsrc.get().then(function (file) {
      if (!file) throw new Error('PDF asli belum tersimpan: pasang ulang peta PDF sekali');
      return HP.pdf.geoBox(file);
    }).then(function (g) {
      var a = meta.aff, bb = g.bbox, pw = bb[2] - bb[0], s = meta.W / pw, det = a.A * a.E - a.B * a.D;
      function toPage(q) { var m = merc(q), dx = m[0] - a.C, dy = m[1] - a.F, u = (a.E * dx - a.B * dy) / det, v = (-a.D * dx + a.A * dy) / det; return [bb[0] + u / s, bb[3] - v / s]; }
      var use = HP.filt.active(), items = [], all = [], X0 = 1e12, X1 = -1e12, Y0 = 1e12, Y1 = -1e12;
      HP.blocks().forEach(function (b) {
        var P = b.pts.map(toPage), x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12;
        P.forEach(function (q) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; });
        if (x0 < X0) X0 = x0; if (x1 > X1) X1 = x1; if (y0 < Y0) Y0 = y0; if (y1 > Y1) Y1 = y1;
        var st = HP.warna.get(b), it = { b: b, P: P, bb: [x0, y0, x1, y1], st: st }, okF = !use || HP.filt.pass(b, st);
        it.ek = okF ? (HP.filt.ekOn && HP.filt.ekOn() ? HP.filt.ekFor(b.name) : D.ekOn(b.name)) : [];
        all.push(it);
        if (st && (st.fill || st.hatch) && okF) items.push(it);
        else if (it.ek.length) { it.st = { fill: null, alpha: 0, hatch: 0, letter: '', bcol: '#111827' }; it.ekOnly = true; items.push(it); }
      });
      if (!items.length) throw new Error('Tidak ada blok yang cocok dengan filter');
      var mx = (X1 - X0) * 0.08 + 4, my = (Y1 - Y0) * 0.08 + 4;
      var crop = [Math.max(bb[0], X0 - mx), Math.max(bb[1], Y0 - my), Math.min(bb[2], X1 + mx), Math.min(bb[3], Y1 + my)];
      // legenda: luas per tahap dari blok yang tampil
      var sum = {}, order = [], hatch = false, tot = 0, nb = 0, stc = D.set.stage;
      var ekm = {}, eko = [];
      items.forEach(function (it) {
        (it.ek || []).forEach(function (k) { if (!(k in ekm)) { ekm[k] = 0; eko.push(k); } ekm[k] += +it.b.ha || 0; });
        if (it.ekOnly) return;
        var o = it.st, key = null; if (o.fill) STG.forEach(function (k) { if (stc[k] === o.fill) key = k; }); if (o.hatch) hatch = true;
        var ha = +it.b.ha || 0; tot += ha; nb++;
        if (key) { if (!(key in sum)) { sum[key] = 0; order.push(key); } sum[key] += ha; }
      });
      order.sort(function (p, q) { return STG.indexOf(p) - STG.indexOf(q); });
      var kp = lsGet('hz.kop', {}), ln = [];
      ln.push({ t: kp.judul || 'PETA PEKERJAAN PENGENDALIAN GULMA', sz: 1.7, b: 1 }); if (kp.div) ln.push({ t: kp.div, sz: 1.15, b: 1 }); ln.push({ t: 'Periode: ' + HP.filt.period(), sz: 1, b: 0 });
      return { meta: meta, file: file, buf: g.buf, bbox: bb, items: items, all: all, crop: crop, W: crop[2] - crop[0], H: crop[3] - crop[1], sum: sum, order: order, ek: ekm, eko: eko, hatch: hatch, tot: tot, nb: nb, jl: ln };
    });
  }
  function legRows() { return X.order.map(function (k) { return { key: k, col: D.set.stage[k], t: (T.lbl[k] || D.katName(k)) + '   ' + fmt(X.sum[k]) + ' ha' }; }).concat((X.eko || []).map(function (k) { return { key: 'e:' + k, col: D.ekCol(k), ek: 1, t: (T.lbl['e:' + k] || D.ekName(k)) + '   ' + fmt(X.ek[k]) + ' ha' }; })); }
  function hatchTxt() { return T.lbl.hatch || 'Arsir = rencana (A/B/C), U = ulang'; }
  function jlines(kind) {
    var kp = T.kop, ln = [];
    if (kind === 'jdl') ln.push({ t: kp.judul || 'PETA PEKERJAAN PENGENDALIAN GULMA', sz: 1.7, b: 1 });
    else { if (kp.div) ln.push({ t: kp.div, sz: 1.15, b: 1 }); ln.push({ t: 'Periode: ' + HP.filt.period(), sz: 1, b: 0 }); }
    return ln;
  }
  // ukuran kotak (pt kertas) pada skala 1
  function dims(kind) {
    var f = X.fonts, fs = 0.0135 * P.w, pad = fs * 0.5, w, h;
    if (kind === 'leg') {
      var rows = legRows(), mw = 0, rh = fs * 1.6, n = rows.length + 1 + (X.hatch ? 1 : 0), sw = fs * 1.4, gap = fs * 0.6;
      rows.forEach(function (r) { mw = Math.max(mw, f.r.widthOfTextAtSize(r.t, fs) + sw + gap); });
      if (X.hatch) mw = Math.max(mw, f.r.widthOfTextAtSize(hatchTxt(), fs) + sw + gap);
      mw = Math.max(mw, f.b.widthOfTextAtSize('Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', fs));
      w = mw + pad * 2; h = rh * n + pad * 2;
    } else {
      var mw2 = 0, hh = 0; jlines(kind).forEach(function (l) { mw2 = Math.max(mw2, (l.b ? f.b : f.r).widthOfTextAtSize(l.t, fs * l.sz)); hh += fs * l.sz * 1.35; });
      w = mw2 + pad * 2; h = hh + pad * 2;
    }
    return { w: w, h: h, fs: fs, pad: pad };
  }
  function size(kind) { var d = dims(kind), s = T[kind].s; return { w: d.w * s, h: d.h * s }; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  // ---------- kertas dan peta di kertas ----------
  function paperDims() { var cw = X.W, ch = X.H; if (T.paper === 'bebas') return { w: cw, h: ch }; var pp = PAPER[T.paper]; return ch >= cw ? { w: pp[0], h: pp[1] } : { w: pp[1], h: pp[0] }; }
  function mapK() {
    if (T.paper === 'bebas') return { k0: 1, zmin: 1, zmax: 1 };
    var k0 = Math.min(P.w * 0.82 / X.W, P.h * 0.82 / X.H);
    return { k0: k0, zmin: 0.3, zmax: Math.min(P.w / (X.W * k0), P.h / (X.H * k0)) };
  }
  function mapRect() {
    var m = mapK(), z = clamp(T.map.z || 1, m.zmin, m.zmax), kk = m.k0 * z, w = X.W * kk, h = X.H * kk, x = 0, y = 0;
    if (T.paper !== 'bebas') { x = T.map.fx == null ? P.w - w : T.map.fx * P.w; y = T.map.fy == null ? P.h - h : T.map.fy * P.h; x = clamp(x, 0, P.w - w); y = clamp(y, 0, P.h - h); }
    return { x: x, y: y, w: w, h: h, kk: kk };
  }
  function rectOf(k) { if (k === 'map') { var r = mapRect(); return { x: r.x, y: r.y, w: r.w, h: r.h }; } var b = T[k], sz = size(k); return { x: b.px, y: b.py, w: sz.w, h: sz.h }; }

  // ---------- gambar kotak teks pada kanvas pratinjau (px) ----------
  function ht(ctx, t, x, y, fs) { ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.3; ctx.strokeStyle = '#fff'; ctx.strokeText(t, x, y); ctx.fillText(t, x, y); }
  function drawBoxCv(ctx, kind, x, y, k) {
    var d = dims(kind), s = T[kind].s * k, fs = d.fs * s, pad = d.pad * s;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#111827';
    if (kind === 'leg') {
      var yy = y + pad, rh = fs * 1.6, sw = fs * 1.4, rows = legRows();
      ctx.font = fs + 'px sans-serif';
      rows.forEach(function (r) {
        if (r.ek) { ctx.font = 'bold ' + (fs * 1.3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = r.col; ht(ctx, 'e', x + pad + sw / 2, yy + rh / 2, fs * 1.3); ctx.textAlign = 'left'; ctx.font = fs + 'px sans-serif'; }
        else { ctx.fillStyle = r.col; ctx.fillRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.strokeStyle = '#6B7280'; ctx.lineWidth = 1; ctx.strokeRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); }
        ctx.fillStyle = '#111827'; ht(ctx, r.t, x + pad + sw + fs * 0.6, yy + rh / 2, fs); yy += rh;
      });
      if (X.hatch) { ctx.fillStyle = '#fff'; ctx.fillRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.save(); ctx.beginPath(); ctx.rect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.clip(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 1; for (var i = -sw; i < sw * 2; i += fs * 0.35) { ctx.beginPath(); ctx.moveTo(x + pad + i, yy + rh * 0.8); ctx.lineTo(x + pad + i + sw, yy + rh * 0.2); ctx.stroke(); } ctx.restore(); ctx.strokeStyle = '#6B7280'; ctx.strokeRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.fillStyle = '#111827'; ht(ctx, hatchTxt(), x + pad + sw + fs * 0.6, yy + rh / 2, fs); yy += rh; }
      ctx.font = 'bold ' + fs + 'px sans-serif'; ht(ctx, 'Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', x + pad, yy + rh / 2, fs);
    } else {
      var y2 = y + pad; jlines(kind).forEach(function (l) { var h = fs * l.sz * 1.35; ctx.font = (l.b ? 'bold ' : '') + (fs * l.sz) + 'px sans-serif'; ctx.fillStyle = '#111827'; ht(ctx, l.t, x + pad, y2 + h / 2, fs * l.sz); y2 += h; });
    }
  }

  // ---------- pratinjau + tata letak ----------
  var SW = 0, SH = 0, KP = 1, base = null, baseKM = 0, G = null, GW = 0, GH = 0, P = { w: 1, h: 1 };
  function KM() { return mapRect().kk * KP; }
  function pt(q) { return [(q[0] - X.crop[0]) * baseKM, (X.crop[3] - q[1]) * baseKM]; }
  function polyPath(ctx, it) { ctx.beginPath(); it.P.forEach(function (q, i) { var p = pt(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function buildBase() {
    baseKM = KM(); GW = Math.max(1, Math.ceil(X.W * baseKM)); GH = Math.max(1, Math.ceil(X.H * baseKM));
    base = document.createElement('canvas'); base.width = GW; base.height = GH; var c = base.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, GW, GH); c.lineJoin = 'round';
    X.all.forEach(function (it) { if (it.bb[2] < X.crop[0] || it.bb[0] > X.crop[2]) return; polyPath(c, it); c.lineWidth = 0.7; c.strokeStyle = '#C4C8CF'; c.stroke(); });
    X.items.forEach(function (it) { var o = it.st; polyPath(c, it); if (o.fill) { c.globalAlpha = Math.max(0.35, o.alpha || 0.5); c.fillStyle = o.fill; c.fill(); c.globalAlpha = 1; } else { c.fillStyle = 'rgba(0,0,0,.08)'; c.fill(); } c.lineWidth = 1.4; c.strokeStyle = o.bcol || '#111827'; c.stroke(); });
    var mk = document.createElement('canvas'); mk.width = GW; mk.height = GH; var m = mk.getContext('2d'); m.fillStyle = '#000';
    X.all.forEach(function (it) { if (it.bb[2] < X.crop[0] || it.bb[0] > X.crop[2] || it.bb[3] < X.crop[1] || it.bb[1] > X.crop[3]) return; polyPath(m, it); m.fill(); m.lineWidth = 2; m.strokeStyle = '#000'; m.stroke(); });
    G = m.getImageData(0, 0, GW, GH).data;
  }
  function overlaps(x, y, w, h) {   // pt kertas; hanya untuk memilih letak awal
    if (!G) return false; var r = mapRect(), f = baseKM / r.kk;
    var x0 = Math.max(0, Math.floor((x - r.x) * f)), y0 = Math.max(0, Math.floor((y - r.y) * f)), x1 = Math.min(GW, Math.ceil((x + w - r.x) * f)), y1 = Math.min(GH, Math.ceil((y + h - r.y) * f)), i, j;
    for (j = y0; j < y1; j += 2) for (i = x0; i < x1; i += 2) if (G[(j * GW + i) * 4 + 3] > 20) return true;
    return false;
  }
  function hitOther(x, y, w, h, self) { return ['jdl', 'div', 'leg'].some(function (k) { if (k === self || !T[k].on || T[k].px == null) return false; var o = T[k], so = size(k); return !(x + w < o.px || o.px + so.w < x || y + h < o.py || o.py + so.h < y); }); }
  function autoPlace(kind) {
    var b = T[kind], m = P.w * 0.015, sz = size(kind), sy = m, ord = ['jdl', 'div', 'leg'], i;
    for (i = 0; i < 3 && ord[i] !== kind; i++) if (T[ord[i]].on) sy += size(ord[i]).h + m * 0.4;
    var cs = [[m, sy], [P.w - sz.w - m, sy], [m, P.h - sz.h - m], [P.w - sz.w - m, P.h - sz.h - m]];
    for (i = 0; i < 4; i++) { var c = cs[i]; if (c[0] >= 0 && c[1] >= 0 && c[0] + sz.w <= P.w && c[1] + sz.h <= P.h && !overlaps(c[0], c[1], sz.w, sz.h) && !hitOther(c[0], c[1], sz.w, sz.h, kind)) { b.px = c[0]; b.py = c[1]; return; } }
    b.px = clamp(m, 0, Math.max(0, P.w - sz.w)); b.py = clamp(sy, 0, Math.max(0, P.h - sz.h));
  }
  var drag = null;
  function corners(r) { return { tl: [r.x, r.y], tr: [r.x + r.w, r.y], bl: [r.x, r.y + r.h], br: [r.x + r.w, r.y + r.h] }; }
  function paint() {
    var cv = root.querySelector('canvas'), c = cv.getContext('2d'), dpr = cv.width / SW; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, SW, SH); c.fillStyle = '#fff'; c.fillRect(0, 0, SW, SH);
    var r = mapRect(); c.drawImage(base, r.x * KP, r.y * KP, r.w * KP, r.h * KP); c.strokeStyle = '#C4C8CF'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, SW - 1, SH - 1);
    ['jdl', 'div', 'leg'].forEach(function (k) { var b = T[k]; if (b.on) drawBoxCv(c, k, b.px * KP, b.py * KP, KP); });
    var sel = T.sel; if (sel && (sel === 'map' || T[sel].on)) {   // bingkai dan pegangan hanya di layar
      var q = rectOf(sel); c.save(); c.strokeStyle = '#2563EB'; c.lineWidth = 2; c.setLineDash([6, 4]); c.strokeRect(q.x * KP, q.y * KP, q.w * KP, q.h * KP); c.setLineDash([]);
      var cs = corners(q); Object.keys(cs).forEach(function (n) { c.fillStyle = '#fff'; c.fillRect(cs[n][0] * KP - 6, cs[n][1] * KP - 6, 12, 12); c.strokeRect(cs[n][0] * KP - 6, cs[n][1] * KP - 6, 12, 12); }); c.restore();
    }
  }
  function layout() {
    var st = root.querySelector('.cps'), r = st.getBoundingClientRect(), ar = P.w / P.h, w = r.width - 16, h = w / ar; if (h > r.height - 16) { h = r.height - 16; w = h * ar; }
    SW = Math.max(50, Math.floor(w)); SH = Math.max(50, Math.floor(h)); KP = SW / P.w; var cv = root.querySelector('canvas'), dpr = window.devicePixelRatio || 1;
    cv.style.width = SW + 'px'; cv.style.height = SH + 'px'; cv.width = SW * dpr; cv.height = SH * dpr;
    buildBase();
    ['jdl', 'div', 'leg'].forEach(function (k) { var b = T[k]; if (b.px == null) autoPlace(k); var sz = size(k); b.px = clamp(b.px, 0, Math.max(0, P.w - sz.w)); b.py = clamp(b.py, 0, Math.max(0, P.h - sz.h)); });
    paint(); syncUi();
  }
  function ptr(e) { var cv = root.querySelector('canvas'), r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / KP, (e.clientY - r.top) / KP]; }
  function hit(p) {
    var ord = ['leg', 'div', 'jdl'], i, k;
    for (i = 0; i < 3; i++) { k = ord[i]; if (!T[k].on) continue; var q = rectOf(k); if (p[0] >= q.x && p[0] <= q.x + q.w && p[1] >= q.y && p[1] <= q.y + q.h) return k; }
    if (T.paper !== 'bebas') { var m = rectOf('map'); if (p[0] >= m.x && p[0] <= m.x + m.w && p[1] >= m.y && p[1] <= m.y + m.h) return 'map'; }
    return null;
  }
  function setAt(k, x, y) { if (k === 'map') { T.map.fx = x / P.w; T.map.fy = y / P.h; } else { T[k].px = x; T[k].py = y; } }
  function grow(k, ratio, ax, ay, c) {   // ukuran berubah dengan titik jangkar (ax,ay) tetap
    var q = drag ? drag.q : rectOf(k), b0 = drag ? drag.b0 : (k === 'map' ? T.map.z : T[k].s), lo, hi;
    if (k === 'map') { var m = mapK(); lo = m.zmin; hi = m.zmax; } else { lo = 0.3; hi = 4; }
    var right = c.charAt(1) === 'r', bottom = c.charAt(0) === 'b', mx = right ? P.w - ax : ax, my = bottom ? P.h - ay : ay;
    ratio = Math.min(ratio, hi / b0, mx / q.w, my / q.h); ratio = Math.max(ratio, lo / b0);
    var w = q.w * ratio, h = q.h * ratio, x = right ? ax : ax - w, y = bottom ? ay : ay - h;
    if (k === 'map') T.map.z = b0 * ratio; else T[k].s = b0 * ratio; setAt(k, clamp(x, 0, P.w - w), clamp(y, 0, P.h - h));
  }
  function onDown(e) {
    var p = ptr(e), s = T.sel;
    if (s && (s === 'map' || T[s].on)) {
      var q = rectOf(s), cs = corners(q), n, d = 22 / KP;
      for (n in cs) if (Math.abs(p[0] - cs[n][0]) < d && Math.abs(p[1] - cs[n][1]) < d) {
        var opp = { tl: 'br', tr: 'bl', bl: 'tr', br: 'tl' }[n];
        drag = { k: s, mode: 'rs', c: n, a: cs[opp], q: q, b0: s === 'map' ? T.map.z : T[s].s, d0: Math.hypot(cs[n][0] - cs[opp][0], cs[n][1] - cs[opp][1]) };
        e.target.setPointerCapture(e.pointerId); root.querySelector('.cpk').classList.add('dim'); return;
      }
    }
    var k = hit(p); T.sel = k;
    if (k) { var r = rectOf(k); drag = { k: k, mode: 'mv', dx: p[0] - r.x, dy: p[1] - r.y }; e.target.setPointerCapture(e.pointerId); root.querySelector('.cpk').classList.add('dim'); }
    syncUi(); paint();
  }
  function onMove(e) {
    if (!drag) return; var p = ptr(e), k = drag.k;
    if (drag.mode === 'rs') { var ratio = Math.hypot(p[0] - drag.a[0], p[1] - drag.a[1]) / (drag.d0 || 1); grow(k, ratio, drag.a[0], drag.a[1], drag.c); }
    else { var q = rectOf(k); setAt(k, clamp(p[0] - drag.dx, 0, P.w - q.w), clamp(p[1] - drag.dy, 0, P.h - q.h)); }
    paint();
  }
  function onUp() { var was = drag; drag = null; if (root) root.querySelector('.cpk').classList.remove('dim'); if (was && was.k === 'map' && Math.abs(KM() - baseKM) > 1e-6) buildBase(); paint(); }
  function scale(f) {
    var k = T.sel; if (!k || (k !== 'map' && !T[k].on)) return; var q = rectOf(k); grow(k, f, q.x, q.y, 'br');
    if (k === 'map' && Math.abs(KM() - baseKM) > 1e-6) buildBase(); paint();
  }
  function auto() {
    var k = T.sel; if (!k) return;
    if (k === 'map') { T.map.fx = null; T.map.fy = null; T.map.z = 1; buildBase(); } else { T[k].px = null; T[k].s = 1; autoPlace(k); }
    paint();
  }
  var popM = null;
  function popHide() { var pn = root && root.querySelector('.pop'); if (pn) pn.hidden = true; popM = null; }
  function syncUi() {
    ['leg', 'div', 'jdl'].forEach(function (k) { var c = root.querySelector('[data-on="' + k + '"]'); if (c) { c.classList.toggle('on', T[k].on); c.classList.toggle('off', !T[k].on); } });
    var s = T.sel, tg = root.querySelector('.ikt'), q = function (a) { return root.querySelector(a); };
    tg.hidden = !s; q('[data-a="pen"]').hidden = !(s === 'jdl' || s === 'div'); q('[data-a="lbl"]').hidden = s !== 'leg';
    if (popM === 'tx' && !(s === 'jdl' || s === 'div')) popHide(); if (popM === 'lbl' && s !== 'leg') popHide();
    if (popM === 'tx') pop('tx', true);
  }
  function pop(mode, keep) {
    var pn = root.querySelector('.pop'); if (!keep && popM === mode) { popHide(); return; } popM = mode; var h = '';
    if (mode === 'fn') h = '<input class="cpi" data-fn="1" value="' + esc(T.fn) + '" placeholder="Nama file (boleh diubah): Peta filter" autocomplete="off">';
    else if (mode === 'tx') h = '<input class="cpi" data-tx="1" value="' + esc(T.sel === 'jdl' ? T.kop.judul : T.kop.div) + '" placeholder="' + (T.sel === 'jdl' ? 'Judul' : 'Nama divisi / kebun') + '" autocomplete="off">';
    else {
      var rs = legRows().map(function (r) { return { key: r.key, def: r.ek ? D.ekName(r.key.slice(2)) : D.katName(r.key) }; }); if (X.hatch) rs.push({ key: 'hatch', def: 'Arsir = rencana (A/B/C), U = ulang' });
      h = rs.map(function (r) { return '<input class="cpi" data-lb="' + r.key + '" value="' + esc(T.lbl[r.key] || '') + '" placeholder="' + esc(r.def) + '" autocomplete="off">'; }).join('');
    }
    pn.innerHTML = h; pn.hidden = false;
  }
  // ---------- buat PDF vektor ----------
  function make() {
    return loadLib().then(function (Lib) {
      return Lib.PDFDocument.load(X.buf.slice(0), { ignoreEncryption: true, updateMetadata: false }).then(function (doc) {
        var ctx = doc.context, N = Lib.PDFName;
        while (doc.getPageCount() > 1) doc.removePage(1);
        // lapisan yang dibuang saat impor tetap disembunyikan
        var hid = (X.meta.hidden || []);
        if (hid.length) {
          try {
            var oc = ctx.lookup(doc.catalog.get(N.of('OCProperties')), Lib.PDFDict), og = oc && oc.lookup(N.of('OCGs'), Lib.PDFArray), d = oc && oc.lookup(N.of('D'), Lib.PDFDict);
            if (og && d) {
              var off = d.lookupMaybe(N.of('OFF'), Lib.PDFArray); if (!off) { off = ctx.obj([]); d.set(N.of('OFF'), off); }
              for (var i = 0; i < og.size(); i++) { var ref = og.get(i), dc = ctx.lookup(ref, Lib.PDFDict), nm = dc && dc.lookup(N.of('Name')), tx = nm && nm.decodeText ? nm.decodeText() : ''; if (hid.indexOf(tx) >= 0) off.push(ref); }
              if (d.lookupMaybe(N.of('BaseState'), Lib.PDFName) && String(d.lookup(N.of('BaseState'))) === '/OFF') d.delete(N.of('BaseState'));
            }
          } catch (e) { /* lapisan tidak bisa disembunyikan: lanjut */ }
        }
        return doc.embedFont(Lib.StandardFonts.Helvetica).then(function (fr) {
          return doc.embedFont(Lib.StandardFonts.HelveticaBold).then(function (fb) {
            var page = doc.getPage(0), W = X.W, cr = X.crop, bw = Math.max(0.5, Math.min(3, 0.0007 * W)), rgb = Lib.rgb;
            // huruf e berwarna dengan halo (cincin gelap lalu putih, lalu huruf)
            function eDraw(ex, ey, fe, c) {
              [[fe * 0.16, 0.1], [fe * 0.08, 1]].forEach(function (rg) { for (var a = 0; a < 8; a++) page.drawText('e', { x: ex + rg[0] * Math.cos(a * Math.PI / 4), y: ey + rg[0] * Math.sin(a * Math.PI / 4), size: fe, font: fb, color: rgb(rg[1], rg[1], rg[1]) }); });
              page.drawText('e', { x: ex, y: ey, size: fe, font: fb, color: rgb(c[0], c[1], c[2]) });
            }
            // poligon
            X.items.forEach(function (it) {
              var o = it.st, path = it.P.map(function (q, i) { return (i ? 'L' : 'M') + q[0].toFixed(2) + ',' + (-q[1]).toFixed(2); }).join(' ') + ' Z', c;
              var op = { x: 0, y: 0, borderColor: (c = hexRgb(o.bcol), rgb(c[0], c[1], c[2])), borderWidth: bw };
              if (o.fill) { c = hexRgb(o.fill); op.color = rgb(c[0], c[1], c[2]); op.opacity = Math.max(0.15, Math.min(1, o.alpha || 0.5)); }
              page.drawSvgPath(path, op);
              if (o.hatch) {
                var hc = hexRgb(o.hcol || o.fill), sp = Math.max(W * 0.003, 3), x0 = it.bb[0], y0 = it.bb[1], x1 = it.bb[2], y1 = it.bb[3], h = y1 - y0, ops = [Lib.pushGraphicsState(), Lib.moveTo(it.P[0][0], it.P[0][1])], j, t;
                for (j = 1; j < it.P.length; j++) ops.push(Lib.lineTo(it.P[j][0], it.P[j][1]));
                ops.push(Lib.closePath(), Lib.clip(), Lib.endPath(), Lib.setStrokingColor(rgb(hc[0], hc[1], hc[2])), Lib.setLineWidth(Math.max(0.4, bw * 0.6)));
                if (o.hatch === 3) { ops.push(Lib.setLineWidth(Math.max(0.9, bw * 1.6))); for (t = x0; t < x1 + h; t += sp * 1.3) { ops.push(Lib.moveTo(t, y0), Lib.lineTo(t - h, y1), Lib.stroke()); } }
                else for (t = x0 - h; t < x1; t += sp) { ops.push(Lib.moveTo(t, y0), Lib.lineTo(t + h, y1), Lib.stroke()); }
                if (o.hatch === 2) for (t = x0; t < x1 + h; t += sp) { ops.push(Lib.moveTo(t, y0), Lib.lineTo(t - h, y1), Lib.stroke()); }
                ops.push(Lib.popGraphicsState()); page.pushOperators.apply(page, ops);
              }
              if (it.ek && it.ek.length) {
                var fe = Math.min(0.013 * W, (it.bb[2] - it.bb[0]) * 0.5);
                if (fe >= 4) it.ek.forEach(function (k, ix) { eDraw((it.bb[0] + it.bb[2]) / 2 - fb.widthOfTextAtSize('e', fe) / 2 + (ix - (it.ek.length - 1) / 2) * fe * 0.95, (it.bb[1] + it.bb[3]) / 2 - fe * 1.15, fe, hexRgb(D.ekCol(k))); });
              }
              if (o.letter) {
                var fs = Math.min(0.012 * W, (x1 - x0) * 0.55), cxp = (x0 + x1) / 2, cyp = (y0 + y1) / 2; if (fs >= 4) { var tw = fb.widthOfTextAtSize(o.letter, fs); page.drawText(o.letter, { x: cxp - tw / 2, y: cyp - fs * 0.35, size: fs, font: fb, color: rgb(0.07, 0.09, 0.15) }); }
              }
            });
            // teks halo putih (tanpa kotak/garis)
            function tx(txt, x, y, size, bold) { var f = bold ? fb : fr, a2; for (a2 = 0; a2 < 8; a2++) page.drawText(txt, { x: x + size * 0.09 * Math.cos(a2 * Math.PI / 4), y: y + size * 0.09 * Math.sin(a2 * Math.PI / 4), size: size, font: f, color: rgb(1, 1, 1) }); page.drawText(txt, { x: x, y: y, size: size, font: f, color: rgb(0.07, 0.09, 0.15) }); }
            function drawBoxes() {
              ['jdl', 'div', 'leg'].forEach(function (k) {
                var b = T[k]; if (!b.on) return; var d = dims(k), s = b.s, fs = d.fs * s, pad = d.pad * s, sz = size(k), x = b.px, top = P.h - b.py;
                if (k === 'leg') {
                  var yy = top - pad, rh = fs * 1.6, swd = fs * 1.4, rows = legRows();
                  rows.forEach(function (r) { var c = hexRgb(r.col); if (r.ek) eDraw(x + pad + swd / 2 - fb.widthOfTextAtSize('e', fs * 1.3) / 2, yy - rh * 0.72, fs * 1.3, c); else page.drawRectangle({ x: x + pad, y: yy - rh * 0.8, width: swd, height: rh * 0.6, color: rgb(c[0], c[1], c[2]), borderColor: rgb(0.42, 0.45, 0.5), borderWidth: 0.5 }); tx(r.t, x + pad + swd + fs * 0.6, yy - rh * 0.68, fs, 0); yy -= rh; });
                  if (X.hatch) {
                    var hx = x + pad, hy = yy - rh * 0.8, hw = swd, hh = rh * 0.6, o2 = [Lib.pushGraphicsState(), Lib.moveTo(hx, hy), Lib.lineTo(hx + hw, hy), Lib.lineTo(hx + hw, hy + hh), Lib.lineTo(hx, hy + hh), Lib.closePath(), Lib.clip(), Lib.endPath(), Lib.setStrokingColor(rgb(0.07, 0.09, 0.15)), Lib.setLineWidth(0.6)], t2;
                    for (t2 = -hh; t2 < hw; t2 += fs * 0.35) o2.push(Lib.moveTo(hx + t2, hy), Lib.lineTo(hx + t2 + hh, hy + hh), Lib.stroke());
                    o2.push(Lib.popGraphicsState()); page.pushOperators.apply(page, o2);
                    page.drawRectangle({ x: hx, y: hy, width: hw, height: hh, color: rgb(1, 1, 1), opacity: 0, borderColor: rgb(0.42, 0.45, 0.5), borderWidth: 0.5 });
                    tx(hatchTxt(), x + pad + swd + fs * 0.6, yy - rh * 0.68, fs, 0); yy -= rh;
                  }
                  tx('Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', x + pad, yy - rh * 0.68, fs, 1);
                } else {
                  var y2 = top - pad; jlines(k).forEach(function (l) { var h = fs * l.sz * 1.35; tx(l.t, x + pad, y2 - h * 0.78, fs * l.sz, l.b); y2 -= h; });
                }
              });
            }
            // potong ke area kebun + skala kertas
            var mr = mapRect(), kk = mr.kk, bot = P.h - mr.y - mr.h;
            page.node.delete(N.of('Annots')); page.node.delete(N.of('Rotate'));
            ['CropBox', 'TrimBox', 'BleedBox', 'ArtBox'].forEach(function (n) { page.node.delete(N.of(n)); });
            page.setMediaBox(0, 0, P.w, P.h); page.setCropBox(0, 0, P.w, P.h);
            var c0 = page.node.get(N.of('Contents')), items = c0 instanceof Lib.PDFArray ? c0.asArray() : (c0 ? [c0] : []);
            var pre = ctx.register(ctx.stream('q ' + mr.x.toFixed(3) + ' ' + bot.toFixed(3) + ' ' + mr.w.toFixed(3) + ' ' + mr.h.toFixed(3) + ' re W n ' + kk.toFixed(6) + ' 0 0 ' + kk.toFixed(6) + ' ' + (mr.x - cr[0] * kk).toFixed(4) + ' ' + (bot - cr[1] * kk).toFixed(4) + ' cm\n')), post = ctx.register(ctx.stream('\nQ'));
            page.node.set(N.of('Contents'), ctx.obj([pre].concat(items, [post])));
            page.getContentStream(false); drawBoxes();
            return doc.save();
          });
        });
      });
    });
  }

  // ---------- layar ----------
  function close() { if (root) { window.removeEventListener('resize', onResize); root.remove(); } root = null; drag = null; }
  function onResize() { if (root) layout(); }
  function save() { var o = { paper: T.paper, map: { z: T.map.z, fx: T.map.fx, fy: T.map.fy } }; ['jdl', 'div', 'leg'].forEach(function (k) { var b = T[k]; o[k] = { on: b.on, s: b.s, fx: b.px == null ? null : b.px / P.w, fy: b.py == null ? null : b.py / P.h }; }); lsSet('hz.tata3', o); }
  function ui() {
    root = document.createElement('div'); root.className = 'cfm cep'; root.setAttribute('data-bk', 'cepat'); document.body.appendChild(root);
    var opts = '<option value="bebas">Bebas</option><option value="A4">A4</option><option value="F4">F4 (215×330)</option><option value="A3">A3</option><option value="A2">A2</option><option value="A1">A1</option><option value="A0">A0</option>';
    root.innerHTML = '<div class="cpw"><div class="cps"><canvas></canvas></div><div class="pop" hidden></div>' +
      '<div class="cpk">' + ik('fold', 'Ciutkan / buka kolom', 'data-fold="1"') + ik('x', 'Batal', 'data-x="1"') +
      '<div class="ikm"><label class="ik" title="Ukuran kertas"><svg viewBox="0 0 24 24">' + IC.paper + '</svg><select data-paper="1" aria-label="Ukuran kertas">' + opts + '</select></label>' +
      ik('file', 'Nama file', 'data-a="fn"') + '<div class="iks"></div>' + ik('jdl', 'Tampilkan judul', 'data-on="jdl"') + ik('div', 'Tampilkan divisi / kebun', 'data-on="div"') + ik('leg', 'Tampilkan keterangan', 'data-on="leg"') +
      '<div class="ikt" hidden><div class="iks"></div>' + ik('minus', 'Perkecil', 'data-z="0.88"') + ik('plus', 'Perbesar', 'data-z="1.14"') + ik('auto', 'Otomatis', 'data-a="auto"') + ik('pen', 'Ubah teks', 'data-a="pen"') + ik('lbl', 'Ubah judul keterangan', 'data-a="lbl"') + '</div></div>' +
      ik('ok', 'Cetak PDF', 'data-go="1"', 'go') + '</div></div>';
    root.querySelector('[data-paper]').value = T.paper; tips(root);
    var cv = root.querySelector('canvas'); cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    root.addEventListener('change', function (e) {
      var t = e.target;
      if (t.getAttribute('data-paper')) { var fr = {}; ['jdl', 'div', 'leg'].forEach(function (k) { fr[k] = [T[k].px / P.w, T[k].py / P.h]; }); T.paper = t.value; P = paperDims(); ['jdl', 'div', 'leg'].forEach(function (k) { T[k].px = fr[k][0] * P.w; T[k].py = fr[k][1] * P.h; }); T.map.z = Math.min(T.map.z || 1, mapK().zmax); if (T.paper === 'bebas') T.sel = T.sel === 'map' ? null : T.sel; layout(); }
    });
    root.addEventListener('input', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-fn')) T.fn = t.value;
      if (t.hasAttribute('data-tx')) { var kp = lsGet('hz.kop', {}); if (T.sel === 'jdl') { T.kop.judul = t.value; kp.judul = t.value; } else { T.kop.div = t.value; kp.div = t.value; } lsSet('hz.kop', kp); paint(); }
      if (t.hasAttribute('data-lb')) { var key = t.getAttribute('data-lb'); if (t.value.trim()) T.lbl[key] = t.value; else delete T.lbl[key]; lsSet('hz.cepLbl', T.lbl); paint(); }
    });
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      var k = b.getAttribute('data-on'), a = b.getAttribute('data-a');
      if (k) { T[k].on = !T[k].on; if (!T[k].on && T.sel === k) T.sel = null; if (T[k].on && T[k].px == null) autoPlace(k); syncUi(); paint(); return; }
      if (b.getAttribute('data-z')) { scale(+b.getAttribute('data-z')); return; }
      if (a === 'auto') { auto(); return; }
      if (a === 'lbl') { pop('lbl'); return; }
      if (a === 'pen') { pop('tx'); return; }
      if (a === 'fn') { pop('fn'); return; }
      if (b.hasAttribute('data-fold')) { root.querySelector('.cpk').classList.toggle('min'); setTimeout(layout, 30); return; }
      if (b.getAttribute('data-x')) { close(); return; }
      if (b.getAttribute('data-go')) go();
    });
    window.addEventListener('resize', onResize); setTimeout(layout, 30);
  }
  function go() {
    save(); HP.toast('Membuat PDF vektor…', 2500);
    setTimeout(function () {
      make().then(function (bytes) {
        var d = new Date(), fn = String(T.fn || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim() || 'Peta filter', nm = 'hzplant ' + fn + ' ' + p2(d.getDate()) + p2(d.getMonth() + 1) + p2(d.getFullYear() % 100) + '.pdf';
        return HP.kolase.util.deliver([{ name: nm, blob: new Blob([bytes], { type: 'application/pdf' }), mime: 'application/pdf' }], 'Peta filter').then(function () { D.logAdd('Cetak cepat', nm + ' · ' + X.nb + ' blok', []); });
      }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; HP.toast('Gagal mencetak: ' + (e && e.message || e), 3500); });
    }, 60);
  }
  HP.cepat = {
    open: function () {
      if (root) close();
      if (!HP.pdf || !HP.pdf.has()) { HP.toast('Pasang peta PDF dulu'); return; }
      HP.toast('Menyiapkan…', 1200);
      loadLib().then(function (Lib) {
        return Lib.PDFDocument.create().then(function (tmp) { return tmp.embedFont(Lib.StandardFonts.Helvetica).then(function (r) { return tmp.embedFont(Lib.StandardFonts.HelveticaBold).then(function (b) { return { r: r, b: b }; }); }); });
      }).then(function (fonts) { return prepare().then(function (x) { x.fonts = fonts; return x; }); }).then(function (x) {
        X = x; var sv = lsGet('hz.tata3', {}), a = sv.leg || {}, b = sv.jdl || {}, c = sv.div || {}, m = sv.map || {};
        function bx(o) { return { on: o.on !== false, s: o.s || 1, fx: o.fx == null ? null : o.fx, fy: o.fy == null ? null : o.fy, px: null, py: null }; }
        T = { leg: bx(a), div: bx(c), jdl: bx(b), map: { z: m.z || 1, fx: m.fx == null ? null : m.fx, fy: m.fy == null ? null : m.fy }, paper: sv.paper || 'bebas', sel: null, fn: '', kop: lsGet('hz.kop', {}), lbl: lsGet('hz.cepLbl', {}) };
        P = paperDims(); ['leg', 'div', 'jdl'].forEach(function (k) { var o = ({ leg: a, div: c, jdl: b })[k]; if (o.fx != null) { T[k].px = o.fx * P.w; T[k].py = o.fy * P.h; } });
        ui();
      }).catch(function (e) { HP.toast(e && e.message || String(e), 3500); });
    },
    isOpen: function () { return !!root; }, close: close
  };
})();
