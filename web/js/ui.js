/* HZ Plant - bantu tampilan: nama jalur panel (tap judul), pratinjau yang bisa di-zoom */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ikon Material (24px, isi currentColor)
  var IC = { cal: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 002 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zM9 14H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2zm-8 4H7v-2h2v2zm4 0h-2v-2h2v2zm4 0h-2v-2h2v2z', print: 'M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z', menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z', edit: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 000-1.41l-2.34-2.34a1 1 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
    search: 'M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
    locate: 'M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3A8.994 8.994 0 0013 3.06V1h-2v2.06A8.994 8.994 0 003.06 11H1v2h2.06A8.994 8.994 0 0011 20.94V23h2v-2.06A8.994 8.994 0 0020.94 13H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z',
    copy: 'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    layers: 'M11.99 18.54l-7.37-5.73L3 14.07l9 7 9-7-1.63-1.27-7.38 5.74zM12 16l7.36-5.73L21 9l-9-7-9 7 1.63 1.27L12 16z',
    del: 'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    add: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z', expand: 'M16.59 8.59L12 13.17 7.41 8.59 6 10l6 6 6-6z', chev: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    history: 'M13 3a9 9 0 00-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0013 21a9 9 0 000-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z', edit2: '',
    tune: 'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z', schedule: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z', person: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z', build: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z', eco: 'M6.05 8.05c-2.73 2.73-2.73 7.15-.02 9.88 1.47-3.4 4.09-6.24 7.36-7.93-2.77 2.34-4.71 5.61-5.39 9.32 2.6 1.23 5.8.78 7.95-1.37C19.88 15.87 20 4 20 4S8.14 3.88 6.05 8.05z', check: 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z', send: 'M2.01 21L23 12 2.01 3 2 10l15 2-15 2z', sync: 'M12 6v3l4-4-4-4v3c-4.42 0-8 3.58-8 8 0 1.57.46 3.03 1.24 4.26L6.7 14.8c-.45-.83-.7-1.79-.7-2.8 0-3.31 2.69-6 6-6zm6.76 1.74L17.3 9.2c.44.84.7 1.79.7 2.8 0 3.31-2.69 6-6 6v-3l-4 4 4 4v-3c4.42 0 8-3.58 8-8 0-1.57-.46-3.03-1.24-4.26z' };
  HP.ic = function (n, sz) { sz = sz || 24; return '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="' + IC[n] + '"/></svg>'; };
  Array.prototype.forEach.call(document.querySelectorAll('[data-ic]'), function (e) { e.insertAdjacentHTML('afterbegin', HP.ic(e.getAttribute('data-ic'), e.id === 'bLoc' ? 28 : 24)); });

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
  // keyboard: panel naik setinggi keyboard; kolom aktif digulir DI DALAM panel saja (bukan scrollIntoView: itu menggeser seluruh halaman)
  var vv = window.visualViewport, kbT = 0;
  function reveal(el) {
    var pn = el.closest && el.closest('.cmf, .pkl, .pb, .lst, #sheet, .cfm>div'); if (!pn) return;
    var r = el.getBoundingClientRect(), q = pn.getBoundingClientRect();
    if (el.id === 'iBl') { pn.scrollTop += r.top - q.top - 8; return; } // kolom blok: ke atas agar daftar saran terlihat
    if (r.bottom > q.bottom - 16) pn.scrollTop += r.bottom - (q.bottom - 16);
    else if (r.top < q.top + 8) pn.scrollTop -= q.top + 8 - r.top;
  }
  function noScroll() { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); document.documentElement.scrollTop = 0; document.body.scrollTop = 0; }
  function kb() {
    var h = vv ? Math.max(0, Math.round(document.documentElement.clientHeight - vv.height - vv.offsetTop)) : 0;
    document.documentElement.style.setProperty('--kb', h + 'px'); document.documentElement.classList.toggle('kbo', h > 0); noScroll();
    var a = document.activeElement; if (h > 0 && a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) reveal(a);
  }
  if (vv) vv.addEventListener('resize', function () { clearTimeout(kbT); kbT = setTimeout(kb, 80); });
  window.addEventListener('scroll', noScroll, true);
  // keyboard naik pelan / lambat di sebagian ponsel: ukur ulang beberapa kali, lalu pastikan kolom aktif terlihat
  document.addEventListener('focusin', function (e) { var t = e.target; if (!/INPUT|SELECT|TEXTAREA/.test(t.tagName)) return; [120, 350, 700, 1200].forEach(function (ms) { setTimeout(function () { if (document.activeElement !== t) return; kb(); reveal(t); }, ms); }); });
  window.addEventListener('resize', function () { clearTimeout(kbT); kbT = setTimeout(kb, 80); });

  // dialog: judul (kode + jalur), isi html, tombol -> Promise(nilai)
  HP.dlg = function (title, kode, path, html, btns) {
    return new Promise(function (res) {
      var d = document.createElement('div'); d.className = 'cfm bpf'; d.setAttribute('data-bk', 'lo'); document.body.appendChild(d); HP.sheetOpen = true;
      d.innerHTML = '<div>' + HP.ttl('b', title, kode, path) + '<div class="dlgb">' + html + '</div>' + btns.map(function (b) { return '<button class="btn ' + (b.c || 'sec') + '" data-v="' + b.v + '">' + b.t + '</button>'; }).join('') + '</div>';
      d.onclick = function (e) { var t = e.target.closest && e.target.closest('button'); if (!t || !t.hasAttribute('data-v')) return; d.remove(); HP.sheetOpen = false; res(t.getAttribute('data-v')); };
    });
  };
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
