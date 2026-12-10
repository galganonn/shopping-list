/* שכבת נתונים: מקור האמת המקומי (localStorage).
   הסנכרון (js/sync.js) מתחבר אליה דרך subscribe / replaceAll / onRemote. */
window.Basket = window.Basket || {};

Basket.Store = (function () {
  var KEY = 'basket.v2';
  var items = load();
  var subs = [];        /* שינוי מקומי */
  var remoteSubs = [];  /* שינוי שהגיע מהשרת */

  function uid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  /* פריט בקטלוג ההתחלתי: "שם" או ["שם", "הערה"]. o = סדר הצגה */
  function seed() {
    var out = [], n = 0;
    Basket.CATS.forEach(function (c) {
      (Basket.SEED[c.id] || []).forEach(function (entry) {
        var name = Array.isArray(entry) ? entry[0] : entry;
        var note = Array.isArray(entry) ? entry[1] : '';
        n++;
        /* מזהה קבוע: שני מכשירים שנפתחו לראשונה רואים את אותו קטלוג */
        out.push({ id: 's' + n, name: name, note: note, cat: c.id, state: 'have', qty: 1, o: n });
      });
    });
    return out;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) return parsed.items;
      }
    } catch (e) { /* ignore */ }
    return seed();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ v: 2, items: items })); } catch (e) { /* ignore */ }
  }
  function persist() {
    save();
    subs.forEach(function (fn) { fn(items); });
  }

  return {
    items: function () { return items; },
    sorted: function () { return items.slice().sort(function (a, b) { return (a.o || 0) - (b.o || 0); }); },
    find: function (id) { return items.filter(function (i) { return i.id === id; })[0]; },
    subscribe: function (fn) { subs.push(fn); },
    onRemote: function (fn) { remoteSubs.push(fn); },
    update: function (id, patch) {
      var it = this.find(id);
      if (!it) return;
      Object.keys(patch).forEach(function (k) { it[k] = patch[k]; });
      persist();
    },
    add: function (data) {
      var it = { id: uid(), name: data.name, note: data.note || '', cat: data.cat || 'misc', state: data.state || 'need', qty: data.qty || 1, o: Date.now() };
      items.push(it);
      persist();
      return it;
    },
    remove: function (id) {
      items = items.filter(function (i) { return i.id !== id; });
      persist();
    },
    snapshot: function () { return JSON.parse(JSON.stringify(items)); },
    restore: function (snap) { items = snap; persist(); },
    batch: function (fn) { fn(items); persist(); },
    /* החלפה מהשרת: נשמר מקומית ומעדכן את המסך, אבל לא נשלח חזרה */
    replaceAll: function (arr) {
      items = arr;
      save();
      remoteSubs.forEach(function (fn) { fn(items); });
    }
  };
})();
