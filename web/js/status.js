/* HZ Plant - form Status tanaman: Status awal / Tanam / Tebang (per bulan); ubah dan hapus satu peristiwa */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, F, root, editing = null, picking = false;
  var STS = ['PC', 'RC1', 'RC2', 'RC3', 'RC4', 'RC5', 'RC6', 'RC7', 'RC8'];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function view() {
    var ttl = (editing ? HP.ttl('b', 'Ubah status tanaman', 'STS.UBH', 'Peta › Blok ' + editing.blok + ' › Ubah status tanaman') : HP.ttl('b', 'Status tanaman', 'STS', 'Menu › Status tanaman')).replace('<b ', '<h3 ').replace('</b>', '</h3>');
    var h = '<div class="seg s3">' + [['awal', 'Status awal'], ['tanam', 'Tanam'], ['tebang', 'Tebang']].map(function (x) { return '<button data-t="' + x[0] + '" class="' + (F.type === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="g2"><label>Bulan<input type="month" data-f="ym" value="' + esc(F.ym) + '"></label>';
    h += F.type === 'awal' ? '<label>Status sekarang<select data-f="st">' + STS.map(function (x) { return '<option' + (F.st === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' : '<span></span>';
    h += '</div>';
    if (F.type === 'tanam') h += '<div class="muted">Tanam menjadikan status PC setelah ada catatan Pre pada atau setelah bulan ini.</div>';
    if (F.type === 'tebang') h += '<div class="muted">Tebang menaikkan status (PC jadi RC1, RC1 jadi RC2, dst) setelah ada catatan Pre pada atau setelah bulan ini. Tebang lalu tanam ulang: catat Tebang, lalu Tanam.</div>';
    if (F.type === 'awal') h += '<div class="muted">Status awal diisi sekali untuk blok yang sudah berjalan: status sekarang dan bulan tanam atau tebang terakhirnya.</div>';
    if (editing) h += '<div class="chip"><b>' + esc(HP.D.nb(editing.blok)) + '</b></div>';
    else {
      h += '<div class="bl"><label>Blok<input id="iBl" placeholder="Ketik nomor blok" autocomplete="off" autocapitalize="characters"></label><div id="iSg"></div><button class="btn sec" data-pick="1">Pilih di peta</button>';
      F.blok.forEach(function (n, i) { h += '<div class="chip"><b>' + esc(HP.D.nb(n)) + '</b><span class="muted" style="flex:1;padding-left:0.5rem">' + esc(D.stText(n)) + '</span><button class="x" data-bx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button></div>'; });
      h += '<div class="muted">' + F.blok.length + ' blok dipilih</div></div>';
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
    box.innerHTML = r.slice(0, 5).map(function (x, i) { return '<button data-s="' + i + '"><span>' + esc(HP.D.nb(x.b.name)) + '</span><span>' + esc(D.stText(x.b.name)) + '</span></button>'; }).join(''); box._r = r;
  }
  function toggle(n) { var i = F.blok.indexOf(n); if (i >= 0) F.blok.splice(i, 1); else F.blok.push(n); }
  function onInput(e) { var t = e.target; if (t.id === 'iBl') { sug(); return; } var f = t.getAttribute('data-f'); if (f) F[f] = t.value; }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var g = function (n) { return t.getAttribute(n); };
    if (g('data-t')) { F.type = g('data-t'); render(); return; }
    if (g('data-bx') != null) { F.blok.splice(+g('data-bx'), 1); render(); return; }
    if (g('data-s') != null) { var r = document.getElementById('iSg')._r[+g('data-s')]; if (r) { toggle(r.b.name); render(); } return; }
    if (g('data-pick')) { pick(); return; }
    if (g('data-close')) { close(); return; }
    if (g('data-del')) { del(); return; }
    if (g('data-save')) save();
  }
  function pick() {
    if (HP.closeSheet) HP.closeSheet(); picking = true; root.style.display = 'none';
    var bar = document.createElement('div'); bar.id = 'pickBar'; bar.innerHTML = HP.ttl('b', 'Pilih blok di peta', 'STS.PLH', 'Menu › Status tanaman › Pilih blok di peta') + '<span id="pkN"></span><button class="btn" id="pkOk">Selesai</button>'; document.body.appendChild(bar);
    function upd() { document.getElementById('pkN').textContent = F.blok.length + ' blok'; }
    upd();
    HP.pick = function (b) { toggle(b.name); marks(); upd(); HP.toast(HP.D.nb(b.name) + ' · ' + D.stText(b.name), 1600); };
    document.getElementById('pkOk').onclick = function () { HP.pick = null; picking = false; bar.remove(); root.style.display = ''; render(); };
  }
  function save() {
    if (!/^\d{4}-\d{2}$/.test(F.ym)) { HP.toast('Isi bulan'); return; }
    if (editing) {
      var e = D.stat.filter(function (x) { return x.id === editing.id; })[0]; if (!e) { close(); return; }
      var before = D.statText(e); e.type = F.type; e.ym = F.ym; e.st = F.type === 'awal' ? F.st : '';
      D.logAdd('Ubah status tanaman', 'Sebelum: ' + before + '  |  Sesudah: ' + D.statText(e), [e.blok]); D.saveStat().then(done('Status diubah')); return;
    }
    if (!F.blok.length) { HP.toast('Pilih minimal 1 blok'); return; }
    F.blok.forEach(function (n) { var e = D.addStat(n, F.type, F.ym, F.st); D.logAdd('Status tanaman', n + ': ' + D.statText(e), [n]); });
    D.saveStat().then(done('Tersimpan (' + F.blok.length + ' blok)'));
  }
  function done(msg) { return function () { HP.toast(msg); close(); if (HP.afterWork) HP.afterWork(); }; }
  function del() {
    var e = D.stat.filter(function (x) { return x.id === editing.id; })[0]; if (!e || !confirm('Hapus ' + D.statText(e) + ' untuk blok ' + e.blok + '?')) return;
    D.logAdd('Hapus status tanaman', e.blok + ': ' + D.statText(e), [e.blok]); D.stat = D.stat.filter(function (x) { return x.id !== e.id; }); D.saveStat().then(done('Status dihapus'));
  }
  function close() { editing = null; if (HP.pick) HP.pick = null; var b = document.getElementById('pickBar'); if (b) b.remove(); HP.blokmap.mark([]); if (root) root.remove(); root = null; picking = false; }
  function mk() { root = document.createElement('div'); root.className = 'cfm bpf inp'; root.setAttribute('data-bk', 'status'); document.body.appendChild(root); root.addEventListener('click', onClick); root.addEventListener('input', onInput); root.addEventListener('change', onInput); render(); }
  HP.status = {
    open: function (blok) { if (root) close(); F = { type: 'tanam', ym: D.ymNow(), st: 'PC', blok: blok ? [blok] : [] }; mk(); },
    edit: function (id) { var e = D.stat.filter(function (x) { return x.id === id; })[0]; if (!e) return; if (root) close(); F = { type: e.type, ym: e.ym, st: e.st || 'PC', blok: [e.blok] }; editing = { id: id, blok: e.blok }; mk(); },
    isOpen: function () { return !!root; }, close: close, picking: function () { return picking; }
  };
})();
