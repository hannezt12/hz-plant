/* HZ Plant - data: daftar pilihan (drawer), pengaturan tampilan peta, catatan pekerjaan (rencana dan dikerjakan) */
(function () {
  'use strict';
  var HP = window.HP = window.HP || {};
  var MON = ['#1F2937', '#7F1D1D', '#14532D', '#581C87', '#134E4A', '#831843', '#365314', '#7C2D12', '#312E81', '#164E63', '#4A2C0F', '#0F1F4B'];
  function defLists() { return { pengawas: [], vendor: [], driver: [], unitApl: [], unitTgk: [], implKim: [], implNon: [], herb: [], sebab: ['Hujan setelah semprot', 'Dosis kurang', 'Semprotan tidak merata', 'Gulma tahan', 'Air kurang bersih', 'Lainnya'] }; }
  function defSet() { return { border: 4, stage: { pre: '#7B3FE4', spot: '#E0342B', p1: '#1668E3', p2: '#12924A', p3: '#F28C00' }, month: MON.slice() }; }
  var D = HP.D = { lists: defLists(), set: defSet(), works: [] };
  D.defSet = defSet;

  D.load = function () {
    return Promise.all([HP.kv.get('lists'), HP.kv.get('set'), HP.kv.get('works')]).then(function (r) {
      var l = r[0] || {}, k, def = defLists();
      for (k in def) D.lists[k] = Array.isArray(l[k]) ? l[k] : def[k];
      var s = r[1] || {}, ds = defSet();
      D.set = { border: s.border || ds.border, stage: Object.assign({}, ds.stage, s.stage || {}), month: (s.month && s.month.length === 12) ? s.month : ds.month };
      D.works = Array.isArray(r[2]) ? r[2] : [];
    });
  };
  D.saveLists = function () { return HP.kv.put('lists', D.lists); };
  D.saveSet = function () { return HP.kv.put('set', D.set); };
  D.saveWorks = function () { return HP.kv.put('works', D.works); };
  D.addWork = function (w) { w.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); w.at = Date.now(); D.works.push(w); return D.saveWorks(); };
  D.delWork = function (id) { D.works = D.works.filter(function (w) { return w.id !== id; }); return D.saveWorks(); };
  D.worksOf = function (name) {
    var r = [];
    D.works.forEach(function (w) { (w.blok || []).forEach(function (b) { if (b.name === name) r.push({ w: w, b: b }); }); });
    r.sort(function (a, b) { return a.w.tgl < b.w.tgl ? 1 : a.w.tgl > b.w.tgl ? -1 : b.w.at - a.w.at; });
    return r;
  };
  D.KAT = [['pre', 'Pre'], ['spot', 'Spot'], ['p1', 'Post 1'], ['p2', 'Post 2'], ['p3', 'Post 3']];
  D.katName = function (k) { for (var i = 0; i < D.KAT.length; i++) if (D.KAT[i][0] === k) return D.KAT[i][1]; return k; };
  D.abc = function (tgl) { var d = +String(tgl).slice(8, 10); return d <= 10 ? 'A' : d <= 20 ? 'B' : 'C'; };
  D.dmy = function (tgl) { var a = String(tgl).split('-'); return a[2] + '/' + a[1] + '/' + a[0].slice(2); };
  D.fmt = function (n, d) { return Number(n).toFixed(d == null ? 2 : d).replace('.', ','); };
})();
