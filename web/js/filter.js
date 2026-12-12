/* HZ Plant - filter peta (mode Peta): panel utama (tahap, bulan, perlu survei, ulang) + 4 tombol (PC/RC, Umur, Vendor, Cara) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, S = { st: [], bulan: '', srv: false, ulang: false, pc: '', umur: '', vendor: '', sub: '', cara: '' }, memo = {}, panel, btns, fb, back, pop;
  var NM = ['Pre', 'Spot', 'Post 1', 'Post 2', 'Post 3'];
  var UM = [['0-3', '0-3 bulan', 0, 3], ['4-6', '4-6 bulan', 4, 6], ['7-9', '7-9 bulan', 7, 9], ['10-12', '10-12 bulan', 10, 12], ['13+', 'Lebih dari 12 bulan', 13, 999]];
  var CR = [['manual', 'Manual'], ['mek-kim', 'Mekanis chemical'], ['mek-non', 'Mekanis non-chemical'], ['tanpa', 'Tanpa']];
  var BT = [['pc', 'eco', 'PC / RC'], ['umur', 'schedule', 'Umur tanaman'], ['vendor', 'person', 'Vendor'], ['cara', 'build', 'Cara']];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function active() { return S.st.length || S.bulan || S.srv || S.ulang || S.pc || S.umur || S.vendor || S.cara; }
  function caraKey(w) { return !w ? '' : w.cara === 'manual' ? 'manual' : w.cara === 'tanpa' ? 'tanpa' : (w.kim === false ? 'mek-non' : 'mek-kim'); }
  function ageM(name) { var c = D.status(name).cycle; if (!c) return -1; var a = c.split('-'), n = new Date(); return (n.getFullYear() - +a[0]) * 12 + n.getMonth() + 1 - +a[1]; }
  function match(b, st, skip) {
    if (!st) return false;
    var w = st.lastW || (st.plan || null);
    if (S.st.length) { var ok = S.st.indexOf(st.S) >= 0 || (st.plan >= 0 && S.st.indexOf(st.plan) >= 0); if (!ok) return false; }
    if (S.bulan) { var d = st.S >= 0 && st.lastW ? st.lastW.tgl : (st.A.plan ? st.A.plan.tgl : ''); if (d.slice(0, 7) !== S.bulan) return false; }
    if (S.srv && !st.need) return false;
    if (S.ulang && !st.ulang) return false;
    if (S.pc) { var s = D.status(b.name).st || ''; if (S.pc === 'PC' ? s !== 'PC' : s.indexOf('RC') !== 0) return false; }
    if (S.umur) { var m = ageM(b.name), u = UM.filter(function (x) { return x[0] === S.umur; })[0]; if (m < 0 || m < u[2] || m > u[3]) return false; }
    if (S.vendor && !(w && w.vendor === S.vendor)) return false;
    if (S.sub && !(w && w.sub === S.sub)) return false;
    if (S.cara && caraKey(w) !== S.cara) return false;
    return true;
  }
  function pass(b, st) { if (!active()) return true; var k = b.name; if (!(k in memo)) memo[k] = match(b, st); return memo[k]; }
  function changed() { memo = {}; if (HP.blokmap) HP.blokmap.refresh(); ui(); }
  function fmt(n) { return D.fmt(n); }
  // ---------- tampilan ----------
  function sat() { return document.body.classList.contains('sat'); }
  function mk() {
    fb = document.createElement('button'); fb.id = 'fb'; fb.setAttribute('aria-label', 'Filter'); fb.innerHTML = HP.ic('tune', 28) + '<i id="fbn" hidden></i>'; document.body.appendChild(fb);
    btns = document.createElement('div'); btns.id = 'fi'; document.body.appendChild(btns);
    fb.onclick = function () { if (panel) closePanel(); else openPanel(); };
    btns.addEventListener('click', onBtn);
    ui();
  }
  function ui() {
    if (!fb) return;
    var hide = sat() || !HP.blocks().length; fb.style.display = hide ? 'none' : ''; btns.style.display = hide ? 'none' : '';
    fb.className = active() ? 'on' : '';
    btns.innerHTML = BT.map(function (x) { var on = !!S[x[0]]; return '<div class="fw"><button data-fb="' + x[0] + '" class="' + (on ? 'on' : '') + '" aria-label="' + x[2] + '">' + HP.ic(x[1], 22) + '</button>' + (on ? '<button class="fx" data-fx="' + x[0] + '" aria-label="Hapus filter ' + x[2] + '">' + HP.ic('close', 14) + '</button>' : '') + '</div>'; }).join('');
    if (panel) fill();
  }
  function openPanel() {
    closePop();
    back = document.createElement('div'); back.id = 'fs'; back.onclick = function () { closePanel(); }; document.body.appendChild(back);
    panel = document.createElement('div'); panel.id = 'fp'; document.body.appendChild(panel);
    panel.addEventListener('click', onPanel); panel.addEventListener('input', onPanel); fill();
  }
  function closePanel() { closePop(); if (panel) panel.remove(); if (back) back.remove(); panel = back = null; }
  function fill() {
    var all = HP.warna.stats(null), sel = HP.warna.stats(function (b) { return pass(b, HP.warna.get(b)); }), n = 0, ha = 0;
    HP.blocks().forEach(function (b) { var st = HP.warna.get(b); if (st && pass(b, st)) { n++; ha += +b.ha || 0; } });
    var h = HP.ttl('b', 'Filter peta', 'FLT', 'Peta › Filter').replace('<b ', '<h3 ').replace('</b>', '</h3>');
    h += '<div class="fst">' + NM.map(function (x, i) { var on = S.st.indexOf(i) >= 0; return '<button data-st="' + i + '" class="' + (on ? 'on' : '') + '" style="--c:' + D.set.stage[HP.warna.STG[i]] + '"><b>' + x + '</b><span>Rencana ' + fmt(sel.rcn[i]) + ' ha</span><span>Selesai ' + fmt(sel.krj[i]) + ' ha</span></button>'; }).join('') + '</div>';
    h += '<div class="g2"><label>Bulan<input type="month" data-m="1" value="' + esc(S.bulan) + '"></label><span></span></div>';
    h += '<div class="ftg"><button data-tg="srv" class="' + (S.srv ? 'on' : '') + '">Perlu survei</button><button data-tg="ulang" class="' + (S.ulang ? 'on' : '') + '">Ulang</button></div>';
    h += '<div class="muted">' + (active() ? n + ' blok · ' + fmt(ha) + ' ha cocok' : 'Semua blok berpekerjaan: ' + n + ' blok · ' + fmt(ha) + ' ha') + '</div>';
    h += '<button class="btn sec" data-reset="1">Hapus semua filter</button>';
    var sc = panel.scrollTop; panel.innerHTML = h; panel.scrollTop = sc;
  }
  function onPanel(e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-m')) { S.bulan = t.value; changed(); return; }
    var b = t.closest ? t.closest('button') : null; if (!b) return;
    if (b.getAttribute('data-st') != null) { var i = +b.getAttribute('data-st'), k = S.st.indexOf(i); if (k >= 0) S.st.splice(k, 1); else S.st.push(i); changed(); }
    else if (b.getAttribute('data-tg')) { var g = b.getAttribute('data-tg'); S[g] = !S[g]; changed(); }
    else if (b.getAttribute('data-reset')) { S = { st: [], bulan: '', srv: false, ulang: false, pc: '', umur: '', vendor: '', sub: '', cara: '' }; changed(); }
  }
  function opts(key) {
    if (key === 'pc') return [['PC', 'PC'], ['RC', 'RC']];
    if (key === 'umur') return UM.map(function (x) { return [x[0], x[1]]; });
    if (key === 'vendor') { var r = []; (D.lists.vendor || []).forEach(function (v) { r.push([v.nama, v.nama, '']); (v.sub || []).forEach(function (s) { r.push([s.nama, s.nama, v.nama]); }); }); return r; }
    return CR;
  }
  function closePop() { if (pop) pop.remove(); pop = null; }
  function onBtn(e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
    if (b.getAttribute('data-fx')) { S[b.getAttribute('data-fx')] = ''; if (b.getAttribute('data-fx') === 'vendor') S.sub = ''; closePop(); changed(); return; }
    var key = b.getAttribute('data-fb'); if (!key) return;
    var had = pop && pop._k === key; closePop(); if (had) return;
    var o = opts(key); pop = document.createElement('div'); pop.id = 'fo'; pop._k = key;
    var r = b.getBoundingClientRect(); pop.style.bottom = Math.max(8, innerHeight - r.bottom) + 'px';
    pop.innerHTML = o.length ? o.map(function (x) { var isSub = key === 'vendor' && x[2]; return '<button data-v="' + esc(x[0]) + '"' + (isSub ? ' data-p="' + esc(x[2]) + '" class="sb ' + (S.sub === x[0] && S.vendor === x[2] ? 'on' : '') + '"' : ' class="' + (S[key] === x[0] && !S.sub ? 'on' : '') + '"') + '>' + (isSub ? '\u21B3 ' : '') + esc(x[1]) + '</button>'; }).join('') : '<span class="muted">Belum ada vendor di daftar</span>';
    pop.onclick = function (ev) { var v = ev.target.closest && ev.target.closest('button'); if (!v) return; if (key === 'vendor') { var p = v.getAttribute('data-p'); S.vendor = p || v.getAttribute('data-v'); S.sub = p ? v.getAttribute('data-v') : ''; } else S[key] = v.getAttribute('data-v'); closePop(); changed(); };
    document.body.appendChild(pop);
  }
  HP.filt = {
    pass: pass, active: active, clear: function () { memo = {}; if (fb) ui(); }, init: mk, refreshUi: ui,
    close: closePanel, isOpen: function () { return !!panel; }, state: function () { return S; }
  };
})();
