/* HZ Plant - data: daftar pilihan (drawer), pengaturan tampilan peta, catatan pekerjaan (rencana dan dikerjakan) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  var MON = ['#1F2937', '#7F1D1D', '#14532D', '#581C87', '#134E4A', '#831843', '#365314', '#7C2D12', '#312E81', '#164E63', '#4A2C0F', '#0F1F4B'];
  function defLists() { return { pengawas: [], vendor: [], driver: [], unitApl: [], unitTgk: [], implKim: [], implNon: [], herb: [], ekstra: [], sebab: ['Hujan setelah semprot', 'Dosis kurang', 'Semprotan tidak merata', 'Gulma tahan', 'Air kurang bersih', 'Lainnya'] }; }
  function defSet() { return { border: 4, stage: { pre: '#7B3FE4', spot: '#E0342B', p1: '#1668E3', p2: '#12924A', p3: '#F28C00' }, month: MON.slice() }; }
  var D = HP.D = { lists: defLists(), set: defSet(), works: [], stat: [], log: [], surv: [], kol: [] };
  D.defSet = defSet;
  // bentuk daftar: orang {nama,nip}; unit/implemen {no,nama,ket,aset}; herbisida {n,item,kode,sat}
  var KEY = { pengawas: 'nama', vendor: 'nama', driver: 'nama', unitApl: 'no', unitTgk: 'no', implKim: 'no', implNon: 'no', herb: 'n', ekstra: 'nama' };
  var FLD = {
    pengawas: [['nama', 'Nama'], ['nip', 'NIP']], vendor: [['nama', 'Nama mandor / vendor'], ['nip', 'NIP / ID']], driver: [['nama', 'Nama'], ['nip', 'NIP']],
    unitApl: [['no', 'No unit'], ['nama', 'Nama unit'], ['ket', 'Keterangan'], ['aset', 'No aset']], unitTgk: [['no', 'No unit'], ['nama', 'Nama unit'], ['ket', 'Keterangan'], ['aset', 'No aset']],
    implKim: [['no', 'No unit'], ['nama', 'Nama unit'], ['ket', 'Keterangan'], ['aset', 'No aset']], implNon: [['no', 'No unit'], ['nama', 'Nama unit'], ['ket', 'Keterangan'], ['aset', 'No aset']],
    herb: [['n', 'Herbisida'], ['item', 'Nama item'], ['kode', 'Kode item']], ekstra: [['nama', 'Nama Ekstra (awalan e otomatis)']]
  };
  D.KEY = KEY; D.FLD = FLD; D.cek = { tgl: 0, rejected: [], pdfOnly: [] };
  D.keyOf = function (k, it) { return typeof it === 'string' ? it : String((it && it[KEY[k]]) || ''); };
  D.hint = function (k, it) {
    if (typeof it === 'string') return '';
    if (k === 'herb') return [it.item, it.kode, it.sat].filter(Boolean).join(' \u00B7 ');
    if (k === 'ekstra') return '';
    if (k === 'vendor') return [it.nip ? 'NIP ' + it.nip : '', it.tipe === 'harian' ? 'Harian' : 'Vendor'].filter(Boolean).join(' \u00B7 ');
    if (KEY[k] === 'nama') return it.nip ? 'NIP ' + it.nip : '';
    return [it.nama, it.ket, it.aset ? 'Aset ' + it.aset : ''].filter(Boolean).join(' \u00B7 ');
  };
  D.keys = function (k) { return (D.lists[k] || []).map(function (x) { return D.keyOf(k, x); }); };
  D.norm = function () {
    Object.keys(KEY).forEach(function (k) {
      D.lists[k] = (D.lists[k] || []).map(function (x, i) {
        if (k === 'ekstra') { var nx = typeof x === 'string' ? { nama: x } : x; nx.nama = String(nx.nama || '').replace(/^e\s+/i, '').trim(); if (!nx.warna) nx.warna = D.EKP[i % D.EKP.length]; return nx; }
        if (typeof x !== 'string') { if (k === 'herb') { x.item = x.item || ''; x.kode = x.kode || ''; } if (k === 'vendor' && !Array.isArray(x.sub)) x.sub = []; return x; }
        if (k === 'herb') return { n: x, item: '', kode: '', sat: 'liter' };
        return KEY[k] === 'nama' ? (k === 'vendor' ? { nama: x, nip: '', sub: [] } : { nama: x, nip: '' }) : { no: x, nama: '', ket: '', aset: '' };
      });
    });
  };

  // ---------- kembar, no aset, salinan rincian ----------
  D.nk = function (t) { return String(t == null ? '' : t).replace(/\s+/g, '').toLowerCase(); };
  var UNITS = ['unitApl', 'unitTgk', 'implKim', 'implNon']; D.UNITS = UNITS;
  D.asetOwner = function (aset, except) {   // pemilik no aset di 4 daftar unit (selain item `except`)
    var a = D.nk(aset); if (!a) return null;
    for (var i = 0; i < UNITS.length; i++) { var arr = D.lists[UNITS[i]] || []; for (var j = 0; j < arr.length; j++) if (arr[j] !== except && D.nk(arr[j].aset) === a) return { k: UNITS[i], it: arr[j] }; }
    return null;
  };
  function find(k, key) { var arr = D.lists[k] || []; for (var i = 0; i < arr.length; i++) if (D.keyOf(k, arr[i]) === key) return arr[i]; return null; }
  function cp(o) { return o ? JSON.parse(JSON.stringify(o)) : null; }
  D.snap = function (w) {   // salinan rincian saat catatan dibuat; riwayat tidak berubah walau daftar diubah
    var d = {}, v;
    if (w.pengawas) d.pengawas = cp(find('pengawas', w.pengawas));
    if (w.vendor) { v = cp(find('vendor', w.vendor)); if (v) { var sb = (v.sub || []).filter(function (x) { return x.nama === w.sub; })[0]; v.sub = sb ? [sb] : []; } d.vendor = v; }
    if (w.impl) d.impl = cp(find(w.kim === false ? 'implNon' : 'implKim', w.impl));
    if (w.unitTgk) d.unitTgk = cp(find('unitTgk', w.unitTgk));
    if (w.driverTgk) d.driverTgk = cp(find('driver', w.driverTgk));
    if (w.apl && w.apl.length) d.apl = w.apl.map(function (r) { return { unit: cp(find('unitApl', r.unit)), impl: cp(find(w.kim === false ? 'implNon' : 'implKim', r.impl)), driver: cp(find('driver', r.driver)) }; });
    if (w.herb && w.herb.length) d.herb = w.herb.map(function (h) { return cp(find('herb', h.n)); });
    return d;
  };

  D.load = function () {
    return Promise.all([HP.kv.get('lists'), HP.kv.get('set'), HP.kv.get('works'), HP.kv.get('stat'), HP.kv.get('log'), HP.kv.get('surv'), HP.kv.get('cek'), HP.kv.get('kol')]).then(function (r) {
      var l = r[0] || {}, k, def = defLists();
      for (k in def) D.lists[k] = Array.isArray(l[k]) ? l[k] : def[k];
      var s = r[1] || {}, ds = defSet();
      D.set = { border: s.border || ds.border, stage: Object.assign({}, ds.stage, s.stage || {}), month: (s.month && s.month.length === 12) ? s.month : ds.month };
      D.works = Array.isArray(r[2]) ? r[2] : [];
      D.stat = Array.isArray(r[3]) ? r[3] : []; D.log = Array.isArray(r[4]) ? r[4] : []; D.surv = Array.isArray(r[5]) ? r[5] : []; D.cek = r[6] && r[6].rejected ? r[6] : { tgl: 0, rejected: [], pdfOnly: [] }; D.kol = Array.isArray(r[7]) ? r[7] : []; D.norm(); D.prune();
    });
  };
  D.saveLists = function () { return HP.kv.put('lists', D.lists); };
  D.saveCek = function () { return HP.kv.put('cek', D.cek); };
  D.saveSet = function () { return HP.kv.put('set', D.set); };
  D._wv = 0; D.saveWorks = function () { D._wv++; return HP.kv.put('works', D.works); };
  // ---------- Ekstra: perlakuan tambahan berawalan "e" (kat = 'e:nama'); tidak mengubah warna/tahap blok; lencana "e" 8 hari ----------
  D.EKP = ['#C026D3', '#0891B2', '#CA8A04', '#DB2777', '#92400E', '#334155', '#84CC16', '#0EA5E9']; D.EKDUR = 8;
  D.isEk = function (k) { return /^e:/.test(String(k || '')); };
  D.ekName = function (k) { return 'e ' + String(k).slice(2); };
  D.ekCol = function (k) { var l = D.lists.ekstra || [], n = String(k).slice(2); for (var i = 0; i < l.length; i++) if (l[i].nama === n) return l[i].warna; return '#6B7280'; };
  function dayN(t) { var a = String(t).split('-'); return Math.round(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 864e5); }
  D.ekIndex = function () {   // catatan Ekstra per blok; di-cache sampai D.works berubah
    var c = D._ekc, td = dayN(new Date().toISOString().slice(0, 10));
    if (c && c.ref === D.works && c.n === D.works.length && c.v === D._wv) return c;
    c = { ref: D.works, n: D.works.length, v: D._wv, byBlk: {}, noBlk: [] };
    D.works.forEach(function (w) { if (!D.isEk(w.kat)) return; if (!(w.blok || []).length) c.noBlk.push(w); (w.blok || []).forEach(function (b) { (c.byBlk[b.name] = c.byBlk[b.name] || []).push(w); }); });
    D._ekc = c; return c;
  };
  D.ekOn = function (name) {   // kunci Ekstra Dikerjakan yang masih tampil (8 hari sejak tanggal)
    var L = D.ekIndex().byBlk[name]; if (!L) return []; var td = new Date(), t0 = Date.UTC(td.getFullYear(), td.getMonth(), td.getDate()) / 864e5, r = [];
    L.forEach(function (w) { var d = t0 - dayN(w.tgl); if (w.jenis === 'krj' && d >= 0 && d < D.EKDUR && r.indexOf(w.kat) < 0) r.push(w.kat); });
    return r;
  };
  D.addWork = function (w) { w.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); w.at = Date.now(); D.works.push(w); return D.saveWorks(); };
  D.delWork = function (id) { var o = D.findWork(id); D.works = D.works.filter(function (w) { return w.id !== id; }); if (o) D.planShift(o, (o.blok || []).map(function (b) { return b.name; })); return D.saveWorks(); };
  // rencana tahap k dihapus dan tahap itu kosong untuk blok: rencana tahap berikutnya pada blok itu turun satu tahap dan lepas dari kelompoknya
  D.planShift = function (w, names) {
    if (!w || w.jenis !== 'rcn') return;
    var ST = ['pre', 'spot', 'p1', 'p2', 'p3'], k = ST.indexOf(w.kat); if (k < 0 || k > 3) return;
    var mv = {}, mvN = {}, shifted = [];
    names.forEach(function (n) {
      var from = D.cycleFrom(n), recs = [];
      D.works.forEach(function (x) { if (from && x.tgl < from) return; if ((x.blok || []).some(function (b) { return b.name === n; })) recs.push(x); });
      var have = recs.some(function (x) { var q = ST.indexOf(x.kat); return q === k || (q > k && x.jenis === 'krj') || (q === k && x.cara === 'tanpa'); });
      if (have) return;
      var later = recs.filter(function (x) { return x.jenis === 'rcn' && ST.indexOf(x.kat) > k; });
      later.forEach(function (x) { (mv[x.id] = mv[x.id] || []).push(n); mvN[x.id] = x; });
      if (later.length) shifted.push(n);
    });
    Object.keys(mv).forEach(function (id) {
      var r = mvN[id], ns = mv[id], nw = JSON.parse(JSON.stringify(r));
      nw.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); nw.at = Date.now(); nw.kat = ST[ST.indexOf(r.kat) - 1];
      nw.blok = (r.blok || []).filter(function (b) { return ns.indexOf(b.name) >= 0; });
      r.blok = (r.blok || []).filter(function (b) { return ns.indexOf(b.name) < 0; });
      if (!r.blok.length) D.works = D.works.filter(function (x) { return x.id !== id; });
      D.works.push(nw);
    });
    if (shifted.length) D.logAdd('Rencana bergeser', 'Rencana ' + D.katName(w.kat) + ' dihapus, rencana tahap berikutnya naik satu tahap', shifted);
  };
  D.worksOf = function (name) {
    var r = [];
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { if (b.name === name) r.push({ w: w, b: b }); }); });
    r.sort(function (a, b) { return a.w.tgl < b.w.tgl ? 1 : a.w.tgl > b.w.tgl ? -1 : b.w.at - a.w.at; });
    return r;
  };
  // tampilan nomor blok: 00 AA 00 / 000 AA 000 (spasi, huruf tengah kapital); pola lain apa adanya. Hanya tampilan, data tidak berubah.
  D.nb = function (n) { var m = /^(\d{2,3})\s*([A-Za-z]{2})\s*(\d{2,3})$/.exec(String(n == null ? '' : n).trim()); return m ? m[1] + ' ' + m[2].toUpperCase() + ' ' + m[3] : String(n == null ? '' : n); };
  D.KAT = [['pre', 'Pre'], ['spot', 'Spot'], ['p1', 'Post 1'], ['p2', 'Post 2'], ['p3', 'Post 3']];
  D.katName = function (k) { if (D.isEk(k)) return D.ekName(k); for (var i = 0; i < D.KAT.length; i++) if (D.KAT[i][0] === k) return D.KAT[i][1]; return k; };
  D.abc = function (tgl) { var d = +String(tgl).slice(8, 10); return d <= 10 ? 'A' : d <= 20 ? 'B' : 'C'; };
  D.dmy = function (tgl) { var a = String(tgl).split('-'); return a[2] + '/' + a[1] + '/' + a[0].slice(2); };
  D.fmt = function (n, d) { return Number(n).toFixed(d == null ? 2 : d).replace('.', ','); };

  // ---------- id, bulan ----------
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function ymNow() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function ymIdx(ym) { var a = String(ym).split('-'); return (+a[0]) * 12 + (+a[1]) - 1; }
  D.ymNow = ymNow;
  D.ymName = function (ym) { var a = String(ym).split('-'); return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][+a[1] - 1] + ' ' + a[0]; };
  D.ymShort = function (ym) { var a = String(ym).split('-'); return a[1] + '/' + a[0]; };

  // ---------- log aktivitas: hanya bertambah; dihapus otomatis setelah 24 bulan (bulan ke-25) ----------
  D.prune = function () {
    var lim = ymIdx(ymNow()) - (HP.dur ? HP.dur.get('log') : 24), n = D.log.length;
    D.log = D.log.filter(function (e) { var d = new Date(e.t); return d.getFullYear() * 12 + d.getMonth() >= lim; });
    if (D.log.length !== n) D.saveLog();
  };
  D.saveLog = function () { return HP.kv.put('log', D.log); };
  D.logAdd = function (a, d, blocks) { D.log.push({ t: Date.now(), a: a, d: d || '', b: blocks || [] }); D.prune(); return D.saveLog(); };

  // ---------- ringkasan teks catatan ----------
  D.caraName = function (c) { return c === 'manual' ? 'Manual' : c === 'mekanis' ? 'Mekanis' : 'Tanpa'; };
  D.wsum = function (w, b) {
    var t = (w.jenis === 'rcn' ? 'Rencana' : 'Dikerjakan') + ' ' + D.dmy(w.tgl) + ' · ' + D.katName(w.kat) + ' · ' + D.caraName(w.cara);
    if (w.cara === 'mekanis') t += ' ' + (w.kim ? 'chemical' : 'non-chemical') + (w.impl ? ' (' + w.impl + ')' : '');
    if (b) t += ' · ' + D.nb(b.name) + ' ' + D.fmt(b.ha) + ' ha';
    if (w.lok) t += ' · lokasi ' + w.lok;
    if (w.ex && !(w.blok || []).length) t += ' · ' + D.fmt(w.ex.v) + (w.ex.sat === 'm' ? ' m' : ' ha');
    if (w.pengawas) t += ' · pengawas ' + w.pengawas;
    if (w.vendor) t += ' · ' + w.vendor + (w.sub ? ' / ' + w.sub : '') + (w.tenaga ? ' ' + w.tenaga + ' org' : '');
    if (w.tkt && D.TK[w.tkt]) t += ' · ' + D.TK[w.tkt];
    if (w.unitTgk) t += ' · tangki ' + w.unitTgk + (w.driverTgk ? '/' + w.driverTgk : '');
    if (w.apl && w.apl.length) t += ' · ' + w.apl.map(function (r) { return r.unit + (r.impl ? ' + ' + r.impl : '') + (r.driver ? ' / ' + r.driver : ''); }).join(', ');
    if (w.herb && w.herb.length) t += ' · ' + w.herb.map(function (h) { return h.n + ' ' + h.dose + '/ha'; }).join(', ');
    if (w.cat) t += ' · "' + w.cat + '"';
    return t;
  };

  // ---------- edit / hapus catatan per blok ----------
  D.findWork = function (id) { for (var i = 0; i < D.works.length; i++) if (D.works[i].id === id) return D.works[i]; return null; };
  D.delWorkBlock = function (id, name) {
    var w = D.findWork(id); if (!w) return Promise.resolve();
    var b = w.blok.filter(function (x) { return x.name === name; })[0];
    D.logAdd('Hapus catatan', D.wsum(w, b), [name]);
    w.blok = w.blok.filter(function (x) { return x.name !== name; });
    if (!w.blok.length) D.works = D.works.filter(function (x) { return x.id !== id; });
    D.planShift(w, [name]);
    return D.saveWorks();
  };
  D.delWorkBlocks = function (id, names) {
    var w = D.findWork(id); if (!w) return Promise.resolve();
    names.forEach(function (n) { var b = w.blok.filter(function (x) { return x.name === n; })[0]; if (b) D.logAdd('Hapus catatan', D.wsum(w, b), [n]); });
    if (!names.length) D.logAdd('Hapus catatan', D.wsum(w), []);
    w.blok = w.blok.filter(function (x) { return names.indexOf(x.name) < 0; });
    if (!w.blok.length) D.works = D.works.filter(function (x) { return x.id !== id; });
    D.planShift(w, names);
    return D.saveWorks();
  };
  // ubah paket: nw.blok = blok yang ikut diubah; blok lain di catatan lama tetap berdata lama (catatan dipecah)
  D.editWorkPackage = function (id, nw) {
    var w = D.findWork(id); if (!w) return Promise.resolve();
    var keep = nw.blok.map(function (b) { return b.name; }), rest = w.blok.filter(function (x) { return keep.indexOf(x.name) < 0; });
    D.logAdd('Ubah catatan', 'Sebelum: ' + D.wsum(w) + '  |  Sesudah: ' + D.wsum(nw) + ' \u00B7 ' + keep.length + ' blok', keep);
    if (rest.length) { w.blok = rest; nw.id = uid(); nw.at = Date.now(); D.works.push(nw); }
    else { nw.id = w.id; nw.at = w.at; D.works[D.works.indexOf(w)] = nw; }
    return D.saveWorks();
  };
  D.editWorkBlock = function (id, name, nw) {   // nw: catatan baru berisi 1 blok
    var w = D.findWork(id); if (!w) return Promise.resolve();
    var ob = w.blok.filter(function (x) { return x.name === name; })[0];
    D.logAdd('Ubah catatan', 'Sebelum: ' + D.wsum(w, ob) + '  |  Sesudah: ' + D.wsum(nw, nw.blok[0]), [name]);
    if (w.blok.length > 1) { w.blok = w.blok.filter(function (x) { return x.name !== name; }); nw.id = uid(); nw.at = Date.now(); D.works.push(nw); }
    else { nw.id = w.id; nw.at = w.at; D.works[D.works.indexOf(w)] = nw; }
    return D.saveWorks();
  };

  // ---------- status tanaman (PC / RC) per blok; peristiwa per bulan ----------
  // awal = status sekarang saat mulai memakai app; tanam -> PC; tebang -> RC naik (PC -> RC1, RC1 -> RC2 ...).
  // Perubahan berlaku setelah ada catatan Pre (Dikerjakan) pada/ setelah bulan itu; bila belum, status tetap.
  D.statOf = function (name) { return D.stat.filter(function (e) { return e.blok === name; }).sort(function (a, b) { return a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : a.at - b.at; }); };
  D.addStat = function (blok, type, ym, st) { var e = { id: uid(), blok: blok, type: type, ym: ym, st: st || '', at: Date.now() }; D.stat.push(e); return e; };
  D.saveStat = function () { return HP.kv.put('stat', D.stat); };
  D.statText = function (e) { return (e.type === 'awal' ? 'Status awal ' + e.st : e.type === 'tanam' ? 'Tanam' : 'Tebang') + ' ' + D.ymShort(e.ym); };
  function hasPre(name, from, to) {
    return D.works.some(function (w) { return w.jenis === 'krj' && w.kat === 'pre' && w.tgl >= from + '-01' && (!to || w.tgl < to + '-01') && w.blok.some(function (b) { return b.name === name; }); });
  }
  D.status = function (name) {
    var ev = D.statOf(name), cur = '', i, e, pend = null, cyc = '';
    for (i = 0; i < ev.length; i++) {
      e = ev[i]; cyc = e.ym; pend = null;
      if (e.type === 'awal') { cur = e.st; continue; }
      var nx = ev[i + 1] ? ev[i + 1].ym : null;
      if (hasPre(name, e.ym, nx)) {
        if (e.type === 'tanam') cur = 'PC';
        else { var m = /^RC(\d+)$/.exec(cur); cur = m ? 'RC' + (+m[1] + 1) : 'RC1'; }
      } else if (!nx) pend = e;
    }
    return { st: cur, pending: pend, cycle: cyc };
  };
  D.stText = function (name) {
    var s = D.status(name), t = s.st || '-';
    if (s.pending) t += ' · ' + (s.pending.type === 'tanam' ? 'tanam ' : 'tebang ') + D.ymShort(s.pending.ym) + ' menunggu Pre';
    return t;
  };
  // catatan yang berlaku untuk siklus berjalan blok (mulai dari bulan peristiwa terakhir)
  D.cycleFrom = function (name) { var c = D.status(name).cycle; return c ? c + '-01' : ''; };

  // ---------- catatan tanpa blok ----------
  D.orphans = function (names) {
    var have = {}, r = []; names.forEach(function (n) { have[n] = 1; });
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { if (!have[b.name]) r.push({ w: w, b: b }); }); });
    r.sort(function (a, b) { return a.b.name < b.b.name ? -1 : a.b.name > b.b.name ? 1 : (a.w.tgl < b.w.tgl ? 1 : -1); });
    return r;
  };

  // ---------- paket kolase yang dibagikan ke vendor ----------
  var KCOL = ['#E11D48', '#2563EB', '#16A34A', '#D97706', '#7C3AED', '#0891B2', '#DB2777', '#65A30D'];
  D.saveKol = function () { return HP.kv.put('kol', D.kol); };
  D.addKol = function (p) { p.id = uid(); p.at = Date.now(); p.no = (D.kol.reduce(function (m, x) { return Math.max(m, x.no || 0); }, 0)) + 1; D.kol.push(p); return D.saveKol(); };
  D.kolOf = function (name) { return D.kol.filter(function (p) { return p.blok.indexOf(name) >= 0; }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.at - a.at; }); };
  D.kolCol = function (p) { return KCOL[((p.no || 1) - 1) % KCOL.length]; };
  D.delKol = function (id) { D.kol = D.kol.filter(function (p) { return p.id !== id; }); return D.saveKol(); };

  // ---------- survei (Post 1-3): Berhasil / Ulang ----------
  D.saveSurv = function () { return HP.kv.put('surv', D.surv); };
  D.survOf = function (name) { return D.surv.filter(function (x) { return x.blok === name; }).sort(function (a, b) { return a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.at - b.at; }); };
  D.addSurv = function (blok, kat, tgl, hasil, pct, sebab) { var e = { id: uid(), blok: blok, kat: kat, tgl: tgl, hasil: hasil, pct: hasil === 'ulang' ? (+pct || 100) : 0, sebab: sebab || '', at: Date.now() }; D.surv.push(e); return e; };
  D.survText = function (e) { return 'Survei ' + D.dmy(e.tgl) + ' · ' + D.katName(e.kat) + ' · ' + (e.hasil === 'ulang' ? 'Ulang ' + D.fmt(e.pct, 2) + '%' + (e.sebab ? ' (' + e.sebab + ')' : '') : 'Berhasil'); };

  // ---------- performa vendor: pekerjaan ulang, Tenaga terkunci per hari, tingkat gulma ----------
  D.TK = { r: 'Ringan', s: 'Sedang', b: 'Berat' };
  D.isPost = function (k) { return k === 'p1' || k === 'p2' || k === 'p3'; };
  // indeks sekali jalan: survei, pekerjaan Post, dan peristiwa status per blok
  D.ulangIx = function () {
    var ix = { sv: {}, wk: {}, stat: {} };
    D.surv.forEach(function (x) { (ix.sv[x.blok] = ix.sv[x.blok] || []).push(x); });
    D.works.forEach(function (w) { if (w.jenis === 'krj' && D.isPost(w.kat)) (w.blok || []).forEach(function (b) { (ix.wk[b.name] = ix.wk[b.name] || []).push({ w: w, b: b }); }); });
    (D.stat || []).forEach(function (e) { (ix.stat[e.blok] = ix.stat[e.blok] || []).push(e.ym); });
    Object.keys(ix.stat).forEach(function (k) { ix.stat[k].sort(); });
    return ix;
  };
  function cycStart(ix, name, tgl) { var s = ''; (ix.stat[name] || []).forEach(function (ym) { if (ym + '-01' <= tgl) s = ym + '-01'; }); return s; }
  // pekerjaan w di blok name adalah pengulangan bila survei Post terakhir (tahap yang sama, sebelum w) berhasil = Ulang.
  // hasil: pekerjaan asli {w, b} (akar rantai ulang) atau null bila w pekerjaan normal.
  D.ulangRef = function (w, name, ix, depth) {
    if (!w || w.jenis !== 'krj' || !D.isPost(w.kat) || (depth || 0) > 8) return null;
    ix = ix || D.ulangIx();
    var from = cycStart(ix, name, w.tgl), ls = null;
    (ix.sv[name] || []).forEach(function (x) { if (x.kat === w.kat && x.tgl < w.tgl && (!from || x.tgl >= from) && (!ls || x.tgl > ls.tgl || (x.tgl === ls.tgl && (x.at || 0) > (ls.at || 0)))) ls = x; });
    if (!ls || ls.hasil !== 'ulang') return null;
    var c = null;
    (ix.wk[name] || []).forEach(function (r) { if (r.w.kat === w.kat && r.w.id !== w.id && r.w.tgl <= ls.tgl && (!from || r.w.tgl >= from) && (!c || r.w.tgl > c.w.tgl || (r.w.tgl === c.w.tgl && (r.w.at || 0) > (c.w.at || 0)))) c = r; });
    if (!c) return null;
    return D.ulangRef(c.w, name, ix, (depth || 0) + 1) || c;
  };
  D.isUlangWork = function (w, ix) { var bl = w.blok || []; return !!bl.length && bl.every(function (b) { return !!D.ulangRef(w, b.name, ix); }); };
  // catatan normal (bukan ulang) Post manual satu vendor + sub pada satu tanggal, urut input
  D.tenagaGroup = function (vendor, sub, tgl, ix) {
    ix = ix || D.ulangIx(); var r = [];
    D.works.forEach(function (w) { if (w.jenis === 'krj' && w.cara === 'manual' && D.isPost(w.kat) && w.vendor === vendor && (w.sub || '') === (sub || '') && w.tgl === tgl && !D.isUlangWork(w, ix)) r.push(w); });
    r.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
    return r;
  };
  // catatan pertama hari itu yang memegang angka Tenaga; null bila catatan sendiri (selfId) yang pertama atau belum ada
  D.tenagaLock = function (vendor, sub, tgl, selfId) {
    var f = D.tenagaGroup(vendor, sub, tgl).filter(function (w) { return (+w.tenaga || 0) > 0; })[0];
    return !f || f.id === selfId ? null : f;
  };
  // samakan Tenaga catatan lain hari itu (hanya yang sudah punya angka berbeda); kembalikan jumlah yang berubah
  D.syncTenaga = function (vendor, sub, tgl, val, force) {
    var n = 0; D.tenagaGroup(vendor, sub, tgl).forEach(function (w) { var o = +w.tenaga || 0; if (o !== val && (force || o > 0)) { w.tenaga = val; n++; } });
    return n;
  };
  // angka Tenaga berbeda di hari yang sama (misal dua ponsel); hanya kelompok yang seluruhnya memakai aturan baru (pf)
  D.tenagaConflicts = function () {
    var ix = D.ulangIx(), g = {}, out = [];
    D.works.forEach(function (w) {
      if (w.jenis !== 'krj' || w.cara !== 'manual' || !D.isPost(w.kat) || !w.vendor || D.isUlangWork(w, ix)) return;
      var k = w.vendor + '\u0001' + (w.sub || '') + '\u0001' + w.tgl; (g[k] = g[k] || { v: w.vendor, s: w.sub || '', tgl: w.tgl, ws: [] }).ws.push(w);
    });
    Object.keys(g).forEach(function (k) {
      var x = g[k]; if (!x.ws.every(function (w) { return w.pf; })) return;
      var m = {}; x.ws.forEach(function (w) { var t = +w.tenaga || 0; if (t > 0) m[t] = (m[t] || 0) + 1; });
      var vals = Object.keys(m).map(Number).sort(function (a, b) { return a - b; });
      if (vals.length > 1) out.push({ v: x.v, s: x.s, tgl: x.tgl, vals: vals.map(function (t) { return { t: t, n: m[t] }; }) });
    });
    out.sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : a.v < b.v ? -1 : 1; });
    return out;
  };
})();
