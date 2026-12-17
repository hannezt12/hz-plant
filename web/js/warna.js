/* HZ Plant - aturan warna blok (mode Peta) dan analisis siklus per blok:
   tahap, rencana (arsir + A/B/C), sedang dikerjakan (arsir silang), selesai terang 15 hari lalu redup tahap berikutnya,
   survei Ulang (arsir + U), kunci tahap, border = warna bulan */
(function () {
  'use strict';
  function DU(k) { return window.HP && HP.dur ? HP.dur.get(k) : { sv0: 3, sv1: 10, wrn: 15, gap: 7 }[k]; }
  var HP = window.HP = window.HP || {}, STG = ['pre', 'spot', 'p1', 'p2', 'p3'], idx = {}, cache = {}, byName = {};
  function hexA(h, a) { var n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function parse(t) { var a = String(t).split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function build() {
    var D = HP.D; idx = {}; cache = {}; byName = {};
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { (idx[b.name] = idx[b.name] || []).push({ w: w, ha: +b.ha || 0 }); }); });
    HP.blocks().forEach(function (b) { byName[b.name] = b; });
  }
  // analisis satu blok pada siklus berjalan
  function analyze(blk) {
    var D = HP.D, all = idx[blk.name] || [], from = D.cycleFrom(blk.name);
    var recs = from ? all.filter(function (x) { return x.w.tgl >= from; }) : all;
    var sv = D.survOf(blk.name).filter(function (x) { return !from || x.tgl >= from; });
    var A = { blk: blk, recs: recs, S: -1, cum: [0, 0, 0, 0, 0], last: ['', '', '', '', ''], lastW: null, tanpa: [false, false, false, false, false], pend: [null, null, null, null, null], ulangN: [0, 0, 0, 0, 0], plan: null, area: +blk.ha || 0 };
    recs.forEach(function (x) {
      if (x.w.jenis !== 'krj') return;
      var k = STG.indexOf(x.w.kat); if (k < 0) return;
      if (k > A.S) A.S = k;
      A.cum[k] += x.ha; if (x.w.tgl > A.last[k]) { A.last[k] = x.w.tgl; if (k === A.S || !A.lastW) A.lastW = x.w; }
      if (x.w.cara === 'tanpa') A.tanpa[k] = true;
    });
    if (A.S >= 0) { var lw = null; recs.forEach(function (x) { if (x.w.jenis === 'krj' && STG.indexOf(x.w.kat) === A.S && (!lw || x.w.tgl >= lw.tgl)) lw = x.w; }); A.lastW = lw; }
    // survei: Ulang yang belum selesai diulang
    var k;
    for (k = 0; k < 5; k++) {
      var s = sv.filter(function (x) { return x.kat === STG[k]; }); if (!s.length) continue;
      s.forEach(function (x) { if (x.hasil === 'ulang') A.ulangN[k]++; });
      var ls = s[s.length - 1]; A.sv = A.sv || {}; A.sv[k] = ls;
      if (ls.hasil === 'ulang') {
        var rep = 0; recs.forEach(function (x) { if (x.w.jenis === 'krj' && x.w.kat === STG[k] && x.w.tgl > ls.tgl) rep += x.ha; });
        var need = (+ls.pct || 100) / 100 * A.area;
        if (rep < need - 0.05) A.pend[k] = { need: need, cum: rep, sv: ls };
      }
    }
    // rencana yang masih berlaku: tahap lebih lanjut dari tahap berjalan
    recs.forEach(function (x) { if (x.w.jenis !== 'rcn') return; var pk = STG.indexOf(x.w.kat); if (pk <= A.S) return; var ck = A.plan ? STG.indexOf(A.plan.kat) : 9; if (pk < ck || (pk === ck && x.w.tgl > A.plan.tgl)) A.plan = x.w; });
    // selesai?
    A.done = A.S >= 0 && !A.pend[A.S] && (A.tanpa[A.S] || A.cum[A.S] >= A.area - 0.05);
    A.days = A.S >= 0 && A.last[A.S] ? Math.floor((today() - parse(A.last[A.S])) / 864e5) : -1;
    // perlu survei: Post 1-3 selesai, hari 3-10, belum disurvei sesudah pengerjaan terakhir
    A.needSurvey = false; A.svNow = null; A.ulW = false; A.svOk = false;
    if (A.S >= 2) {
      var lsS = A.sv && A.sv[A.S];
      sv.forEach(function (x) { if (x.kat === STG[A.S] && x.tgl >= A.last[A.S]) A.svNow = x; });
      // pekerjaan terakhir adalah pengulangan (sesudah survei Ulang) = tidak disurvei lagi
      A.ulW = !!(lsS && lsS.hasil === 'ulang' && A.last[A.S] > lsS.tgl);
      // siap tahap berikutnya: survei Berhasil atau pengulangan sudah penuh
      A.svOk = !!((A.svNow && A.svNow.hasil === 'ok') || (A.ulW && A.done));
    }
    if (A.S >= 2 && A.done && !A.tanpa[A.S] && A.lastW && !A.ulW) {
      var nonchem = A.S === 2 && A.lastW.cara === 'mekanis' && A.lastW.kim === false;
      if (!nonchem && !A.svNow && A.days >= DU('sv0') && A.days <= DU('sv1')) A.needSurvey = true;
    }
    return A;
  }
  function info(name) { var b = byName[name]; if (!b) return null; return analyze(b); }
  function calc(blk) {
    var D = HP.D, st = D.set.stage, A = analyze(blk);
    if (!A.recs.length) return null;
    var o = { S: A.S, plan: A.plan ? STG.indexOf(A.plan.kat) : -1, done: A.done, fill: null, alpha: 0, hatch: 0, hcol: null, letter: '', bcol: null, ulang: false, need: A.needSurvey, lastW: A.lastW, A: A };
    if (A.S >= 0) {
      o.bcol = D.set.month[+A.last[A.S].slice(5, 7) - 1];
      var pe = A.pend[A.S];
      if (pe) { o.ulang = true; o.fill = st[STG[A.S]]; o.alpha = 0.22; o.hatch = 3; o.hcol = st[STG[A.S]]; o.letter = 'U'; }
      else if (!A.done) { o.fill = st[STG[A.S]]; o.alpha = 0.55; o.hatch = 2; o.hcol = st[STG[A.S]]; }
      else if (A.tanpa[A.S] || A.svOk || A.days > DU('wrn')) { if (A.S + 1 <= 4) { o.fill = st[STG[A.S + 1]]; o.alpha = 0.28; } }
      else { o.fill = st[STG[A.S]]; o.alpha = 0.7; }
      for (var k = 0; k < A.S; k++) if (A.pend[k]) { o.ulang = true; o.hatch = 3; o.hcol = st[STG[k]]; if (!o.letter) o.letter = 'U'; }
    }
    if (A.plan) { var pk = STG.indexOf(A.plan.kat); if (!o.hatch) { o.hatch = 1; o.hcol = st[A.plan.kat]; } if (!o.letter) o.letter = D.abc(A.plan.tgl); if (!o.bcol) o.bcol = st[A.plan.kat]; }
    return o;
  }
  // tahap tertutup bila selesai (ha penuh atau "tanpa") atau terlewati tahap berikutnya; Ulang yang belum selesai = belum tertutup
  function closed(A, k) { if (A.pend[k]) return false; return k < A.S || A.tanpa[k] || (A.area > 0 && A.cum[k] >= A.area - 0.05); }
  // jendela 3 tahap: mulai dari tahap pertama yang belum tertutup
  function win(A) { var w = 0; while (w < 5 && closed(A, w)) w++; return w; }
  // '' = boleh; 'lewat' = sudah tertutup; 'jauh' = belum terbuka
  function reason(name, k, rc) { var A = info(name); if (!A) return ''; if (closed(A, k)) return 'lewat'; return !rc && k > win(A) + 2 ? 'jauh' : ''; }
  function addDays(t, n) { var d = parse(t); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // rencana tahap k pada tanggal tgl harus >= 7 hari setelah tanggal terakhir tahap-tahap sebelumnya (dikerjakan bila ada, rencana bila belum); '' = boleh, selain itu tanggal paling cepat
  function gap(name, k, tgl) {
    var A = info(name); if (!A || !tgl) return ''; var ref = '', j;
    for (j = 0; j < k; j++) {
      var d = A.last[j];
      if (!d) A.recs.forEach(function (x) { if (x.w.jenis === 'rcn' && x.w.kat === STG[j] && x.w.tgl > (d || '')) d = x.w.tgl; });
      if (d && d > ref) ref = d;
    }
    if (!ref) return ''; var min = addDays(ref, DU('gap')); return tgl < min ? min : '';
  }
  // aturan rantai rencana (tidak dibatasi durasi): tahap k perlu rencana/pekerjaan/tanpa tahap k-1, dan tanggalnya sesudah tahap k-1
  var NM = ['Pre', 'Spot', 'Post 1', 'Post 2', 'Post 3'];
  function dmy(t) { var a = t.split('-'); return a[2] + '/' + a[1] + '/' + a[0]; }
  function planCheck(name, k, tgl) {
    var A = info(name); if (!A || k < 1) return ''; var j = k - 1, ref = '', has = j < A.S || A.tanpa[j];
    A.recs.forEach(function (x) { if (STG.indexOf(x.w.kat) === j) { has = true; if (x.w.tgl > ref) ref = x.w.tgl; } });
    if (!has) return 'belum ada rencana ' + NM[j];
    if (ref && tgl && tgl <= ref) return 'tanggal harus sesudah ' + NM[j] + ' (' + dmy(ref) + ')';
    return '';
  }
  function passed(name, k, rc) { return reason(name, k, rc) !== ''; }
  // tahap terkunci untuk sekumpulan blok: terkunci bila tidak boleh untuk SEMUA blok
  function lock(names, rc) {
    var lk = [true, true, true, true, true];
    if (!names.length) return [false, false, false, false, false];
    names.forEach(function (n) { for (var k = 0; k < 5; k++) if (!passed(n, k, rc)) lk[k] = false; });
    return lk;
  }
  // jumlah ha per tahap: rencana dan dikerjakan, untuk blok yang lolos fn
  function stats(fn) {
    var r = { rcn: [0, 0, 0, 0, 0], krj: [0, 0, 0, 0, 0], n: 0, ha: 0 };
    HP.blocks().forEach(function (b) {
      if (fn && !fn(b)) return;
      var A = analyze(b); if (!A.recs.length) return;
      if (A.plan) r.rcn[STG.indexOf(A.plan.kat)] += A.area;
      for (var k = 0; k < 5; k++) if (A.cum[k] > 0 || A.tanpa[k]) r.krj[k] += Math.min(A.cum[k] || A.area, A.area);
    });
    return r;
  }
  HP.warna = {
    build: build,
    get: function (blk) { var n = blk.name; if (!(n in cache)) cache[n] = calc(blk); return cache[n]; },
    info: info, gap: gap, planCheck: planCheck, lock: lock, passed: passed, reason: reason, stats: stats, analyze: analyze, STG: STG,
    rgba: hexA
  };
})();
