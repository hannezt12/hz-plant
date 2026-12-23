/* HZ Plant - form Survei (Post 1-3): Berhasil | Ulang; blok banyak, tiap blok memakai tahap Post terakhirnya */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, F, root, editing = null, picking = false, sq = '';
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function katOf(n) { var A = HP.warna.info(n); return A && A.S >= 2 ? HP.warna.STG[A.S] : null; }
  function sebabSel() {
    var arr = D.lists.sebab || [], o = '<option value="">-</option>', found = !F.sebab;
    arr.forEach(function (x) { if (x === F.sebab) found = true; o += '<option' + (x === F.sebab ? ' selected' : '') + '>' + esc(x) + '</option>'; });
    if (!found) o += '<option selected>' + esc(F.sebab) + '</option>';
    return '<select data-f="sebab">' + o + '<option value="__new">+ Tambah baru...</option></select>';
  }
  function area() { var n = editing ? editing.blok : (F.blok.length === 1 ? F.blok[0] : null); var b = n && HP.blocks().filter(function (x) { return x.name === n; })[0]; return b ? +b.ha || 0 : 0; }
  // blok yang waktunya survei (Post 1-3, masuk jendela survei dan belum disurvei): urut tahap, lalu yang paling lama dikerjakan
  function dueList() {
    var q = sq.replace(/\s+/g, '').toUpperCase(), r = [];
    HP.blocks().forEach(function (b) { var st = HP.warna.get(b); if (!st || !st.need) return; if (q && b.name.replace(/\s+/g, '').toUpperCase().indexOf(q) < 0) return; var A = st.A; r.push({ n: b.name, S: A.S, d: A.days }); });
    r.sort(function (a, b) { return a.S - b.S || b.d - a.d || (a.n < b.n ? -1 : 1); });
    return r;
  }
  // persen/ha dua desimal: titik dan koma sama
  function f2(x) { return (Math.round((+x || 0) * 100) / 100).toFixed(2).replace('.', ','); }
  function clean(v) { v = String(v).replace(',', '.').replace(/[^0-9.]/g, ''); var i = v.indexOf('.'); if (i >= 0) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/\./g, '').slice(0, 2); return v.slice(0, 5); }
  function dueN() { var n = 0; HP.blocks().forEach(function (b) { var st = HP.warna.get(b); if (st && st.need) n++; }); return n; }
  function dueHtml() {
    var all = dueN(), r = dueList(), open = F.ac || !!sq;
    var h = '<button class="acb' + (open ? ' on' : '') + '" data-ac="1"><span>Waktunya survei (' + all + ')</span>' + HP.ic('expand', 22) + '</button>';
    if (!open) return h;
    if (!all) return h + '<div class="muted">Belum ada blok yang waktunya survei.</div>';
    if (!r.length) return h + '<div class="muted">Tidak ada hasil cari.</div>';
    return h + '<div class="svl">' + r.map(function (x, i) { var on = F.blok.indexOf(x.n) >= 0; return '<button class="chp' + (on ? ' on' : '') + '" data-dn="' + i + '"><b>' + esc(D.nb(x.n)) + '</b><small>' + esc(D.katName(HP.warna.STG[x.S])) + ' \u00B7 ' + x.d + ' hari</small></button>'; }).join('') + '</div>';
  }
  // blok terpilih yang tidak ada di daftar "waktunya survei" (dari ketik / peta)
  function extraHtml() {
    var due = {}; dueList().forEach(function (x) { due[x.n] = 1; }); var h = '';
    F.blok.forEach(function (n, i) { if (due[n]) return; var k = katOf(n); h += '<div class="chip"><b>' + esc(D.nb(n)) + '</b><span class="muted" style="flex:1;padding-left:0.5rem">' + (k ? D.katName(k) : 'belum Post 1-3') + '</span><button class="x" data-bx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button></div>'; });
    return h;
  }
  function cntTxt() { return F.blok.length + ' blok dipilih. Survei dicatat pada tahap Post terakhir tiap blok.'; }
  function view() {
    var u = F.hasil === 'ulang';
    var ttl = (editing ? HP.ttl('b', 'Ubah survei', 'SRV.UBH', 'Peta › Blok ' + editing.blok + ' › Ubah survei') : HP.ttl('b', 'Survei', 'SRV', 'Survei')).replace('<b ', '<h3 ').replace('</b>', '</h3>');
    var h = '<div class="seg"><button data-h="ok" class="' + (!u ? 'on' : '') + '">Berhasil</button><button data-h="ulang" class="' + (u ? 'on' : '') + '">Ulang</button></div>';
    h += '<div class="g2"><label>Tanggal survei<input type="date" data-f="tgl" value="' + esc(F.tgl) + '"></label>' + '<span></span></div>';
    if (u) h += '<div class="g2"><label>Ulang (%), 0,01-99,99<input id="sPct" type="text" inputmode="decimal" data-f="pct" value="' + esc(f2(F.pct)) + '"></label><label>Ulang (ha)<input id="sHa" type="text" inputmode="decimal" ' + (area() ? '' : 'disabled ') + 'value="' + (area() ? esc(f2(+F.pct / 100 * area())) : '') + '"></label></div>' + (F.blok.length > 1 ? '<div class="muted">Banyak blok: persentase berlaku sama untuk tiap blok.</div>' : '');
    if (u) h += '<label>Penyebab' + sebabSel() + '</label>';
    if (editing) h += '<div class="chip"><b>' + esc(editing.blok) + '</b><span class="muted" style="flex:1;padding-left:0.5rem">' + esc(D.katName(editing.kat)) + '</span></div>';
    else {
      h += '<div class="bl"><div class="srow"><label>Ketik no blok<input id="iBl" placeholder="Ketik nomor blok" autocomplete="off" autocapitalize="characters" value="' + esc(sq) + '"></label><button class="btn sec" data-pick="1">Pilih di peta</button><button class="btn sec sck" data-all="1" aria-label="Pilih semua atau kosongkan">' + HP.ic('check', 24) + '</button></div><div id="iSg"></div><div id="svD">' + dueHtml() + '</div><div id="svX">' + extraHtml() + '</div>';
      h += '<div class="muted" id="svC">' + cntTxt() + '</div></div>';
    }
    return '<div class="ph">' + ttl + '</div><div class="pb">' + h + '</div><div class="pf">' + (editing ? '<div class="g3f"><button class="btn sec" data-close="1">Batal</button><button class="btn dng" data-del="1">Hapus</button><button class="btn" data-save="1">Simpan</button></div>' : '<div class="g2"><button class="btn sec" data-close="1">Batal</button><button class="btn" data-save="1">Simpan</button></div>') + '</div>';
  }
  function marks() { var m = {}; F.blok.forEach(function (n) { m[n] = 1; }); HP.blokmap.mark(HP.blocks().filter(function (b) { return m[b.name]; })); }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; sug(); marks(); }
  function sug() {
    var box = document.getElementById('iSg'); if (!box) return;
    var q = (document.getElementById('iBl').value || '').replace(/\s+/g, '').toUpperCase(), r = [], have = {}; F.blok.forEach(function (n) { have[n] = 1; });
    if (q) HP.blocks().forEach(function (b) { var n = b.name.replace(/\s+/g, '').toUpperCase(), k = n === q ? 0 : n.indexOf(q) === 0 ? 1 : n.indexOf(q) > 0 ? 2 : 9; if (k < 9 && !have[b.name]) r.push({ b: b, k: k }); });
    r.sort(function (a, b) { return a.k - b.k || (a.b.name < b.b.name ? -1 : 1); });
    box.innerHTML = r.slice(0, 5).map(function (x, i) { var k = katOf(x.b.name); return '<button data-s="' + i + '"><span>' + esc(x.b.name) + '</span><span>' + (k ? D.katName(k) : '-') + '</span></button>'; }).join(''); box._r = r;
  }
  function upd() { var x = document.getElementById('svX'), c = document.getElementById('svC'); if (x) x.innerHTML = extraHtml(); if (c) c.textContent = cntTxt(); marks(); }
  function toggle(n) { var i = F.blok.indexOf(n); if (i >= 0) F.blok.splice(i, 1); else F.blok.push(n); }
  function onInput(e) {
    var t = e.target; if (t.id === 'iBl') { sq = t.value; sug(); var dv = document.getElementById('svD'); if (dv) dv.innerHTML = dueHtml(); return; }
    if (t.id === 'sHa') { var c1 = clean(t.value); t.value = c1.replace('.', ','); var a = area(), v = parseFloat(c1); if (a && v > 0) { var p = Math.max(0.01, Math.min(99.99, Math.round(v / a * 10000) / 100)); F.pct = String(p); document.getElementById('sPct').value = f2(p); } return; }
    if (t.id === 'sPct') { var c2 = clean(t.value); t.value = c2.replace('.', ','); F.pct = c2; var a2 = area(), h2 = document.getElementById('sHa'); if (a2 && h2 && +c2) h2.value = f2(+c2 / 100 * a2); return; }
    var f = t.getAttribute('data-f'); if (!f) return;
    if (t.value === '__new' && f === 'sebab') {
      var n = prompt('Penyebab baru'); n = n && n.trim();
      if (n) { if (D.lists.sebab.indexOf(n) < 0) { D.lists.sebab.push(n); D.saveLists(); if (HP.menu) HP.menu.count(); } F.sebab = n; }
      render(); return;
    }
    F[f] = t.value;
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
    if (g('data-h')) { F.hasil = g('data-h'); render(); return; }
    if (g('data-bx') != null) { F.blok.splice(+g('data-bx'), 1); document.getElementById('svD').innerHTML = dueHtml(); upd(); return; }
    if (g('data-ac')) { F.ac = !F.ac; if (sq) F.ac = true; document.getElementById('svD').innerHTML = dueHtml(); return; }
    if (g('data-dn') != null) { var dx = dueList()[+g('data-dn')]; if (dx) { toggle(dx.n); t.classList.toggle('on', F.blok.indexOf(dx.n) >= 0); upd(); } return; }
    if (g('data-all')) { var ls = dueList(), allOn = ls.length && ls.every(function (x) { return F.blok.indexOf(x.n) >= 0; }); ls.forEach(function (x) { var k = F.blok.indexOf(x.n); if (allOn) { if (k >= 0) F.blok.splice(k, 1); } else if (k < 0) F.blok.push(x.n); }); if (ls.length && !F.ac) F.ac = true; document.getElementById('svD').innerHTML = dueHtml(); upd(); return; }
    if (g('data-s') != null) { var r = document.getElementById('iSg')._r[+g('data-s')]; if (r) { toggle(r.b.name); document.getElementById('iBl').value = ''; sq = ''; sug(); document.getElementById('svD').innerHTML = dueHtml(); upd(); } return; }
    if (g('data-pick')) { pick(); return; }
    if (g('data-close')) { close(); return; }
    if (g('data-del')) { del(); return; }
    if (g('data-save')) save();
  }
  function pick() {
    if (HP.closeSheet) HP.closeSheet(); picking = true; root.style.display = 'none';
    var bar = document.createElement('div'); bar.id = 'pickBar'; bar.innerHTML = HP.ttl('b', 'Pilih blok di peta', 'SRV.PLH', 'Survei › Pilih blok di peta') + '<span id="pkN"></span><button class="btn" id="pkOk">Selesai</button>'; document.body.appendChild(bar);
    function upd() { document.getElementById('pkN').textContent = F.blok.length + ' blok'; }
    upd();
    HP.pick = function (b) { toggle(b.name); marks(); upd(); var k = katOf(b.name); HP.toast(b.name + ' · ' + (k ? D.katName(k) : 'belum Post 1-3'), 1600); };
    document.getElementById('pkOk').onclick = function () { HP.pick = null; picking = false; bar.remove(); root.style.display = ''; render(); };
  }
  function done(msg) { HP.toast(msg); close(); if (HP.afterWork) HP.afterWork(); }
  function save() {
    if (!F.tgl) { HP.toast('Isi tanggal'); return; }
    var u = F.hasil === 'ulang', pct = Math.round((parseFloat(F.pct) || 0) * 100) / 100;
    if (u && !(pct >= 0.01 && pct <= 99.99)) { HP.toast('Persentase 0,01 sampai 99,99'); return; }
    if (editing) {
      var e = D.surv.filter(function (x) { return x.id === editing.id; })[0]; if (!e) { close(); return; }
      var before = D.survText(e); e.tgl = F.tgl; e.hasil = F.hasil; e.pct = u ? pct : 0; e.sebab = u ? F.sebab : '';
      D.logAdd('Ubah survei', e.blok + ' — Sebelum: ' + before + '  |  Sesudah: ' + D.survText(e), [e.blok]); D.saveSurv().then(function () { done('Survei diubah'); }); return;
    }
    if (!F.blok.length) { HP.toast('Pilih minimal 1 blok'); return; }
    var ok = [], skip = [], why = [];
    F.blok.forEach(function (n) {
      var k = katOf(n); if (!k) { skip.push(n); return; }
      var A = HP.warna.info(n);
      if (A.ulW) why.push(D.nb(n) + ': pekerjaan ulang tidak disurvei');
      else if (A.svNow) why.push(D.nb(n) + ': sudah disurvei ' + D.dmy(A.svNow.tgl) + ', ubah lewat riwayat blok');
      else ok.push([n, k]);
    });
    if (why.length) { HP.toast(why.slice(0, 2).join('; ') + (why.length > 2 ? ' (+' + (why.length - 2) + ')' : ''), 4500); return; }
    if (!ok.length) { HP.toast('Blok belum punya pekerjaan Post 1-3'); return; }
    ok.forEach(function (x) { var e = D.addSurv(x[0], x[1], F.tgl, F.hasil, pct, F.sebab); D.logAdd('Survei', x[0] + ': ' + D.survText(e), [x[0]]); });
    D.saveSurv().then(function () { done('Survei tersimpan (' + ok.length + ' blok)' + (skip.length ? ', dilewati: ' + skip.join(', ') : '')); });
  }
  function del() {
    var e = D.surv.filter(function (x) { return x.id === editing.id; })[0]; if (!e || !confirm('Hapus ' + D.survText(e) + ' untuk blok ' + e.blok + '?')) return;
    D.logAdd('Hapus survei', e.blok + ': ' + D.survText(e), [e.blok]); D.surv = D.surv.filter(function (x) { return x.id !== e.id; }); D.saveSurv().then(function () { done('Survei dihapus'); });
  }
  function close() { editing = null; if (HP.pick) HP.pick = null; var b = document.getElementById('pickBar'); if (b) b.remove(); HP.blokmap.mark([]); if (root) root.remove(); root = null; picking = false; }
  function mk() { root = document.createElement('div'); root.className = 'cfm bpf inp'; root.setAttribute('data-bk', 'survei'); document.body.appendChild(root); root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onInput); render(); }
  HP.survei = {
    open: function (blok) { if (root) close(); F = { hasil: 'ok', tgl: today(), pct: '50', sebab: '', blok: blok ? [blok] : [] }; mk(); },
    edit: function (id) { var e = D.surv.filter(function (x) { return x.id === id; })[0]; if (!e) return; if (root) close(); F = { hasil: e.hasil === 'ulang' ? 'ulang' : 'ok', tgl: e.tgl, pct: String(Math.min(99.99, e.pct || 50)), sebab: e.sebab || '', blok: [e.blok] }; editing = { id: id, blok: e.blok, kat: e.kat }; mk(); },
    isOpen: function () { return !!root; }, close: close, picking: function () { return picking; }
  };
})();
