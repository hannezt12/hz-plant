/* HZ Plant - impor peta PDF: pilih lapisan (sekali, di impor), impor bertahap (peta lama dipakai sampai 95%), bisa dilanjutkan, layar tetap menyala */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, LS = 'hzplant_hidden', running = false, plug = null, wl = null, cancel = null;
  function $(i) { return document.getElementById(i); }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  try { plug = window.Capacitor && window.Capacitor.registerPlugin ? window.Capacitor.registerPlugin('HzPlant') : null; } catch (e) { plug = null; }
  function memGet() { try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; } }
  function memSet(a) { try { localStorage.setItem(LS, JSON.stringify(a)); } catch (e) {} }

  // layar tetap menyala selama proses
  function awake(on) {
    try { if (plug && plug.keepAwake) { var r = plug.keepAwake({ on: on }); if (r && r.catch) r.catch(function () {}); } } catch (e) {}
    try {
      if (on && navigator.wakeLock && !wl) navigator.wakeLock.request('screen').then(function (l) { wl = l; }).catch(function () {});
      else if (!on && wl) { wl.release(); wl = null; }
    } catch (e) {}
  }

  function sheet(html) { var d = document.createElement('div'); d.className = 'cfm bpf'; d.innerHTML = '<div>' + html + '</div>'; document.body.appendChild(d); return d; }

  // ---------- daftar centang lapisan (hanya di impor) ----------
  function pickLayers(file) {
    return file.arrayBuffer().then(function (buf) {
      return HP.pdf.lib().then(function (lib) { return lib.getDocument({ data: new Uint8Array(buf) }).promise; });
    }).then(function (doc) {
      return doc.getOptionalContentConfig().catch(function () { return null; }).then(function (cfg) {
        var groups = cfg && cfg.getGroups ? cfg.getGroups() : null, layers = [];
        if (groups) Object.keys(groups).forEach(function (id) { layers.push({ id: id, name: String(groups[id].name || id) }); });
        if (!layers.length) { try { doc.destroy(); } catch (e) {} return []; }
        var mem = memGet() || [];
        return new Promise(function (resolve) {
          var h = '<b>Pilih lapisan peta</b><p>Centang lapisan yang ingin ditampilkan. Hilangkan centang pada legenda atau objek yang tidak diperlukan.</p><div class="lyl">';
          layers.forEach(function (l, i) { h += '<label><input type="checkbox" data-i="' + i + '"' + (mem.indexOf(l.name) >= 0 ? '' : ' checked') + '> <span>' + esc(l.name) + '</span></label>'; });
          h += '</div><div class="zrow"><button class="btn" data-z="-">−</button><button class="btn" data-z="+">+</button><button class="btn" data-z="0">Pas</button><span class="muted" id="lyMsg"></span></div><div class="lyv"><canvas class="lyp" width="300" height="200"></canvas></div><div class="row"><button class="btn" data-n="1">Batal</button><button class="btn pri" data-y="1">Pasang</button></div>';
          var d = sheet(h), cvp = d.querySelector('.lyp'), tm = 0, gen = 0;
          function hiddenNames() { var o = []; d.querySelectorAll('input[data-i]').forEach(function (c) { if (!c.checked) o.push(layers[+c.getAttribute('data-i')].name); }); return o; }
          var zm = 1, BW = 330, box = d.querySelector('.lyv');
          function preview(keep) {
            var my = ++gen, hid = hiddenNames(), fx = 0.5, fy = 0.5;
            layers.forEach(function (l) { cfg.setVisibility(l.id, hid.indexOf(l.name) < 0); });
            if (keep && cvp.clientWidth) { fx = (box.scrollLeft + box.clientWidth / 2) / cvp.clientWidth; fy = (box.scrollTop + box.clientHeight / 2) / cvp.clientHeight; }
            $('lyMsg').textContent = 'Memuat...';
            doc.getPage(1).then(function (pg) {
              var v1 = pg.getViewport({ scale: 1 }), w = Math.min(BW * zm, 4000), vp = pg.getViewport({ scale: w / v1.width });
              var tmp = document.createElement('canvas'); tmp.width = Math.max(10, Math.round(vp.width)); tmp.height = Math.max(10, Math.round(vp.height));
              var c = tmp.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, tmp.width, tmp.height);
              return pg.render({ canvasContext: c, viewport: vp, background: '#ffffff', optionalContentConfigPromise: Promise.resolve(cfg) }).promise.then(function () {
                if (my !== gen) return;
                cvp.width = tmp.width; cvp.height = tmp.height; cvp.style.width = tmp.width + 'px'; cvp.style.height = tmp.height + 'px';
                cvp.getContext('2d').drawImage(tmp, 0, 0);
                box.scrollLeft = fx * tmp.width - box.clientWidth / 2; box.scrollTop = fy * tmp.height - box.clientHeight / 2;
                $('lyMsg').textContent = 'Zoom ' + (Math.round(zm * 10) / 10) + 'x';
              });
            }).catch(function () { if (my === gen) $('lyMsg').textContent = 'Pratinjau tidak bisa dibuat.'; });
          }
          function setZ(z, keep) { zm = Math.max(1, Math.min(8, z)); preview(keep); }
          // cubit dua jari = zoom
          var p0 = 0;
          function dist(e) { var a = e.touches[0], b = e.touches[1]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
          box.addEventListener('touchstart', function (e) { if (e.touches.length === 2) p0 = dist(e); }, { passive: true });
          box.addEventListener('touchmove', function (e) { if (e.touches.length === 2 && p0) { e.preventDefault(); cvp.style.transformOrigin = 'center'; cvp.style.transform = 'scale(' + (dist(e) / p0).toFixed(3) + ')'; } }, { passive: false });
          box.addEventListener('touchend', function (e) { if (p0 && e.touches.length < 2) { var m = /scale\(([\d.]+)\)/.exec(cvp.style.transform || ''); cvp.style.transform = ''; var k = m ? parseFloat(m[1]) : 1; p0 = 0; if (Math.abs(k - 1) > 0.05) setZ(zm * k, true); } }, { passive: true });
          d.querySelector('.lyl').onchange = function () { clearTimeout(tm); tm = setTimeout(function () { preview(true); }, 350); };
          d.onclick = function (e) {
            var t = e.target, y = t.getAttribute && t.getAttribute('data-y'), n = t.getAttribute && t.getAttribute('data-n'), z = t.getAttribute && t.getAttribute('data-z');
            if (z) { setZ(z === '+' ? zm * 1.6 : (z === '-' ? zm / 1.6 : 1), z !== '0'); return; }
            if (y) {
              var hid = hiddenNames();
              if (hid.length === layers.length) { HP.toast('Centang minimal satu lapisan', 2500); return; }
              d.remove(); try { doc.destroy(); } catch (x) {} resolve(hid);
            } else if (n || t === d) { d.remove(); try { doc.destroy(); } catch (x) {} resolve(null); }
          };
          setTimeout(function () { preview(false); }, 100);
        });
      });
    });
  }

  // ---------- progres tidak mengunci (proses ulang) ----------
  function bg(p, on) {
    var b = $('bg'); if (!b) return;
    b.hidden = !on; if (!on) return;
    $('bgT').textContent = 'Memproses peta ' + Math.round(p * 100) + '%'; $('bgBar').style.width = Math.round(p * 100) + '%';
  }

  // ---------- jalankan impor / lanjutkan ----------
  function run(file, o) {
    if (running) return Promise.resolve();
    running = true; HP.pdfBusy = true; awake(true);
    var blocking = !HP.pdf.has() || (o.skip && !HP.pdf.has());
    cancel = { v: false };
    function prog(p) {
      if (blocking) HP.busy(true, 'Memasang peta PDF', Math.round(p * 100) + '%  (jangan tutup aplikasi)', p);
      else bg(p, true);
    }
    prog(0);
    var opt = { hidden: o.hidden || [], replace: !blocking, gen: o.gen, skip: !!o.skip, cancel: cancel, onCommit: function () { if (HP.afterPdf) HP.afterPdf(true); } };
    return HP.pdf.run(file, prog, opt).then(function () {
      HP.toast('Peta PDF selesai dipasang', 3000); if (HP.afterPdf) HP.afterPdf(false);
    }).catch(function (e) {
      var m = (e && e.message) || String(e);
      if (e && e.cancel) HP.toast('Proses peta dibatalkan', 2500);
      else HP.toast('Proses peta terhenti: ' + m + '. Buka drawer lalu lanjutkan.', 6000);
    }).then(function () { running = false; HP.pdfBusy = false; awake(false); HP.busy(false); bg(0, false); });
  }

  HP.impor = {
    pdf: function (file) {
      if (running || HP.pdfBusy) { HP.toast('Peta PDF sedang diproses', 3000); return Promise.resolve(); }
      return pickLayers(file).then(function (hid) {
        if (!hid) return;
        memSet(hid);
        return HP.pdfsrc.save(file).then(function () { return run(file, { hidden: hid }); });
      }).catch(function (e) { HP.toast('Gagal membuka PDF: ' + ((e && e.message) || e), 5000); });
    },
    // proses yang tertunda (aplikasi tertutup di tengah jalan)
    pending: function () {
      if (running) return Promise.resolve();
      return HP.pdf.job().then(function (job) {
        if (!job) return;
        var pct = job.total ? Math.round(job.done / job.total * 100) : 0;
        var d = sheet('<b>Proses peta belum selesai (' + pct + '%)</b><p>' + esc(job.name || 'peta.pdf') + '. Lanjutkan dari potongan terakhir, atau batalkan dan pakai peta yang sudah ada.</p><div class="row"><button class="btn" data-n="1">Batalkan</button><button class="btn pri" data-y="1">Lanjutkan</button></div>');
        d.onclick = function (e) {
          var t = e.target, y = t.getAttribute && t.getAttribute('data-y'), n = t.getAttribute && t.getAttribute('data-n');
          if (!y && !n) return;
          d.remove();
          if (n) { HP.pdf.dropJob().then(function () { HP.toast('Proses dibatalkan', 2000); if (HP.afterPdf) HP.afterPdf(false); }); return; }
          HP.pdfsrc.get().then(function (f) {
            if (!f) { HP.toast('Salinan PDF tidak ada. Pasang ulang PDF dari drawer.', 5000); return HP.pdf.dropJob(); }
            return run(f, { hidden: job.hidden, gen: job.gen, skip: true });
          });
        };
      });
    },
    cancel: function () { if (cancel) cancel.v = true; },
    running: function () { return running; }
  };
})();
