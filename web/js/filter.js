/* HZ Plant - filter peta (mode Peta): panel utama (tahap, bulan, perlu survei, ulang) + 4 tombol (PC/RC, Rencana/Dikerjakan, Vendor, Cara) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, S = { st: [], ek: [], bulan: '', bulan2: '', srv: false, ulang: false, pc: '', jenis: '', vendor: '', sub: '', cara: '' }, memo = {}, panel, btns, fb, back, pop;
  var NM = ['Pre', 'Spot', 'Post 1', 'Post 2', 'Post 3'];
  var UM = [['0-3', '0-3 bulan', 0, 3], ['4-6', '4-6 bulan', 4, 6], ['7-9', '7-9 bulan', 7, 9], ['10-12', '10-12 bulan', 10, 12], ['13+', 'Lebih dari 12 bulan', 13, 999]];
  var CR = [['manual', 'Manual'], ['mek-kim', 'Mekanis chemical'], ['mek-non', 'Mekanis non-chemical'], ['tanpa', 'Tanpa']];
  var BT = [['pc', 'eco', 'PC / RC'], ['jenis', 'cal', 'Rencana / Dikerjakan'], ['vendor', 'person', 'Vendor'], ['cara', 'build', 'Cara']];
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function active() { return S.st.length || S.ek.length || S.bulan || S.bulan2 || S.srv || S.ulang || S.pc || S.jenis || S.vendor || S.cara; }
  function caraKey(w) { return !w ? '' : w.cara === 'manual' ? 'manual' : w.cara === 'tanpa' ? 'tanpa' : (w.kim === false ? 'mek-non' : 'mek-kim'); }
  function ageM(name) { var c = D.status(name).cycle; if (!c) return -1; var a = c.split('-'), n = new Date(); return (n.getFullYear() - +a[0]) * 12 + n.getMonth() + 1 - +a[1]; }
  var BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function curM() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function per() { var a = S.bulan || curM(), z = S.bulan2 || a; if (z < a) z = a; return [a, z]; }
  function inP(t, pr) { if (!t) return false; var m = t.slice(0, 7); return m >= pr[0] && m <= pr[1]; }
  function mlab(m) { return BL[+m.slice(5) - 1] + ' ' + m.slice(0, 4); }
  function plab() { var p = per(); return p[0] === p[1] ? mlab(p[0]) : (p[0].slice(0, 4) === p[1].slice(0, 4) ? BL[+p[0].slice(5) - 1] : mlab(p[0])) + ' – ' + mlab(p[1]); }
  function pstats() {
    var r = { rcn: [0, 0, 0, 0, 0], krj: [0, 0, 0, 0, 0] }, pr = per(), W = HP.warna;
    HP.blocks().forEach(function (b) {
      var A = W.info(b.name); if (!A || !A.recs.length) return;
      if (A.plan && inP(A.plan.tgl, pr)) r.rcn[W.STG.indexOf(A.plan.kat)] += A.area;
      for (var k = 0; k < 5; k++) if (inP(A.last[k], pr) && (A.cum[k] > 0 || A.tanpa[k])) r.krj[k] += Math.min(A.cum[k] || A.area, A.area);
    });
    return r;
  }
  // Ekstra: catatan "e ..." dalam periode (dan jenis Rencana/Dikerjakan bila dipilih); lencana e tampil selama filter aktif
  function ekRecs(name) { var pr = per(), L = D.ekIndex().byBlk[name] || [], r = []; L.forEach(function (w) { if (S.ek.indexOf(w.kat.slice(2)) < 0 || !inP(w.tgl, pr)) return; if (S.jenis === 'rcn' && w.jenis !== 'rcn') return; if (S.jenis === 'krj' && w.jenis !== 'krj') return; r.push(w); }); return r; }
  function ekFor(name) { var r = [], q = ekRecs(name); q.forEach(function (w) { if (r.indexOf(w.kat) < 0) r.push(w.kat); }); return r; }
  function stageActive() { return S.st.length || S.srv || S.ulang || S.pc || S.vendor || S.sub || S.cara || (!S.ek.length && (S.bulan || S.bulan2 || S.jenis)); }
  function ekStats() {   // luas per Ekstra dalam periode: rencana / selesai
    var pr = per(), o = {}; (D.lists.ekstra || []).forEach(function (e) { o[e.nama] = { rcn: 0, krj: 0 }; });
    var ix = D.ekIndex(), ha = {}; HP.blocks().forEach(function (b) { ha[b.name] = +b.ha || 0; });
    D.works.forEach(function (w) { if (!D.isEk(w.kat) || !inP(w.tgl, pr)) return; var x = o[w.kat.slice(2)]; if (!x) return; var a = 0; (w.blok || []).forEach(function (b) { a += +b.ha || ha[b.name] || 0; }); if (!(w.blok || []).length && w.ex && w.ex.sat !== 'm') a = +w.ex.v || 0; x[w.jenis === 'rcn' ? 'rcn' : 'krj'] += a; });
    return o;
  }
  function match(b, st, skip) {
    if (!st) return false;
    var w = st.lastW || (st.plan || null);
    if (S.st.length || (S.bulan && !S.ek.length)) {
      var pr = per(), A = st.A, ok = false;
      if (S.st.length) { S.st.forEach(function (k) { if ((S.jenis !== 'rcn' && inP(A.last[k], pr)) || (S.jenis !== 'krj' && A.plan && HP.warna.STG.indexOf(A.plan.kat) === k && inP(A.plan.tgl, pr))) ok = true; }); }
      else { var d = S.jenis === 'rcn' ? (A.plan ? A.plan.tgl : '') : S.jenis === 'krj' ? (st.lastW ? st.lastW.tgl : '') : (st.S >= 0 && st.lastW ? st.lastW.tgl : (A.plan ? A.plan.tgl : '')); ok = inP(d, pr); }
      if (!ok) return false;
    }
    if (S.srv && !st.need) return false;
    if (S.ulang && !st.ulang) return false;
    if (S.pc) { var s = D.status(b.name).st || ''; if (S.pc === 'PC' ? s !== 'PC' : s.indexOf('RC') !== 0) return false; }
    if (S.jenis === 'rcn' && !st.A.plan) return false;
    if (S.jenis === 'krj' && !st.lastW) return false;
    if (S.vendor && !(w && w.vendor === S.vendor)) return false;
    if (S.sub && !(w && w.sub === S.sub)) return false;
    if (S.cara && caraKey(w) !== S.cara) return false;
    return true;
  }
  function pass(b, st) { if (!active()) return true; var k = b.name; if (!(k in memo)) memo[k] = (S.ek.length && !ekRecs(k).length) ? false : (stageActive() ? match(b, st) : true); return memo[k]; }
  function changed() { memo = {}; if (HP.blokmap) HP.blokmap.refresh(); ui(); }
  function fmt(n) { return D.fmt(n); }
  // ---------- tampilan ----------
  function sat() { return document.body.classList.contains('sat'); }
  function shown() { try { return localStorage.getItem('hz.fi') === '1'; } catch (e) { return false; } }
  function setShown(v) { try { localStorage.setItem('hz.fi', v ? '1' : '0'); } catch (e) { } }
  function mk() {
    fb = document.createElement('button'); fb.id = 'fb'; fb.setAttribute('aria-label', 'Tampilkan tombol'); document.body.appendChild(fb);
    btns = document.createElement('div'); btns.id = 'fi'; document.body.appendChild(btns);
    var s = document.getElementById('bSearch'); if (s) btns.appendChild(s);
    var inner = document.createElement('div'); inner.id = 'fiB'; btns.appendChild(inner);
    fb.onclick = function () { setShown(!shown()); closePop(); if (panel) closePanel(); ui(); };
    btns.addEventListener('click', onBtn);
    ui();
  }
  function ui() {
    if (!fb) return;
    var none = !HP.blocks().length, on = shown(), a = !!active();
    fb.style.display = (sat() || none) ? 'none' : ''; btns.style.display = none ? 'none' : ''; btns.className = on ? '' : 'h';
    fb.className = on ? 'on' : ''; fb.innerHTML = HP.ic(on ? 'close' : 'tune', 28) + (a && !on ? '<i></i>' : '');
    var inner = document.getElementById('fiB');
    inner.innerHTML = BT.map(function (x) { var o = !!S[x[0]]; return '<div class="fw"><button data-fb="' + x[0] + '" class="' + (o ? 'on' : '') + '" aria-label="' + x[2] + '">' + HP.ic(x[1], 22) + '</button>' + (o ? '<button class="fx" data-fx="' + x[0] + '" aria-label="Hapus filter ' + x[2] + '">' + HP.ic('close', 14) + '</button>' : '') + '</div>'; }).join('') +
      '<div class="fw"><button data-fb="panel" class="' + ((S.st.length || S.ek.length || S.bulan || S.bulan2 || S.srv || S.ulang) ? 'on' : '') + '" aria-label="Filter utama">' + HP.ic('tune', 22) + '</button></div>';
    if (panel) fill();
  }
  function openPanel() {
    closePop();
    back = document.createElement('div'); back.id = 'fs'; back.onclick = function () { closePanel(); }; document.body.appendChild(back);
    panel = document.createElement('div'); panel.id = 'fp'; document.body.appendChild(panel);
    panel.addEventListener('click', onPanel); panel.addEventListener('input', onPanel); panel.addEventListener('change', onPanel); fill();
  }
  function closePanel() { closePop(); if (panel) panel.remove(); if (back) back.remove(); panel = back = null; }
  var perOpen = false;
  function fill() {
    var sel = pstats(), n = 0, ha = 0, nS = 0, hS = 0, nU = 0, hU = 0;
    HP.blocks().forEach(function (b) { var st = HP.warna.get(b); if (!st) { if (S.ek.length && pass(b, null)) { n++; ha += +b.ha || 0; } return; } if (st.need) { nS++; hS += +b.ha || 0; } if (st.ulang) { nU++; hU += +b.ha || 0; } if (pass(b, st)) { n++; ha += +b.ha || 0; } });
    var h = '<div class="fh"><h3 class="pt" data-kode="FLT" data-path="Peta › Filter">Filter peta</h3><button class="fper" data-per="1">' + plab() + '</button></div>';
    if (perOpen) h += '<div class="g2 fpr"><label>Dari<input type="month" data-m="1" value="' + per()[0] + '"></label><label>Sampai<input type="month" data-m="2" value="' + per()[1] + '"></label></div>';
    h += '<div class="fth"><span>Kategori</span><span>Rencana</span><span>Selesai</span></div><div class="fsc">';
    h += NM.map(function (x, i) { var on = S.st.indexOf(i) >= 0; return '<button data-st="' + i + '" class="fr' + (on ? ' on' : '') + '" style="--c:' + D.set.stage[HP.warna.STG[i]] + '"><b>' + x + '</b><span>' + fmt(sel.rcn[i]) + '</span><span>' + fmt(sel.krj[i]) + '</span></button>'; }).join('');
    var ekh = '';
    if ((D.lists.ekstra || []).length) { var es = ekStats(); ekh = '<div class="gh fek">Ekstra</div>' + D.lists.ekstra.map(function (e) { var on = S.ek.indexOf(e.nama) >= 0, x = es[e.nama] || { rcn: 0, krj: 0 }; return '<button data-ek="' + esc(e.nama) + '" class="fr' + (on ? ' on' : '') + '" style="--c:' + esc(e.warna) + '"><b>e ' + esc(e.nama) + '</b><span>' + fmt(x.rcn) + '</span><span>' + fmt(x.krj) + '</span></button>'; }).join(''); }
    h += '<div class="ftg"><button data-tg="srv" class="' + (S.srv ? 'on' : '') + '"><b>Perlu survei</b><span>' + fmt(hS) + ' ha</span><small>' + nS + ' blok</small></button><button data-tg="ulang" class="' + (S.ulang ? 'on' : '') + '"><b>Ulang</b><span>' + fmt(hU) + ' ha</span><small>' + nU + ' blok</small></button></div>' + ekh + '</div>';
    h += '<div class="muted">' + (active() ? n + ' blok · ' + fmt(ha) + ' ha cocok' : 'Semua blok berpekerjaan: ' + n + ' blok · ' + fmt(ha) + ' ha') + '</div>';
    h += '<div class="g2 fbt"><button class="btn sec" data-reset="1">Hapus semua filter</button><button class="btn" data-cetak="1">Cetak PDF</button></div>';
    var q = panel.querySelector('.fsc'), sc = q ? q.scrollTop : 0, ae = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-m');
    if (ae) return;
    panel.innerHTML = h; q = panel.querySelector('.fsc'); if (q) q.scrollTop = sc;
  }
  function onPanel(e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-m')) { var mv = t.value; if (t.getAttribute('data-m') === '1') { S.bulan = mv; if (S.bulan2 && S.bulan2 < mv) S.bulan2 = mv; } else { S.bulan2 = mv; if (!S.bulan) S.bulan = curM(); if (S.bulan > mv) S.bulan = mv; } if (e.type === 'change') { memo = {}; if (HP.blokmap) HP.blokmap.refresh(); ui(); } else { memo = {}; if (HP.blokmap) HP.blokmap.refresh(); } return; }
    var b = t.closest ? t.closest('button') : null; if (!b) return;
    if (b.getAttribute('data-cetak')) { closePanel(); HP.cepat.open(); return; }
    if (b.getAttribute('data-per')) { perOpen = !perOpen; fill(); return; }
    if (b.getAttribute('data-st') != null) { var i = +b.getAttribute('data-st'), k = S.st.indexOf(i); if (k >= 0) S.st.splice(k, 1); else S.st.push(i); changed(); }
    else if (b.getAttribute('data-ek') != null) { var en = b.getAttribute('data-ek'), ei = S.ek.indexOf(en); if (ei >= 0) S.ek.splice(ei, 1); else S.ek.push(en); changed(); }
    else if (b.getAttribute('data-tg')) { var g = b.getAttribute('data-tg'); S[g] = !S[g]; changed(); }
    else if (b.getAttribute('data-reset')) { S = { st: [], ek: [], bulan: '', bulan2: '', srv: false, ulang: false, pc: '', jenis: '', vendor: '', sub: '', cara: '' }; changed(); }
  }
  function opts(key) {
    if (key === 'pc') return [['PC', 'PC'], ['RC', 'RC']];
    if (key === 'jenis') return [['rcn', 'Rencana'], ['krj', 'Sudah dikerjakan']];
    if (key === 'vendor') { var r = []; (D.lists.vendor || []).forEach(function (v) { r.push([v.nama, v.nama, '']); (v.sub || []).forEach(function (s) { r.push([s.nama, s.nama, v.nama]); }); }); return r; }
    return CR;
  }
  function closePop() { if (pop) pop.remove(); pop = null; }
  function onBtn(e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
    if (b.getAttribute('data-fx')) { S[b.getAttribute('data-fx')] = ''; if (b.getAttribute('data-fx') === 'vendor') S.sub = ''; closePop(); changed(); return; }
    var key = b.getAttribute('data-fb'); if (!key) return;
    if (key === 'panel') { closePop(); if (panel) closePanel(); else openPanel(); return; }
    var had = pop && pop._k === key; closePop(); if (had) return;
    var o = opts(key); pop = document.createElement('div'); pop.id = 'fo'; pop._k = key;
    var r = b.getBoundingClientRect(); pop.style.bottom = Math.max(8, innerHeight - r.bottom) + 'px';
    pop.innerHTML = o.length ? o.map(function (x) { var isSub = key === 'vendor' && x[2]; return '<button data-v="' + esc(x[0]) + '"' + (isSub ? ' data-p="' + esc(x[2]) + '" class="sb ' + (S.sub === x[0] && S.vendor === x[2] ? 'on' : '') + '"' : ' class="' + (S[key] === x[0] && !S.sub ? 'on' : '') + '"') + '>' + (isSub ? '\u21B3 ' : '') + esc(x[1]) + '</button>'; }).join('') : '<span class="muted">Belum ada vendor di daftar</span>';
    pop.onclick = function (ev) { var v = ev.target.closest && ev.target.closest('button'); if (!v) return; if (key === 'vendor') { var p = v.getAttribute('data-p'); S.vendor = p || v.getAttribute('data-v'); S.sub = p ? v.getAttribute('data-v') : ''; } else S[key] = v.getAttribute('data-v'); closePop(); changed(); };
    document.body.appendChild(pop);
  }
  HP.filt = {
    pass: pass, ekFor: ekFor, ekOn: function () { return S.ek.length > 0; }, active: active, clear: function () { memo = {}; if (fb) ui(); }, init: mk, refreshUi: ui,
    period: function () { return plab(); }, close: closePanel, isOpen: function () { return !!panel; }, state: function () { return S; }
  };
})();
