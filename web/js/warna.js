/* HZ Plant - aturan warna blok (mode Peta): tahap, rencana (arsir + A/B/C), sedang dikerjakan (arsir silang), selesai terang 15 hari lalu redup tahap berikutnya, border = warna bulan */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, STG = ['pre', 'spot', 'p1', 'p2', 'p3'], idx = {}, cache = {};
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function parse(t) { var a = String(t).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function build() {
    var D = HP.D; idx = {}; cache = {};
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { (idx[b.name] = idx[b.name] || []).push({ w: w, ha: +b.ha || 0 }); }); });
  }
  function calc(blk) {
    var D = HP.D, recs = idx[blk.name]; if (!recs) return null;
    var from = D.cycleFrom(blk.name); if (from) recs = recs.filter(function (x) { return x.w.tgl >= from; }); if (!recs.length) return null;
    var st = D.set.stage, S = -1, i, r, now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var o = { fill: null, alpha: 0, hatch: 0, hcol: null, letter: '', bcol: null };
    recs.forEach(function (x) { if (x.w.jenis === 'krj') { var s = STG.indexOf(x.w.kat); if (s > S) S = s; } });
    if (S >= 0) {
      var cum = 0, tanpa = false, last = '';
      recs.forEach(function (x) { if (x.w.jenis === 'krj' && x.w.kat === STG[S]) { cum += x.ha; if (x.w.cara === 'tanpa') tanpa = true; if (x.w.tgl > last) last = x.w.tgl; } });
      var done = tanpa || cum >= (+blk.ha || 0) - 0.05;
      o.bcol = D.set.month[+last.slice(5, 7) - 1];
      if (!done) { o.fill = st[STG[S]]; o.alpha = 0.55; o.hatch = 2; o.hcol = st[STG[S]]; }
      else {
        var days = Math.floor((t0 - parse(last)) / 864e5);
        if (tanpa || days > 15) { if (S + 1 <= 4) { o.fill = st[STG[S + 1]]; o.alpha = 0.28; } }
        else { o.fill = st[STG[S]]; o.alpha = 0.7; }
      }
    }
    var pl = null;
    recs.forEach(function (x) { if (x.w.jenis === 'rcn' && STG.indexOf(x.w.kat) > S && (!pl || x.w.tgl > pl.tgl)) pl = x.w; });
    if (pl) { if (!o.hatch) o.hatch = 1; o.hcol = st[pl.kat]; o.letter = D.abc(pl.tgl); if (!o.bcol) o.bcol = st[pl.kat]; }
    return (o.fill || o.hatch || o.bcol) ? o : null;
  }
  HP.warna = {
    build: build,
    get: function (blk) { var n = blk.name; if (!(n in cache)) cache[n] = calc(blk); return cache[n]; },
    rgba: hexA
  };
})();
