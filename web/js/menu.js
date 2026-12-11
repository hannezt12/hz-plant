/* HZ Plant - isi drawer: daftar pilihan (dipisah umum / chemical / non-chemical), tampilan peta (border, warna tahap, warna bulan) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D;
  function $(i) { return document.getElementById(i); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var LISTS = [
    ['Umum', [['pengawas', 'Pengawas'], ['vendor', 'Mandor / Vendor'], ['driver', 'Driver'], ['unitApl', 'Unit aplikasi'], ['sebab', 'Penyebab ulang']]],
    ['Chemical', [['implKim', 'Implemen chemical'], ['herb', 'Herbisida (kg / liter)'], ['unitTgk', 'Unit tangki']]],
    ['Non-chemical', [['implNon', 'Implemen non-chemical']]]
  ];
  var LBL = {};
  LISTS.forEach(function (g) { g[1].forEach(function (x) { LBL[x[0]] = x[1]; }); });
  var KODE = { pengawas: 'PGW', vendor: 'VDR', driver: 'DRV', unitApl: 'UAP', sebab: 'SBB', implKim: 'IKM', herb: 'HRB', unitTgk: 'UTK', implNon: 'INK' };

  function build() {
    var h = '';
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
    t += '</div><button class="m sub" id="tpR"><span>Kembalikan tampilan awal</span></button>';
    $('tplBox').innerHTML = t;
    $('tpB').oninput = function () { D.set.border = +this.value; $('tpBv').textContent = this.value; D.saveSet(); if (HP.redraw) HP.redraw(); };
    $('tplBox').onchange = function (e) {
      var c = e.target; if (!c.getAttribute) return;
      if (c.getAttribute('data-s')) D.set.stage[c.getAttribute('data-s')] = c.value;
      else if (c.getAttribute('data-m') != null) D.set.month[+c.getAttribute('data-m')] = c.value;
      else return;
      D.saveSet(); if (HP.redraw) HP.redraw();
    };
    $('tpR').onclick = function () { if (!confirm('Kembalikan tebal border dan semua warna ke awal?')) return; D.set = D.defSet(); D.saveSet(); build(); if (HP.redraw) HP.redraw(); };
  }
  function count() { for (var k in LBL) { var e = $('cn_' + k); if (e) e.textContent = (D.lists[k] || []).length ? String(D.lists[k].length) : ''; } }

  // ---------- editor daftar ----------
  function itemText(k, it) { return k === 'herb' ? it.n + ' (' + it.sat + ')' : it; }
  function openList(k) {
    var d = document.createElement('div'); d.className = 'cfm bpf lp'; document.body.appendChild(d);
    function draw(keep) {
      var o = d.querySelector('.pb'), sc = o ? o.scrollTop : 0, arr = D.lists[k], h = '<div class="ph">' + HP.ttl('b', LBL[k], 'MNU.LST.' + KODE[k], 'Menu › Daftar pilihan › ' + LBL[k]).replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb"><div class="lst">';
      if (!arr.length) h += '<div class="muted" style="padding:10px">Belum ada isi. Tambah di bawah.</div>';
      arr.forEach(function (it, i) { h += '<div class="li"><button class="nm" data-r="' + i + '">' + esc(itemText(k, it)) + '</button><button class="x" data-x="' + i + '" aria-label="Hapus">×</button></div>'; });
      h += '</div></div><div class="pf"><div class="addr">' + (k === 'herb' ? '<input id="liN" placeholder="Nama herbisida"><select id="liS"><option>liter</option><option>kg</option></select>' : '<input id="liN" placeholder="Nama baru">') + '<button class="btn pri" id="liA">Tambah</button></div><button class="btn pri" data-n="1">Selesai</button></div>';
      d.innerHTML = '<div>' + h + '</div>'; d.querySelector('.pb').scrollTop = keep ? 1e6 : sc;
    }
    draw();
    d.onclick = function (e) {
      var t = e.target, arr = D.lists[k];
      if (t === d || (t.getAttribute && t.getAttribute('data-n'))) { d.remove(); D.saveLists(); count(); return; }
      if (t.id === 'liA') {
        var v = $('liN').value.trim(); if (!v) return;
        var ex = arr.some(function (it) { return (k === 'herb' ? it.n : it).toLowerCase() === v.toLowerCase(); });
        if (ex) { HP.toast('Sudah ada', 2000); return; }
        arr.push(k === 'herb' ? { n: v, sat: $('liS').value } : v); D.saveLists(); draw(true); $('liN').focus(); return;
      }
      var x = t.getAttribute && t.getAttribute('data-x'), r = t.getAttribute && t.getAttribute('data-r');
      if (x != null) { if (confirm('Hapus "' + itemText(k, arr[+x]) + '"? Catatan lama tidak berubah.')) { arr.splice(+x, 1); D.saveLists(); draw(); } return; }
      if (r != null) { var cur = arr[+r], nv = prompt('Ubah nama', k === 'herb' ? cur.n : cur); if (nv && nv.trim()) { if (k === 'herb') cur.n = nv.trim(); else arr[+r] = nv.trim(); D.saveLists(); draw(); } }
    };
  }
  HP.menu = { build: build, count: count };
})();
