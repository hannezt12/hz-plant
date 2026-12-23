/* HZ Plant - berkas .hanz: kirim data (ceklis) + cadangan penuh, daftar berkas masuk, Peta periksa (data berkas ditampilkan di peta
   terpisah, bisa dikoreksi tanpa menyentuh data utama), gabung ke data utama, buka berkas dari aplikasi lain (WhatsApp) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, ID = null, VER = '0.10.0';
  var inbox = [], cur = null, main = null, root = null, exp = null, bar = null, pop = null, E = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function dshort(t) { var d = t ? new Date(t) : new Date(); return p2(d.getDate()) + p2(d.getMonth() + 1) + p2(d.getFullYear() % 100); }
  function dtime(t) { var d = new Date(t); return p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear() + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function saveInbox() { return HP.kv.put('inbox', inbox); }
  function lsDump() { var o = {}, i, k; try { for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k.indexOf('hz.') === 0) o[k] = localStorage.getItem(k); } } catch (e) { } return o; }
  var COL = { ok: '#16A34A', me: '#16A34A', 'new': '#EAB308', diff: '#DC2626' };
  var TXT = { ok: 'Dikenal', me: 'Berkas Anda sendiri', 'new': 'Baru dikenal', diff: 'ID ponsel berbeda!' };
  function dot(st) { return '<i class="kd" style="background:' + (COL[st] || '#9CA3AF') + '"></i>'; }

  // ---------- kirim ----------
  function filterWorks(o) {
    return D.works.filter(function (w) {
      if (w.jenis === 'rcn' && !o.rcn) return false; if (w.jenis === 'krj' && !o.krj) return false;
      if (o.from && w.tgl < o.from) return false; if (o.to && w.tgl > o.to) return false; if (o.vendor && w.vendor !== o.vendor) return false; return true;
    });
  }
  function build(o, full) {
    var me = ID.me();
    return D.saveWorks().then(function () { return HP.kv.get('keys'); }).then(function (reg) {
      reg = reg || {};
      var ws = full ? D.works : filterWorks(o), names = {}, keys = {};
      ws.forEach(function (w) { (w.blok || []).forEach(function (b) { names[b.name] = 1; }); [w.by, w.up].forEach(function (s) { if (s && reg[s.i]) keys[s.i] = reg[s.i]; }); });
      keys[me.id] = me.pub;
      var sv = (full || o.surv) ? D.surv.filter(function (s) { return full || (names[s.blok] && (!o.from || s.tgl >= o.from) && (!o.to || s.tgl <= o.to)); }) : [];
      var P = { v: 1, type: full ? 'full' : 'part', from: { n: me.nama, p: me.nip, i: me.id }, pub: me.pub, t: Date.now(), app: 'HZ Plant ' + VER, works: copy(ws), surv: copy(sv), lists: (full || o.lists) ? copy(D.lists) : null, keys: keys };
      if (full) { P.stat = copy(D.stat); P.kol = copy(D.kol); P.set = copy(D.set); P.prefs = lsDump(); P.me = { nama: me.nama, nip: me.nip, id: me.id, pub: me.pub, priv: me.priv }; }
      var s = JSON.stringify(P);
      return ID.sign(s).then(function (g) { return ID.pack(JSON.stringify({ s: s, g: g })); });
    });
  }
  function send(o, full) {
    if (!ID.hasKey()) { HP.toast('Kunci digital tidak tersedia di perangkat ini', 3000); return; }
    if (!full && !filterWorks(o).length && !o.lists) { HP.toast('Tidak ada pekerjaan pada pilihan ini', 2500); return; }
    HP.toast('Menyiapkan berkas…', 1500);
    build(o, full).then(function (u8) {
      var name = 'hz backup ' + dshort() + '.hanz';
      return HP.kolase.util.deliver([{ name: name, blob: new Blob([u8], { type: 'application/octet-stream' }), mime: 'application/octet-stream' }], 'Berkas HZ Plant').then(function () { D.logAdd(full ? 'Cadangan penuh' : 'Kirim berkas', name + ' · ' + (full ? D.works.length : filterWorks(o).length) + ' pekerjaan', []); });
    }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; HP.toast('Gagal: ' + (e && e.message || e), 3500); });
  }
  function expView() {
    var n = filterWorks(E), b = 0; n.forEach(function (w) { b += (w.blok || []).length; });
    var cb = function (f, t) { return '<label class="ck"><input type="checkbox" data-c="' + f + '"' + (E[f] ? ' checked' : '') + '> <span>' + t + '</span></label>'; };
    var h = '<div class="ph"><h3>Kirim data</h3></div><div class="pb"><div class="gh">Data yang dikirim</div><div class="cks">' + cb('rcn', 'Rencana') + cb('krj', 'Dikerjakan') + cb('surv', 'Survei dan ulang') + cb('lists', 'Daftar pilihan') + '</div>';
    h += '<div class="gh">Periode (kosong = semua)</div><div class="g2"><label>Dari<input type="date" data-d="from" value="' + esc(E.from) + '"></label><label>Sampai<input type="date" data-d="to" value="' + esc(E.to) + '"></label></div>';
    h += '<label>Vendor / mandor<select data-d="vendor"><option value="">Semua</option>' + (D.lists.vendor || []).map(function (v) { return '<option' + (E.vendor === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="muted"><b>' + n.length + ' pekerjaan · ' + b + ' blok</b> akan dikirim. Berkas bernama <b>hz backup ' + dshort() + '.hanz</b>, terenkripsi dan hanya bisa dibuka HZ Plant. Blok dan peta PDF tidak ikut.</div></div>';
    h += '<div class="pf"><div class="g3f"><button class="btn sec" data-x="1">Batal</button><button class="btn sec" data-full="1">Cadangan penuh</button><button class="btn" data-go="1">Kirim</button></div></div>';
    return h;
  }
  function expOpen() {
    if (exp) exp.remove(); E = { rcn: true, krj: true, surv: true, lists: true, from: '', to: '', vendor: '' };
    exp = document.createElement('div'); exp.className = 'cfm bpf inp cet'; exp.setAttribute('data-bk', 'hanz'); document.body.appendChild(exp);
    function draw() { var o = exp.querySelector('.pb'), sc = o ? o.scrollTop : 0; exp.innerHTML = '<div>' + expView() + '</div>'; exp.querySelector('.pb').scrollTop = sc; }
    exp.addEventListener('change', function (e) { var t = e.target; if (t.getAttribute('data-c')) E[t.getAttribute('data-c')] = t.checked; else if (t.getAttribute('data-d')) E[t.getAttribute('data-d')] = t.value; draw(); });
    exp.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) { if (e.target === exp) expClose(); return; }
      if (b.getAttribute('data-x')) expClose(); else if (b.getAttribute('data-go')) send(E, false); else if (b.getAttribute('data-full')) { if (confirm('Cadangan penuh memuat semua data Anda termasuk kunci identitas. Simpan berkas ini hanya di tempat aman. Lanjutkan?')) send(E, true); }
    });
    draw();
  }
  function expClose() { if (exp) exp.remove(); exp = null; }

  // ---------- baca berkas ----------
  function openBytes(u8, label) {
    if (ID.blocking()) return Promise.resolve();
    return ID.unpack(u8).then(function (txt) {
      var o = JSON.parse(txt), P = JSON.parse(o.s);
      if (!P || P.v !== 1 || !P.from || !P.pub) throw new Error('Format berkas tidak dikenal');
      return ID.fp(P.pub).then(function (fp) {
        if (fp !== P.from.i) throw new Error('ID ponsel pengirim tidak cocok dengan kuncinya');
        return ID.verify(P.pub, o.s, o.g).then(function (ok) { if (!ok) throw new Error('Tanda tangan berkas tidak cocok. Berkas mungkin diubah setelah dikirim.'); return P; });
      });
    }).then(function (P) {
      var dup = inbox.filter(function (f) { return f.from.i === P.from.i && f.t === P.t; })[0];
      if (dup) { HP.toast('Berkas ini sudah ada di daftar', 2500); enter(dup); return; }
      P.keys = P.keys || {}; P.keys[P.from.i] = P.pub;
      var f = { id: uid(), nama: label || '', from: P.from, pub: P.pub, t: P.t, at: Date.now(), type: P.type, app: P.app, works: P.works || [], surv: P.surv || [], lists: P.lists || null, keys: P.keys, extra: P.type === 'full' ? { stat: P.stat, kol: P.kol, set: P.set, prefs: P.prefs, me: P.me } : null, merged: 0 };
      inbox.unshift(f); return saveInbox().then(function () { badge(); if (root) listDraw(); enter(f); });
    }).catch(function (e) { HP.toast(e && e.message ? e.message : 'Berkas tidak bisa dibaca', 3500); });
  }
  function choose() {
    var i = document.createElement('input'); i.type = 'file'; i.style.display = 'none'; document.body.appendChild(i);
    i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (f) f.arrayBuffer().then(function (b) { openBytes(new Uint8Array(b), f.name); }); };
    i.click();
  }
  function incoming() {
    var C = window.Capacitor, FS = C && C.Plugins && C.Plugins.Filesystem; if (!FS || !ID || ID.blocking()) return;
    FS.readFile({ path: 'incoming.hanz', directory: 'CACHE' }).then(function (r) {
      FS.deleteFile({ path: 'incoming.hanz', directory: 'CACHE' }).catch(function () { });
      return openBytes(ID.unb64(r.data), 'dari aplikasi lain');
    }).catch(function () { });
  }

  // ---------- peta periksa ----------
  function mergeLists(into, from) {
    if (!from) return 0; var n = 0;
    Object.keys(from).forEach(function (k) {
      into[k] = into[k] || []; var seen = {}; into[k].forEach(function (x) { seen[D.nk(D.keyOf(k, x))] = 1; });
      (from[k] || []).forEach(function (x) { var q = D.nk(D.keyOf(k, x)); if (q && !seen[q]) { into[k].push(copy(x)); seen[q] = 1; n++; } });
    });
    return n;
  }
  function enter(f) {
    if (cur) leave();
    listClose(); expClose(); closeSumber();
    main = { works: D.works, surv: D.surv, log: D.log, lists: D.lists };
    D.works = f.works; D.surv = f.surv; D.log = []; D.lists = copy(D.lists); mergeLists(D.lists, f.lists);
    cur = f; HP.periksa.cur = f; showBar(); HP.redraw();
    HP.toast('Peta periksa: data berkas, bukan data utama', 3000, true);
  }
  function leave() {
    if (!cur) return;
    cur.works = D.works; cur.surv = D.surv; D.works = main.works; D.surv = main.surv; D.log = main.log; D.lists = main.lists;
    cur = null; HP.periksa.cur = null; main = null; hideBar(); saveInbox(); HP.redraw();
  }
  function showBar() {
    hideBar(); bar = document.createElement('div'); bar.id = 'pkBar';
    bar.innerHTML = '<div class="pkt"><b>PETA PERIKSA</b><span>' + esc(cur.from.n) + ' · ' + cur.works.length + ' pekerjaan · ' + dot(cur.st || '') + '</span></div><div class="pkq"><button class="btn sec" data-a="sum">Sumber</button><button class="btn" data-a="mrg">Gabungkan</button><button class="btn sec" data-a="x">Tutup</button></div>';
    document.body.appendChild(bar);
    ID.trust(cur.from).then(function (t) { cur.st = t.st; if (bar) bar.querySelector('.pkt span').innerHTML = esc(cur.from.n) + ' · ' + cur.works.length + ' pekerjaan · ' + dot(t.st) + esc(TXT[t.st]); });
    bar.onclick = function (e) { var b = e.target.closest && e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a'); if (a === 'x') leave(); else if (a === 'sum') sumber(cur); else if (a === 'mrg') merge(cur); };
  }
  function hideBar() { if (bar) bar.remove(); bar = null; }

  // ---------- gabung ----------
  function merge(f) {
    var wasCur = cur === f; if (wasCur) leave();
    return ID.trust(f.from).then(function (t) {
      if (t.st === 'diff') { var pv = t.prev.length ? ' (sebelumnya ID ' + t.prev.join(', ') + ')' : (t.note ? ' (' + t.note + ')' : ''); if (!confirm(f.from.n + ' memakai ID ponsel baru ' + f.from.i + pv + '. Terima ID baru dan gabungkan?')) return; }
      else if (!confirm('Gabungkan data dari ' + f.from.n + ' (' + f.works.length + ' pekerjaan) ke data utama?')) return;
      return doMerge(f);
    });
  }
  function doMerge(f) {
    var byId = {}, add = 0, upd = 0, same = 0, keep = 0, bt = [], sv = 0, tt = function (w) { return (w.up && w.up.t) || (w.by && w.by.t) || w.at || 0; };
    D.works.forEach(function (w) { byId[w.id] = w; });
    f.works.forEach(function (w0) {
      var w = copy(w0), m = byId[w.id]; if (!w.h && !w.by) w.h = ID.hash(ID.canon(ID.core(w)));
      if (!m) {
        D.works.forEach(function (x) { if (x.jenis === w.jenis && x.kat === w.kat && x.tgl === w.tgl) (w.blok || []).forEach(function (b) { if ((x.blok || []).some(function (y) { return y.name === b.name; })) bt.push({ blok: b.name, kat: w.kat, jenis: w.jenis, tgl: w.tgl, dari: f.from.n, t: Date.now() }); }); });
        D.works.push(w); byId[w.id] = w; add++;
      } else if (m.h && m.h === w.h) same++;
      else if (tt(w) > tt(m)) { D.works[D.works.indexOf(m)] = w; byId[w.id] = w; upd++; } else keep++;
    });
    var sid = {}; D.surv.forEach(function (s) { sid[s.id] = 1; }); f.surv.forEach(function (s) { if (!sid[s.id]) { D.surv.push(copy(s)); sv++; } });
    var nl = mergeLists(D.lists, f.lists);
    D.cek = D.cek || { tgl: 0, rejected: [], pdfOnly: [] }; D.cek.bentrok = (D.cek.bentrok || []).concat(bt);
    f.merged = Date.now();
    return HP.kv.get('keys').then(function (reg) { reg = reg || {}; Object.keys(f.keys || {}).forEach(function (k) { reg[k] = f.keys[k]; }); return HP.kv.put('keys', reg); })
      .then(function () { return ID.accept(f.from); })
      .then(function () { return Promise.all([D.saveWorks(), D.saveSurv(), D.saveLists(), D.saveCek(), saveInbox()]); })
      .then(function () { return D.logAdd('Gabung berkas', f.from.n + ' (NIP ' + f.from.p + ' · ID ' + f.from.i + '): ' + add + ' baru, ' + upd + ' diperbarui, ' + same + ' sama, ' + keep + ' dilewati, ' + sv + ' survei, ' + nl + ' pilihan, ' + bt.length + ' bentrok', []); })
      .then(function () { HP.redraw(); if (HP.refreshLost) HP.refreshLost(); badge(); HP.toast('Digabung: ' + add + ' baru, ' + upd + ' diperbarui, ' + same + ' sama' + (bt.length ? ', ' + bt.length + ' bentrok (lihat Cek blok)' : ''), 5000); if (root) listDraw(); return tenagaAsk().then(function () { HP.redraw(); if (HP.refreshLost) HP.refreshLost(); }); });
  }
  // angka Tenaga berbeda untuk vendor dan tanggal yang sama sesudah gabung: tanya satu per satu, atau nanti di Cek blok
  function tenagaAsk() {
    var L = D.tenagaConflicts(), i = 0; if (!L.length) return Promise.resolve();
    function nx() {
      if (i >= L.length) return Promise.resolve();
      var x = L[i++], btn = x.vals.slice(0, 3).map(function (v) { return { t: 'Pakai ' + v.t + ' orang (' + v.n + ' catatan)', v: String(v.t), c: 'pri' }; }); btn.push({ t: 'Nanti, di Cek blok', v: 'no' });
      return HP.dlg('Beda jumlah tenaga', 'HNZ.TNG', 'Peta periksa \u203A Gabungkan', '<p><b>' + esc(x.v + (x.s ? ' / ' + x.s : '')) + '</b>, ' + D.dmy(x.tgl) + ': angka Tenaga berbeda (' + x.vals.map(function (v) { return v.t + ' orang di ' + v.n + ' catatan'; }).join(' dan ') + '). Pilih angka yang benar; semua catatan hari itu mengikutinya.</p>', btn)
        .then(function (v) { if (v === 'no') return; D.syncTenaga(x.v, x.s, x.tgl, +v, true); return D.saveWorks(); }).then(nx);
    }
    return nx();
  }
  function restoreFull(f) {
    var x = f.extra; if (!x) return;
    if (!confirm('Pulihkan pengaturan, status tanaman, kolase, dan identitas dari cadangan ini ke ponsel ini? Pengaturan tampilan akan diganti.')) return;
    var sid = {}; D.stat.forEach(function (e) { sid[e.id] = 1; }); (x.stat || []).forEach(function (e) { if (!sid[e.id]) D.stat.push(e); });
    var kid = {}; D.kol.forEach(function (e) { kid[e.id] = 1; }); (x.kol || []).forEach(function (e) { if (!kid[e.id]) D.kol.push(e); });
    if (x.set) D.set = x.set; try { Object.keys(x.prefs || {}).forEach(function (k) { localStorage.setItem(k, x.prefs[k]); }); } catch (e) { }
    var p = Promise.all([D.saveStat(), D.saveKol(), D.saveSet()]);
    if (x.me && x.me.priv && confirm('Pakai identitas dan ID ponsel dari cadangan ini (' + x.me.nama + ', ' + x.me.id + ')? Pilih ini bila Anda memulihkan ke ponsel baru.')) p = p.then(function () { return ID.setMe({ nama: x.me.nama, nip: x.me.nip, id: x.me.id, pub: x.me.pub, priv: x.me.priv, t: Date.now() }); });
    p.then(function () { HP.toast('Dipulihkan. Buka ulang app agar semua pengaturan terpasang.', 4500); });
  }

  // ---------- sumber ----------
  var sroot = null;
  function closeSumber() { if (sroot) sroot.remove(); sroot = null; }
  function sumber(f) {
    closeSumber(); sroot = document.createElement('div'); sroot.className = 'cfm bpf inp cet'; sroot.setAttribute('data-bk', 'hanz'); sroot.style.zIndex = 3500; document.body.appendChild(sroot);
    sroot.innerHTML = '<div><div class="ph"><h3>Sumber berkas</h3></div><div class="pb"><div class="muted">Memeriksa…</div></div><div class="pf"><button class="btn" data-x="1">Tutup</button></div></div>';
    sroot.onclick = function (e) { var b = e.target.closest && e.target.closest('button'); if ((!b && e.target === sroot) || (b && b.getAttribute('data-x'))) closeSumber(); else if (b && b.getAttribute('data-ok')) accept(f); else if (b && b.getAttribute('data-rf')) restoreFull(f); };
    var ids = {};
    f.works.forEach(function (w) { [['by', w.by], ['up', w.up]].forEach(function (q) { var s = q[1]; if (!s) return; var k = s.i + '|' + s.p; ids[k] = ids[k] || { s: s, c: 0, u: 0, ok: 0, bad: 0, none: 0 }; ids[k][q[0] === 'by' ? 'c' : 'u']++; }); });
    var ver = f.works.map(function (w) { return ID.verifyEntry(w, f.keys).then(function (r) { var s = w.up || w.by; if (!s) return; var o = ids[s.i + '|' + s.p]; if (o) o[r]++; return r; }); });
    var noMark = 0;
    Promise.all(ver).then(function (rs) { rs.forEach(function (r) { if (r === 'none' || r === undefined) noMark++; }); return Promise.all([ID.trust(f.from)].concat(Object.keys(ids).map(function (k) { return ID.trust(ids[k].s).then(function (t) { ids[k].t = t; }); }))); }).then(function (r) {
      var t = r[0], h = '<div class="gh">Dikirim oleh</div><div class="skv"><b>' + esc(f.from.n) + '</b><br>NIP ' + esc(f.from.p) + '<br>ID ponsel ' + esc(f.from.i) + '<br>' + dot(t.st) + esc(TXT[t.st]) + '</div>';
      if (t.st === 'diff') h += '<div class="warn">' + (t.prev.length ? 'ID ponsel sebelumnya untuk NIP ini: ' + esc(t.prev.join(', ')) : esc(t.note || '')) + '. Pastikan memang orangnya sebelum menerima ID baru.</div>';
      if (t.st === 'new') h += '<div class="muted">Pertama kali menerima data dari orang ini. Pastikan memang dia pengirimnya.</div>';
      h += '<div class="gh">Properti berkas</div><div class="skv">Berkas dibuat: ' + esc(dtime(f.t)) + '<br>Jenis: ' + (f.type === 'full' ? 'Cadangan penuh' : 'Kiriman data') + '<br>Dibuat dengan: ' + esc(f.app || '-') + '<br>Dibuka di ponsel ini: ' + esc(dtime(f.at)) + '<br>Isi: ' + f.works.length + ' pekerjaan, ' + f.surv.length + ' survei' + (f.merged ? '<br>Digabung: ' + esc(dtime(f.merged)) : '') + '</div>';
      h += '<div class="gh">Pembuat dan pembaru pekerjaan</div>';
      var ks = Object.keys(ids); if (!ks.length) h += '<div class="muted">Tidak ada penanda (data lama).</div>';
      ks.forEach(function (k) { var o = ids[k]; h += '<div class="skv">' + dot(o.t.st) + '<b>' + esc(o.s.n) + '</b> · NIP ' + esc(o.s.p) + '<br>ID ponsel ' + esc(o.s.i) + ' · ' + esc(TXT[o.t.st]) + (o.t.st === 'diff' && o.t.prev.length ? '<br><small>ID sebelumnya: ' + esc(o.t.prev.join(', ')) + '</small>' : '') + '<br>Dibuat ' + o.c + ' · diperbarui ' + o.u + ' · tanda tangan sah ' + o.ok + (o.bad ? ' · <span class="rd">tidak sah ' + o.bad + '</span>' : '') + '</div>'; });
      if (noMark) h += '<div class="muted">' + noMark + ' pekerjaan tanpa penanda (data lama).</div>';
      if (f.type === 'full' && f.extra) h += '<button class="btn sec" data-rf="1" style="margin-top:0.625rem">Pulihkan pengaturan dan identitas</button>';
      if (t.st === 'new' || t.st === 'diff') h += '<button class="btn pri" data-ok="1" style="margin-top:0.625rem">' + (t.st === 'diff' ? 'Terima ID baru' : 'Percayai pengirim') + '</button>';
      sroot.querySelector('.pb').innerHTML = h;
    });
  }
  function accept(f) { return ID.accept(f.from).then(function () { HP.toast('Pengirim dipercaya', 1800); sumber(f); if (root) listDraw(); }); }

  // ---------- daftar berkas ----------
  function badge() { var e = document.getElementById('bdPk'); if (!e) return; var n = inbox.filter(function (f) { return !f.merged; }).length; e.hidden = !n; e.textContent = n; }
  function listClose() { if (root) root.remove(); root = null; openI = -1; closePop(); }
  function closePop() { if (pop) pop.remove(); pop = null; }
  var openI = -1;
  function listDraw() {
    if (!root) return; var pb = root.querySelector('.pb'), sc = pb.scrollTop, h = '';
    if (!inbox.length) h = '<div class="muted" style="padding:0.75rem">Belum ada berkas. Ketuk berkas .hanz di WhatsApp lalu pilih HZ Plant, atau tekan "Buka berkas".</div>';
    Promise.all(inbox.map(function (f) { return ID.trust(f.from); })).then(function (ts) {
      inbox.forEach(function (f, i) {
        f.st = ts[i].st;
        h += '<div class="pkr" data-i="' + i + '"><span class="pkd">' + dot(f.st) + '</span><div class="pkm"><b>' + esc(f.from.n) + '</b> <span class="muted">NIP ' + esc(f.from.p) + '</span><div class="muted">' + f.works.length + ' pekerjaan · berkas ' + esc(dtime(f.t)) + '</div><div class="muted">ID ' + esc(f.from.i) + ' · ' + (f.merged ? 'Digabung ' + esc(dtime(f.merged)) : 'Belum digabung') + '</div></div><button class="ab ghost pkx" data-m="' + i + '" aria-label="Menu">⋮</button></div>' + (openI === i ? '<div class="pka"><button class="btn sec" data-pm="map:' + i + '">' + HP.ic('layers') + 'Buka peta</button><button class="btn sec" data-pm="src:' + i + '">' + HP.ic('person') + 'Sumber</button><button class="btn pri" data-pm="mrg:' + i + '">' + HP.ic('sync') + 'Gabungkan</button><button class="btn sec rd" data-pm="del:' + i + '">' + HP.ic('del') + 'Hapus</button></div>' : '');
      });
      if (!root) return; pb = root.querySelector('.pb'); pb.innerHTML = h; pb.scrollTop = sc;
    });
  }
  function listOpen() {
    listClose(); root = document.createElement('div'); root.className = 'cfm bpf inp lp'; root.setAttribute('data-bk', 'hanz'); document.body.appendChild(root);
    root.innerHTML = '<div><div class="ph phr"><h3>Peta periksa</h3><button class="ab ghost" data-x="1" aria-label="Tutup">' + HP.ic('close') + '</button></div><div class="pb"></div><div class="pf"><button class="btn" data-o="1">Buka berkas .hanz</button></div></div>';
    root.onclick = function (e) {
      var b = e.target.closest && e.target.closest('button'), r = e.target.closest && e.target.closest('.pkr');
      if (b && b.getAttribute('data-x')) { listClose(); return; } if (b && b.getAttribute('data-o')) { choose(); return; }
      if (b && b.getAttribute('data-m') != null) { var mi = +b.getAttribute('data-m'); openI = openI === mi ? -1 : mi; listDraw(); return; }
      if (b && b.getAttribute('data-pm')) { var a = b.getAttribute('data-pm').split(':'), f = inbox[+a[1]]; closePop(); if (!f) return; if (a[0] === 'map') enter(f); else if (a[0] === 'src') sumber(f); else if (a[0] === 'mrg') merge(f); else if (a[0] === 'del') { if (confirm('Hapus berkas dari ' + f.from.n + ' dari daftar? Data utama tidak berubah.')) { inbox.splice(+a[1], 1); openI = -1; saveInbox(); badge(); listDraw(); } } return; }
      if (r) { closePop(); enter(inbox[+r.getAttribute('data-i')]); return; }
      closePop();
    };
    listDraw();
  }
  function menu(i, btn) {
    closePop(); pop = document.createElement('div'); pop.className = 'pkp';
    pop.innerHTML = '<button data-pm="map:' + i + '">Buka peta periksa</button><button data-pm="src:' + i + '">Sumber</button><button data-pm="mrg:' + i + '">Gabungkan</button><button data-pm="del:' + i + '" class="rd">Hapus dari daftar</button>';
    root.appendChild(pop); var r = btn.getBoundingClientRect(); pop.style.top = Math.min(r.bottom, window.innerHeight - 190) + 'px';
  }

  HP.periksa = { cur: null, persist: function (k) { if (cur) { if (k === 'works') cur.works = D.works; else if (k === 'surv') cur.surv = D.surv; } return saveInbox(); } };
  HP.hanz = {
    init: function () {
      ID = HP.id;
      return HP.kv.get('inbox').then(function (v) { inbox = Array.isArray(v) ? v : []; badge(); incoming(); });
    },
    list: listOpen, send: expOpen, incoming: incoming, pending: function () { return inbox.filter(function (f) { return !f.merged; }).length; }, badge: badge,
    isOpen: function () { return !!(root || exp || sroot || cur); },
    back: function () { if (sroot) { closeSumber(); return true; } if (exp) { expClose(); return true; } if (pop) { closePop(); return true; } if (root) { listClose(); return true; } if (cur) { leave(); return true; } return false; },
    open: openBytes
  };
  window.hzIncoming = incoming;
  document.addEventListener('visibilitychange', function () { if (!document.hidden) incoming(); });
})();
