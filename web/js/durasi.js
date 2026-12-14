/* HZ Plant - Durasi (SEMENTARA untuk simulasi): angka hari/bulan yang dipakai app. Kolom kiri = nilai baru, kanan = angka bawaan.
   Untuk melepas menu ini: hapus berkas ini, <script> di index.html, tombol #mDur/#durBox di index.html dan baris HP.dur di app.js. */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  var DEF = { sv0: 3, sv1: 10, wrn: 15, gap: 7, log: 24 };
  var LB = { sv0: ['Survei mulai', 'hari'], sv1: ['Survei akhir', 'hari'], wrn: ['Warna selesai', 'hari'], gap: ['Jarak rencana', 'hari'], log: ['Simpan log', 'bulan'] };
  var KEYS = ['sv0', 'sv1', 'wrn', 'gap', 'log'], V = {};
  try { V = JSON.parse(localStorage.getItem('hz.dur') || '{}') || {}; } catch (e) { V = {}; }
  function save() { try { localStorage.setItem('hz.dur', JSON.stringify(V)); } catch (e) { } }
  function get(k) { var v = V[k]; return v == null || v === '' || isNaN(+v) ? DEF[k] : +v; }
  function html() {
    var h = '<div class="dur">' + KEYS.map(function (k) { var o = V[k] != null && V[k] !== ''; return '<label class="dr' + (o ? ' on' : '') + '"><span>' + LB[k][0] + '</span><input type="number" inputmode="numeric" min="0" max="999" data-dk="' + k + '" value="' + (o ? V[k] : '') + '" placeholder="' + get(k) + '"><i>' + DEF[k] + ' ' + LB[k][1] + '</i></label>'; }).join('') +
      '<button class="btn sec" data-dr="1">Kembalikan bawaan</button><div class="note">Kolom kosong = memakai angka bawaan di kanan. Perubahan langsung berlaku untuk semua blok.</div></div>';
    return h;
  }
  function apply() { if (HP.warna && HP.warna.build) HP.warna.build(); if (HP.redraw) HP.redraw(); if (HP.refreshLost) HP.refreshLost(); if (HP.D && HP.D.prune) HP.D.prune(); }
  function bind(box) {
    box.innerHTML = html();
    box.onchange = function (e) {
      var t = e.target, k = t.getAttribute && t.getAttribute('data-dk'); if (!k) return;
      var old = V[k]; if (t.value === '') delete V[k]; else V[k] = Math.max(0, Math.round(+t.value));
      var bad = '';
      if (get('sv0') > get('sv1')) bad = 'Survei mulai tidak boleh lebih besar dari survei akhir';
      else if (get('wrn') < get('sv1')) bad = 'Warna selesai tidak boleh lebih kecil dari survei akhir';
      if (bad) { if (old == null) delete V[k]; else V[k] = old; HP.toast(bad, 2500); bind(box); return; }
      save(); bind(box); apply();
    };
    box.onclick = function (e) { var b = e.target.closest && e.target.closest('[data-dr]'); if (!b) return; V = {}; save(); bind(box); apply(); HP.toast('Durasi dikembalikan ke bawaan'); };
  }
  HP.dur = { get: get, bind: bind };
})();
