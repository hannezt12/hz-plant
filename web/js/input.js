/* HZ Plant - form Input pekerjaan: Rencana | Dikerjakan; cara Manual / Mekanis (chemical / non-chemical) / Tanpa */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, F, root, picking = false, editing = null;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fresh(jenis, old) {
    var o = old || {};
    return { jenis: jenis, tgl: o.tgl || today(), kat: o.kat || 'pre', cara: o.cara || 'manual', kim: o.kim !== false, pengawas: o.pengawas || '', vendor: o.vendor || '', sub: o.sub || '', tipe: o.tipe || '', v0: o.vendor || '', tenaga: o.tenaga || '', tkt: o.tkt || '', unitTgk: o.unitTgk || '', driverTgk: o.driverTgk || '', impl: o.impl || '', apl: o.apl || [{ unit: '', impl: '', driver: '' }], herb: o.herb || [{ n: '', dose: '' }], blok: o.blok || [], cat: o.cat || '', lok: o.lok || '', exv: o.ex ? o.ex.v : (o.exv || ''), exs: o.ex ? o.ex.sat : (o.exs || 'ha') };
  }
  // kolom ketik-saran: ketik nama / NIP / no unit, saran muncul (lihat ta())
  function sel(f, key, val, i, k) {
    var at = i == null ? ' data-f="' + f + '"' : ' data-a="' + f + '" data-i="' + i + '" data-k="' + k + '"';
    return '<span class="tw"><input class="tai"' + at + ' data-l="' + key + '" value="' + esc(val) + '" placeholder="Pilih" readonly autocomplete="off"></span>';
  }
  function lab(t, h, c) { return '<label' + (c ? ' class="' + c + '"' : '') + '>' + t + h + '</label>'; }
  function totalHa() { if (!F.blok.length) return D.isEk(F.kat) && F.exs !== 'm' ? (+String(F.exv).replace(',', '.') || 0) : 0; return F.blok.reduce(function (s, b) { return s + (+b.ha || 0); }, 0); }
  function herbSel(r, i) {
    return '<span class="tw"><input class="tai" data-a="herb" data-i="' + i + '" data-k="n" data-l="herb" value="' + esc(r.n) + '" placeholder="Pilih" readonly autocomplete="off"></span>';
  }
  function tipeOf(v) { var l = D.lists.vendor || []; for (var i = 0; i < l.length; i++) if (l[i].nama === v) return l[i].tipe === 'harian' ? 'harian' : 'vendor'; return 'vendor'; }
  function subOf(v) { var l = D.lists.vendor || []; for (var i = 0; i < l.length; i++) if (l[i].nama === v) return l[i].sub || []; return []; }
  function isPostM() { return F.jenis === 'krj' && F.cara === 'manual' && D.isPost(F.kat); }
  // 'normal' | 'ulang' | 'campur' (blok ulang dan normal tercampur) | '' (belum ada blok / bukan Post manual)
  function ulState() {
    if (!isPostM() || !F.blok.length) return '';
    var ix = D.ulangIx(), u = 0, n = 0, me = { id: editing ? editing.id : null, jenis: 'krj', kat: F.kat, tgl: F.tgl };
    F.blok.forEach(function (b) { if (D.ulangRef(me, b.name, ix)) u++; else n++; });
    return u && n ? 'campur' : u ? 'ulang' : 'normal';
  }
  function lockOf(ul) { return isPostM() && F.vendor && ul !== 'ulang' && !(editing && !editing.pf) ? D.tenagaLock(F.vendor, F.sub, F.tgl, editing ? editing.id : null) : null; }
  function satOf(n) { var l = D.lists.herb || []; for (var i = 0; i < l.length; i++) if (l[i].n === n) return l[i].sat; return 'liter'; }

  function view() {
    var rc = F.jenis === 'rcn', c = F.cara, kim = F.kim, h = '', ex = D.isEk(F.kat), er = F._er || {}, ul = ulState(), tlk = lockOf(ul);
    if (tlk) F.tenaga = String(tlk.tenaga);
    var names = F.blok.map(function (b) { return b.name; });
    var lk = editing ? [false, false, false, false, false] : HP.warna.lock(names, rc);
    var katI = D.KAT.map(function (k) { return k[0]; }).indexOf(F.kat);
    if (lk[D.KAT.map(function (k) { return k[0]; }).indexOf(F.kat)]) { for (var q = 0; q < 5; q++) if (!lk[q]) { F.kat = D.KAT[q][0]; break; } }
    var ttl = (editing ? HP.ttl('b', 'Ubah catatan', 'INP.UBH', 'Peta › Blok ' + editing.name + ' › Ubah catatan') : HP.ttl('b', 'Input pekerjaan', rc ? 'INP.RCN' : 'INP.KRJ', 'Input › ' + (rc ? 'Rencana' : 'Dikerjakan'))).replace('<b ', '<h3 ').replace('</b>', '</h3>');
    katI = D.KAT.map(function (k) { return k[0]; }).indexOf(F.kat);
    var bad = editing || ex ? [] : names.filter(function (n) { return HP.warna.passed(n, katI, rc); });
    var gp = {}, gpn = [];
    if (rc && !editing && !ex) names.forEach(function (n) { if (bad.indexOf(n) >= 0) return; var m = HP.warna.planCheck(n, katI, F.tgl); if (m) { gp[n] = m; gpn.push(n); } });
    h += '<div class="seg"><button data-j="rcn" class="' + (rc ? 'on' : '') + '">Rencana</button><button data-j="krj" class="' + (!rc ? 'on' : '') + '">Dikerjakan</button></div>';
    // blok
    h += '<div class="bl">' + (editing ? '' : '<label>Blok<input id="iBl" placeholder="Ketik nomor blok" autocomplete="off" autocapitalize="characters"></label><div id="iSg"></div><button class="btn sec" data-pick="1">Pilih di peta</button>');
    F.blok.forEach(function (b, i) { h += '<div class="chip' + (bad.indexOf(b.name) >= 0 || gp[b.name] ? ' red' : '') + '"><b>' + esc(HP.D.nb(b.name)) + '</b><span>ha</span><input type="number" inputmode="decimal" step="0.01" data-b="' + i + '" value="' + esc(b.ha) + '">' + (editing && F.blok.length < 2 ? '' : '<button class="x" data-bx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button>') + '</div>'; });
    h += (bad.length && !editing ? '<div class="warn">' + bad.length + ' blok belum bisa ke ' + esc(D.katName(F.kat)) + ' (sudah lewat atau belum terbuka): ' + esc(bad.join(', ')) + '. Hapus blok merah atau ganti kategori.</div>' : '') + (gpn.length ? '<div class="warn">' + gpn.length + ' blok belum memenuhi urutan rencana: ' + esc(gpn.map(function (n) { return n + ' (' + gp[n] + ')'; }).join('; ')) + '. Ganti tanggal, buat rencana tahap sebelumnya dahulu, atau hapus blok merah.</div>' : '') + '<div class="muted">' + (!F.blok.length && ex ? 'Blok boleh dikosongkan (tanpa blok, isi lokasi dan luas).' : 'Total ' + D.fmt(totalHa()) + ' ha' + (F.blok.length ? ' (' + F.blok.length + ' blok)' : '')) + '</div></div>';
    h += '<div class="g2">' + lab('Tanggal', '<input type="date" data-f="tgl"' + (rc && !editing ? ' min="' + today() + '"' : '') + ' value="' + esc(F.tgl) + '">') + lab('Kategori', '<select data-f="kat">' + D.KAT.map(function (k, qi) { return '<option value="' + k[0] + '"' + (F.kat === k[0] ? ' selected' : '') + (lk[qi] ? ' disabled' : '') + '>' + k[1] + '</option>'; }).join('') + ((D.lists.ekstra || []).length || ex ? '<optgroup label="Ekstra">' + (D.lists.ekstra || []).map(function (e) { return '<option value="e:' + esc(e.nama) + '"' + (F.kat === 'e:' + e.nama ? ' selected' : '') + '>e ' + esc(e.nama) + '</option>'; }).join('') + (ex && !(D.lists.ekstra || []).some(function (e) { return 'e:' + e.nama === F.kat; }) ? '<option value="' + esc(F.kat) + '" selected>' + esc(D.ekName(F.kat)) + '</option>' : '') + '</optgroup>' : '') + '</select>') + '</div>';
    if (ex) {
      h += lab('Lokasi / keterangan (bebas)', '<input data-f="lok" value="' + esc(F.lok) + '" placeholder="Contoh: pinggir jalan blok 29">');
      if (!F.blok.length) h += '<div class="g2">' + lab('Luas', '<input type="number" inputmode="decimal" step="0.01" data-f="exv" value="' + esc(F.exv) + '">') + '<label>Satuan<button class="btn cy" data-cy="exs">' + (F.exs === 'm' ? 'm (panjang)' : 'ha') + HP.ic('sync', 20) + '</button></label></div>';
    }
    var cn = c === 'manual' ? 'Manual' : c === 'mekanis' ? 'Mekanis' : 'Tanpa';
    h += '<div class="g2"><label>Cara<button class="btn cy" data-cy="cara">' + cn + HP.ic('sync', 20) + '</button></label>' + (c === 'mekanis' ? '<label>Jenis<button class="btn cy" data-cy="kim">' + (kim ? 'Chemical' : 'Non-chemical') + HP.ic('sync', 20) + '</button></label>' : '<span></span>') + '</div>';
    if (!rc && c === 'manual') h += '<div class="g3t">' + lab('Pengawas', sel('pengawas', 'pengawas', F.pengawas)) + lab('Mandor / Vendor', sel('vendor', 'vendor', F.vendor), er.vendor ? 'er' : '') + lab('Tenaga', '<input type="number" inputmode="numeric" max="999" data-f="tenaga"' + (tlk ? ' disabled' : '') + ' value="' + esc(F.tenaga) + '">', er.tenaga ? 'er' : '') + '</div>';
    if (!rc && c === 'manual' && tlk) h += '<div class="muted">Tenaga terkunci: mengikuti catatan pertama ' + esc(F.vendor + (F.sub ? ' / ' + F.sub : '')) + ' tanggal ini (' + esc((tlk.blok || []).map(function (b) { return b.name; }).join(', ')) + '). Untuk mengubah, buka catatan pertama itu.</div>';
    if (!rc && c === 'manual' && ul === 'ulang') h += '<div class="muted">Blok ini pengulangan (survei Ulang). Tenaga catatan ini tidak masuk hitungan ha per orang; herbisidanya dihitung ke pekerjaan aslinya.</div>';
    if (!rc && c === 'manual' && ul === 'campur') h += '<div class="warn">Ada blok pengulangan dan blok normal di satu catatan. Catat terpisah: hapus salah satu jenis blok.</div>';
    if (!rc && c === 'manual' && F.vendor && subOf(F.vendor).length) h += '<div class="g2">' + lab('Sub vendor', sel('sub', 'sub', F.sub)) + '<span></span></div>';
    if (!rc && c === 'mekanis') h += lab('Pengawas', sel('pengawas', 'pengawas', F.pengawas));
    if (rc && c === 'mekanis') h += lab('Implemen', sel('impl', kim ? 'implKim' : 'implNon', F.impl));
    if (!rc && c === 'mekanis') {
      F.apl.forEach(function (r, i) { h += '<div class="g4">' + lab('Unit aplikasi', sel('apl', 'unitApl', r.unit, i, 'unit')) + lab('Implemen', sel('apl', kim ? 'implKim' : 'implNon', r.impl, i, 'impl')) + lab('Driver', sel('apl', 'driver', r.driver, i, 'driver')) + (F.apl.length > 1 ? '<button class="x" data-ax="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button>' : '<span></span>') + '</div>'; });
      h += '<button class="btn sec" data-aa="1">+ Tambah unit</button>';
    }
    var tank = !rc && ((c === 'manual') || (c === 'mekanis' && kim));
    if (tank) h += '<div class="g2">' + lab('Unit tangki', sel('unitTgk', 'unitTgk', F.unitTgk)) + lab('Driver tangki', sel('driverTgk', 'driver', F.driverTgk)) + '</div>';
    // herbisida
    if (c === 'manual' || (c === 'mekanis' && kim)) {
      var tkOn = !rc && c === 'manual' && D.isPost(F.kat) && ul !== 'ulang';
      h += '<div class="hh"><span>Herbisida</span>' + (tkOn ? '<span class="tkt' + (er.tkt ? ' er' : '') + '">' + ['r', 's', 'b'].map(function (k) { return '<button data-tk="' + k + '" class="' + (F.tkt === k ? 'on' : '') + '">' + D.TK[k] + '</button>'; }).join('') + '</span>' : '') + '<button class="ab" data-ha="1" aria-label="Tambah herbisida">' + HP.ic('add') + '</button></div>';
      F.herb.forEach(function (r, i) {
        var tot = (+String(r.dose).replace(',', '.') || 0) * totalHa();
        h += '<div class="g3">' + lab('Nama', herbSel(r, i)) + lab('Dosis/ha (' + satOf(r.n) + ')', '<input type="number" inputmode="decimal" step="0.01" data-a="herb" data-i="' + i + '" data-k="dose" value="' + esc(r.dose) + '">') + (F.herb.length > 1 ? '<button class="x" data-hx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button>' : '<span></span>') + '</div>' + (r.n && tot ? '<div class="muted">Total ' + esc(r.n) + ': ' + D.fmt(tot) + ' ' + satOf(r.n) + '</div>' : '');
      });
    }
    h += lab('Catatan', '<input data-f="cat" value="' + esc(F.cat) + '">');
    return '<div class="ph">' + ttl + '</div><div class="pb">' + h + '</div><div class="pf">' + (editing ? '<div class="g3f"><button class="btn sec" data-close="1">Batal</button><button class="btn dng" data-del="1">Hapus</button><button class="btn" data-save="1">Simpan</button></div>' : '<div class="g2"><button class="btn sec" data-close="1">Batal</button><button class="btn" data-save="1"' + (bad.length || gpn.length || ul === 'campur' || (!F.blok.length && !ex) ? ' disabled' : '') + '>Simpan</button></div>') + '</div>';
  }
  function marks() { var m = {}; F.blok.forEach(function (b) { m[b.name] = 1; }); HP.blokmap.mark(HP.blocks().filter(function (b) { return m[b.name]; })); }
  function render() { pkClose(); var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0, fo = document.activeElement && document.activeElement.id === 'iBl'; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; sug(); marks(); marq(); }
  function sug() {
    var q = (document.getElementById('iBl') || {}).value; q = (q || '').replace(/\s+/g, '').toUpperCase(); var box = document.getElementById('iSg'); if (!box) return;
    var r = [], have = {}; F.blok.forEach(function (b) { have[b.name] = 1; });
    if (q) HP.blocks().forEach(function (b) { var n = b.name.replace(/\s+/g, '').toUpperCase(); var k = n === q ? 0 : n.indexOf(q) === 0 ? 1 : n.indexOf(q) > 0 ? 2 : 9; if (k < 9 && !have[b.name]) r.push({ b: b, k: k }); });
    r.sort(function (a, b) { return a.k - b.k || (a.b.name < b.b.name ? -1 : 1); });
    box.innerHTML = r.slice(0, 5).map(function (x, i) { return '<button data-s="' + i + '"><span>' + esc(HP.D.nb(x.b.name)) + '</span><span>' + D.fmt(x.b.ha) + ' ha</span></button>'; }).join('');
    box._r = r;
  }
  function addBlok(b) { if (F.blok.some(function (x) { return x.name === b.name; })) return false; F.blok.push({ name: b.name, ha: +b.ha || 0, max: +b.ha || 0 }); return true; }

  function onInput(e) {
    var t = e.target, f = t.getAttribute('data-f'), a = t.getAttribute('data-a'), b = t.getAttribute('data-b');
    if (t.id === 'iBl') { sug(); return; }
    if (b != null) { F.blok[+b].ha = t.value; return; }
    if (a) { if (t.value === '__new') return; F[a][+t.getAttribute('data-i')][t.getAttribute('data-k')] = t.value; return; }
    if (f) { if (t.value === '__new') return; F[f] = t.value; if (f === 'tenaga' && F._er) { F._er.tenaga = 0; var lb = t.closest('label'); if (lb) lb.classList.remove('er'); } }
  }
  // kolom pilihan: tidak bisa tulis bebas. Tap kolom -> panel pilih (daftar + kolom cari tepat di atas keyboard)
  var pkEl = null, pkBox = null;
  // teks panjang di kolom pilihan: berjalan pelan (±25 px/detik), jeda 1,5 detik di awal dan akhir, berulang
  function marq(scope) {
    [].forEach.call((scope || root).querySelectorAll('.tw'), function (w) {
      var inp = w.querySelector('input'), old = w.querySelector('.tmc'); if (old) old.remove(); inp.classList.remove('mq');
      if (!inp.value || inp.scrollWidth <= inp.clientWidth + 1 || !w.animate) return;
      var cs = getComputedStyle(inp), c = document.createElement('span'), t = document.createElement('span');
      c.className = 'tmc'; c.style.paddingLeft = cs.paddingLeft; c.style.paddingRight = cs.paddingRight; t.textContent = inp.value; t.style.font = cs.font; t.style.color = cs.color; c.appendChild(t); w.appendChild(c);
      var d = t.scrollWidth - (inp.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)); if (d <= 0) { c.remove(); return; }
      inp.classList.add('mq');
      var mv = d / 25 * 1000, tot = 3000 + mv, o1 = 1500 / tot, o2 = (1500 + mv) / tot;
      t.animate([{ transform: 'translateX(0)', offset: 0 }, { transform: 'translateX(0)', offset: o1 }, { transform: 'translateX(-' + d + 'px)', offset: o2 }, { transform: 'translateX(-' + d + 'px)', offset: 1 }], { duration: tot, iterations: Infinity });
    });
  }
  function setVal(t, v) {
    var a = t.getAttribute('data-a'), f = t.getAttribute('data-f'); t.value = v; F._er = null;
    if (a) F[a][+t.getAttribute('data-i')][t.getAttribute('data-k')] = v; else if (f) F[f] = v;
    var w = t.closest('.tw'); if (w) marq(w.parentNode);
  }
  function pkClose() { if (pkBox) pkBox.remove(); pkBox = null; pkEl = null; }
  function pkItems(key, q) {
    q = String(q || '').replace(/\s+/g, '').toLowerCase(); var m = [], arr = D.lists[key] || [], isSub = key === 'sub';
    if (isSub) arr = subOf(F.vendor);
    arr.forEach(function (it) {
      var kk = isSub ? it.nama : D.keyOf(key, it), hint = isSub ? (it.nip ? 'NIP ' + it.nip : '') : D.hint(key, it), hay = (kk + ' ' + (typeof it === 'string' ? '' : Object.keys(it).map(function (z) { return typeof it[z] === 'object' ? '' : it[z]; }).join(' '))).replace(/\s+/g, '').toLowerCase();
      if (!q || hay.indexOf(q) >= 0) m.push([kk, hint, kk.replace(/\s+/g, '').toLowerCase().indexOf(q) === 0 ? 0 : 1]);
    });
    m.sort(function (x, y) { return x[2] - y[2]; }); return m;
  }
  function pkOpen(t) {
    pkClose(); pkEl = t; var key = t.getAttribute('data-l'), lbl = ((t.closest('label') || t.parentNode).firstChild.textContent || '').trim() || 'Pilih';
    pkBox = document.createElement('div'); pkBox.id = 'pk';
    pkBox.innerHTML = '<div class="pkb"><div class="pkh"><b>' + esc(lbl) + '</b><button data-pc="1" aria-label="Tutup">' + HP.ic('close') + '</button></div><div class="pkl"></div><div class="pks"><input id="pkQ" placeholder="Ketik untuk mencari" autocomplete="off"></div></div>';
    document.body.appendChild(pkBox);
    function fill() {
      var m = pkItems(key, document.getElementById('pkQ').value), h = '';
      if (t.value) h += '<button class="pkc" data-pn="-1">Kosongkan pilihan</button>';
      if (!pkItems(key, '').length && !document.getElementById('pkQ').value) h += '<div class="muted" style="padding:0.75rem">' + (key === 'sub' ? 'Vendor ini belum punya sub vendor. Isi di Menu \u203A Daftar pilihan \u203A Mandor / Vendor.' : 'Daftar kosong. Isi dulu di Menu \u203A Daftar pilihan.') + '</div>';
      else if (!m.length) h += '<div class="muted" style="padding:0.75rem">Tidak ada yang cocok.</div>';
      m.forEach(function (x, n) { h += '<button data-pn="' + n + '"><b>' + esc(x[0]) + '</b>' + (x[1] ? '<span>' + esc(x[1]) + '</span>' : '') + '</button>'; });
      var l = pkBox.querySelector('.pkl'); l.innerHTML = h; l._m = m;
    }
    fill();
    document.getElementById('pkQ').oninput = fill;
    pkBox.onmousedown = function (e) { if (e.target.closest && e.target.closest('.pkl button')) e.preventDefault(); };
    pkBox.onclick = function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (e.target === pkBox || (b && b.getAttribute('data-pc'))) { pkClose(); return; }
      if (!b || b.getAttribute('data-pn') == null) return;
      var n = +b.getAttribute('data-pn'), v = n < 0 ? '' : pkBox.querySelector('.pkl')._m[n][0], again = pkEl.getAttribute('data-k') === 'n' || pkEl.getAttribute('data-f') === 'vendor' || pkEl.getAttribute('data-f') === 'sub';
      if (pkEl.getAttribute('data-f') === 'vendor' && v !== F.vendor) F.sub = '';
      setVal(pkEl, v); pkClose(); if (again) render();
    };
    var q0 = document.getElementById('pkQ'); if (q0) q0.focus();
  }
  function onChange(e) {
    var t = e.target; if (t.value === '__new') {
      var key = t.getAttribute('data-l'), n = prompt('Nama baru'); n = n && n.trim();
      if (n) {
        var arr = D.lists[key]; if (key === 'herb') { var sat = confirm('Satuan herbisida: OK = liter, Batal = kg') ? 'liter' : 'kg'; if (!arr.some(function (x) { return x.n === n; })) arr.push({ n: n, sat: sat }); }
        else if (arr.indexOf(n) < 0) arr.push(n);
        D.saveLists(); HP.menu.count();
        var a = t.getAttribute('data-a'), f = t.getAttribute('data-f');
        if (a) F[a][+t.getAttribute('data-i')][t.getAttribute('data-k')] = n; else if (f) F[f] = n;
      } else { var a2 = t.getAttribute('data-a'), f2 = t.getAttribute('data-f'); t.value = a2 ? F[a2][+t.getAttribute('data-i')][t.getAttribute('data-k')] : (f2 ? F[f2] : ''); return; }
      render(); return;
    }
    if (t.getAttribute('data-f') === 'tgl' && F.jenis === 'rcn' && !editing && t.value && t.value < today()) { HP.toast('Rencana harus di hari ini atau tanggal yang akan datang', 2500); F.tgl = today(); render(); return; }
    if (t.getAttribute('data-f') === 'kat' || t.getAttribute('data-f') === 'tgl' || t.getAttribute('data-k') === 'n') render();
  }
  function onClick(e) {
    var tt = e.target.closest ? e.target.closest('.tai') : null; if (tt) { tt.blur(); pkOpen(tt); return; }
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
        if (g('data-j')) { F = fresh(g('data-j'), F); if (F.jenis === 'rcn' && !editing && F.tgl < today()) F.tgl = today(); render(); return; }
    if (g('data-cy') === 'cara') { F.cara = F.cara === 'manual' ? 'mekanis' : F.cara === 'mekanis' ? 'tanpa' : 'manual'; render(); return; }
    if (g('data-cy') === 'exs') { F.exs = F.exs === 'm' ? 'ha' : 'm'; render(); return; }
    if (g('data-cy') === 'kim') { F.kim = !F.kim; F.impl = ''; F.apl.forEach(function (r) { r.impl = ''; }); render(); return; }
    if (g('data-aa')) { F.apl.push({ unit: '', impl: '', driver: '' }); render(); return; }
    if (g('data-ax') != null) { F.apl.splice(+g('data-ax'), 1); render(); return; }
    if (g('data-tk')) { F.tkt = F.tkt === g('data-tk') ? '' : g('data-tk'); F._er = null; render(); return; }
    if (g('data-ha')) { F.herb.push({ n: '', dose: '' }); render(); return; }
    if (g('data-hx') != null) { F.herb.splice(+g('data-hx'), 1); render(); return; }
    if (g('data-bx') != null) { F.blok.splice(+g('data-bx'), 1); render(); return; }
    if (g('data-s') != null) { var r = document.getElementById('iSg')._r[+g('data-s')]; if (r) { addBlok(r.b); render(); } return; }
    if (g('data-pick')) { pick(); return; }
    if (g('data-close')) { close(); return; }
    if (g('data-del')) { del(); return; }
    if (g('data-save')) save();
  }
  function pick() {
    if (HP.closeSheet) HP.closeSheet(); picking = true; root.style.display = 'none'; if (HP.kalender) HP.kalender.hide(true);
    var bar = document.createElement('div'); bar.id = 'pickBar'; bar.innerHTML = HP.ttl('b', 'Pilih blok di peta', 'INP.PLH', 'Input › Pilih blok di peta') + '<span id="pkN"></span><button class="btn" id="pkOk">Selesai</button>'; document.body.appendChild(bar);
    function upd() { document.getElementById('pkN').textContent = F.blok.length + ' blok'; }
    upd();
    HP.pick = function (b) { if (!addBlok(b)) { var i = F.blok.findIndex(function (x) { return x.name === b.name; }); F.blok.splice(i, 1); } marks(); upd(); HP.toast(HP.D.nb(b.name) + ' · ' + D.fmt(b.ha) + ' ha · total ' + D.fmt(totalHa()) + ' ha', 1600); };
    document.getElementById('pkOk').onclick = function () { HP.pick = null; picking = false; bar.remove(); root.style.display = ''; if (HP.kalender) HP.kalender.hide(false); render(); };
  }
  function save() {
    if (!F.tgl) { HP.toast('Isi tanggal'); return; }
    var ex = D.isEk(F.kat), exv = +String(F.exv).replace(',', '.') || 0;
    if (!F.blok.length && !ex) { HP.toast('Pilih minimal 1 blok'); return; }
    if (ex && !F.blok.length && !F.lok.trim()) { HP.toast('Isi lokasi atau pilih blok'); return; }
    if (ex && !F.blok.length && !(exv > 0)) { HP.toast('Isi luas'); return; }
    if (ex && !editing) { var dp = F.blok.filter(function (b) { return D.works.some(function (x) { return x.kat === F.kat && x.tgl === F.tgl && x.jenis === F.jenis && (x.blok || []).some(function (y) { return y.name === b.name; }); }); }).map(function (b) { return b.name; }); if (dp.length) { HP.toast('Sudah ada ' + D.ekName(F.kat) + ' tanggal ini di blok ' + dp.join(', '), 3500); return; } }
    if (F.jenis === 'rcn' && !editing && F.tgl < today()) { HP.toast('Rencana harus di hari ini atau tanggal yang akan datang', 2500); return; }
    var pm = F.jenis === 'krj' && F.cara === 'manual' && D.isPost(F.kat), us = pm ? ulState() : '', enf = pm && (!editing || editing.pf);
    if (pm && us === 'campur') { HP.toast('Blok ulang dan blok normal dicatat terpisah', 3500); return; }
    if (enf) {
      var lk0 = lockOf(us); if (lk0) F.tenaga = String(lk0.tenaga);
      var er = {}; if (!F.vendor) er.vendor = 1; if (!(+F.tenaga > 0)) er.tenaga = 1; if (us !== 'ulang' && !F.tkt) er.tkt = 1;
      if (Object.keys(er).length) { F._er = er; render(); HP.toast(er.tenaga ? 'Jumlah pekerja wajib diisi' : er.vendor ? 'Mandor / vendor wajib diisi' : 'Pilih Ringan, Sedang, atau Berat', 3200); return; }
      F._er = null;
    }
    if (!editing && !ex) { var ki = D.KAT.map(function (k) { return k[0]; }).indexOf(F.kat); if (F.blok.some(function (b) { return HP.warna.passed(b.name, ki, F.jenis === 'rcn'); })) { HP.toast('Ada blok yang belum bisa ke kategori ini'); return; } }
    var w = { jenis: F.jenis, tgl: F.tgl, kat: F.kat, cara: F.cara, cat: F.cat.trim(), blok: F.blok.map(function (b) { return { name: b.name, ha: +String(b.ha).replace(',', '.') || 0 }; }) };
    if (ex) { if (F.lok.trim()) w.lok = F.lok.trim(); if (!F.blok.length) w.ex = { v: exv, sat: F.exs === 'm' ? 'm' : 'ha' }; }
    var kim = F.cara === 'mekanis' ? F.kim : (F.cara === 'manual');
    if (F.cara === 'mekanis') { w.kim = F.kim; if (F.jenis === 'rcn') w.impl = F.impl; }
    if (F.jenis === 'krj') {
      if (F.cara !== 'tanpa') w.pengawas = F.pengawas;
      if (F.cara === 'manual') { w.vendor = F.vendor; w.tipe = (F.tipe && F.vendor === F.v0) ? F.tipe : tipeOf(F.vendor); if (F.sub) w.sub = F.sub; w.tenaga = +F.tenaga || 0; if (pm && us !== 'ulang' && F.tkt) w.tkt = F.tkt; if (enf) w.pf = 1; }
      if (F.cara === 'mekanis') w.apl = F.apl.filter(function (r) { return r.unit || r.driver || r.impl; });
      if (kim && F.cara !== 'tanpa') { w.unitTgk = F.unitTgk; w.driverTgk = F.driverTgk; }
    }
    if (kim && F.cara !== 'tanpa') w.herb = F.herb.filter(function (r) { return r.n; }).map(function (r) { return { n: r.n, sat: satOf(r.n), dose: +String(r.dose).replace(',', '.') || 0 }; });
    w.det = D.snap(w);
    var done = function (msg) { HP.toast(msg); close(); if (HP.afterWork) HP.afterWork(); };
    var sync = function () { if (!(pm && us !== 'ulang' && w.vendor && +w.tenaga > 0)) return 0; var n = D.syncTenaga(w.vendor, w.sub || '', w.tgl, +w.tenaga); return n ? D.saveWorks().then(function () { return n; }) : 0; };
    var sm = function (n) { return n ? ' · Tenaga ' + n + ' catatan lain hari ini ikut diubah' : ''; };
    if (editing) { D.editWorkPackage(editing.id, w).then(sync).then(function (n) { done('Catatan diubah (' + w.blok.length + ' blok)' + sm(n)); }); return; }
    D.logAdd('Input', D.wsum(w) + (w.blok.length ? ' \u00B7 ' + w.blok.map(function (b) { return b.name + ' ' + D.fmt(b.ha); }).join(', ') + ' ha' : ''), w.blok.map(function (b) { return b.name; }));
    D.addWork(w).then(sync).then(function (n) { done((w.blok.length ? 'Tersimpan (' + w.blok.length + ' blok)' : 'Tersimpan (tanpa blok)') + sm(n)); });
  }
  function del() {
    if (!editing || !confirm('Hapus catatan ' + (!F.blok.length ? 'tanpa blok ini' : F.blok.length > 1 ? F.blok.length + ' blok ini' : 'blok ' + F.blok[0].name) + '?')) return;
    D.delWorkBlocks(editing.id, F.blok.map(function (b) { return b.name; })).then(function () { HP.toast('Catatan dihapus'); close(); if (HP.afterWork) HP.afterWork(); });
  }
  function close() { if (HP.kalender) HP.kalender.hide(false); setTimeout(function () { if (HP.kalender) HP.kalender.refresh(); }, 0); pkClose(); editing = null; if (HP.pick) HP.pick = null; var b = document.getElementById('pickBar'); if (b) b.remove(); HP.blokmap.mark([]); if (root) root.remove(); root = null; }
  HP.input = {
    open: function (jenis, tgl, blok) {
      if (root) close(); editing = null;
      F = fresh(jenis || 'krj', tgl ? { tgl: tgl } : null); if (blok) blok.forEach(addBlok); root = document.createElement('div'); root.className = 'cfm bpf inp'; root.setAttribute('data-bk', 'input'); document.body.appendChild(root);
      root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onChange);
      render();
    },
    edit: function (id, name) {
      var w = D.findWork(id), b = w && w.blok.filter(function (x) { return x.name === name; })[0]; if (!b && !(w && !w.blok.length)) return;
      if (root) close();
      var c = JSON.parse(JSON.stringify(w)); c.blok = w.blok.map(function (x) { return { name: x.name, ha: x.ha, max: x.ha }; }); if (!c.apl || !c.apl.length) c.apl = [{ unit: '', impl: '', driver: '' }]; if (c.impl && w.jenis !== 'rcn') c.apl.forEach(function (r) { if (!r.impl) r.impl = c.impl; }); if (!c.herb || !c.herb.length) c.herb = [{ n: '', dose: '' }];
      F = fresh(w.jenis, c); F.kim = w.kim !== false; editing = { id: id, name: name, pf: !!w.pf };
      root = document.createElement('div'); root.className = 'cfm bpf inp'; root.setAttribute('data-bk', 'input'); document.body.appendChild(root);
      root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onChange);
      render();
    },
    isOpen: function () { return !!root; }, pkOpen: function () { return !!pkBox; }, pkClose: pkClose, close: close, picking: function () { return picking; }
  };
})();
