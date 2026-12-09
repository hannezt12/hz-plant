/* HZ Plant - batas geser mode Peta: titik tengah layar tidak boleh keluar dari cangkang terluar semua blok + 20% (cocok untuk peta miring) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, MARGIN = 0.2, hull = null, r = 0, lat0 = 0, lng0 = 0, kx = 1, ky = 110540, map = null, pre = null, hooked = null;

  function proj(lat, lng) { return [(lng - lng0) * kx, (lat - lat0) * ky]; }
  function unproj(p) { return [lat0 + p[1] / ky, lng0 + p[0] / kx]; }
  function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
  function hullOf(pts) { // rantai monoton
    pts = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop(); return lo.concat(up);
  }
  function inside(p) {
    var c = false, n = hull.length, i, j = n - 1;
    for (i = 0; i < n; i++) { var a = hull[i], b = hull[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; j = i; }
    return c;
  }
  function nearestOnHull(p) {
    var best = null, bd = Infinity, n = hull.length, i;
    for (i = 0; i < n; i++) {
      var a = hull[i], b = hull[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
      var q = [a[0] + t * dx, a[1] + t * dy], d = Math.hypot(p[0] - q[0], p[1] - q[1]);
      if (d < bd) { bd = d; best = q; }
    }
    return { q: best, d: bd };
  }
  // titik terdekat di daerah yang boleh (cangkang + margin); null bila sudah di dalam
  function clamp(lat, lng) {
    if (!hull) return null;
    var p = proj(lat, lng); if (inside(p)) return null;
    var n = nearestOnHull(p); if (n.d <= r + 1) return null;
    var k = (r * 0.98) / n.d; return [n.q[0] + (p[0] - n.q[0]) * k, n.q[1] + (p[1] - n.q[1]) * k];
  }
  function build(blocks) {
    var pts = [], i, k;
    for (i = 0; i < blocks.length; i++) for (k = 0; k < blocks[i].pts.length; k++) pts.push(blocks[i].pts[k]);
    if (pts.length < 3) { hull = null; return; }
    var s = 90, w = 180, n = -90, e = -180;
    pts.forEach(function (q) { if (q[0] < s) s = q[0]; if (q[0] > n) n = q[0]; if (q[1] < w) w = q[1]; if (q[1] > e) e = q[1]; });
    lat0 = (s + n) / 2; lng0 = (w + e) / 2; kx = 111320 * Math.cos(lat0 * Math.PI / 180);
    var m = pts.map(function (q) { return proj(q[0], q[1]); });
    hull = hullOf(m);
    var xs = hull.map(function (q) { return q[0]; }), ys = hull.map(function (q) { return q[1]; });
    r = MARGIN * Math.max(Math.max.apply(null, xs) - Math.min.apply(null, xs), Math.max.apply(null, ys) - Math.min.apply(null, ys));
  }
  function onPre() { // tahan saat digeser: kelebihan hanya ikut 25% (kental)
    try {
      var dr = map.dragging._draggable, size = map.getSize(), np = dr._newPos;
      var cl = map.layerPointToLatLng(size.divideBy(2).subtract(np)), c = clamp(cl.lat, cl.lng);
      if (!c) return;
      var p = proj(cl.lat, cl.lng), nr = unproj([c[0] + (p[0] - c[0]) * 0.25, c[1] + (p[1] - c[1]) * 0.25]);
      var lp = map.latLngToLayerPoint(nr), want = size.divideBy(2).subtract(lp);
      dr._newPos = want;
    } catch (e) {}
  }
  var snapping = false;
  function snap() { // setelah lepas / zoom: kembalikan ke tepi daerah
    if (!map || !hull || snapping) return;
    var cn = map.getCenter(), c = clamp(cn.lat, cn.lng); if (!c) return;
    snapping = true; map.once('moveend', function () { snapping = false; });
    map.panTo(unproj(c), { animate: true, duration: 0.3 });
  }
  HP.batas = {
    on: function (m, blocks) {
      HP.batas.off(); map = m; build(blocks); if (!hull) return false;
      map.on('moveend', snap);
      try { hooked = map.dragging._draggable; hooked.on('predrag', onPre); } catch (e) { hooked = null; }
      snap(); return true;
    },
    off: function () { if (map) map.off('moveend', snap); if (hooked) { try { hooked.off('predrag', onPre); } catch (e) {} } hooked = null; hull = null; }
  };
})();
