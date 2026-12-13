/* HZ Plant - cetak peta rencana / hasil kerja: centang jenis + tahap + periode, gabung/pisah, warna per tahap atau per kelompok;
   lembar peta (kanvas A4) + lembar ringkasan (tabel Aktivitas, tenaga, unit mekanis); PDF/PNG lewat Share */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D, root = null, C = null;
  var STG = ['pre', 'spot', 'p1', 'p2', 'p3'], NM = ['Pre', 'Spot', 'Post 1', 'Post 2', 'Post 3'];
  var GR = { pre: ['Pre', '#C4B5FD'], spot: ['Spot', '#A5B4FC'], post: ['Post', '#86EFAC'], mek: ['Mekanis', '#FDBA74'] };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function dmy(t) { return t ? t.slice(8) + '-' + t.slice(5, 7) + '-' + t.slice(0, 4) : ''; }
  function fmt(n) { return D.fmt(n); }

  // ---------- hitung isi cetakan ----------
  function grpOf(w, k) { return (C.mekSendiri && w.cara === 'mekanis') ? 'mek' : (k === 0 ? 'pre' : k === 1 ? 'spot' : 'post'); }
  function keyOf(w, k) { return C.warna === 'grup' ? grpOf(w, k) : STG[k]; }
  function colOf(key) { return C.warna === 'grup' ? GR[key][1] : D.set.stage[key]; }
  function nmOf(key) { return C.warna === 'grup' ? GR[key][0] : NM[STG.indexOf(key)]; }
  function compute() {
    var out = { krj: {}, rcn: {} }, use = C.filter && HP.filt.active();
    var byBlk = {};
    D.works.forEach(function (w) {
      if (w.tgl < C.from || w.tgl > C.to) return;
      var k = STG.indexOf(w.kat); if (k < 0 || !C.st[k]) return;
      if (w.jenis === 'krj' ? !C.krj : !C.rcn) return;
      w.blok.forEach(function (x) { (byBlk[x.name] = byBlk[x.name] || []).push({ w: w, k: k, ha: +x.ha || 0 }); });
    });
    HP.blocks().forEach(function (b) {
      var L = byBlk[b.name]; if (!L) return;
      if (use && !HP.filt.pass(b, HP.warna.get(b))) return;
      ['krj', 'rcn'].forEach(function (j) {
        var best = null; L.forEach(function (r) { if (r.w.jenis !== j) return; if (!best || r.k > best.k || (r.k === best.k && r.w.tgl > best.w.tgl)) best = r; });
        if (best) out[j][b.name] = { w: best.w, k: best.k, ha: best.ha, key: keyOf(best.w, best.k) };
      });
    });
    return out;
  }
  // bagian ringkasan: gabung -> 1 bagian, pisah -> 1 per jenis
  function sections(data) {
    if (C.gabung) {
      var it = {}, i; Object.keys(data.rcn).forEach(function (n) { it[n] = data.rcn[n]; it[n].rcn = true; }); Object.keys(data.krj).forEach(function (n) { it[n] = data.krj[n]; it[n].rcn = false; });
      var t = C.krj && C.rcn ? 'Rencana dan hasil kerja' : C.krj ? 'Hasil kerja' : 'Rencana kerja';
      return [{ id: 'gab', title: t, items: it, tenaga: !!C.krj }];
    }
    Object.keys(data.rcn).forEach(function (n) { data.rcn[n].rcn = true; }); Object.keys(data.krj).forEach(function (n) { data.krj[n].rcn = false; });
    var r = []; if (C.rcn) r.push({ id: 'rcn', title: 'Rencana kerja', items: data.rcn, tenaga: false }); if (C.krj) r.push({ id: 'krj', title: 'Hasil kerja', items: data.krj, tenaga: true });
    return r;
  }
  function implNm(v) { var r = v; ['implKim', 'implNon'].forEach(function (k) { (D.lists[k] || []).forEach(function (x) { if (x.no === v && x.nama) r = x.nama; }); }); return r; }
  function stats(sec) {
    var names = Object.keys(sec.items), grp = {}, order = [], works = {}, tv = 0, th = 0, mek = {};
    names.forEach(function (n) { var x = sec.items[n]; if (!(x.key in grp)) { grp[x.key] = 0; order.push(x.key); } grp[x.key] += x.ha; works[x.w.id] = x.w; });
    var ord = C.warna === 'grup' ? ['pre', 'spot', 'post', 'mek'] : STG; order.sort(function (a, b) { return ord.indexOf(a) - ord.indexOf(b); });
    Object.keys(works).forEach(function (id) {
      var w = works[id];
      if (w.jenis === 'krj' && w.cara === 'manual') { if (w.tipe === 'harian') th += +w.tenaga || 0; else tv += +w.tenaga || 0; }
      if (w.cara === 'mekanis') {
        if (w.apl && w.apl.length) w.apl.forEach(function (r, i) { var nm = implNm(r.impl || w.impl || '') || 'Tanpa implemen'; (mek[nm] = mek[nm] || {})[r.unit || (id + ':' + i)] = 1; });
        else { var nm = implNm(w.impl || '') || 'Tanpa implemen'; (mek[nm] = mek[nm] || {})[id] = 1; }
      }
    });
    var ha = 0; order.forEach(function (k) { ha += grp[k]; });
    return { n: names.length, ha: ha, grp: grp, order: order, tv: tv, th: th, mek: Object.keys(mek).sort().map(function (k) { return [k, Object.keys(mek[k]).length]; }) };
  }

  // ---------- gambar ----------
  function sz() { return C.ori === 'l' ? [1754, 1240] : [1240, 1754]; }
  function head(ctx, W, auto, sub, useJ) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, 4000); ctx.fillStyle = '#111827'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var t = ((useJ && C.judul) || auto).toUpperCase(), fs = 44; ctx.font = 'bold ' + fs + 'px sans-serif'; while (ctx.measureText(t).width > W - 80 && fs > 24) { fs -= 2; ctx.font = 'bold ' + fs + 'px sans-serif'; }
    var y = 30 + fs; ctx.fillText(t, 40, y);
    if (C.div) { ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#374151'; y += 40; ctx.fillText(C.div, 40, y); }
    ctx.font = '26px sans-serif'; ctx.fillStyle = '#4B5563'; y += 38; ctx.fillText(sub + (C.pw ? '   ·   Pengawas: ' + C.pw : ''), 40, y);
    ctx.fillStyle = '#111827'; ctx.fillRect(40, y + 16, W - 80, 3); return y + 36;
  }
  function foot(ctx, W, H, n, m) {
    var d = new Date(); ctx.font = '18px sans-serif'; ctx.fillStyle = '#6B7280'; ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left'; ctx.fillText('Dicetak ' + p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear(), 40, H - 16); ctx.textAlign = 'center'; ctx.fillText('Dibuat dengan HZ Plant', W / 2, H - 16);
    ctx.textAlign = 'right'; ctx.fillText('Hal ' + n + ' / ' + m, W - 40, H - 16); ctx.textAlign = 'left';
  }
  function legend(ctx, x, y, keys, hatch, grp) {
    ctx.font = '26px sans-serif'; ctx.textBaseline = 'middle'; var yy = y;
    keys.forEach(function (k) { ctx.fillStyle = colOf(k); ctx.fillRect(x, yy, 64, 40); ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.strokeRect(x, yy, 64, 40); ctx.fillStyle = '#111827'; ctx.fillText(nmOf(k) + (grp ? '   ' + fmt(grp[k]) + ' ha' : ''), x + 80, yy + 21); yy += 54; });
    if (hatch) { ctx.fillStyle = '#fff'; ctx.fillRect(x, yy, 64, 40); ctx.strokeStyle = '#9CA3AF'; ctx.strokeRect(x, yy, 64, 40); ctx.save(); ctx.beginPath(); ctx.rect(x, yy, 64, 40); ctx.clip(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; for (var i = -40; i < 70; i += 10) { ctx.beginPath(); ctx.moveTo(x + i, yy + 40); ctx.lineTo(x + i + 40, yy); ctx.stroke(); } ctx.restore(); ctx.fillStyle = '#111827'; ctx.fillText('Arsir = rencana (A/B/C)', x + 80, yy + 21); }
    ctx.textBaseline = 'alphabetic';
  }
  function cards(ctx, x, y, w, list) {
    var n = list.length, g = 14, cw = (w - g * (n - 1)) / n, i; ctx.textBaseline = 'alphabetic';
    for (i = 0; i < n; i++) { var cx = x + i * (cw + g); ctx.fillStyle = '#F3F4F6'; ctx.fillRect(cx, y, cw, 84); ctx.fillStyle = '#6B7280'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(list[i][0], cx + 14, y + 28); ctx.fillStyle = '#111827'; ctx.font = 'bold 34px sans-serif'; ctx.fillText(list[i][1], cx + 14, y + 68); }
    return y + 98;
  }
  var ALL = 0; function allHa() { if (!ALL) HP.blocks().forEach(function (b) { ALL += +b.ha || 0; }); return ALL; }
  function mapPage(G, sec, sub) {
    var S = sz(), W = S[0], H = S[1], cv = document.createElement('canvas'); cv.width = W; cv.height = H; var ctx = cv.getContext('2d');
    var st = stats(sec), y0 = head(ctx, W, 'Peta ' + sec.title, sub, true);
    var cl = [['Blok', st.n], ['Luas (ha)', fmt(st.ha)], ['% dari luas seluruh blok', (st.ha / (allHa() || 1) * 100).toFixed(1).replace('.', ',') + '%']];
    if (sec.id === 'gab' && C.krj && C.rcn) { var dn = 0, pl = 0; Object.keys(sec.items).forEach(function (k) { var x = sec.items[k]; if (x.rcn) pl += x.ha; else dn += x.ha; }); cl.push(['Selesai / total pekerjaan', fmt(dn) + ' / ' + fmt(dn + pl)]); }
    var top = cards(ctx, 40, y0, W - 80, cl);
    var M = 40, bot = 40, aw = W - 2 * M, ah = H - top - bot, items = G.items.filter(function (it) { return !C.fit || sec.items[it.b.name]; });
    if (!items.length) items = G.items;
    var X0 = 1e12, X1 = -1e12, Y0 = 1e12, Y1 = -1e12; items.forEach(function (it) { if (it.bb[0] < X0) X0 = it.bb[0]; if (it.bb[2] > X1) X1 = it.bb[2]; if (it.bb[1] < Y0) Y0 = it.bb[1]; if (it.bb[3] > Y1) Y1 = it.bb[3]; });
    var s = Math.max((X1 - X0) / aw, (Y1 - Y0) / ah) * 1.04, cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2;
    function px(q) { return [M + aw / 2 + (q[0] - cx) / s, top + ah / 2 - (q[1] - cy) / s]; }
    ctx.save(); ctx.beginPath(); ctx.rect(M, top, aw, ah); ctx.clip(); ctx.lineJoin = 'round';
    function path(it) { ctx.beginPath(); it.P.forEach(function (q, i) { var p = px(q); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); }
    var hit = [], used = {}, hasR = false;
    G.items.forEach(function (it) { var x = sec.items[it.b.name]; path(it); if (!x) { ctx.fillStyle = '#FAFAFA'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#D1D5DB'; ctx.stroke(); } else hit.push([it, x]); });
    hit.forEach(function (h) {
      var it = h[0], x = h[1], c = colOf(x.key); used[x.key] = 1; path(it);
      if (x.rcn) { hasR = true; ctx.fillStyle = HP.warna.rgba(c, 0.3); ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = c; ctx.lineWidth = 2; var bb = it.bb, p0 = px([bb[0], bb[3]]), p1 = px([bb[2], bb[1]]); for (var i = p0[0] - (p1[1] - p0[1]); i < p1[0]; i += 7) { ctx.beginPath(); ctx.moveTo(i, p1[1]); ctx.lineTo(i + (p1[1] - p0[1]), p0[1]); ctx.stroke(); } ctx.restore(); path(it); }
      else { ctx.fillStyle = HP.warna.rgba(c, 0.85); ctx.fill(); }
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#111827'; ctx.stroke();
    });
    if (C.nomor) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111827'; var fs = Math.max(5, +C.fs || 12); ctx.font = 'bold ' + fs + 'px sans-serif';
      hit.forEach(function (h) { var it = h[0], nm = it.b.name, pw = (it.bb[2] - it.bb[0]) / s, ph = (it.bb[3] - it.bb[1]) / s; if (ctx.measureText(nm).width > pw * 1.05 || fs * 1.1 > ph) return; var p = px(it.c); ctx.fillText(nm, p[0], p[1]); });
    }
    ctx.restore(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(M, top, aw, ah);
    // legenda (dengan luas) pojok kanan atas peta
    var keys = (C.warna === 'grup' ? ['pre', 'spot', 'post', 'mek'] : STG).filter(function (k) { return used[k]; }), lh = keys.length * 54 + (hasR ? 54 : 0) + 20, lw = 0;
    ctx.font = '26px sans-serif'; keys.forEach(function (k) { lw = Math.max(lw, ctx.measureText(nmOf(k) + '   ' + fmt(st.grp[k]) + ' ha').width); }); if (hasR) lw = Math.max(lw, ctx.measureText('Arsir = rencana (A/B/C)').width); lw += 110;
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(W - M - lw - 10, top + 10, lw, lh); ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.strokeRect(W - M - lw - 10, top + 10, lw, lh);
    legend(ctx, W - M - lw + 4, top + 20, keys, hasR, st.grp);
    // skala batang (kiri bawah) + panah utara (kiri atas)
    var ms = [100, 200, 500, 1000, 2000, 5000], L = ms[0], i2; for (i2 = 0; i2 < ms.length; i2++) if (ms[i2] / s <= aw * 0.25) L = ms[i2];
    var lp = L / s, bx = M + 24, by = top + ah - 26; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(bx - 10, by - 40, lp + 20, 58); ctx.strokeStyle = '#111827'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(bx, by - 10); ctx.lineTo(bx, by); ctx.lineTo(bx + lp, by); ctx.lineTo(bx + lp, by - 10); ctx.stroke();
    ctx.fillStyle = '#111827'; ctx.font = '20px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(L >= 1000 ? (L / 1000) + ' km' : L + ' m', bx + 4, by - 16);
    var ax = M + 44, ay = top + 90; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(ax - 28, ay - 78, 56, 100); ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.moveTo(ax, ay - 66); ctx.lineTo(ax + 14, ay); ctx.lineTo(ax, ay - 14); ctx.lineTo(ax - 14, ay); ctx.closePath(); ctx.fill(); ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('U', ax, ay + 18); ctx.textAlign = 'left';
    return cv;
  }
  // tabel sederhana: cols = [{w,al}], rows = [[...],...]; baris pertama = header
  function table(ctx, x, y, cols, rows, opt) {
    var rh = 48, cx = x, i, j; opt = opt || {};
    rows.forEach(function (r, ri) {
      cx = x; var hd = ri === 0 && !opt.noHead, tot = opt.totalLast && ri === rows.length - 1;
      cols.forEach(function (c, ci) {
        ctx.fillStyle = hd ? '#E5E7EB' : tot ? '#DBEAFE' : (ri % 2 === 0 ? '#F9FAFB' : '#fff'); ctx.fillRect(cx, y + ri * rh, c.w, rh); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(cx, y + ri * rh, c.w, rh);
        ctx.fillStyle = '#111827'; ctx.font = (hd || tot ? 'bold ' : '') + '26px sans-serif'; ctx.textBaseline = 'middle';
        var t = String(r[ci] == null ? '' : r[ci]); if (hd) { ctx.textAlign = 'center'; ctx.fillText(t, cx + c.w / 2, y + ri * rh + rh / 2 + 1); } else if (c.al === 'r') { ctx.textAlign = 'right'; ctx.fillText(t, cx + c.w - 12, y + ri * rh + rh / 2 + 1); } else if (c.al === 'c') { ctx.textAlign = 'center'; ctx.fillText(t, cx + c.w / 2, y + ri * rh + rh / 2 + 1); } else { ctx.textAlign = 'left'; ctx.fillText(t, cx + 12, y + ri * rh + rh / 2 + 1); }
        cx += c.w;
      });
    });
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; return y + rows.length * rh;
  }
  function sumPage(secs, sts, sub) {
    var S = sz(), W = S[0], H = S[1], cv = document.createElement('canvas'); cv.width = W; cv.height = H; var ctx = cv.getContext('2d');
    var y = head(ctx, W, 'Ringkasan pekerjaan', sub, false) + 14;
    secs.forEach(function (sec, si) {
      var st = sts[si], ov = C.ov[sec.id] || {};
      ctx.font = 'bold 30px sans-serif'; ctx.fillStyle = '#111827'; ctx.fillText(sec.title, 40, y + 10); y += 30;
      legend(ctx, 40, y, st.order, false, null); y += Math.max(1, st.order.length) * 54 + 20;
      var kem = C.kem, rows = [['Aktifitas', 'Luas (Ha)', '% Total', 'Kemampuan/hari (Ha)', 'Pengerjaan (Hari)']];
      st.order.forEach(function (k) { var kv = +kem[k] || 0; rows.push([nmOf(k), fmt(st.grp[k]), (st.grp[k] / (st.ha || 1) * 100).toFixed(1).replace('.', ',') + '%', kv ? fmt(kv) : '', kv ? Math.ceil(st.grp[k] / kv - 1e-9) : '']); });
      rows.push(['Grand Total', fmt(st.ha), '100%', '', '']);
      y = table(ctx, 40, y, [{ w: 280 }, { w: 210, al: 'r' }, { w: 150, al: 'r' }, { w: 270, al: 'r' }, { w: 250, al: 'r' }], rows, { totalLast: true }) + 36;
      var tv = ov.tv != null && ov.tv !== '' ? +ov.tv : st.tv, th = ov.th != null && ov.th !== '' ? +ov.th : st.th, pr = [['Purpose', '', 'Unit', 'Total']], mk = st.mek;
      if (sec.tenaga) { pr.push(['Manual spraying', 'Tenaga vendor', 'Orang', tv]); pr.push(['', 'Tenaga harian', 'Orang', th]); }
      mk.forEach(function (m, i) { pr.push([i ? '' : 'Mekanis', m[0], 'Unit', m[1]]); });
      if (pr.length > 1) {
        var y0 = y, yE = table(ctx, 40, y, [{ w: 300 }, { w: 340 }, { w: 240 }, { w: 280, al: 'r' }], pr);
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        var sp = sec.tenaga ? [[1, 2], [3, pr.length - 1]] : [[1, pr.length - 1]];
        sp.forEach(function (g) { if (g[1] < g[0]) return; var ya = y0 + g[0] * 48, yb = y0 + (g[1] + 1) * 48; ctx.fillStyle = '#fff'; ctx.fillRect(41, ya + 1, 298, yb - ya - 2); ctx.strokeStyle = '#111827'; ctx.lineWidth = 2; ctx.strokeRect(40, ya, 300, yb - ya); ctx.fillStyle = '#111827'; ctx.font = '26px sans-serif'; ctx.fillText(pr[g[0]][0], 190, (ya + yb) / 2); });
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; y = yE + 50;
      } else y += 20;
    });
    return cv;
  }
  // daftar blok per kategori (pengganti no blok di peta), 4 kolom, bersambung antar lembar
  function listPages(sec, st, sub) {
    var S = sz(), W = S[0], H = S[1], cols = W > H ? 6 : 4, cw = (W - 80) / cols, rh = 36, pages = [], ctx, y;
    var byK = {}; Object.keys(sec.items).forEach(function (n) { var x = sec.items[n]; (byK[x.key] = byK[x.key] || []).push([n, x]); });
    function np(cont) { var cv = document.createElement('canvas'); cv.width = W; cv.height = H; ctx = cv.getContext('2d'); y = head(ctx, W, 'Daftar blok - ' + sec.title, sub, false) + 14; pages.push(cv); }
    np();
    st.order.forEach(function (k) {
      var L = byK[k].sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }), i = 0, first = true;
      while (i < L.length) {
        if (y + 60 + rh > H - 60) np();
        ctx.fillStyle = colOf(k); ctx.fillRect(40, y, 40, 30); ctx.strokeStyle = '#9CA3AF'; ctx.lineWidth = 2; ctx.strokeRect(40, y, 40, 30); ctx.fillStyle = '#111827'; ctx.font = 'bold 28px sans-serif'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(nmOf(k) + '  -  ' + fmt(st.grp[k]) + ' ha  -  ' + L.length + ' blok' + (first ? '' : '  (lanjutan)'), 92, y + 26); y += 72; first = false;
        while (i < L.length && y + rh <= H - 60) {
          for (var c = 0; c < cols && i < L.length; c++, i++) {
            var it = L[i], x = it[1], t = it[0] + '  ' + fmt(x.ha) + '  ' + dmy(x.w.tgl).slice(0, 5) + (x.rcn ? ' ' + D.abc(x.w.tgl) : '');
            ctx.fillStyle = (Math.floor((y - 100) / rh) % 2) ? '#F9FAFB' : '#fff'; ctx.fillRect(40 + c * cw, y - 26, cw, rh); ctx.fillStyle = '#111827'; ctx.font = '23px sans-serif'; ctx.fillText(t, 48 + c * cw, y);
          }
          y += rh;
        }
        y += 18;
      }
    });
    return pages;
  }
  function build() {
    var data = compute(), secs = sections(data), G = HP.kolase.util.geo(), sub = 'Pengendalian Gulma  ·  ' + dmy(C.from) + ' s/d ' + dmy(C.to), sts = secs.map(stats), pages = [], tot = 0;
    sts.forEach(function (s) { tot += s.n; }); if (!tot) return { pages: [], n: 0 };
    secs.forEach(function (sec) { pages.push(mapPage(G, sec, sub)); });
    pages.push(sumPage(secs, sts, sub));
    secs.forEach(function (sec, i) { if (sts[i].n) listPages(sec, sts[i], sub).forEach(function (c) { pages.push(c); }); });
    var S = sz(); pages.forEach(function (cv, i) { foot(cv.getContext('2d'), S[0], S[1], i + 1, pages.length); });
    return { pages: pages, n: tot };
  }

  // ---------- kirim ----------
  function fname() { return ('Peta ' + (C.gabung ? 'rencana dan hasil' : (C.krj ? 'hasil' : 'rencana')) + ' ' + C.from + ' sd ' + C.to).replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim(); }
  function send(kind) {
    if (!C.krj && !C.rcn) { HP.toast('Centang Rencana atau Hasil kerja'); return; }
    if (!C.st.some(Boolean)) { HP.toast('Centang minimal 1 tahap'); return; }
    HP.toast('Menyiapkan cetakan…', 1500);
    lsSet('hz.kem', C.kem); saveKop();
    setTimeout(function () {
      var o = build(), all = o.pages; if (!o.n) { HP.toast('Tidak ada pekerjaan pada pilihan ini'); return; }
      var U = HP.kolase.util, base = fname(), S = sz(), p;
      if (kind === 'png') p = Promise.all(all.map(function (cv) { return U.blobOf(cv, 'image/png'); })).then(function (bs) { return bs.map(function (b, n) { return { name: base + (all.length > 1 ? ' ' + (n + 1) : '') + '.png', blob: b, mime: 'image/png' }; }); });
      else p = U.jspdf().then(function (J) {
        var d = new J({ unit: 'pt', format: 'a4', orientation: C.ori === 'l' ? 'landscape' : 'portrait' }), w = d.internal.pageSize.getWidth(), h = d.internal.pageSize.getHeight();
        all.forEach(function (cv, n) { if (n) d.addPage(); d.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h); });
        return [{ name: base + '.pdf', blob: d.output('blob'), mime: 'application/pdf' }];
      });
      p.then(function (fs) { return U.deliver(fs, 'Cetak peta'); }).then(function () { D.logAdd('Cetak peta', base + ' · ' + o.n + ' blok', []); }).catch(function (e) { if (e && /cancel/i.test(String(e.message || e))) return; HP.toast('Gagal mencetak: ' + (e && e.message || e), 3000); });
    }, 50);
  }

  // ---------- dialog ----------
  function saveKop() { lsSet('hz.kop', { judul: C.judul || '', div: C.div || '', pw: C.pw || '', fs: C.fs || 12 }); }
  function kopFields() {
    return '<label>Judul cetakan<input data-t="judul" value="' + esc(C.judul) + '" placeholder="otomatis bila kosong" autocomplete="off"></label><label>Nama divisi / kebun<input data-t="div" value="' + esc(C.div) + '" placeholder="mis. Divisi 2" autocomplete="off"></label>';
  }
  function cb(f, label, on, extra) { return '<label class="ck"><input type="checkbox" data-c="' + f + '"' + (on ? ' checked' : '') + '> <span>' + label + '</span></label>'; }
  function view() {
    var data = compute(), secs = sections(data), sts = secs.map(stats), n = 0, ha = 0; sts.forEach(function (s) { n += s.n; ha += s.ha; });
    var h = '<div class="ph">' + HP.ttl('b', 'Cetak peta', 'CTK', 'Peta › Cetak').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb">';
    h += '<div class="gh">Isi cetakan</div><div class="cks">' + cb('rcn', 'Rencana kerja', C.rcn) + cb('krj', 'Hasil kerja', C.krj) + '</div>';
    h += '<div class="gh">Tahap</div><div class="cks">' + NM.map(function (x, i) { return '<label class="ck"><input type="checkbox" data-st="' + i + '"' + (C.st[i] ? ' checked' : '') + '> <span><i class="kd" style="background:' + D.set.stage[STG[i]] + '"></i>' + x + '</span></label>'; }).join('') + '</div>';
    h += '<div class="gh">Periode</div><div class="g2"><label>Dari<input type="date" data-d="from" value="' + C.from + '"></label><label>Sampai<input type="date" data-d="to" value="' + C.to + '"></label></div>';
    h += '<div class="gh">Tampilan</div><div class="seg"><button data-o="gabung:1" class="' + (C.gabung ? 'on' : '') + '">Gabung</button><button data-o="gabung:0" class="' + (!C.gabung ? 'on' : '') + '">Pisah</button></div>';
    h += '<div class="seg" style="margin-top:8px"><button data-o="warna:tahap" class="' + (C.warna === 'tahap' ? 'on' : '') + '">Warna per tahap</button><button data-o="warna:grup" class="' + (C.warna === 'grup' ? 'on' : '') + '">Per kelompok</button></div>';
    h += '<div class="seg" style="margin-top:8px"><button data-o="ori:p" class="' + (C.ori === 'p' ? 'on' : '') + '">Potret</button><button data-o="ori:l" class="' + (C.ori === 'l' ? 'on' : '') + '">Lanskap</button></div>';
    h += '<div class="cks" style="margin-top:8px">' + (C.warna === 'grup' ? cb('mekSendiri', 'Mekanis sebagai kelompok sendiri', C.mekSendiri) : '') + (HP.filt.active() ? cb('filter', 'Ikut filter peta yang aktif', C.filter) : '') + cb('fit', 'Peta pas ke blok yang tampil', C.fit) + '</div>';
    h += '<div class="gh">Kop dan nomor blok</div>' + kopFields() + '<label>Pengawas penanggung jawab<select data-t="pw"><option value="">(kosong)</option>' + (D.lists.pengawas || []).map(function (v) { return '<option' + (C.pw === v.nama ? ' selected' : '') + '>' + esc(v.nama) + '</option>'; }).join('') + '</select></label>';
    h += '<div class="cks" style="margin-top:8px">' + cb('nomor', 'Tampilkan no blok di peta', C.nomor) + '</div>' + (C.nomor ? '<label>Ukuran angka no blok (px)<input type="number" inputmode="numeric" data-t="fs" min="5" max="30" value="' + esc(C.fs) + '"></label>' : '');
    h += '<div class="muted"><b>' + n + ' blok · ' + fmt(ha) + ' ha</b> pada cetakan</div>';
    secs.forEach(function (sec, si) {
      var st = sts[si], ov = C.ov[sec.id] || {}; h += '<div class="gh">Ringkasan: ' + esc(sec.title) + '</div>';
      if (!st.order.length) { h += '<div class="muted">Tidak ada blok.</div>'; return; }
      h += '<div class="kmp">' + st.order.map(function (k) { return '<label>' + esc(nmOf(k)) + ' · ' + fmt(st.grp[k]) + ' ha<input type="number" inputmode="decimal" data-k="' + k + '" placeholder="Kemampuan ha/hari" value="' + esc(C.kem[k] || '') + '"></label>'; }).join('') + '</div>';
      if (sec.tenaga) h += '<div class="g2"><label>Tenaga vendor (orang)<input type="number" inputmode="numeric" data-tv="' + sec.id + '" placeholder="' + st.tv + '" value="' + esc(ov.tv != null ? ov.tv : '') + '"></label><label>Tenaga harian (orang)<input type="number" inputmode="numeric" data-th="' + sec.id + '" placeholder="' + st.th + '" value="' + esc(ov.th != null ? ov.th : '') + '"></label></div>';
    });
    h += '</div><div class="pf"><div class="g3f"><button class="btn sec" data-close="1">Batal</button><button class="btn sec" data-send="png">PNG</button><button class="btn" data-send="pdf">PDF</button></div></div>';
    return h;
  }
  function render() { var o = root.querySelector('.pb'), sc = o ? o.scrollTop : 0; root.innerHTML = '<div>' + view() + '</div>'; root.querySelector('.pb').scrollTop = sc; }
  function close() { if (root) root.remove(); root = null; }
  function onChange(e) {
    var t = e.target, g = function (n) { return t.getAttribute(n); };
    if (g('data-c')) { C[g('data-c')] = t.checked; render(); return; }
    if (g('data-st') != null) { C.st[+g('data-st')] = t.checked; render(); return; }
    if (g('data-d')) { C[g('data-d')] = t.value || C[g('data-d')]; if (C.to < C.from) C.to = C.from; render(); return; }
    if (g('data-t')) { C[g('data-t')] = g('data-t') === 'fs' ? (+t.value || 12) : t.value; return; }
    if (g('data-k')) { C.kem[g('data-k')] = t.value; return; }
    if (g('data-tv')) { (C.ov[g('data-tv')] = C.ov[g('data-tv')] || {}).tv = t.value; return; }
    if (g('data-th')) { (C.ov[g('data-th')] = C.ov[g('data-th')] || {}).th = t.value; return; }
  }
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t) { if (e.target === root) close(); return; }
    var o = t.getAttribute('data-o'); if (o) { var a = o.split(':'); C[a[0]] = a[0] === 'gabung' ? a[1] === '1' : a[1]; render(); return; }
    if (t.getAttribute('data-send')) { send(t.getAttribute('data-send')); return; }
    if (t.getAttribute('data-close')) close();
  }
  var kroot = null;
  function kopClose() { if (kroot) kroot.remove(); kroot = null; }
  function kopOpen() {
    kopClose(); var KP = lsGet('hz.kop', {}); C = C || {}; var sv = C; C = { judul: KP.judul || '', div: KP.div || '', fs: KP.fs || 12 };
    kroot = document.createElement('div'); kroot.className = 'cfm bpf inp cet'; document.body.appendChild(kroot);
    kroot.innerHTML = '<div><div class="ph">' + HP.ttl('b', 'Kop cetakan', 'KOP', 'Drawer › Kop cetakan').replace('<b ', '<h3 ').replace('</b>', '</h3>') + '</div><div class="pb">' + kopFields() + '<label>Ukuran angka no blok (px)<input type="number" inputmode="numeric" data-t="fs" min="5" max="30" value="' + esc(C.fs) + '"></label><div class="muted">Tampil di bagian atas setiap cetakan peta. Bisa diubah sementara di dialog Cetak.</div></div><div class="pf"><div class="g2"><button class="btn sec" data-kc="1">Batal</button><button class="btn" data-ks="1">Simpan</button></div></div></div>';
    kroot.addEventListener('change', function (e) { var t = e.target, k = t.getAttribute('data-t'); if (k) C[k] = k === 'fs' ? (+t.value || 12) : t.value; });
    kroot.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button'); if (!b) { if (e.target === kroot) { C = sv; kopClose(); } return; } if (b.getAttribute('data-kc')) { C = sv; kopClose(); } if (b.getAttribute('data-ks')) { var a = document.activeElement; if (a && a.blur) a.blur(); saveKop(); C = sv; kopClose(); HP.toast('Kop cetakan disimpan'); } });
  }
  HP.cetak = {
    kop: kopOpen,
    open: function () {
      if (root) close(); var KP = lsGet('hz.kop', {}), n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), 1), z = new Date(n.getFullYear(), n.getMonth() + 1, 0);
      C = { rcn: true, krj: true, st: [true, true, true, true, true], from: ymd(a), to: ymd(z), gabung: true, warna: 'tahap', mekSendiri: true, filter: true, fit: false, ori: 'p', nomor: false, judul: KP.judul || '', div: KP.div || '', pw: KP.pw || '', fs: KP.fs || 12, kem: lsGet('hz.kem', {}), ov: {} };
      root = document.createElement('div'); root.className = 'cfm bpf inp cet'; document.body.appendChild(root);
      root.addEventListener('click', onClick); root.addEventListener('change', onChange); render();
    },
    isOpen: function () { return !!root || !!kroot; }, close: function () { if (kroot) { kopClose(); return; } close(); }, build: function (c) { C = c; return build(); }
  };
})();
