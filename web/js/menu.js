/* HZ Plant - isi drawer: daftar pilihan (dipisah umum / chemical / non-chemical), tampilan peta (border, warna tahap, warna bulan) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, tsnap = null, cur = null;
  function $(i) { return document.getElementById(i); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LISTS = [
    ['Umum', [['pengawas', 'Pengawas'], ['vendor', 'Mandor / Vendor'], ['driver', 'Driver'], ['unitApl', 'Unit aplikasi'], ['sebab', 'Penyebab ulang']]],
    ['Chemical', [['implKim', 'Implemen chemical'], ['herb', 'Herbisida (kg / liter)'], ['unitTgk', 'Unit tangki']]],
    ['Non-chemical', [['implNon', 'Implemen non-chemical']]],
    ['Ekstra', [['ekstra', 'Ekstra (awalan e)']]]
  ];
  var LBL = {};
  LISTS.forEach(function (g) { g[1].forEach(function (x) { LBL[x[0]] = x[1]; }); });
  var KODE = { pengawas: 'PGW', vendor: 'VDR', driver: 'DRV', unitApl: 'UAP', sebab: 'SBB', implKim: 'IKM', herb: 'HRB', unitTgk: 'UTK', implNon: 'INK', ekstra: 'EKS' };

  function tplDirty() { return tsnap !== null && JSON.stringify(D.set) !== tsnap; }
  function tplBar() { var b = $('tpBar'); if (b) b.hidden = !tplDirty(); }
  function tplRevert() { D.set = JSON.parse(tsnap); build(); if (HP.redraw) HP.redraw(); }
  function build() {
    var h = '';
    if (tsnap === null) tsnap = JSON.stringify(D.set);
    LISTS.forEach(function (g) {
      h += '<div class="gh">' + esc(g[0]) + '</div>';
      g[1].forEach(function (x) { h += '<button class="m sub" data-l="' + x[0] + '"><span>' + esc(x[1]) + '</span><span class="cnt" id="cn_' + x[0] + '"></span></button>'; });
    });
    $('lstBox').innerHTML = h;
    $('lstBox').onclick = function (e) { var b = e.target.closest && e.target.closest('[data-l]'); if (b) openList(b.getAttribute('data-l')); };
    count();
    // tampilan peta
    var t = '<label class="rg">Tebal border<input type="range" min="1" max="8" step="1" id="tpB" value="' + D.set.border + '"><b id="tpBv">' + D.set.border + '</b></label>' +
      '<div class="gh">Warna tahap</div><div class="sw5">';
    D.KAT.forEach(function (k) { t += '<label class="sw"><input type="color" data-s="' + k[0] + '" value="' + D.set.stage[k[0]] + '"><span>' + k[1] + '</span></label>'; });
    t += '</div><div class="gh">Warna border (bulan)</div><div class="sw6">';
    ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'].forEach(function (m, i) { t += '<label class="sw"><input type="color" data-m="' + i + '" value="' + D.set.month[i] + '"><span>' + m + '</span></label>'; });
    t += '</div><button class="m sub" id="tpR"><span>Kembalikan tampilan awal</span></button><div id="tpBar" hidden><button class="btn sec" id="tpC">Batal</button><button class="btn" id="tpS">Simpan</button></div>';
    $('tplBox').innerHTML = t;
    $('tpB').oninput = function () { D.set.border = +this.value; $('tpBv').textContent = this.value; tplBar(); if (HP.redraw) HP.redraw(); };
    $('tplBox').onchange = function (e) {
      var c = e.target; if (!c.getAttribute) return;
      if (c.getAttribute('data-s')) D.set.stage[c.getAttribute('data-s')] = c.value;
      else if (c.getAttribute('data-m') != null) D.set.month[+c.getAttribute('data-m')] = c.value;
      else return;
      tplBar(); if (HP.redraw) HP.redraw();
    };
    $('tpC').onclick = tplRevert;
    $('tpS').onclick = function () { D.saveSet(); tsnap = JSON.stringify(D.set); tplBar(); HP.toast('Tampilan peta disimpan'); };
    tplBar();
    $('tpR').onclick = function () { if (!confirm('Kembalikan tebal border dan semua warna ke awal?')) return; D.set = D.defSet(); build(); tplBar(); if (HP.redraw) HP.redraw(); };
  }
  function count() { for (var k in LBL) { var e = $('cn_' + k); if (e) e.textContent = (D.lists[k] || []).length ? String(D.lists[k].length) : ''; } }

  // ---------- editor daftar ----------
  function itemText(k, it) { if (k === 'sebab') return it; if (k === 'ekstra') return 'e ' + it.nama; var h = D.hint(k, it); return D.keyOf(k, it) + (h ? '  \u00B7  ' + h : ''); }
  function listDirty() { return cur && JSON.stringify(D.lists[cur.k]) !== cur.snap; }
  function listClose() { cmpClose(); if (cur) cur.d.remove(); cur = null; }
  function listBack() { if (!cur) return; if (listDirty()) { if (!confirm('Buang perubahan?')) return; D.lists[cur.k] = JSON.parse(cur.snap); } listClose(); count(); }
  var cmp = null;
  function cmpClose() { if (cmp) cmp.remove(); cmp = null; }
  function openList(k) {
    var d = document.createElement('div'); d.className = 'cfm bpf lp'; d.setAttribute('data-bk', 'mlist'); document.body.appendChild(d);
    cur = { d: d, k: k, snap: JSON.stringify(D.lists[k]) };
    var F = D.FLD[k];
    function draw(keep) {
      var o = d.querySelector('.pb'), sc = o ? o.scrollTop : 0, arr = D.lists[k], h = '<div class="ph">' + HP.ttl('b', LBL[k], 'MNU.LST.' + KODE[k], 'Menu \u203A Daftar pilihan \u203A ' + LBL[k]).replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb"><div class="lst">';
      if (!arr.length) h += '<div class="muted" style="padding:0.625rem">Belum ada isi. Tekan "+ Tambah baru".</div>';
      arr.forEach(function (it, i) { h += '<div class="li"><button class="nm" data-r="' + i + '">' + (k === 'ekstra' ? '<i class="ekd" style="background:' + esc(it.warna) + '"></i>' : '') + esc(itemText(k, it)) + '</button><button class="x" data-x="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button></div>'; });
      h += '</div></div><div class="pf"><button class="btn pri" id="liNew">+ Tambah baru</button><div class="g2"><button class="btn sec" data-c="1">Batal</button><button class="btn" data-ok="1">Simpan</button></div></div>';
      d.innerHTML = '<div>' + h + '</div>'; d.querySelector('.pb').scrollTop = keep ? 1e6 : sc;
    }
    // panel isian: menempel tepat di atas keyboard, semua kolom sekaligus dalam 1 isian
    function compose(ed) {
      cmpClose();
      var arr = D.lists[k], flds = F ? F.map(function (f) { return { k: f[0], t: f[1] }; }) : [{ k: '_', t: 'Nama baru' }];
      var vals = ed >= 0 ? (typeof arr[ed] === 'string' ? { _: arr[ed] } : JSON.parse(JSON.stringify(arr[ed]))) : {};
      if (k === 'herb' && !vals.sat) vals.sat = 'liter';
      if (k === 'ekstra' && !vals.warna) { var usd = arr.map(function (x) { return x.warna; }); vals.warna = D.EKP.filter(function (c) { return usd.indexOf(c) < 0; })[0] || D.EKP[arr.length % D.EKP.length]; }
      if (k === 'vendor' && !Array.isArray(vals.sub)) vals.sub = [];
      if (k === 'vendor' && vals.tipe !== 'harian') vals.tipe = 'vendor';
      cmp = document.createElement('div'); cmp.id = 'cmp'; document.body.appendChild(cmp);
      function keep() {
        flds.forEach(function (f) { var q = cmp.querySelector('[data-fk="' + f.k + '"]'); if (q) vals[f.k] = q.value.trim(); });
        if (k === 'vendor') vals.sub = [].slice.call(cmp.querySelectorAll('[data-sn]')).map(function (q) { var i = q.getAttribute('data-sn'); return { nama: q.value.trim(), nip: (cmp.querySelector('[data-sp="' + i + '"]') || {}).value.trim() }; });
      }
      function cd(focusLast) {
        var h = '<div class="cmb"><div class="cmh"><b>' + (ed >= 0 ? 'Ubah ' : 'Tambah ') + esc(LBL[k]) + '</b></div><div class="cmf">';
        flds.forEach(function (f, i) {
          h += '<label>' + esc(f.t) + (i === 0 ? ' *' : '') + '<input data-fk="' + f.k + '" placeholder="' + esc(f.t) + '" autocomplete="off" value="' + esc(vals[f.k] || '') + '"' + (/^(no|nip|kode|aset)$/.test(f.k) ? ' autocapitalize="characters"' : '') + '></label>';
        });
        if (k === 'ekstra') h += '<label>Warna huruf e<div class="ekp">' + D.EKP.map(function (c) { return '<button data-ew="' + c + '" class="' + (vals.warna === c ? 'on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'; }).join('') + '</div></label>';
        if (k === 'herb') h += '<label>Satuan<div class="seg"><button data-sv="liter" class="' + (vals.sat === 'liter' ? 'on' : '') + '">liter</button><button data-sv="kg" class="' + (vals.sat === 'kg' ? 'on' : '') + '">kg</button></div></label>';
        if (k === 'vendor') h += '<label>Jenis pekerja<div class="seg"><button data-tv="vendor" class="' + (vals.tipe !== 'harian' ? 'on' : '') + '">Vendor</button><button data-tv="harian" class="' + (vals.tipe === 'harian' ? 'on' : '') + '">Harian</button></div></label>';
        if (k === 'vendor') {
          h += '<div class="hh"><span>Sub vendor (opsional)</span><button class="ab" data-sa="1" aria-label="Tambah sub vendor">' + HP.ic('add') + '</button></div>';
          vals.sub.forEach(function (x, i) { h += '<div class="g3s"><input data-sn="' + i + '" placeholder="Nama sub vendor" autocomplete="off" value="' + esc(x.nama || '') + '"><input data-sp="' + i + '" placeholder="NIP / ID" autocomplete="off" value="' + esc(x.nip || '') + '"><button class="x" data-sx="' + i + '" aria-label="Hapus">' + HP.ic('close') + '</button></div>'; });
        }
        h += '</div><div class="g2"><button class="btn sec" data-cb="1">Batal</button><button class="btn pri" data-cn="1">' + (ed >= 0 ? 'Ubah' : 'Tambah') + '</button></div></div>';
        cmp.innerHTML = h;
        var q = focusLast ? cmp.querySelectorAll('[data-sn]') : cmp.querySelectorAll('[data-fk]'); q = focusLast ? q[q.length - 1] : q[0];
        if (q) q.focus();
        [].forEach.call(cmp.querySelectorAll('input'), function (x) { x.onkeydown = function (e) { if (e.key !== 'Enter') return; var all = [].slice.call(cmp.querySelectorAll('input')), i = all.indexOf(x); if (i < all.length - 1) all[i + 1].focus(); else finish(); }; });
      }
      function finish() {
        keep();
        var it; if (F) { it = {}; F.forEach(function (f) { it[f[0]] = (vals[f[0]] || '').trim(); }); if (k === 'herb') it.sat = vals.sat || 'liter'; if (k === 'ekstra') { it.nama = it.nama.replace(/^e\s+/i, '').trim(); it.warna = vals.warna || D.EKP[0]; } if (k === 'vendor') { it.sub = vals.sub.filter(function (x) { return x.nama; }); it.tipe = vals.tipe === 'harian' ? 'harian' : 'vendor'; } } else it = (vals._ || '').trim();
        var key = D.nk(D.keyOf(k, it));
        if (!key) { HP.toast((F ? F[0][1] : 'Nama') + ' wajib diisi', 2000); return; }
        if (arr.some(function (x, i) { return i !== ed && D.nk(D.keyOf(k, x)) === key; })) { HP.toast(D.keyOf(k, it) + ' sudah ada di daftar ini', 2200); return; }
        if (D.UNITS.indexOf(k) >= 0 && it.aset) {
          var ow = D.asetOwner(it.aset, ed >= 0 ? arr[ed] : null);
          if (ow) {
            if (!confirm('No aset ' + it.aset + ' sekarang dipakai ' + LBL[ow.k] + ' ' + D.keyOf(ow.k, ow.it) + '. Pindahkan ke ' + LBL[k] + ' ' + it.no + '? (catatan lama tidak berubah)')) return;
            ow.it.aset = '';
          }
        }
        if (ed >= 0) arr[ed] = it; else arr.push(it);
        cmpClose(); draw(true);
      }
      cmp.onclick = function (e) {
        var b = e.target.closest && e.target.closest('button');
        if (e.target === cmp) { cmpClose(); return; }
        if (!b) return;
        if (b.getAttribute('data-tv')) { keep(); vals.tipe = b.getAttribute('data-tv'); cd(); return; }
        if (b.getAttribute('data-ew')) { keep(); vals.warna = b.getAttribute('data-ew'); cd(); return; }
        if (b.getAttribute('data-sv')) { keep(); vals.sat = b.getAttribute('data-sv'); cd(); return; }
        if (b.getAttribute('data-sa')) { keep(); vals.sub.push({ nama: '', nip: '' }); cd(true); return; }
        if (b.getAttribute('data-sx') != null) { keep(); vals.sub.splice(+b.getAttribute('data-sx'), 1); cd(); return; }
        if (b.getAttribute('data-cb')) { cmpClose(); return; }
        if (b.getAttribute('data-cn')) finish();
      };
      cd();
    }
    draw();
    d.onclick = function (e) {
      var t = e.target, arr = D.lists[k];
      if (t === d || (t.getAttribute && t.getAttribute('data-c'))) { listBack(); return; }
      if (t.getAttribute && t.getAttribute('data-ok')) { D.saveLists(); listClose(); count(); HP.toast('Tersimpan'); return; }
      if (t.id === 'liNew') { compose(-1); return; }
      var bt = t.closest && t.closest('button'), x = bt && bt.getAttribute('data-x'), r = bt && bt.getAttribute('data-r');
      if (x != null) { if (confirm('Hapus "' + D.keyOf(k, arr[+x]) + '"? Catatan lama tidak berubah.')) { arr.splice(+x, 1); draw(); } return; }
      if (r != null) compose(+r);
    };
  }
  HP.menu = { build: build, count: count, listOpen: function () { return !!cur; }, cmpOpen: function () { return !!cmp; }, cmpClose: cmpClose, listBack: listBack, tplDirty: tplDirty, tplRevert: tplRevert };
})();
