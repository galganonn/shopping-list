/* סנכרון בזמן אמת בין מכשירים: Firebase Realtime Database דרך REST ו-EventSource, בלי ספרייה.
   מבנה בשרת:  /households/<קוד סודי>/items/<מזהה מוצר> = {name, note, cat, state, qty, o}
   כל מוצר נכתב בנפרד, אז שני אנשים ששינו מוצרים שונים באותו זמן לא דורסים אחד את השני. */
window.Basket = window.Basket || {};

Basket.Sync = (function () {
  var KEY = 'basket.sync';
  var Store = Basket.Store;
  var cfg = Basket.CONFIG || {};
  var base = String(cfg.databaseURL || lsGet('basket.dbOverride') || '').replace(/\/+$/, '');
  var code = lsGet(KEY) || '';
  var remote = {};      /* מראה של מה שיש בשרת (כולל מה שכבר שלחנו) */
  var pending = {};     /* שינויים שעוד לא אושרו בשרת: מזהה -> מוצר או null למחיקה */
  var es = null, state = 'local', listeners = [], timer = null, retry = null, flushing = false;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  function stable(o) {
    if (o == null || typeof o !== 'object') return JSON.stringify(o);
    return '{' + Object.keys(o).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(o[k]); }).join(',') + '}';
  }
  function copy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function url(path) { return base + '/households/' + encodeURIComponent(code) + path + '.json'; }

  function setState(s) {
    if (s === state) return;
    state = s;
    listeners.forEach(function (fn) { fn(state); });
  }

  /* ---------- מקומי -> שרת ---------- */
  function diffLocal() {
    var local = {}, changed = false;
    Store.items().forEach(function (it) { local[it.id] = it; });
    Object.keys(local).forEach(function (id) {
      if (!remote[id] || stable(remote[id]) !== stable(local[id])) {
        remote[id] = copy(local[id]); pending[id] = copy(local[id]); changed = true;
      }
    });
    Object.keys(remote).forEach(function (id) {
      if (!local[id]) { delete remote[id]; pending[id] = null; changed = true; }
    });
    return changed;
  }
  function onLocal() {
    if (!code || !base) return;
    if (diffLocal()) { clearTimeout(timer); timer = setTimeout(flush, 250); }
  }

  function flush() {
    if (!code || !base || flushing) return;
    var sent = pending, ids = Object.keys(sent);
    if (!ids.length) return;
    pending = {}; flushing = true;
    fetch(url('/items'), { method: 'PATCH', body: JSON.stringify(sent) })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); })
      .then(function () {
        flushing = false;
        if (state === 'offline') setState('online');
        if (Object.keys(pending).length) flush();
      })
      .catch(function () {
        flushing = false;
        /* מחזירים את מה שלא נשלח, בלי לדרוס שינוי חדש יותר */
        ids.forEach(function (id) { if (!(id in pending)) pending[id] = sent[id]; });
        setState('offline');
        clearTimeout(retry); retry = setTimeout(flush, 4000);
      });
  }

  /* ---------- שרת -> מקומי ---------- */
  function applyRemote() {
    var merged = copy(remote) || {};
    Object.keys(pending).forEach(function (id) {
      if (pending[id] == null) delete merged[id]; else merged[id] = pending[id];
    });
    var arr = Object.keys(merged).map(function (id) { var it = merged[id]; it.id = id; return it; })
      .sort(function (a, b) { return (a.o || 0) - (b.o || 0); });
    var cur = Store.sorted();
    if (stable(arr) === stable(cur)) return;
    Store.replaceAll(arr);
  }
  function setAt(path, data) {
    var parts = String(path).split('/').filter(Boolean);
    if (!parts.length) { remote = copy(data) || {}; return; }
    var id = parts[0];
    if (parts.length === 1) {
      if (data == null) delete remote[id]; else remote[id] = copy(data);
    } else {
      remote[id] = remote[id] || {};
      if (data == null) delete remote[id][parts[1]]; else remote[id][parts[1]] = data;
    }
  }
  function onPut(e) {
    var m; try { m = JSON.parse(e.data); } catch (err) { return; }
    setAt(m.path, m.data);
    setState('online');
    applyRemote();
  }
  function onPatch(e) {
    var m; try { m = JSON.parse(e.data); } catch (err) { return; }
    Object.keys(m.data || {}).forEach(function (k) {
      setAt((m.path === '/' ? '' : m.path) + '/' + k, m.data[k]);
    });
    applyRemote();
  }

  function start() {
    stop();
    if (!code || !base) return;
    setState('connecting');
    es = new EventSource(url('/items'));
    es.onopen = function () { setState('online'); };
    es.addEventListener('put', onPut);
    es.addEventListener('patch', onPatch);
    es.addEventListener('cancel', function () { setState('offline'); });
    es.addEventListener('auth_revoked', function () { setState('offline'); });
    es.onerror = function () { setState('offline'); };
  }
  function stop() {
    if (es) { es.close(); es = null; }
    clearTimeout(timer); clearTimeout(retry);
  }

  function newCode() {
    var a = new Uint8Array(16), s = '', abc = 'abcdefghijklmnopqrstuvwxyz234567', i;
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (i = 0; i < a.length; i++) s += abc[a[i] % 32];
    return s + Date.now().toString(36).slice(-4);
  }
  function cleanCode(text) {
    var t = String(text || '').trim(), m = t.match(/[#&?]h=([A-Za-z0-9_-]+)/);
    return (m ? m[1] : t).replace(/\s+/g, '').toLowerCase();
  }

  /* ---------- API ---------- */
  Store.subscribe(onLocal);
  window.addEventListener('online', function () { if (code) { flush(); start(); } });

  return {
    available: function () { return !!base; },
    code: function () { return code; },
    state: function () { return code ? state : 'local'; },
    onState: function (fn) { listeners.push(fn); },
    link: function () { return location.origin + location.pathname + '#h=' + code; },
    cleanCode: cleanCode,

    /* רשימה משותפת חדשה: מעלים את מה שיש במכשיר הזה */
    create: function () {
      code = newCode(); lsSet(KEY, code);
      remote = {}; pending = {};
      diffLocal(); flush(); start();
      return code;
    },
    /* הצטרפות: מחליפים את הרשימה שבמכשיר בזו שבשרת. לא נוצרת רשימה חדשה בטעות על קוד שגוי */
    join: function (raw) {
      var c = cleanCode(raw);
      if (!c) return Promise.reject(new Error('empty'));
      var prev = code; code = c;
      return fetch(url('/items')).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (data) {
        if (!data) throw new Error('missing');
        lsSet(KEY, c);
        remote = copy(data); pending = {};
        applyRemote(); start();
      }).catch(function (err) { code = prev; throw err; });
    },
    leave: function () {
      stop(); code = ''; lsSet(KEY, null); remote = {}; pending = {}; setState('local');
    },
    start: start
  };
})();
