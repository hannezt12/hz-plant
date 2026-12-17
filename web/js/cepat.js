/* HZ Plant - cetak cepat dari panel Filter peta: PDF VEKTOR.
   PDF asli (HP.pdfsrc) dibuka dengan pdf-lib, lapisan yang dibuang saat impor tetap disembunyikan, halaman dipotong ke area kebun,
   lalu poligon blok yang cocok filter (warna + arsir + huruf), Legenda dan Judul digambar di atasnya sebagai vektor.
   Legenda/Judul diatur di layar "Atur tata letak": geser halus dengan magnet ke tepi/tengah, tidak boleh menutupi poligon berwarna. */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, X = null, T = null;
  var STG = ['pre', 'spot', 'p1', 'p2', 'p3'], R = 6378137;
  var PAPER = { A3: [842, 1191], A2: [1191, 1684], A1: [1684, 2384], A0: [2384, 3370] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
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
  function legRows() { return X.order.map(function (k) { return { col: D.set.stage[k], t: D.katName(k) + '   ' + fmt(X.sum[k]) + ' ha' }; }).concat((X.eko || []).map(function (k) { return { col: D.ekCol(k), ek: 1, t: D.ekName(k) + '   ' + fmt(X.ek[k]) + ' ha' }; })); }
  // ukuran kotak (pt) pada skala 1
  function dims(kind) {
    var f = X.fonts, fs = 0.0135 * X.W, pad = fs * 0.8, w, h;
    if (kind === 'leg') {
      var rows = legRows(), mw = 0, rh = fs * 1.6, n = rows.length + 2 + (X.hatch ? 1 : 0), sw = fs * 1.4, gap = fs * 0.6;
      rows.forEach(function (r) { mw = Math.max(mw, f.r.widthOfTextAtSize(r.t, fs) + sw + gap); });
      if (X.hatch) mw = Math.max(mw, f.r.widthOfTextAtSize('Arsir = rencana (A/B/C), U = ulang', fs) + sw + gap);
      mw = Math.max(mw, f.b.widthOfTextAtSize('Legenda', fs * 1.1), f.r.widthOfTextAtSize('Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', fs));
      w = mw + pad * 2; h = rh * n + pad * 2;
    } else {
      var mw2 = 0, hh = 0; X.jl.forEach(function (l) { mw2 = Math.max(mw2, (l.b ? f.b : f.r).widthOfTextAtSize(l.t, fs * l.sz)); hh += fs * l.sz * 1.35; });
      w = mw2 + pad * 2; h = hh + pad * 2;
    }
    return { w: w, h: h, fs: fs, pad: pad };
  }
  function size(kind) { var d = dims(kind), s = T[kind].s; return { w: d.w * s, h: d.h * s }; }

  // ---------- gambar kotak legenda/judul pada kanvas pratinjau (px) atau PDF ----------
  function drawBoxCv(ctx, kind, x, y, k, sel, bad) {
    var d = dims(kind), s = T[kind].s * k, fs = d.fs * s, pad = d.pad * s, sz = size(kind);
    ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.fillRect(x, y, sz.w * k, sz.h * k); ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeStyle = bad ? '#DC2626' : sel ? '#2563EB' : '#6B7280'; ctx.strokeRect(x, y, sz.w * k, sz.h * k);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#111827';
    if (kind === 'leg') {
      var yy = y + pad, rh = fs * 1.6, sw = fs * 1.4, rows = legRows();
      ctx.font = 'bold ' + (fs * 1.1) + 'px sans-serif'; ctx.fillText('Legenda', x + pad, yy + rh / 2); yy += rh; ctx.font = fs + 'px sans-serif';
      rows.forEach(function (r) { if (r.ek) { ctx.font = 'bold ' + (fs * 1.3) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.3; ctx.strokeStyle = '#fff'; ctx.strokeText('e', x + pad + sw / 2, yy + rh / 2); ctx.fillStyle = r.col; ctx.fillText('e', x + pad + sw / 2, yy + rh / 2); ctx.textAlign = 'left'; ctx.font = fs + 'px sans-serif'; } else { ctx.fillStyle = r.col; ctx.fillRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.strokeStyle = '#6B7280'; ctx.lineWidth = 1; ctx.strokeRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); } ctx.fillStyle = '#111827'; ctx.fillText(r.t, x + pad + sw + fs * 0.6, yy + rh / 2); yy += rh; });
      if (X.hatch) { ctx.fillStyle = '#fff'; ctx.fillRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.save(); ctx.beginPath(); ctx.rect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.clip(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 1; for (var i = -sw; i < sw * 2; i += fs * 0.35) { ctx.beginPath(); ctx.moveTo(x + pad + i, yy + rh * 0.8); ctx.lineTo(x + pad + i + sw, yy + rh * 0.2); ctx.stroke(); } ctx.restore(); ctx.strokeStyle = '#6B7280'; ctx.strokeRect(x + pad, yy + rh * 0.2, sw, rh * 0.6); ctx.fillStyle = '#111827'; ctx.fillText('Arsir = rencana (A/B/C), U = ulang', x + pad + sw + fs * 0.6, yy + rh / 2); yy += rh; }
      ctx.font = 'bold ' + fs + 'px sans-serif'; ctx.fillText('Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', x + pad, yy + rh / 2);
    } else {
      var y2 = y + pad; X.jl.forEach(function (l) { var h = fs * l.sz * 1.35; ctx.font = (l.b ? 'bold ' : '') + (fs * l.sz) + 'px sans-serif'; ctx.fillStyle = '#111827'; ctx.fillText(l.t, x + pad, y2 + h / 2); y2 += h; });
    }
  }

  // ---------- pratinjau + tata letak ----------
  var SW = 0, SH = 0, KP = 1, base = null, mask = null, G = null;
  function pt(q) { return [(q[0] - X.crop[0]) * KP, (X.crop[3] - q[1]) * KP]; }
  function polyPath(ctx, it) { ctx.beginPath(); it.P.forEach(function (q, i) { var p = pt(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
  function buildBase() {
    base = document.createElement('canvas'); base.width = SW; base.height = SH; var c = base.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, SW, SH); c.lineJoin = 'round';
    X.all.forEach(function (it) { if (it.bb[2] < X.crop[0] || it.bb[0] > X.crop[2]) return; polyPath(c, it); c.lineWidth = 0.7; c.strokeStyle = '#C4C8CF'; c.stroke(); });
    X.items.forEach(function (it) { var o = it.st; polyPath(c, it); if (o.fill) { c.globalAlpha = Math.max(0.35, o.alpha || 0.5); c.fillStyle = o.fill; c.fill(); c.globalAlpha = 1; } else { c.fillStyle = 'rgba(0,0,0,.08)'; c.fill(); } c.lineWidth = 1.4; c.strokeStyle = o.bcol || '#111827'; c.stroke(); });
    mask = document.createElement('canvas'); mask.width = SW; mask.height = SH; var m = mask.getContext('2d'); m.fillStyle = '#000';
    X.all.forEach(function (it) { if (it.bb[2] < X.crop[0] || it.bb[0] > X.crop[2] || it.bb[3] < X.crop[1] || it.bb[1] > X.crop[3]) return; polyPath(m, it); m.fill(); m.lineWidth = 2; m.strokeStyle = '#000'; m.stroke(); });
    G = m.getImageData(0, 0, SW, SH).data;
  }
  function overlaps(x, y, w, h) {   // x,y,w,h dalam pt
    var x0 = Math.max(0, Math.floor(x * KP)), y0 = Math.max(0, Math.floor(y * KP)), x1 = Math.min(SW, Math.ceil((x + w) * KP)), y1 = Math.min(SH, Math.ceil((y + h) * KP)), i, j;
    for (j = y0; j < y1; j += 2) for (i = x0; i < x1; i += 2) if (G[(j * SW + i) * 4 + 3] > 20) return true;
    return false;
  }
  function inside(x, y, w, h) { return x >= -0.01 && y >= -0.01 && x + w <= X.W + 0.01 && y + h <= X.H + 0.01; }
  function autoPlace(kind) {
    var b = T[kind], m = X.W * 0.012, tries = 0;
    while (tries < 14) {
      var sz = size(kind), cs = kind === 'jdl' ? [[m, m], [X.W - sz.w - m, m], [m, X.H - sz.h - m], [X.W - sz.w - m, X.H - sz.h - m]] : [[X.W - sz.w - m, X.H - sz.h - m], [m, X.H - sz.h - m], [X.W - sz.w - m, m], [m, m]], i;
      for (i = 0; i < 4; i++) { var c = cs[i]; if (inside(c[0], c[1], sz.w, sz.h) && !overlaps(c[0], c[1], sz.w, sz.h) && !(kind === 'leg' && T.jdl.on && T.jdl.px != null && rectHit(c[0], c[1], sz, 'jdl'))) { b.px = c[0]; b.py = c[1]; return true; } }
      b.s *= 0.88; tries++;
    }
    var s2 = size(kind); b.px = X.W - s2.w - m; b.py = X.H - s2.h - m; return false;
  }
  function rectHit(x, y, sz, other) { var o = T[other], so = size(other); return o.on && o.px != null && !(x + sz.w < o.px || o.px + so.w < x || y + sz.h < o.py || o.py + so.h < y); }
  var drag = null, guides = [], badNow = false;
  function paint() {
    var cv = root.querySelector('canvas'), c = cv.getContext('2d'), dpr = cv.width / SW; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, SW, SH); c.drawImage(base, 0, 0, SW, SH); c.strokeStyle = '#111827'; c.lineWidth = 1; c.strokeRect(0.5, 0.5, SW - 1, SH - 1);
    ['jdl', 'leg'].forEach(function (k) { var b = T[k]; if (b.on) drawBoxCv(c, k, b.px * KP, b.py * KP, KP, T.sel === k, drag && drag.k === k && badNow); });
    c.strokeStyle = '#F28C00'; c.lineWidth = 1.5; c.setLineDash([5, 4]); guides.forEach(function (g) { c.beginPath(); if (g[0] === 'x') { c.moveTo(g[1] * KP, 0); c.lineTo(g[1] * KP, SH); } else { c.moveTo(0, g[1] * KP); c.lineTo(SW, g[1] * KP); } c.stroke(); }); c.setLineDash([]);
  }
  function layout() {
    var st = root.querySelector('.cps'), r = st.getBoundingClientRect(), ar = X.W / X.H, w = r.width, h = w / ar; if (h > r.height) { h = r.height; w = h * ar; }
    SW = Math.floor(w); SH = Math.floor(h); KP = SW / X.W; var cv = root.querySelector('canvas'), dpr = window.devicePixelRatio || 1;
    cv.style.width = SW + 'px'; cv.style.height = SH + 'px'; cv.width = SW * dpr; cv.height = SH * dpr;
    buildBase();
    ['jdl', 'leg'].forEach(function (k) { var b = T[k]; if (b.px == null || !inside(b.px, b.py, size(k).w, size(k).h) || overlaps(b.px, b.py, size(k).w, size(k).h)) autoPlace(k); });
    paint();
  }
  function ptr(e) { var cv = root.querySelector('canvas'), r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / KP, (e.clientY - r.top) / KP]; }
  function hit(p) { var k, order = ['leg', 'jdl']; for (var i = 0; i < 2; i++) { k = order[i]; var b = T[k]; if (!b.on) continue; var sz = size(k); if (p[0] >= b.px && p[0] <= b.px + sz.w && p[1] >= b.py && p[1] <= b.py + sz.h) return k; } return null; }
  function onDown(e) { var p = ptr(e), k = hit(p); T.sel = k || T.sel; if (k) { drag = { k: k, dx: p[0] - T[k].px, dy: p[1] - T[k].py }; e.target.setPointerCapture(e.pointerId); } syncUi(); paint(); }
  function onMove(e) {
    if (!drag) return; var p = ptr(e), b = T[drag.k], sz = size(drag.k), x = p[0] - drag.dx, y = p[1] - drag.dy, th = 14 / KP, m = X.W * 0.012, g = [];
    var cx = [[m, 'x'], [X.W - sz.w - m, 'x'], [(X.W - sz.w) / 2, 'x']], cy = [[m, 'y'], [X.H - sz.h - m, 'y'], [(X.H - sz.h) / 2, 'y']], i;
    for (i = 0; i < 3; i++) if (Math.abs(x - cx[i][0]) < th) { x = cx[i][0]; g.push(['x', i === 1 ? x + sz.w : i === 2 ? x + sz.w / 2 : x]); break; }
    for (i = 0; i < 3; i++) if (Math.abs(y - cy[i][0]) < th) { y = cy[i][0]; g.push(['y', i === 1 ? y + sz.h : i === 2 ? y + sz.h / 2 : y]); break; }
    x = Math.max(0, Math.min(X.W - sz.w, x)); y = Math.max(0, Math.min(X.H - sz.h, y));
    var other = drag.k === 'leg' ? 'jdl' : 'leg';
    if (overlaps(x, y, sz.w, sz.h) || rectHit(x, y, sz, other)) { badNow = true; guides = []; } else { badNow = false; b.px = x; b.py = y; guides = g; }
    paint();
  }
  function onUp() { drag = null; badNow = false; guides = []; paint(); }
  function resize(f) {
    var k = T.sel; if (!k || !T[k].on) return; var b = T[k], s0 = b.s; b.s = Math.max(0.3, Math.min(4, b.s * f)); var sz = size(k), x = Math.min(b.px, X.W - sz.w), y = Math.min(b.py, X.H - sz.h);
    if (x < 0 || y < 0 || overlaps(x, y, sz.w, sz.h) || rectHit(x, y, sz, k === 'leg' ? 'jdl' : 'leg')) { b.s = s0; HP.toast('Tidak ada ruang kosong untuk ukuran itu', 1500); return; }
    b.px = x; b.py = y; paint();
  }
  function syncUi() { ['leg', 'jdl'].forEach(function (k) { var c = root.querySelector('[data-on="' + k + '"]'); if (c) c.checked = T[k].on; }); var sp = root.querySelector('.cpn'); if (sp) sp.textContent = T.sel === 'leg' ? 'Legenda dipilih' : T.sel === 'jdl' ? 'Judul dipilih' : 'Tap kotak untuk memilih'; }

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
            // legenda dan judul
            function tx(txt, x, y, size, bold) { page.drawText(txt, { x: x, y: y, size: size, font: bold ? fb : fr, color: rgb(0.07, 0.09, 0.15) }); }
            ['jdl', 'leg'].forEach(function (k) {
              var b = T[k]; if (!b.on) return; var d = dims(k), s = b.s, fs = d.fs * s, pad = d.pad * s, sz = size(k), x = cr[0] + b.px, top = cr[3] - b.py;
              page.drawRectangle({ x: x, y: top - sz.h, width: sz.w, height: sz.h, color: rgb(1, 1, 1), opacity: 0.96, borderColor: rgb(0.42, 0.45, 0.5), borderWidth: Math.max(0.6, bw * 0.7) });
              if (k === 'leg') {
                var yy = top - pad, rh = fs * 1.6, swd = fs * 1.4, rows = legRows();
                tx('Legenda', x + pad, yy - rh * 0.68, fs * 1.1, 1); yy -= rh;
                rows.forEach(function (r) { var c = hexRgb(r.col); if (r.ek) eDraw(x + pad + swd / 2 - fb.widthOfTextAtSize('e', fs * 1.3) / 2, yy - rh * 0.72, fs * 1.3, c); else page.drawRectangle({ x: x + pad, y: yy - rh * 0.8, width: swd, height: rh * 0.6, color: rgb(c[0], c[1], c[2]), borderColor: rgb(0.42, 0.45, 0.5), borderWidth: 0.5 }); tx(r.t, x + pad + swd + fs * 0.6, yy - rh * 0.68, fs, 0); yy -= rh; });
                if (X.hatch) {
                  var hx = x + pad, hy = yy - rh * 0.8, hw = swd, hh = rh * 0.6, o2 = [Lib.pushGraphicsState(), Lib.moveTo(hx, hy), Lib.lineTo(hx + hw, hy), Lib.lineTo(hx + hw, hy + hh), Lib.lineTo(hx, hy + hh), Lib.closePath(), Lib.clip(), Lib.endPath(), Lib.setStrokingColor(rgb(0.07, 0.09, 0.15)), Lib.setLineWidth(0.6)], t2;
                  for (t2 = -hh; t2 < hw; t2 += fs * 0.35) o2.push(Lib.moveTo(hx + t2, hy), Lib.lineTo(hx + t2 + hh, hy + hh), Lib.stroke());
                  o2.push(Lib.popGraphicsState()); page.pushOperators.apply(page, o2);
                  page.drawRectangle({ x: hx, y: hy, width: hw, height: hh, borderColor: rgb(0.42, 0.45, 0.5), borderWidth: 0.5 });
                  tx('Arsir = rencana (A/B/C), U = ulang', x + pad + swd + fs * 0.6, yy - rh * 0.68, fs, 0); yy -= rh;
                }
                tx('Total ' + X.nb + ' blok · ' + fmt(X.tot) + ' ha', x + pad, yy - rh * 0.68, fs, 1);
              } else {
                var y2 = top - pad; X.jl.forEach(function (l) { var h = fs * l.sz * 1.35; tx(l.t, x + pad, y2 - h * 0.78, fs * l.sz, l.b); y2 -= h; });
              }
            });
            // potong ke area kebun + skala kertas
            var cw = cr[2] - cr[0], ch = cr[3] - cr[1], k = 1;
            if (T.paper !== 'bebas') { var pp = PAPER[T.paper], tw = ch >= cw ? pp[0] : pp[1], th = ch >= cw ? pp[1] : pp[0]; k = Math.min(tw / cw, th / ch); }
            page.node.delete(N.of('Annots')); page.node.delete(N.of('Rotate'));
            ['CropBox', 'TrimBox', 'BleedBox', 'ArtBox'].forEach(function (n) { page.node.delete(N.of(n)); });
            page.setMediaBox(0, 0, cw * k, ch * k); page.setCropBox(0, 0, cw * k, ch * k);
            var c0 = page.node.get(N.of('Contents')), items = c0 instanceof Lib.PDFArray ? c0.asArray() : (c0 ? [c0] : []);
            var pre = ctx.register(ctx.stream('q ' + k.toFixed(6) + ' 0 0 ' + k.toFixed(6) + ' ' + (-cr[0] * k).toFixed(4) + ' ' + (-cr[1] * k).toFixed(4) + ' cm\n')), post = ctx.register(ctx.stream('\nQ'));
            page.node.set(N.of('Contents'), ctx.obj([pre].concat(items, [post])));
            return doc.save();
          });
        });
      });
    });
  }

  // ---------- layar ----------
  function close() { if (root) { window.removeEventListener('resize', layout); root.remove(); } root = null; drag = null; }
  function save() { lsSet('hz.tata', { leg: { on: T.leg.on, fx: T.leg.px / X.W, fy: T.leg.py / X.H, s: T.leg.s }, jdl: { on: T.jdl.on, fx: T.jdl.px / X.W, fy: T.jdl.py / X.H, s: T.jdl.s }, paper: T.paper }); }
  function ui() {
    root = document.createElement('div'); root.className = 'cfm cep'; root.setAttribute('data-bk', 'cepat'); document.body.appendChild(root);
    root.innerHTML = '<div class="cpw"><div class="cph"><h3>Atur tata letak</h3><select data-paper="1"><option value="bebas">Bebas</option><option>A3</option><option>A2</option><option>A1</option><option>A0</option></select></div>' +
      '<div class="cps"><canvas></canvas></div><div class="cpn">Tap kotak untuk memilih</div>' +
      '<div class="cpt"><input class="cpi" data-fn="1" placeholder="Nama file (boleh diubah): Peta filter" autocomplete="off"></div>' +
      '<div class="cpt"><label class="ck"><input type="checkbox" data-on="leg"> <span>Legenda</span></label><label class="ck"><input type="checkbox" data-on="jdl"> <span>Judul</span></label><span class="cpz"><button class="btn sec" data-z="0.88">−</button><button class="btn sec" data-z="1.14">+</button></span></div>' +
      '<div class="cpf"><button class="btn sec" data-x="1">Batal</button><button class="btn" data-go="1">Cetak PDF</button></div></div>';
    root.querySelector('[data-paper]').value = T.paper;
    var cv = root.querySelector('canvas'); cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointercancel', onUp);
    root.addEventListener('change', function (e) { var t = e.target; if (t.getAttribute('data-on')) { T[t.getAttribute('data-on')].on = t.checked; if (t.checked) { var k = t.getAttribute('data-on'); if (overlaps(T[k].px, T[k].py, size(k).w, size(k).h)) autoPlace(k); } paint(); } if (t.getAttribute('data-paper')) T.paper = t.value; if (t.getAttribute('data-fn')) T.fn = t.value; });
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-z')) { resize(+b.getAttribute('data-z')); return; }
      if (b.getAttribute('data-x')) { close(); return; }
      if (b.getAttribute('data-go')) go();
    });
    window.addEventListener('resize', layout); setTimeout(function () { layout(); syncUi(); }, 30);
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
        X = x; var sv = lsGet('hz.tata', {}), a = sv.leg || {}, b = sv.jdl || {};
        T = { leg: { on: a.on !== false, s: a.s || 1, px: a.fx != null ? a.fx * X.W : null, py: a.fy != null ? a.fy * X.H : null }, jdl: { on: b.on !== false, s: b.s || 1, px: b.fx != null ? b.fx * X.W : null, py: b.fy != null ? b.fy * X.H : null }, paper: sv.paper || 'bebas', sel: null, fn: '' };
        ui();
      }).catch(function (e) { HP.toast(e && e.message || String(e), 3500); });
    },
    isOpen: function () { return !!root; }, close: close
  };
})();
