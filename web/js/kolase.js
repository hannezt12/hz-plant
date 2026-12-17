/* HZ Plant - kolase sketsa blok untuk vendor/tenaga: 1 lembar = 1 vendor + kategori + tanggal; 2 atau 4 panel per lembar;
   tiap panel = 1 blok di tengah, jendela 1/9 peta (pilihan 1/4, 1/9, 1/16, 1/25), kotak nomor kanan bawah; kirim PNG / PDF */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, K = null, picking = false, tm = 0;
  var PW = 1240, PH = 1754, DEN = [4, 9, 16, 25];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function totalHa() { return K.blok.reduce(function (s, b) { return s + (+b.ha || 0); }, 0); }
  function hexA(h, a) { return HP.warna.rgba(h, a); }

  // ---------- proyeksi (meter) ----------
  function geo() {
    var bl = HP.blocks(), s = 90, n = -90, w = 180, e = -180;
    bl.forEach(function (b) { b.pts.forEach(function (q) { if (q[0] < s) s = q[0]; if (q[0] > n) n = q[0]; if (q[1] < w) w = q[1]; if (q[1] > e) e = q[1]; }); });
    var lat0 = (s + n) / 2, lng0 = (w + e) / 2, kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110540;
    var items = bl.map(function (b) {
      var P = b.pts.map(function (q) { return [(q[1] - lng0) * kx, (q[0] - lat0) * ky]; }), x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12, a = 0, cx = 0, cy = 0, i, j;
      P.forEach(function (q) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; });
      for (i = 0, j = P.length - 1; i < P.length; j = i++) { var f = P[j][0] * P[i][1] - P[i][0] * P[j][1]; a += f; cx += (P[j][0] + P[i][0]) * f; cy += (P[j][1] + P[i][1]) * f; }
      if (Math.abs(a) > 1e-6) { cx /= 3 * a; cy /= 3 * a; } else { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; }
      if (cx < x0 || cx > x1 || cy < y0 || cy > y1) { cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; }
      return { b: b, P: P, bb: [x0, y0, x1, y1], c: [cx, cy] };
    });
    var X0 = 1e12, X1 = -1e12, Y0 = 1e12, Y1 = -1e12;
    items.forEach(function (it) { if (it.bb[0] < X0) X0 = it.bb[0]; if (it.bb[2] > X1) X1 = it.bb[2]; if (it.bb[1] < Y0) Y0 = it.bb[1]; if (it.bb[3] > Y1) Y1 = it.bb[3]; });
    return { items: items, W: X1 - X0, H: Y1 - Y0, by: items.reduce(function (m, it) { m[it.b.name] = it; return m; }, {}) };
  }

  // ---------- gambar satu panel ----------
  function panel(ctx, G, x, y, w, h, name, num, den, kat) {
    var T = G.by[name]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h);
    if (!T) { ctx.fillStyle = '#6B7280'; ctx.font = '24px sans-serif'; ctx.fillText('Blok tidak ditemukan', x + 20, y + h / 2); ctx.restore(); return; }
    var k = Math.sqrt(den), s = Math.max(G.W / w, G.H / h) / k, tw = T.bb[2] - T.bb[0], th = T.bb[3] - T.bb[1];
    s = Math.max(s, tw / (w * 0.7), th / (h * 0.7));
    var cx = (T.bb[0] + T.bb[2]) / 2, cy = (T.bb[1] + T.bb[3]) / 2, hw = w * s / 2, hh = h * s / 2;
    function px(q) { return [x + w / 2 + (q[0] - cx) / s, y + h / 2 - (q[1] - cy) / s]; }
    var vis = G.items.filter(function (it) { return it !== T && it.bb[2] >= cx - hw && it.bb[0] <= cx + hw && it.bb[3] >= cy - hh && it.bb[1] <= cy + hh; });
    function path(it) { ctx.beginPath(); it.P.forEach(function (q, i) { var p = px(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
    ctx.lineJoin = 'round';
    vis.forEach(function (it) { path(it); ctx.fillStyle = '#F3F4F6'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#6B7280'; ctx.stroke(); });
    path(T); ctx.fillStyle = hexA(D.set.stage[kat] || '#F28C00', 0.55); ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#111827'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111827';
    // nomor tetangga: satu ukuran tetap (FS); yang tidak muat atau bertabrakan tidak digambar
    var FS = 16, used = [], tpp = px(T.c); ctx.font = 'bold 30px sans-serif'; var tww = ctx.measureText(name).width; used.push([tpp[0] - tww / 2 - 4, tpp[1] - 20, tpp[0] + tww / 2 + 4, tpp[1] + 20]);
    used.push([x, y, x + w * 0.55, y + 54], [x, y + h - 62, x + w * 0.34, y + h], [x + w - 66, y + h - 66, x + w, y + h]);
    ctx.font = FS + 'px sans-serif';
    vis.forEach(function (it) {
      var pw = (it.bb[2] - it.bb[0]) / s, ph = (it.bb[3] - it.bb[1]) / s, nm = D.nb(it.b.name), tw3 = ctx.measureText(nm).width, p = px(it.c);
      if (tw3 > pw * 0.95 || ph < FS + 4) return;
      var r = [p[0] - tw3 / 2 - 2, p[1] - FS / 2 - 2, p[0] + tw3 / 2 + 2, p[1] + FS / 2 + 2];
      if (r[0] < x + 2 || r[2] > x + w - 2 || r[1] < y + 2 || r[3] > y + h - 2) return;
      for (var q = 0; q < used.length; q++) if (r[0] < used[q][2] && r[2] > used[q][0] && r[1] < used[q][3] && r[3] > used[q][1]) return;
      used.push(r); ctx.fillText(nm, p[0], p[1]);
    });
    var tr = Math.max(34, Math.hypot(tw, th) / s / 2 + 14), tq = px([cx, cy]); ctx.beginPath(); ctx.arc(tq[0], tq[1], tr, 0, 6.2832); ctx.lineWidth = 5; ctx.strokeStyle = '#DC2626'; ctx.stroke();
    var tp = px(T.c); ctx.font = 'bold 30px sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(name, tp[0], tp[1]); ctx.fillText(name, tp[0], tp[1]);
    // skala
    var m = [50, 100, 200, 500, 1000, 2000], L = m[0], i; for (i = 0; i < m.length; i++) if (m[i] / s <= w * 0.3) L = m[i];
    var lp = L / s, bx = x + 16, by = y + h - 22; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(bx - 8, by - 38, lp + 16, 52); ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx, by); ctx.lineTo(bx + lp, by); ctx.lineTo(bx + lp, by - 8); ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = '18px sans-serif'; ctx.fillStyle = '#111827'; ctx.fillText(L >= 1000 ? (L / 1000) + ' km' : L + ' m', bx + 4, by - 12);
    // judul kiri atas + kotak nomor kanan bawah
    ctx.font = 'bold 26px sans-serif'; var tt = name + '  ' + D.fmt(T.b.ha) + ' ha', tw2 = ctx.measureText(tt).width + 24;
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillRect(x + 8, y + 8, tw2, 40); ctx.fillStyle = '#111827'; ctx.fillText(tt, x + 20, y + 38);
    var bs = 64; ctx.fillStyle = '#111827'; ctx.fillRect(x + w - bs, y + h - bs, bs, bs); ctx.fillStyle = '#fff'; ctx.font = 'bold 36px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(num), x + w - bs / 2, y + h - bs / 2 + 2);
    ctx.restore(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  // ---------- satu lembar ----------
  function page(G, pg) {
    var cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; var ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
    var per = K.per, pages = Math.ceil(K.blok.length / per), M = 40, HEAD = 226;
    var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], HRN = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], q = K.tgl.split('-'), dd = new Date(+q[0], +q[1] - 1, +q[2]);
    var tg = HRN[dd.getDay()] + ', ' + (+q[2]) + ' ' + BLN[+q[1] - 1] + ' ' + q[0];
    ctx.fillStyle = '#111827'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.font = 'bold 46px sans-serif'; ctx.fillText('PROGRAM ' + D.katName(K.kat).toUpperCase(), M, 62);
    ctx.font = '26px sans-serif'; ctx.fillStyle = '#4B5563'; ctx.fillText('Pengendalian Gulma', M, 96);
    ctx.fillStyle = '#111827'; ctx.font = '28px sans-serif';
    ctx.fillText('Vendor: ' + (K.vendor || '-') + (K.sub ? ' / ' + K.sub : ''), M, 134);
    ctx.fillText(tg + '   \u00B7   ' + K.blok.length + ' blok \u00B7 ' + D.fmt(totalHa()) + ' ha', M, 170);
    ctx.fillText('Pengawas penanggung jawab: ' + (K.pengawas || '-'), M, 206);
    ctx.textAlign = 'right'; ctx.fillText('Lembar ' + (pg + 1) + ' / ' + pages, PW - M, 62); ctx.fillText('Skala 1/' + K.den, PW - M, 96); ctx.textAlign = 'left';
    var gx = 16, aw = PW - 2 * M, ah = PH - HEAD - M, cells = [], i, c;
    if (per === 2) { var ph = (ah - gx) / 2; cells = [[M, HEAD, aw, ph], [M, HEAD + ph + gx, aw, ph]]; }
    else { var cw = (aw - gx) / 2, ch = (ah - gx) / 2; cells = [[M, HEAD, cw, ch], [M + cw + gx, HEAD, cw, ch], [M, HEAD + ch + gx, cw, ch], [M + cw + gx, HEAD + ch + gx, cw, ch]]; }
    for (i = 0; i < per; i++) {
      var idx = pg * per + i; if (idx >= K.blok.length) break; c = cells[i];
      panel(ctx, G, c[0], c[1], c[2], c[3], D.nb(K.blok[idx].name), idx + 1, K.den, K.kat);
    }
    ctx.font = '18px sans-serif'; ctx.fillStyle = '#6B7280'; ctx.textAlign = 'center'; ctx.fillText('Dibuat dengan HZ Plant', PW / 2, PH - 14);
    return cv;
  }

  // ---------- kirim ----------
  function blobOf(cv, type, q) { return new Promise(function (res) { cv.toBlob(res, type, q); }); }
  function b64(blob) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1]); }; r.readAsDataURL(blob); }); }
  function jspdf() {
    if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = function () { res(window.jspdf.jsPDF); }; s.onerror = function () { rej(new Error('pustaka PDF tidak termuat')); }; document.head.appendChild(s); });
  }
  function deliver(files, ttl) {   // files: [{name, blob, mime}]
    var C = window.Capacitor, P = C && C.Plugins, FS = P && P.Filesystem, SH = P && P.Share;
    if (FS && SH) {
      return Promise.all(files.map(function (f) { return b64(f.blob).then(function (d) { return FS.writeFile({ path: 'kolase/' + f.name, data: d, directory: 'CACHE', recursive: true }); }); }))
        .then(function (r) { return SH.share({ title: ttl || ('Kolase ' + D.katName(K.kat)), files: r.map(function (x) { return x.uri; }), dialogTitle: 'Kirim kolase' }); });
    }
    files.forEach(function (f) { var a = document.createElement('a'); a.href = URL.createObjectURL(f.blob); a.download = f.name; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); });
    return Promise.resolve();
  }
  function fname() { return ('Kolase ' + D.katName(K.kat) + ' ' + (K.vendor || 'vendor') + ' ' + K.tgl).replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim(); }
  function send(kind) {
    if (!K.blok.length) { HP.toast('Pilih minimal 1 blok'); return; }
    if (!K.vendor) { HP.toast('Pilih vendor dulu'); return; }
    var G = geo(), pages = Math.ceil(K.blok.length / K.per), i, cvs = [];
    HP.toast('Menyiapkan ' + pages + ' lembar…', 1500);
    setTimeout(function () {
      for (i = 0; i < pages; i++) cvs.push(page(G, i));
      var base = fname(), p;
      if (kind === 'png') p = Promise.all(cvs.map(function (cv) { return blobOf(cv, 'image/png'); })).then(function (bs) { return bs.map(function (b, n) { return { name: base + (pages > 1 ? ' ' + (n + 1) : '') + '.png', blob: b, mime: 'image/png' }; }); });
      else p = jspdf().then(function (J) {
        var d = new J({ unit: 'pt', format: 'a4', orientation: 'portrait' }), w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight();
        cvs.forEach(function (cv, n) { if (n) d.addPage(); d.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h); });
        return [{ name: base + '.pdf', blob: d.output('blob'), mime: 'application/pdf' }];
      });
      p.then(function (fs) { D.addKol({ tgl: K.tgl, kat: K.kat, vendor: K.vendor, sub: K.sub, pengawas: K.pengawas || '', blok: K.blok.map(function (b) { return b.name; }), per: K.per, den: K.den }); return fs; }).then(deliver).then(function () { D.logAdd('Kirim kolase', D.katName(K.kat) + ' · ' + (K.vendor || '') + ' · ' + K.blok.length + ' blok', K.blok.map(function (b) { return b.name; })); }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; HP.toast('Gagal mengirim: ' + (e && e.message ? e.message : e), 3000); });
    }, 50);
  }

  // ---------- form ----------
  function katOpen(name) { var A = HP.warna.STG, i; for (i = 0; i < 5; i++) if (!HP.warna.passed(name, i)) return A[i]; return 'p1'; }
  function vendors() { return D.lists.vendor || []; }
  function subs() { var v = vendors().filter(function (x) { return x.nama === K.vendor; })[0]; return (v && v.sub) || []; }
  function view() {
    var h = '<div class="ph">' + HP.ttl('b', 'Kirim kolase', 'KLS', 'Peta › Blok › Kirim kolase').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb">';
    h += '<div class="bl"><label>Blok<input id="kBl" placeholder="Ketik nomor blok" autocomplete="off" autocapitalize="characters"></label><div id="kSg"></div><button class="btn sec" data-pick="1">Pilih di peta</button>';
    K.blok.forEach(function (b, i) { h += '<div class="chip"><span class="muted">' + (i + 1) + '</span><b>' + esc(HP.D.nb(b.name)) + '</b><span>' + D.fmt(b.ha) + ' ha</span><button class="x" data-bx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button></div>'; });
    h += '<div class="muted">' + K.blok.length + ' blok · ' + D.fmt(totalHa()) + ' ha · ' + Math.max(1, Math.ceil(K.blok.length / K.per)) + ' lembar</div></div>';
    var dup = K.blok.map(function (b) { var l = D.kolOf(b.name).filter(function (p) { return p.kat === K.kat; })[0]; return l ? b.name + ' (' + l.vendor + ', ' + D.dmy(l.tgl) + ')' : ''; }).filter(Boolean);
    if (dup.length) h += '<div class="warn">Sudah pernah dikirim untuk ' + esc(D.katName(K.kat)) + ': ' + esc(dup.join(', ')) + '. Tetap boleh dikirim lagi.</div>';
    h += '<div class="g2"><label>Vendor<select data-f="vendor"><option value="">Pilih</option>' + vendors().map(function (v) { return '<option' + (K.vendor === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label>';
    h += '<label>Sub vendor<select data-f="sub"' + (subs().length ? '' : ' disabled') + '><option value="">-</option>' + subs().map(function (v) { return '<option' + (K.sub === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label></div>';
    h += '<label>Pengawas penanggung jawab<select data-f="pengawas"><option value="">Pilih</option>' + (D.lists.pengawas || []).map(function (v) { return '<option' + (K.pengawas === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="g2"><label>Kategori<select data-f="kat">' + D.KAT.map(function (k) { return '<option value="' + k[0] + '"' + (K.kat === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></label><label>Tanggal<input type="date" data-f="tgl" value="' + esc(K.tgl) + '"></label></div>';
    h += '<label>Panel per lembar<div class="seg"><button data-per="2" class="' + (K.per === 2 ? 'on' : '') + '">2 panel</button><button data-per="4" class="' + (K.per === 4 ? 'on' : '') + '">4 panel</button></div></label>';
    h += '<label>Skala (bagian peta tiap sketsa)<div class="seg s4">' + DEN.map(function (d) { return '<button data-den="' + d + '" class="' + (K.den === d ? 'on' : '') + '">1/' + d + '</button>'; }).join('') + '</div></label>';
    h += '<div class="gh">Pratinjau lembar 1</div><div id="kPv" class="kpv"></div></div>';
    h += '<div class="pf"><div class="g3f"><button class="btn sec" data-close="1">Batal</button><button class="btn" data-send="png">PNG</button><button class="btn" data-send="pdf">PDF</button></div></div>';
    return h;
  }
  function preview() {
    clearTimeout(tm); tm = setTimeout(function () {
      var box = document.getElementById('kPv'); if (!box) return; box.innerHTML = '';
      if (!K.blok.length) { box.innerHTML = '<div class="muted">Pilih blok dulu.</div>'; return; }
      var cv = page(geo(), 0); cv.style.width = '100%'; cv.style.height = 'auto'; box.appendChild(cv);
    }, 120);
  }
  function marks() { var m = {}; K.blok.forEach(function (b) { m[b.name] = 1; }); HP.blokmap.mark(HP.blocks().filter(function (b) { return m[b.name]; })); }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; sug(); marks(); preview(); }
  function sug() {
    var q = ((document.getElementById('kBl') || {}).value || '').replace(/\s+/g, '').toUpperCase(), box = document.getElementById('kSg'); if (!box) return;
    var r = [], have = {}; K.blok.forEach(function (b) { have[b.name] = 1; });
    if (q) HP.blocks().forEach(function (b) { var n = b.name.replace(/\s+/g, '').toUpperCase(), k = n === q ? 0 : n.indexOf(q) === 0 ? 1 : n.indexOf(q) > 0 ? 2 : 9; if (k < 9 && !have[b.name]) r.push({ b: b, k: k }); });
    r.sort(function (a, b) { return a.k - b.k || (a.b.name < b.b.name ? -1 : 1); });
    box.innerHTML = r.slice(0, 5).map(function (x, i) { return '<button data-s="' + i + '"><span>' + esc(HP.D.nb(x.b.name)) + '</span><span>' + D.fmt(x.b.ha) + ' ha</span></button>'; }).join(''); box._r = r;
  }
  function add(b) { if (K.blok.some(function (x) { return x.name === b.name; })) return false; K.blok.push({ name: b.name, ha: +b.ha || 0 }); return true; }
  function pick() {
    if (HP.closeSheet) HP.closeSheet(); picking = true; root.style.display = 'none';
    var bar = document.createElement('div'); bar.id = 'pickBar'; bar.innerHTML = HP.ttl('b', 'Pilih blok di peta', 'KLS.PLH', 'Kolase › Pilih blok di peta') + '<span id="pkN"></span><button class="btn" id="pkOk">Selesai</button>'; document.body.appendChild(bar);
    function upd() { document.getElementById('pkN').textContent = K.blok.length + ' blok'; }
    upd();
    HP.pick = function (b) { if (!add(b)) { var i = K.blok.findIndex(function (x) { return x.name === b.name; }); K.blok.splice(i, 1); } marks(); upd(); HP.toast(HP.D.nb(b.name) + ' · ' + D.fmt(b.ha) + ' ha', 1200); };
    document.getElementById('pkOk').onclick = function () { HP.pick = null; picking = false; bar.remove(); root.style.display = ''; render(); };
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
    if (g('data-per')) { K.per = +g('data-per'); render(); return; }
    if (g('data-den')) { K.den = +g('data-den'); render(); return; }
    if (g('data-bx') != null) { K.blok.splice(+g('data-bx'), 1); render(); return; }
    if (g('data-s') != null) { var r = document.getElementById('kSg')._r[+g('data-s')]; if (r) { add(r.b); render(); } return; }
    if (g('data-pick')) { pick(); return; }
    if (g('data-close')) { close(); return; }
    if (g('data-send')) send(g('data-send'));
  }
  function onChange(e) {
    var t = e.target, f = t.getAttribute && t.getAttribute('data-f'); if (!f) return;
    K[f] = t.value; if (f === 'vendor') K.sub = ''; render();
  }
  function close() { clearTimeout(tm); K = null; if (HP.pick) HP.pick = null; var b = document.getElementById('pickBar'); if (b) b.remove(); HP.blokmap.mark([]); if (root) root.remove(); root = null; picking = false; }
  HP.kolase = {
    util: { geo: geo, jspdf: jspdf, deliver: deliver, blobOf: blobOf },
    open: function (b) {
      if (root) close();
      K = { blok: b ? [{ name: b.name, ha: +b.ha || 0 }] : [], vendor: '', sub: '', pengawas: '', kat: b ? katOpen(b.name) : 'p1', tgl: today(), per: 4, den: 9 };
      root = document.createElement('div'); root.className = 'cfm bpf inp kol'; root.setAttribute('data-bk', 'kolase'); document.body.appendChild(root);
      root.addEventListener('click', onClick); root.addEventListener('change', onChange);
      root.addEventListener('input', function (e) { if (e.target.id === 'kBl') sug(); });
      render();
    },
    isOpen: function () { return !!root; }, picking: function () { return picking; }, close: close,
    _page: function (kk, pg) { K = kk; var c = page(geo(), pg); return c; }
  };
})();
