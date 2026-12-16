/* HZ Plant - Performa vendor / mandor / sub: ha per orang, herbisida per siklus, ulang. Hanya Post 1-3 manual.
   Dropdown 3 tingkat: vendor/sub > Ringan/Sedang/Berat > rincian herbisida. Ulang dibebankan ke pekerjaan aslinya: 80+15 / 10+2 */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root, S = { from: '', to: '', pg: '' }, op = {}, init = false;
  var TK = ['r', 's', 'b'];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function num(n) { n = Math.round(n * 10) / 10; return String(n).replace('.', ','); }   // herbisida: 1 desimal bila ada pecahan
  function nh(n) { return D.fmt(n, 2); }                                                 // ha: 2 desimal
  function unit(h) { return h && h.sat === 'kg' ? 'kg' : 'L'; }
  function nw() { return { ha: 0, ulHa: 0, dayHa: {}, herb: {} }; }
  function addHerb(map, w, b, ul) {
    (w.herb || []).forEach(function (h) {
      var a = (+h.dose || 0) * (+b.ha || 0), k = h.n || '-', o = map[k] = map[k] || { u: unit(h), base: 0, ul: 0 };
      if (ul) o.ul += a; else o.base += a;
    });
  }
  // total herbisida per satuan: [{u, base, ul}]
  function tot(map) {
    var s = { L: { base: 0, ul: 0 }, kg: { base: 0, ul: 0 } };
    Object.keys(map).forEach(function (k) { var o = map[k], t = s[o.u]; t.base += o.base; t.ul += o.ul; });
    return s;
  }
  function fmtAmt(base, ul, u) { return num(base) + (ul > 0.04 ? '+' + num(ul) : '') + ' ' + u; }
  function fmtTot(map) {
    var s = tot(map), p = [];
    ['L', 'kg'].forEach(function (u) { if (s[u].base > 0 || s[u].ul > 0) p.push(fmtAmt(s[u].base, s[u].ul, u)); });
    return p.length ? p.join(' / ') : '-';
  }
  function compute() {
    var ix = D.ulangIx(), recs = [], skip = 0, elig = [], pg = {};
    D.works.forEach(function (w) {
      if (w.jenis !== 'krj' || w.cara !== 'manual' || !D.isPost(w.kat) || !w.vendor) return;
      (w.blok || []).forEach(function (b) { recs.push({ w: w, b: b, ref: D.ulangRef(w, b.name, ix) }); });
    });
    recs.forEach(function (r) { if (!r.ref) { if (r.w.tkt && +r.w.tenaga > 0) { elig.push(r); if (r.w.pengawas) pg[r.w.pengawas] = 1; } else skip++; } });
    var p1 = elig.filter(function (r) { return r.w.kat === 'p1'; }), pool = p1.length ? p1 : elig, mn = '';
    pool.forEach(function (r) { if (!mn || r.w.tgl < mn) mn = r.w.tgl; });
    var from = S.from || mn, to = S.to || today(), rows = {};
    function ok(r) { return (!from || r.w.tgl >= from) && (!to || r.w.tgl <= to) && (!S.pg || r.w.pengawas === S.pg); }
    elig.sort(function (a, b) { return (a.w.at || 0) - (b.w.at || 0); });
    elig.forEach(function (r) {
      if (!ok(r)) return;
      var w = r.w, k = w.vendor + '\u0001' + (w.sub || ''), row = rows[k] = rows[k] || { v: w.vendor, s: w.sub || '', tipe: w.tipe, days: {}, tk: {}, all: nw() };
      if (row.days[w.tgl] == null) row.days[w.tgl] = +w.tenaga;
      var t = row.tk[w.tkt] = row.tk[w.tkt] || nw();
      [row.all, t].forEach(function (o) { o.ha += +r.b.ha || 0; o.dayHa[w.tgl] = (o.dayHa[w.tgl] || 0) + (+r.b.ha || 0); addHerb(o.herb, w, r.b, false); });
    });
    recs.forEach(function (r) {   // pengulangan: ke pekerjaan aslinya
      if (!r.ref) return;
      var a = r.ref.w;
      if (!(a.tkt && +a.tenaga > 0)) { skip++; return; }
      if (!ok(r.ref) || (to && r.w.tgl > to)) return;
      var row = rows[a.vendor + '\u0001' + (a.sub || '')]; if (!row) return;
      [row.all, row.tk[a.tkt]].forEach(function (o) { if (!o) return; o.ulHa += +r.b.ha || 0; addHerb(o.herb, r.w, r.b, true); });
    });
    var list = Object.keys(rows).map(function (k) { return rows[k]; });
    list.forEach(function (row) {
      row.oh = 0; Object.keys(row.days).forEach(function (d) { row.oh += row.days[d]; });
      TK.forEach(function (k) {
        var t = row.tk[k]; if (!t) return; t.oh = 0;
        Object.keys(t.dayHa).forEach(function (d) { var dh = row.all.dayHa[d] || 0; if (dh > 0) t.oh += row.days[d] * t.dayHa[d] / dh; });
      });
    });
    list.sort(function (a, b) { return a.v < b.v ? -1 : a.v > b.v ? 1 : a.s < b.s ? -1 : a.s > b.s ? 1 : 0; });
    return { rows: list, skip: skip, from: from, to: to, mn: mn, pg: Object.keys(pg).sort(), n: elig.length };
  }
  function perOrang(o, oh) { return oh > 0 ? o.ha / oh : 0; }
  function ulPct(o) { return o.ha > 0 ? o.ulHa / o.ha * 100 : 0; }
  function meta(o, oh) { return nh(o.ha) + ' ha · ' + num(oh) + ' orang-hari · ulang ' + num(ulPct(o)) + '%' + (o.ulHa > 0 ? ' (' + nh(o.ulHa) + ' ha)' : ''); }

  function draw() {
    var C = compute(), h = '', pb = root.querySelector('.pb'), sc = pb.scrollTop;
    h += '<div class="pfc"><label>Dari<input type="date" data-f="from" value="' + esc(C.from) + '"></label><label>Sampai<input type="date" data-f="to" value="' + esc(C.to) + '"></label></div>';
    h += '<div class="pfc"><label>Pengawas<select data-f="pg"><option value="">Semua</option>' + C.pg.map(function (n) { return '<option' + (n === S.pg ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select></label><button class="btn sec" data-reset="1">Siklus ini</button></div>';
    h += '<div class="muted">Rentang otomatis dari hari pertama Post 1. Ha per orang = total ha ÷ total orang-hari (Tenaga satu hari dihitung sekali per vendor atau sub). Pengulangan bukan ha baru; herbisidanya ditulis tambahan di pekerjaan aslinya (80+15 / 10+2).</div>';
    if (!C.rows.length) h += '<div class="muted" style="padding:10px">Belum ada catatan Post 1-3 manual yang lengkap (vendor, Tenaga, tingkat) di rentang ini.</div>';
    C.rows.forEach(function (row) {
      var key = row.v + '|' + row.s, o = !!op[key], a = row.all;
      h += '<button class="pfr' + (row.s ? ' sb' : '') + '" data-r="' + esc(key) + '"><span class="pf1"><b>' + esc(row.v) + (row.s ? ' · ' + esc(row.s) : '') + (row.tipe === 'harian' ? ' <i>Harian</i>' : '') + '</b><span>' + nh(perOrang(a, row.oh)) + ' ha/org</span></span><span class="pf2">' + esc(fmtTot(a.herb)) + '</span><span class="pf3">' + esc(meta(a, row.oh)) + '</span><span class="pfa">' + HP.ic(o ? 'expand' : 'chev') + '</span></button>';
      if (o) TK.forEach(function (k) {
        var t = row.tk[k]; if (!t) return; var kk = key + '|' + k, o2 = !!op[kk];
        h += '<button class="pfr pt" data-r="' + esc(kk) + '"><span class="pf1"><b>' + D.TK[k] + '</b><span>' + nh(perOrang(t, t.oh)) + ' ha/org</span></span><span class="pf2">' + esc(fmtTot(t.herb)) + '</span><span class="pf3">' + esc(meta(t, t.oh)) + '</span><span class="pfa">' + HP.ic(o2 ? 'expand' : 'chev') + '</span></button>';
        if (o2) {
          var ks = Object.keys(t.herb).sort(); h += '<div class="pfd">';
          if (!ks.length) h += '<div class="muted">Tanpa herbisida tercatat.</div>';
          ks.forEach(function (n) { var x = t.herb[n]; h += '<div><span>' + esc(n) + '</span><b>' + esc(fmtAmt(x.base, x.ul, x.u)) + '</b></div>'; });
          h += '</div>';
        }
      });
    });
    if (C.skip) h += '<div class="muted">' + C.skip + ' catatan Post manual lama atau belum lengkap (tanpa Tenaga atau tingkat) tidak dihitung. Cara Mekanis dan Ekstra tidak dihitung.</div>';
    else h += '<div class="muted">Cara Mekanis dan Ekstra tidak dihitung.</div>';
    pb.innerHTML = h; pb.scrollTop = sc;
  }
  function open() {
    close(); if (!init) { S = { from: '', to: '', pg: '' }; init = true; }
    root = document.createElement('div'); root.className = 'cfm bpf inp lp pf'; document.body.appendChild(root);
    root.innerHTML = '<div><div class="ph phr">' + HP.ttl('b', 'Performa', 'PRF', 'Menu › Performa').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '<button class="ab ghost" data-x="1" aria-label="Tutup">' + HP.ic('close') + '</button></div><div class="pb"></div></div>';
    root.onclick = function (e) {
      if (e.target === root) { close(); return; }
      var t = e.target.closest && e.target.closest('button'); if (!t) return;
      if (t.getAttribute('data-x')) { close(); return; }
      if (t.getAttribute('data-reset')) { S = { from: '', to: '', pg: S.pg }; draw(); return; }
      var r = t.getAttribute('data-r'); if (r != null) { op[r] = !op[r]; draw(); }
    };
    root.onchange = function (e) { var f = e.target.getAttribute && e.target.getAttribute('data-f'); if (!f) return; S[f] = e.target.value; draw(); };
    draw();
  }
  function close() { if (root) root.remove(); root = null; init = false; op = {}; }
  HP.perf = { open: open, close: close, compute: compute, isOpen: function () { return !!root; } };
})();
