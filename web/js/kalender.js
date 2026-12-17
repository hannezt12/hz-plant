/* HZ Plant - kalender pekerjaan yang sudah dikerjakan: 3 penanda atas (Post 1-3), 2 bawah (Pre, Spot); tap hari = daftar + tambah pekerjaan di hari itu */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, Y, M, S;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], TOP = ['p1', 'p2', 'p3'], BOT = ['pre', 'spot'];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(y, m, d) { return y + '-' + p2(m + 1) + '-' + p2(d); }
  function today() { var d = new Date(); return ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function done() { return D.works.filter(function (w) { return w.jenis !== 'rcn'; }); }
  function dayName(t) { var a = t.split('-'); var d = new Date(+a[0], +a[1] - 1, +a[2]); return HR[d.getDay()] + ', ' + (+a[2]) + ' ' + BLN[+a[1] - 1] + ' ' + a[0]; }
  function cell(tg, mk, isSel, isToday, out) {
    function sq(k) { return '<i style="background:' + (mk && mk[k] ? D.set.stage[k] : 'transparent') + '"></i>'; }
    return '<button class="kc' + (isSel ? ' sel' : '') + (isToday ? ' td' : '') + (out ? ' out' : '') + '" data-d="' + tg + '"><u style="background:' + (mk && mk.p3 ? D.set.stage.p3 : 'transparent') + '"></u><b>' + (+tg.slice(8)) + '</b><span class="kr">' + ['pre', 'spot', 'p1', 'p2'].map(sq).join('') + '</span></button>';
  }
  var OG = {}, VW = null;
  function groups(ws) {
    var m = {}, o = [];
    ws.forEach(function (w) {
      var nm = w.vendor || (w.cara === 'mekanis' ? 'Mekanis (tanpa vendor)' : w.cara === 'tanpa' ? 'Tanpa pekerja' : 'Tanpa mandor/vendor'), tp = w.vendor && w.cara === 'manual' ? (w.tipe === 'harian' ? 'Harian' : 'Vendor') : '', key = nm + '|' + tp;
      var g = m[key]; if (!g) { g = m[key] = { key: key, nama: nm, tipe: tp, tenaga: 0, ha: 0, blok: {}, works: [] }; o.push(g); }
      g.works.push(w); if (w.cara === 'manual') g.tenaga += +w.tenaga || 0; w.blok.forEach(function (b) { g.ha += +b.ha || 0; g.blok[b.name] = w.kat; }); if (!w.blok.length && w.ex && w.ex.sat !== 'm') g.ha += +w.ex.v || 0;
    });
    return o;
  }
  // peta bersih: hanya poligon blok; blok kelompok berwarna tahap + nomor, lainnya putih tipis; geser + cubit
  function viewer(g) {
    closeVw(); var G = HP.kolase.util.geo(), el = document.createElement('div'); el.className = 'kvw';
    el.innerHTML = '<div class="kvh"><div><b>' + esc(g.nama) + '</b><small>' + D.fmt(g.ha) + ' ha · ' + Object.keys(g.blok).length + ' blok · ' + dmy(S) + '</small></div><button class="btn sec" data-vc="1">Tutup</button></div><canvas></canvas>';
    document.body.appendChild(el); var cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), dpr = window.devicePixelRatio || 1, W = 0, H = 0, sc = 1, ox = 0, oy = 0, X0 = 1e12, X1 = -1e12, Y0 = 1e12, Y1 = -1e12;
    G.items.forEach(function (it) { if (it.bb[0] < X0) X0 = it.bb[0]; if (it.bb[2] > X1) X1 = it.bb[2]; if (it.bb[1] < Y0) Y0 = it.bb[1]; if (it.bb[3] > Y1) Y1 = it.bb[3]; });
    var hit = G.items.filter(function (it) { return g.blok[it.b.name]; });
    function fit() { var bx0 = 1e12, bx1 = -1e12, by0 = 1e12, by1 = -1e12; (hit.length ? hit : G.items).forEach(function (it) { if (it.bb[0] < bx0) bx0 = it.bb[0]; if (it.bb[2] > bx1) bx1 = it.bb[2]; if (it.bb[1] < by0) by0 = it.bb[1]; if (it.bb[3] > by1) by1 = it.bb[3]; }); var top = 70; sc = Math.min(W * 0.9 / Math.max(1, bx1 - bx0), (H - top) * 0.9 / Math.max(1, by1 - by0)); ox = W / 2 - (bx0 + bx1) / 2 * sc; oy = top + (H - top) / 2 + (by0 + by1) / 2 * sc; }
    function px(q) { return [ox + q[0] * sc, oy - q[1] * sc]; }
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.lineJoin = 'round';
      function path(it) { ctx.beginPath(); it.P.forEach(function (q, i) { var p = px(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
      G.items.forEach(function (it) { if (g.blok[it.b.name]) return; var a = px([it.bb[0], it.bb[1]]), b = px([it.bb[2], it.bb[3]]); if (b[0] < 0 || a[0] > W || a[1] < 0 || b[1] > H) return; path(it); ctx.lineWidth = 0.6; ctx.strokeStyle = '#D1D5DB'; ctx.stroke(); });
      hit.forEach(function (it) { path(it); ctx.fillStyle = HP.warna.rgba(D.set.stage[g.blok[it.b.name]], 0.85); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#111827'; ctx.stroke(); });
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111827';
      hit.forEach(function (it) { var nm = it.b.name, pw = (it.bb[2] - it.bb[0]) * sc, fs = Math.min(15, pw * 0.9 / Math.max(3, nm.length * 0.62)); if (fs < 6) return; ctx.font = 'bold ' + fs.toFixed(1) + 'px sans-serif'; var p = px(it.c); ctx.fillText(nm, p[0], p[1]); });
    }
    function size() { var r = el.getBoundingClientRect(); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; fit(); draw(); }
    var P = {}, last = null;
    function zoom(f, cx, cy) { var n = Math.max(sc * 0.2, Math.min(sc * 400, sc * f)); f = n / sc; ox = cx - (cx - ox) * f; oy = cy - (cy - oy) * f; sc = n; draw(); }
    cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); P[e.pointerId] = [e.clientX, e.clientY]; last = null; });
    cv.addEventListener('pointermove', function (e) {
      if (!P[e.pointerId]) return; var ids = Object.keys(P), old = P[e.pointerId];
      if (ids.length === 1) { ox += e.clientX - old[0]; oy += e.clientY - old[1]; P[e.pointerId] = [e.clientX, e.clientY]; draw(); }
      else { var o2 = ids.filter(function (i) { return +i !== e.pointerId; })[0], q = P[o2], d0 = Math.hypot(old[0] - q[0], old[1] - q[1]); P[e.pointerId] = [e.clientX, e.clientY]; var d1 = Math.hypot(e.clientX - q[0], e.clientY - q[1]); if (d0 > 0) zoom(d1 / d0, (e.clientX + q[0]) / 2, (e.clientY + q[1]) / 2 - el.getBoundingClientRect().top); }
    });
    function up(e) { delete P[e.pointerId]; }
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
    el.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-vc]')) closeVw(); });
    VW = el; size(); window.addEventListener('resize', size); el._rs = size;
  }
  function closeVw() { if (VW) { window.removeEventListener('resize', VW._rs); VW.remove(); VW = null; } }
  function dmy(t) { return t.slice(8) + '-' + t.slice(5, 7) + '-' + t.slice(0, 4); }
  function view() {
    var first = new Date(Y, M, 1), lead = (first.getDay() + 6) % 7, n = new Date(Y, M + 1, 0).getDate(), pre = new Date(Y, M, 0).getDate(), map = {}, i, h;
    done().forEach(function (w) { (map[w.tgl] = map[w.tgl] || {})[w.kat] = 1; });
    h = '<div class="ph">' + HP.ttl('b', 'Kalender', 'KAL', 'Kalender').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '<span class="kdn">' + HR[new Date(S.slice(0, 4), +S.slice(5, 7) - 1, +S.slice(8)).getDay()] + '</span></div><div class="pb">';
    h += '<div class="kh"><button class="ab2" data-m="-1" aria-label="Bulan sebelumnya"><span class="rv">' + HP.ic('chev') + '</span></button><b>' + BLN[M] + ' ' + Y + '</b><button class="ab2" data-m="1" aria-label="Bulan berikutnya">' + HP.ic('chev') + '</button></div>';
    h += '<div class="kg kw">' + ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="kg">';
    var t = today(), cells = Math.ceil((lead + n) / 7) * 7;
    for (i = 0; i < cells; i++) {
      var d = i - lead + 1, y = Y, m = M, out = false;
      if (d < 1) { m = M - 1; if (m < 0) { m = 11; y--; } d = pre + d; out = true; } else if (d > n) { m = M + 1; if (m > 11) { m = 0; y++; } d = d - n; out = true; }
      var tg = ymd(y, m, d); h += cell(tg, map[tg], tg === S, tg === t, out);
    }
    h += '</div><div class="kl">' + ['pre', 'spot', 'p1', 'p2', 'p3'].map(function (k) { return '<span><i style="background:' + D.set.stage[k] + '"></i>' + esc(D.katName(k)) + '</span>'; }).join('') + '</div>';
    var ws = done().filter(function (w) { return w.tgl === S; }), ha = 0;
    ws.forEach(function (w) { w.blok.forEach(function (b) { ha += +b.ha || 0; }); });
    h += '<div class="muted kn">' + (ws.length ? ws.length + ' pekerjaan · ' + D.fmt(ha) + ' ha' : 'Belum ada pekerjaan') + '</div>';
    var G = groups(ws), many = G.length > 1;
    G.forEach(function (g) {
      var op = !many || OG[g.key];
      h += '<button class="kgh' + (op ? ' on' : '') + '" data-g="' + esc(g.key) + '"><span class="kgt"><b>' + esc(g.nama) + '</b><small>' + (g.tipe ? g.tipe + ' · ' : '') + (g.tenaga ? g.tenaga + ' orang · ' : '') + D.fmt(g.ha) + ' ha · ' + Object.keys(g.blok).length + ' blok</small></span><span class="kgc">' + HP.ic('chev', 22) + '</span></button>';
      if (!op) return;
      g.works.forEach(function (w) {
        h += '<div class="kw2"><div class="kt"><i class="kd" style="background:' + (D.set.stage[w.kat] || D.ekCol(w.kat)) + '"></i><b>' + esc(D.katName(w.kat)) + '</b> · ' + esc(D.caraName(w.cara)) + (w.sub ? ' · ' + esc(w.sub) : '') + (w.cara === 'manual' && w.tenaga ? ' · ' + w.tenaga + ' orang' : '') + '</div><div class="kb">' +
          (w.blok.length ? w.blok.map(function (b) { return '<button class="chip" data-we="' + w.id + '" data-bn="' + esc(b.name) + '"><b>' + esc(HP.D.nb(b.name)) + '</b> ' + D.fmt(b.ha) + ' ha</button>'; }).join('') : '<button class="chip" data-we="' + w.id + '" data-bn=""><b>' + esc(w.lok || 'tanpa blok') + '</b> ' + (w.ex ? D.fmt(w.ex.v) + (w.ex.sat === 'm' ? ' m' : ' ha') : '') + '</button>') + (w.lok && w.blok.length ? '<small class="muted"> ' + esc(w.lok) + '</small>' : '') + '</div></div>';
      });
      h += '<button class="btn sec kvp" data-vp="' + esc(g.key) + '">Lihat di peta</button>';
    });
    h += '</div><div class="pf"><div class="g2"><button class="btn sec" data-close="1">Tutup</button><button class="btn" data-add="1">Input pekerjaan</button></div></div>';
    return h;
  }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; }
  function close() { if (VW) { closeVw(); return; } if (root) root.remove(); root = null; }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
    if (g('data-m')) { M += +g('data-m'); if (M < 0) { M = 11; Y--; } if (M > 11) { M = 0; Y++; } S = ymd(Y, M, 1); render(); return; }
    if (g('data-d')) { S = g('data-d'); OG = {}; var a = S.split('-'); Y = +a[0]; M = +a[1] - 1; render(); return; }
    if (g('data-g')) { OG[g('data-g')] = !OG[g('data-g')]; render(); return; }
    if (g('data-vp')) { var gg = groups(done().filter(function (w) { return w.tgl === S; })).filter(function (x) { return x.key === g('data-vp'); })[0]; if (gg) viewer(gg); return; }
    if (g('data-we')) { HP.input.edit(g('data-we'), g('data-bn')); return; }
    if (g('data-add')) { if (!HP.blocks().length) { HP.toast('Impor blok dulu'); return; } HP.input.open('krj', S); return; }
    if (g('data-close')) close();
  }
  HP.kalender = {
    open: function () { if (root) close(); var d = new Date(); Y = d.getFullYear(); M = d.getMonth(); S = today(); OG = {}; root = document.createElement('div'); root.setAttribute('data-bk', 'kalender'); root.className = 'cfm bpf inp kal'; document.body.appendChild(root); root.addEventListener('click', onClick); render(); },
    refresh: function () { if (root) render(); }, hide: function (h) { if (root) root.style.display = h ? 'none' : ''; }, isOpen: function () { return !!root; }, close: close
  };
})();
