/* HZ Plant - bantu tampilan: nama jalur panel (tap judul), pratinjau yang bisa di-zoom */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // judul panel: tap judul = tampil kode + nama jalur panel (untuk komunikasi)
  HP.ttl = function (tag, text, kode, path) { return '<' + tag + ' class="pt" data-kode="' + esc(kode) + '" data-path="' + esc(path) + '">' + esc(text) + '</' + tag + '>'; };
  HP.tag = function (el, kode, path) { if (el) { el.classList.add('pt'); el.setAttribute('data-kode', kode); el.setAttribute('data-path', path); } };
  var kodeTxt = '';
  function copyTxt(t) {
    function fb() { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-999px;top:0;-webkit-user-select:text;user-select:text'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (e) {} a.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(fb); else fb();
  }
  document.addEventListener('click', function (e) {
    var tg = e.target.closest && e.target.closest('[data-kode]'); if (!tg) return;
    kodeTxt = tg.getAttribute('data-kode') + ' \u2014 ' + tg.getAttribute('data-path');
    document.getElementById('kodeT').textContent = kodeTxt; document.getElementById('kode').hidden = false;
  }, true);
  document.getElementById('kodeC').onclick = function () { copyTxt(kodeTxt); HP.toast('Tersalin', 1500); };
  document.getElementById('kodeX').onclick = function () { document.getElementById('kode').hidden = true; };
  // tampil seperti app native: tanpa menu tekan-lama bawaan web (kolom isian tetap bisa disalin/tempel)
  document.addEventListener('contextmenu', function (e) { var n = e.target.tagName; if (n !== 'INPUT' && n !== 'TEXTAREA') e.preventDefault(); });
  // keyboard: angkat panel setinggi keyboard + gulir kolom aktif ke tengah
  var vv = window.visualViewport;
  function kb() {
    var h = vv ? Math.max(0, Math.round(document.documentElement.clientHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--kb', h + 'px');
    var a = document.activeElement; if (h > 0 && a && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.scrollIntoView) setTimeout(function () { a.scrollIntoView({ block: 'center' }); }, 60);
  }
  if (vv) { vv.addEventListener('resize', kb); vv.addEventListener('scroll', kb); }
  document.addEventListener('focusin', function (e) { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) setTimeout(function () { kb(); if (e.target.scrollIntoView) e.target.scrollIntoView({ block: 'center' }); }, 350); });

  // pratinjau zoom: tombol - + Pas, geser dengan jari, cubit dua jari. render(lebarPx) -> Promise<canvas>
  HP.zvHtml = function () {
    return '<div class="zrow"><button class="btn" data-z="-">−</button><button class="btn" data-z="+">+</button><button class="btn" data-z="0">Pas</button><span class="muted zmsg"></span></div><div class="lyv"><canvas class="lyp" width="300" height="200"></canvas></div>';
  };
  HP.zvInit = function (d, render) {
    var zm = 1, BW = 330, gen = 0, box = d.querySelector('.lyv'), cvp = d.querySelector('.lyp'), msg = d.querySelector('.zmsg'), p0 = 0;
    function refresh(keep) {
      var my = ++gen, fx = 0.5, fy = 0.5;
      if (keep && cvp.clientWidth) { fx = (box.scrollLeft + box.clientWidth / 2) / cvp.clientWidth; fy = (box.scrollTop + box.clientHeight / 2) / cvp.clientHeight; }
      msg.textContent = 'Memuat...';
      return Promise.resolve().then(function () { return render(Math.min(BW * zm, 4000)); }).then(function (tmp) {
        if (my !== gen || !tmp) return;
        cvp.width = tmp.width; cvp.height = tmp.height; cvp.style.width = tmp.width + 'px'; cvp.style.height = tmp.height + 'px';
        cvp.getContext('2d').drawImage(tmp, 0, 0);
        box.scrollLeft = fx * tmp.width - box.clientWidth / 2; box.scrollTop = fy * tmp.height - box.clientHeight / 2;
        msg.textContent = 'Zoom ' + (Math.round(zm * 10) / 10) + 'x';
      }).catch(function () { if (my === gen) msg.textContent = 'Pratinjau tidak bisa dibuat.'; });
    }
    function setZ(z, keep) { zm = Math.max(1, Math.min(8, z)); return refresh(keep); }
    function dist(e) { var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 2) p0 = dist(e); }, { passive: true });
    box.addEventListener('touchmove', function (e) { if (e.touches.length === 2 && p0) { e.preventDefault(); cvp.style.transformOrigin = 'center'; cvp.style.transform = 'scale(' + (dist(e) / p0).toFixed(3) + ')'; } }, { passive: false });
    box.addEventListener('touchend', function (e) { if (p0 && e.touches.length < 2) { var m = /scale\(([\d.]+)\)/.exec(cvp.style.transform || ''); cvp.style.transform = ''; var k = m ? parseFloat(m[1]) : 1; p0 = 0; if (Math.abs(k - 1) > 0.05) setZ(zm * k, true); } }, { passive: true });
    d.addEventListener('click', function (e) { var z = e.target.getAttribute && e.target.getAttribute('data-z'); if (z) { e.stopPropagation(); setZ(z === '+' ? zm * 1.6 : (z === '-' ? zm / 1.6 : 1), z !== '0'); } }, true);
    return { refresh: refresh };
  };
})();
