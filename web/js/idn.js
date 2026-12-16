/* HZ Plant - identitas pengguna (nama lengkap + NIP wajib), kunci digital per ponsel (ECDSA P-256), segel catatan pekerjaan
   (dibuat oleh / diperbarui oleh + tanda tangan), kontak terenkripsi, dan kemasan berkas .hanz (gzip + AES-256-GCM). */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {}, D = HP.D;
  var SUB = window.crypto && window.crypto.subtle, ME = null, PRIV = null, CON = null, blocking = false, dlg = null;
  var SECRET = 'HZPLANT|HANZ|v1|Yh2-9fKq7Lx4-Vn3pZ8';
  var EC = { name: 'ECDSA', namedCurve: 'P-256' }, SG = { name: 'ECDSA', hash: 'SHA-256' };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function enc(s) { return new TextEncoder().encode(s); }
  function dec(b) { return new TextDecoder().decode(b); }
  function b64(u8) { var s = '', i; for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
  function unb64(t) { var s = atob(t), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function canon(o) {
    if (o === null || typeof o !== 'object') return JSON.stringify(o);
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    return '{' + Object.keys(o).filter(function (k) { return o[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(o[k]); }).join(',') + '}';
  }
  function hash(s) {
    var h1 = 0x811c9dc5, h2 = 0x1b873593, i, c;
    for (i = 0; i < s.length; i++) { c = s.charCodeAt(i); h1 ^= c; h1 = Math.imul(h1, 16777619); h2 = Math.imul(h2 ^ c, 2246822519); }
    return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36);
  }
  function core(w) { var o = {}; Object.keys(w).forEach(function (k) { if (['h', 'by', 'up', 'sig', 'at'].indexOf(k) < 0 && w[k] !== undefined) o[k] = w[k]; }); return o; }

  // ---------- kemasan berkas ----------
  var AESK = null;
  function aesKey() { if (!AESK) AESK = SUB.digest('SHA-256', enc(SECRET)).then(function (d) { return SUB.importKey('raw', d, 'AES-GCM', false, ['encrypt', 'decrypt']); }); return AESK; }
  function gz(u8, comp) {
    if (typeof CompressionStream === 'undefined' || typeof DecompressionStream === 'undefined') return Promise.resolve(null);
    var cs = new (comp ? CompressionStream : DecompressionStream)('gzip'), w = cs.writable.getWriter(); w.write(u8); w.close();
    return new Response(cs.readable).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function pack(str) {
    if (!SUB) return Promise.reject(new Error('Enkripsi tidak tersedia di perangkat ini'));
    return gz(enc(str), true).then(function (z) {
      var body = z || enc(str), iv = crypto.getRandomValues(new Uint8Array(12));
      return aesKey().then(function (k) { return SUB.encrypt({ name: 'AES-GCM', iv: iv }, k, body); }).then(function (ct) {
        var out = new Uint8Array(17 + ct.byteLength); out.set(enc('HNZ1'), 0); out[4] = z ? 1 : 0; out.set(iv, 5); out.set(new Uint8Array(ct), 17); return out;
      });
    });
  }
  function unpack(u8) {
    if (!SUB || !u8 || u8.length < 40 || dec(u8.subarray(0, 4)) !== 'HNZ1') return Promise.reject(new Error('Bukan berkas HZ Plant'));
    var flag = u8[4], iv = u8.subarray(5, 17), ct = u8.subarray(17);
    return aesKey().then(function (k) { return SUB.decrypt({ name: 'AES-GCM', iv: iv }, k, ct); }).then(function (pt) {
      var b = new Uint8Array(pt); return flag ? gz(b, false).then(function (r) { if (!r) throw new Error('Kompresi tidak didukung'); return dec(r); }) : dec(b);
    }, function () { throw new Error('Berkas rusak atau bukan dari HZ Plant'); });
  }

  // ---------- kunci + tanda tangan ----------
  function fp(pub) { return SUB.digest('SHA-256', enc(pub.x + '.' + pub.y)).then(function (d) { var h = [].slice.call(new Uint8Array(d).subarray(0, 6)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').toUpperCase(); return h.slice(0, 4) + '-' + h.slice(4, 8) + '-' + h.slice(8, 12); }); }
  function genKey() {
    return SUB.generateKey(EC, true, ['sign', 'verify']).then(function (kp) { return Promise.all([SUB.exportKey('jwk', kp.privateKey), SUB.exportKey('jwk', kp.publicKey)]); }).then(function (r) { return fp(r[1]).then(function (id) { return { priv: r[0], pub: r[1], id: id }; }); });
  }
  function privKey() { if (!PRIV) PRIV = SUB.importKey('jwk', ME.priv, EC, false, ['sign']); return PRIV; }
  function sign(str) { if (!SUB || !ME || !ME.priv) return Promise.resolve(''); return privKey().then(function (k) { return SUB.sign(SG, k, enc(str)); }).then(function (s) { return b64(new Uint8Array(s)); }); }
  function verify(pub, str, sig) {
    if (!SUB || !pub || !sig) return Promise.resolve(false);
    return SUB.importKey('jwk', pub, EC, false, ['verify']).then(function (k) { return SUB.verify(SG, k, unb64(sig), enc(str)); }).catch(function () { return false; });
  }

  // ---------- kontak (terenkripsi): NIP -> nama + daftar ID ponsel yang pernah dikenal ----------
  function contacts() {
    if (CON) return Promise.resolve(CON);
    return HP.kv.get('kontak').then(function (v) { if (!v) { CON = {}; return CON; } return unpack(unb64(v)).then(function (s) { CON = JSON.parse(s); return CON; }, function () { CON = {}; return CON; }); });
  }
  function saveContacts() { return pack(JSON.stringify(CON || {})).then(function (u) { return HP.kv.put('kontak', b64(u)); }); }
  function trust(f) {   // f = {n, p, i}
    return contacts().then(function (c) {
      if (ME && f.i === ME.id) return { st: 'me', prev: [] };
      var k = c[f.p], other = null;
      Object.keys(c).forEach(function (p) { if (p !== f.p && (c[p].ids || []).some(function (x) { return x.i === f.i; })) other = p; });
      if (other) return { st: 'diff', prev: [], note: 'ID ini sudah dipakai NIP ' + other };
      if (!k) return { st: 'new', prev: [] };
      if (k.ids.some(function (x) { return x.i === f.i; })) return { st: 'ok', prev: k.ids.map(function (x) { return x.i; }) };
      return { st: 'diff', prev: k.ids.map(function (x) { return x.i; }) };
    });
  }
  function accept(f) {
    return contacts().then(function (c) {
      var k = c[f.p] = c[f.p] || { n: f.n, ids: [] }; k.n = f.n;
      if (!k.ids.some(function (x) { return x.i === f.i; })) k.ids.push({ i: f.i, t: Date.now() });
      return saveContacts();
    });
  }

  // ---------- segel catatan ----------
  function stamp() { return { n: ME.nama, p: ME.nip, i: ME.id, t: Date.now() }; }
  function sealList(list) {
    if (!ME || !ME.priv || !SUB) return Promise.resolve();
    var p = Promise.resolve();
    list.forEach(function (w) {
      var c = canon(core(w)), h = hash(c);
      if (w.h === h) return;
      p = p.then(function () {
        if (!w.h && !w.by) w.by = stamp(); else w.up = stamp();
        var s = c + '|' + canon(w.by || null) + '|' + canon(w.up || null);
        return sign(s).then(function (g) { w.sig = g; w.h = h; });
      });
    });
    return p;
  }
  function verifyEntry(w, keys) {
    if (!w.sig) return Promise.resolve('none');
    var c = canon(core(w)), sgn = w.up || w.by; if (!sgn || hash(c) !== w.h) return Promise.resolve('bad');
    return verify(keys[sgn.i], c + '|' + canon(w.by || null) + '|' + canon(w.up || null), w.sig).then(function (ok) { return ok ? 'ok' : 'bad'; });
  }
  function short(s) { return s ? s.n + ' · NIP ' + s.p + ' · ID ' + s.i : ''; }
  function byText(w) {
    if (!w || (!w.by && !w.up)) return '';
    var d = function (t) { var x = new Date(t); return ('0' + x.getDate()).slice(-2) + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + String(x.getFullYear()).slice(2); };
    return (w.by ? 'Dibuat oleh ' + w.by.n + ' (NIP ' + w.by.p + ') ' + d(w.by.t) : '') + (w.up ? (w.by ? ' · ' : '') + 'Diperbarui oleh ' + w.up.n + ' (NIP ' + w.up.p + ') ' + d(w.up.t) : '');
  }

  // ---------- profil wajib ----------
  function profileDlg(ed, done) {
    if (dlg) dlg.remove(); dlg = document.createElement('div'); dlg.className = 'cfm bpf inp cet'; dlg.setAttribute('data-bk', 'id'); dlg.style.zIndex = 4000; document.body.appendChild(dlg);
    dlg.innerHTML = '<div><div class="ph"><h3>' + (ed ? 'Ubah identitas' : 'Identitas pengguna') + '</h3></div><div class="pb"><div class="muted">' + (ed ? 'Perubahan nama atau NIP membuat catatan berikutnya bertanda identitas baru. Penerima data bisa melihat ID ponsel Anda berbeda dari sebelumnya.' : 'Nama lengkap dan NIP wajib diisi. Data ini tercatat pada setiap pekerjaan yang Anda buat dan kirim, bersama ID ponsel ini, agar setiap data bisa dipertanggungjawabkan.') + '</div>' +
      '<label>Nama lengkap<input id="idN" autocomplete="off" value="' + esc(ed && ME ? ME.nama : '') + '" placeholder="mis. Budi Santoso"></label><label>NIP<input id="idP" autocomplete="off" autocapitalize="characters" value="' + esc(ed && ME ? ME.nip : '') + '" placeholder="mis. 333"></label>' +
      (ME && ME.id ? '<div class="muted">ID ponsel: <b>' + esc(ME.id) + '</b></div>' : '') + '</div><div class="pf"><div class="g2">' + (ed ? '<button class="btn sec" data-c="1">Batal</button>' : '<span></span>') + '<button class="btn" data-s="1">Simpan</button></div></div></div>';
    dlg.onclick = function (e) {
      var b = e.target.closest && e.target.closest('button'); if (!b) return;
      if (b.getAttribute('data-c')) { dlg.remove(); dlg = null; return; }
      var n = dlg.querySelector('#idN').value.replace(/\s+/g, ' ').trim(), p = dlg.querySelector('#idP').value.replace(/\s+/g, '').trim();
      if (n.length < 3 || !/[A-Za-z]/.test(n)) { HP.toast('Isi nama lengkap', 2200); return; }
      if (p.length < 2) { HP.toast('Isi NIP', 2200); return; }
      if (ed && ME && (n !== ME.nama || p !== ME.nip) && !confirm('Ubah identitas menjadi ' + n + ' / NIP ' + p + '?')) return;
      b.disabled = true; setProfile(n, p).then(function () { dlg.remove(); dlg = null; if (done) done(); }, function (er) { b.disabled = false; HP.toast('Gagal: ' + (er && er.message || er), 3000); });
    };
  }
  function setProfile(n, p) {
    var prom = ME && ME.priv ? Promise.resolve({ priv: ME.priv, pub: ME.pub, id: ME.id }) : (SUB ? genKey() : Promise.resolve({ priv: null, pub: null, id: 'TANPA-KUNCI' }));
    return prom.then(function (k) { ME = { nama: n, nip: p, id: k.id, pub: k.pub, priv: k.priv, t: (ME && ME.t) || Date.now() }; PRIV = null; return HP.kv.put('me', ME); }).then(function () { return remember(); });
  }
  function remember() { return HP.kv.get('keys').then(function (k) { k = k || {}; if (ME.pub) k[ME.id] = ME.pub; return HP.kv.put('keys', k); }); }
  function init() {
    return Promise.all([HP.kv.get('me'), HP.kv.get('idv')]).then(function (r) {
      ME = r[0] && r[0].nama && r[0].nip ? r[0] : null;
      var p = Promise.resolve();
      if (!r[1]) {   // pertama kali: catatan lama ditandai "tanpa penanda" (tidak dimigrasi)
        D.works.forEach(function (w) { if (!w.h && !w.by) w.h = hash(canon(core(w))); });
        p = HP.kv.put('works', D.works).then(function () { return HP.kv.put('idv', 1); });
      }
      return p.then(function () {
        if (ME) return remember();
        blocking = true;
        return new Promise(function (res) { profileDlg(false, function () { blocking = false; res(); }); });
      });
    });
  }
  var baseSave = D.saveWorks;
  D.saveWorks = function () { return sealList(D.works).then(function () { return baseSave(); }, function () { return baseSave(); }); };

  HP.id = {
    init: init, me: function () { return ME; }, hasKey: function () { return !!(ME && ME.priv && SUB); }, blocking: function () { return blocking; }, edit: function () { profileDlg(true); },
    sign: sign, verify: verify, pack: pack, unpack: unpack, trust: trust, accept: accept, contacts: contacts, fp: fp, seal: sealList, verifyEntry: verifyEntry,
    canon: canon, hash: hash, core: core, b64: b64, unb64: unb64, enc: enc, dec: dec, short: short, byText: byText,
    setMe: function (m) { ME = m; PRIV = null; return HP.kv.put('me', ME).then(remember); }
  };
})();
