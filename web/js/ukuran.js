/* HZ Plant - ukuran huruf dan tampilan: Besar 100% / Sedang 90% / Kecil 80%. Semua ukuran antarmuka memakai rem, jadi cukup mengubah ukuran dasar halaman.
   Belum dipilih: otomatis dari lebar layar (di bawah 380 px = Sedang). Peta, kanvas, dan PDF tidak terpengaruh. */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  var SC = { b: 1, s: 0.9, k: 0.8 }, NM = { b: 'Besar', s: 'Sedang', k: 'Kecil' };
  function saved() { try { var v = localStorage.getItem('hz.fs'); return SC[v] ? v : ''; } catch (e) { return ''; } }
  function auto() { return Math.min(window.innerWidth || 412, window.innerHeight || 800) < 380 ? 's' : 'b'; }
  function cur() { return saved() || auto(); }
  function apply() { document.documentElement.style.fontSize = (16 * SC[cur()]) + 'px'; }
  function set(k) { try { localStorage.setItem('hz.fs', k); } catch (e) { } apply(); }
  function html() {
    var c = cur(), sv = saved();
    return '<div class="seg s3">' + ['b', 's', 'k'].map(function (k) { return '<button data-fs="' + k + '" class="' + (c === k ? 'on' : '') + '">' + NM[k] + ' ' + Math.round(SC[k] * 100) + '%</button>'; }).join('') + '</div>' +
      '<div class="fsx">Contoh teks: Blok 10 BU 33 &middot; 8,00 ha</div><div class="note">' + (sv ? 'Pilihan Anda.' : 'Otomatis dari lebar layar. Tekan salah satu untuk memilih sendiri.') + '</div>';
  }
  HP.fs = {
    apply: apply,
    bind: function (box) {
      function draw() { box.innerHTML = html(); }
      draw();
      box.onclick = function (e) { var b = e.target.closest && e.target.closest('[data-fs]'); if (!b) return; set(b.getAttribute('data-fs')); draw(); };
    }
  };
  apply();
})();
