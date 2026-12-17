/* HZ Plant - semua blok digambar di SATU kanvas (cara My Trip): hanya blok yang masuk layar, garis disederhanakan, nomor dengan penyaring tumpang tindih. */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, MINZ = 13, LABZ = 15, TOL = 1;
  var map, cv, ctx, raf = 0, hl = null, hlT = 0, sel = null, marked = [], items = [], opt = { outline: false, labels: true }, onTap = null;

  function simplify(pts, tolM) { // Douglas-Peucker dalam meter
    var n = pts.length; if (n <= 4) return pts;
    var la0 = pts[0][0], kx = 111320 * Math.cos(la0 * Math.PI / 180), ky = 110540, xy = pts.map(function (p) { return [(p[1] - pts[0][1]) * kx, (p[0] - la0) * ky]; });
    var keep = new Uint8Array(n), far = 0, md = -1, i;
    for (i = 1; i < n; i++) { var d0 = xy[i][0] * xy[i][0] + xy[i][1] * xy[i][1]; if (d0 > md) { md = d0; far = i; } }
    keep[0] = 1; keep[far] = 1;
    function seg(a, b) {
      var st = [[a, b]];
      while (st.length) {
        var s = st.pop(), lo = s[0], hi = s[1], A = xy[lo], B = xy[hi % n], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, bi = -1, bd = tolM, j;
        for (j = lo + 1; j < hi; j++) {
          var P = xy[j], d;
          if (L2 === 0) d = Math.hypot(P[0] - A[0], P[1] - A[1]);
          else { var t = Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / L2)); d = Math.hypot(P[0] - (A[0] + t * dx), P[1] - (A[1] + t * dy)); }
          if (d > bd) { bd = d; bi = j; }
        }
        if (bi >= 0) { keep[bi] = 1; st.push([lo, bi], [bi, hi]); }
      }
    }
    seg(0, far); seg(far, n);
    var out = []; for (i = 0; i < n; i++) if (keep[i]) out.push(pts[i]);
    return out.length >= 3 ? out : pts.slice(0, 3);
  }
  function inPoly(lat, lng, p) {
    var c = false, n = p.length, i, j = n - 2;
    for (i = 0; i < n; i += 2) { var yi = p[i], xi = p[i + 1], yj = p[j], xj = p[j + 1]; if ((yi > lat) !== (yj > lat) && lng < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c; j = i; }
    return c;
  }
  // titik terdalam di dalam blok (pusat visual): pencarian grid dengan penghalusan
  function pole(p, bb) {
    var kx = Math.cos((bb[0] + bb[2]) / 2 * Math.PI / 180), n = p.length;
    function dist(lat, lng) {
      var md = 1e18, i, j = n - 2;
      for (i = 0; i < n; i += 2) {
        var ay = p[j], ax = p[j + 1] * kx, by = p[i], bx = p[i + 1] * kx, px = lng * kx, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (lat - ay) * dy) / L)) : 0, ex = px - (ax + t * dx), ey = lat - (ay + t * dy), d = ex * ex + ey * ey;
        if (d < md) md = d; j = i;
      }
      return Math.sqrt(md);
    }
    var bl = -1, ba = (bb[0] + bb[2]) / 2, bo = (bb[1] + bb[3]) / 2, h = Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 2, a, b, it, N = 8;
    for (it = 0; it < 3; it++) {
      var ca = ba, co = bo, step = h * 2 / N;
      for (a = 0; a <= N; a++) for (b = 0; b <= N; b++) {
        var la = ca - h + a * step, lo = co - h + b * step;
        if (!inPoly(la, lo, p)) continue;
        var d = dist(la, lo); if (d > bl) { bl = d; ba = la; bo = lo; }
      }
      h = step;
    }
    return [ba, bo];
  }
  function prep(blocks) {
    items = blocks.map(function (b) {
      var s = simplify(b.pts, TOL), p = [], s0 = 90, w = 180, n = -90, e = -180, ca = 0, cb = 0;
      s.forEach(function (q) { p.push(q[0], q[1]); if (q[0] < s0) s0 = q[0]; if (q[0] > n) n = q[0]; if (q[1] < w) w = q[1]; if (q[1] > e) e = q[1]; ca += q[0]; cb += q[1]; });
      var bb = [s0, w, n, e], c = [ca / s.length, cb / s.length];
      if (!inPoly(c[0], c[1], p) || s.length > 4) c = pole(p, bb);
      return { b: b, p: p, bb: bb, c: c };
    });
  }
  function schedule() { if (!cv || raf) return; raf = requestAnimationFrame(function () { raf = 0; draw(); }); }
  function pathOf(it) { var p = it.p, s0 = map.latLngToContainerPoint([p[0], p[1]]), kk; ctx.beginPath(); ctx.moveTo(s0.x, s0.y); for (kk = 2; kk < p.length; kk += 2) { s0 = map.latLngToContainerPoint([p[kk], p[kk + 1]]); ctx.lineTo(s0.x, s0.y); } ctx.closePath(); }
  function drawSel() {
    if (!sel) return;
    pathOf(sel); ctx.lineJoin = 'round'; ctx.fillStyle = 'rgba(245,197,24,.45)'; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 3; ctx.stroke();
  }
  function hatch(it, col, cross, x0, y0, x1, y1) {
    var sp = 7, hh = y1 - y0, k; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath();
    if (cross === 3) { ctx.lineWidth = 3.2; for (k = x0; k < x1 + hh; k += 9) { ctx.moveTo(k, y1); ctx.lineTo(k - hh, y0); } ctx.stroke(); return; }
    for (k = x0 - hh; k < x1; k += sp) { ctx.moveTo(k, y1); ctx.lineTo(k + hh, y0); }
    if (cross) for (k = x0; k < x1 + hh; k += sp) { ctx.moveTo(k, y1); ctx.lineTo(k - hh, y0); }
    ctx.stroke();
  }
  // lencana Ekstra: huruf "e" berwarna dengan halo (gelap + putih) supaya terbaca di atas blok berwarna apa pun
  function drawEk(vis, w, h) {
    var D = HP.D, fo = HP.filt && HP.filt.ekOn && HP.filt.ekOn(), out = [], i, j;
    for (i = 0; i < vis.length; i++) {
      var it = vis[i], ks = fo ? HP.filt.ekFor(it.b.name) : D.ekOn(it.b.name); if (!ks.length) continue;
      if (HP.filt && HP.filt.active() && !HP.filt.pass(it.b, HP.warna.get(it.b))) continue;
      var a = map.latLngToContainerPoint([it.bb[0], it.bb[1]]), b = map.latLngToContainerPoint([it.bb[2], it.bb[3]]);
      if (Math.abs(a.x - b.x) < 14 || Math.abs(a.y - b.y) < 22) continue;
      var c = map.latLngToContainerPoint(it.c); if (c.x < 0 || c.y < 0 || c.x > w || c.y > h) continue;
      for (j = 0; j < ks.length; j++) out.push([D.ekCol(ks[j]), c.x + (j - (ks.length - 1) / 2) * 15, c.y + 15]);
    }
    if (!out.length) return;
    ctx.font = '800 19px Roboto, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    out.forEach(function (o) { ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText('e', o[1], o[2]); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.strokeText('e', o[1], o[2]); ctx.fillStyle = o[0]; ctx.fillText('e', o[1], o[2]); });
  }
  function drawColors(vis, w, h) {
    var set = HP.D.set, letters = [], i;
    ctx.lineJoin = 'round';
    for (i = 0; i < vis.length; i++) {
      var it = vis[i], st = HP.warna.get(it.b); if (!st) continue;
      if (HP.filt && !HP.filt.pass(it.b, st)) continue;
      var a = map.latLngToContainerPoint([it.bb[0], it.bb[1]]), b = map.latLngToContainerPoint([it.bb[2], it.bb[3]]);
      var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y), bw = x1 - x0, bh = y1 - y0;
      if (bw < 1.5 && bh < 1.5) continue;
      pathOf(it);
      if (st.fill) { ctx.fillStyle = HP.warna.rgba(st.fill, st.alpha); ctx.fill(); }
      if (st.hatch && bw > 8 && bh > 8) { ctx.save(); ctx.clip(); hatch(it, st.hcol, st.hatch === 3 ? 3 : st.hatch === 2, x0, y0, x1, y1); ctx.restore(); pathOf(it); }
      if (st.bcol) {
        var tw = Math.max(1, Math.min(set.border, Math.min(bw, bh) * 0.22));
        ctx.save(); ctx.clip(); ctx.strokeStyle = st.bcol; ctx.lineWidth = tw * 2; ctx.stroke(); ctx.restore();
        pathOf(it); ctx.strokeStyle = st.bcol; ctx.lineWidth = 2; ctx.stroke();
      }
      if (st.letter && bw > 16 && bh > 16) { var c = map.latLngToContainerPoint(it.c); if (c.x > 0 && c.y > 0 && c.x < w && c.y < h) letters.push([st.letter, c.x, c.y]); }
    }
    if (letters.length) {
      ctx.font = '800 17px Roboto, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.fillStyle = '#fff';
      letters.forEach(function (l) { ctx.strokeText(l[0], l[1], l[2]); ctx.fillText(l[0], l[1], l[2]); });
    }
    drawEk(vis, w, h);
  }
  function draw() {
    if (!cv || !map) return;
    var sz = map.getSize(), w = sz.x, h = sz.y, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.__w !== w || cv.__h !== h || cv.__d !== dpr) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv.__w = w; cv.__h = h; cv.__d = dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
    var z = map.getZoom(); if (!items.length) { drawSel(); return; }
    var nw = map.containerPointToLatLng([0, 0]), se = map.containerPointToLatLng([w, h]), vn = nw.lat, vs = se.lat, vw = nw.lng, ve = se.lng, vis = [], i, k;
    for (i = 0; i < items.length; i++) { var bb = items[i].bb; if (bb[2] < vs || bb[0] > vn || bb[3] < vw || bb[1] > ve) continue; vis.push(items[i]); }
    if (opt.colors && HP.warna && vis.length < 1500) drawColors(vis, w, h);
    if (marked.length) { ctx.lineJoin = 'round'; for (i = 0; i < vis.length; i++) if (marked.indexOf(vis[i].b) >= 0) { pathOf(vis[i]); ctx.fillStyle = 'rgba(37,99,235,.42)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#1D4ED8'; ctx.lineWidth = 3; ctx.stroke(); } }
    drawSel();
    if (z < MINZ) return;
    if (hl) { var hp = hl.p, hs = map.latLngToContainerPoint([hp[0], hp[1]]), kq; ctx.beginPath(); ctx.moveTo(hs.x, hs.y); for (kq = 2; kq < hp.length; kq += 2) { hs = map.latLngToContainerPoint([hp[kq], hp[kq + 1]]); ctx.lineTo(hs.x, hs.y); } ctx.closePath(); ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#F5C518'; ctx.lineWidth = 3.5; ctx.stroke(); }
    if (opt.outline) {
      ctx.beginPath();
      vis.forEach(function (it) { var p = it.p, s0 = map.latLngToContainerPoint([p[0], p[1]]), kk; ctx.moveTo(s0.x, s0.y); for (kk = 2; kk < p.length; kk += 2) { s0 = map.latLngToContainerPoint([p[kk], p[kk + 1]]); ctx.lineTo(s0.x, s0.y); } ctx.closePath(); });
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(55,65,81,.9)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (!opt.labels || z < LABZ) return;
    var fs = z >= 19 ? 14 : (z >= 18 ? 13 : 12), rects = [];
    ctx.font = '700 ' + fs + 'px Roboto, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.strokeStyle = opt.light ? 'rgba(255,255,255,.95)' : 'rgba(0,0,0,.85)'; ctx.fillStyle = opt.light ? '#111827' : '#fff';
    for (i = 0; i < vis.length; i++) {
      var v = vis[i], c = map.latLngToContainerPoint(v.c);
      if (c.x < 0 || c.y < 0 || c.x > w || c.y > h) continue;
      var tw = ctx.measureText(HP.D.nb(v.b.name)).width + 4, gap = fs + 3, offs = [[0, 0], [0, gap], [0, -gap], [tw * 0.7, 0], [-tw * 0.7, 0], [0, 2 * gap], [0, -2 * gap]], ox = 0, oy = 0, x0, y0, hit = true, oi;
      for (oi = 0; oi < offs.length && hit; oi++) {
        ox = offs[oi][0]; oy = offs[oi][1]; x0 = c.x + ox - tw / 2; y0 = c.y + oy - fs / 2 - 1; hit = false;
        for (k = 0; k < rects.length; k++) { var r = rects[k]; if (x0 < r[0] + r[2] && x0 + tw > r[0] && y0 < r[1] + r[3] && y0 + fs + 2 > r[1]) { hit = true; break; } }
      }
      if (hit) continue;
      c = { x: c.x + ox, y: c.y + oy };
      rects.push([x0, y0, tw, fs + 2]); ctx.strokeText(HP.D.nb(v.b.name), c.x, c.y); ctx.fillText(HP.D.nb(v.b.name), c.x, c.y);
    }
  }
  function find(lat, lng) { for (var i = 0; i < items.length; i++) { var bb = items[i].bb; if (lat < bb[0] || lat > bb[2] || lng < bb[1] || lng > bb[3]) continue; if (inPoly(lat, lng, items[i].p)) return items[i].b; } return null; }

  HP.blokmap = {
    attach: function (m, tap) {
      map = m; onTap = tap; cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:450'; ctx = cv.getContext('2d');
      m.getContainer().appendChild(cv);
      m.on('move', schedule); m.on('moveend', schedule); m.on('resize', schedule);
      m.on('zoomend', function () { cv.style.visibility = 'visible'; schedule(); });
      m.on('zoomstart', function () { cv.style.visibility = 'hidden'; });
      m.on('click', function (e) { var b = find(e.latlng.lat, e.latlng.lng); if (onTap) onTap(b || null); });
    },
    set: function (blocks) { prep(blocks); schedule(); },
    flash: function (blk) { var it = null; for (var i = 0; i < items.length; i++) if (items[i].b === blk) { it = items[i]; break; } if (!it) return; hl = it; clearTimeout(hlT); hlT = setTimeout(function () { hl = null; schedule(); }, 8000); map.fitBounds([[it.bb[0], it.bb[1]], [it.bb[2], it.bb[3]]], { padding: [60, 60], maxZoom: 19 }); schedule(); },
    select: function (blk) { sel = null; if (blk) for (var i = 0; i < items.length; i++) if (items[i].b === blk) { sel = items[i]; break; } schedule(); },
    mark: function (arr) { marked = arr || []; schedule(); },
    refresh: function () { schedule(); },
    options: function (o) { opt.colors = !!o.colors; opt.outline = !!o.outline; opt.labels = o.labels !== false; opt.light = !!o.light; schedule(); }
  };
})();
