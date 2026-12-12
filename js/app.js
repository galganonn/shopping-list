(function () {
  'use strict';
  var B = window.Basket, Store = B.Store, CATS = B.CATS;

  /* ---------- עזרים ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[֑-ׇ]/g, '')
      .replace(/[׳'’"״.,!?()\/]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function catName(id) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].name;
    return 'שונות';
  }
  function svg(inner, cls) {
    return '<svg class="ico ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>';
  }
  var P = {
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    edit: '<path d="M21.2 5.9 18.1 2.8a1.8 1.8 0 0 0-2.5 0L3.5 14.9 2 22l7.1-1.5L21.2 8.4a1.8 1.8 0 0 0 0-2.5z"/><path d="m14.5 5.9 3.6 3.6"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    minus: '<path d="M5 12h14"/>',
    basket: '<path d="M3 11h18l-2 9a2 2 0 0 1-2 1.5H7a2 2 0 0 1-2-1.5z"/><path d="M8 11l3-7M16 11l-3-7"/>'
  };
  function tile(id) {
    return '<span class="tile" data-t="' + (B.TONES[id] || 'g') + '">' + svg(B.ICONS[id] || B.ICONS.misc) + '</span>';
  }
  var IMG = B.IMG || {};
  function unitOf(it) { return it.unit || B.UNIT_NAME[it.name] || B.UNIT_CAT[it.cat] || "יח'"; }
  function priceOf(it) {
    if (it.price !== undefined && it.price !== null && it.price !== '') return Number(it.price);
    var d = B.PRICE[it.name]; return d === undefined ? null : d;
  }
  function lineOf(it) { var p = priceOf(it); return p === null || isNaN(p) ? null : p * it.qty; }
  function fmtMoney(n) { return '₪' + (Math.round(n * 10) / 10).toLocaleString('he-IL', { maximumFractionDigits: 1 }); }
  function stepOf(unit) { return unit === 'ק"ג' ? 0.5 : 1; }
  function fmtQty(n) { var w = Math.floor(n); return n - w ? (w ? w + '½' : '½') : String(w); }
  function pic(it) {
    var u = (B.VIMG && B.VIMG[it.name]) || IMG[it.name];
    return '<span class="pic">' + svg(B.ICONS[it.cat] || B.ICONS.misc) +
      (u ? '<img src="' + u + '" alt="" loading="lazy" decoding="async">' : '') + '</span>';
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  var ui = {
    mode: lsGet('basket.mode') === 'catalog' ? 'catalog' : 'list',
    q: '',
    open: {},
    cat: lsGet('basket.cat') || null,
    enter: true,
    cartPrev: null
  };

  /* ---------- חיפוש ---------- */
  function matches(it, q) {
    var n = norm(it.name + ' ' + (it.note || '')), words = q.split(' ');
    for (var i = 0; i < words.length; i++) if (n.indexOf(words[i]) === -1) return false;
    return true;
  }
  function searchResults(q) {
    var nq = norm(q);
    var res = Store.items().filter(function (it) { return matches(it, nq); });
    res.sort(function (a, b) {
      var as = norm(a.name).indexOf(nq) === 0 ? 0 : 1, bs = norm(b.name).indexOf(nq) === 0 ? 0 : 1;
      return (as - bs) || byName(a, b);
    });
    return res;
  }

  /* ---------- שורות ---------- */
  function stepper(it) {
    var unit = unitOf(it);
    return '<div class="qstep" role="group" aria-label="כמות של ' + esc(it.name) + '">' +
      '<button type="button" data-act="qty-dec" data-id="' + it.id + '" aria-label="פחות">' + svg(P.minus) + '</button>' +
      '<output aria-live="polite"><bdi>' + fmtQty(it.qty) + ' ' + esc(unit) + '</bdi></output>' +
      '<button type="button" data-act="qty-inc" data-id="' + it.id + '" aria-label="יותר">' + svg(P.plus) + '</button>' +
    '</div>';
  }
  /* o: { act, checked, mark, cls, tag, chip, stepper } */
  function row(it, o) {
    var note = it.note ? '<span class="note">' + esc(it.note) + '</span>' : '';
    var unit = unitOf(it), showQty = o.chip && (it.qty !== 1 || unit !== "יח'");
    return '<li class="row ' + (o.cls || '') + '">' +
      '<button type="button" class="row-main" role="checkbox" aria-checked="' + o.checked + '" data-act="' + o.act + '" data-id="' + it.id + '">' +
        pic(it) +
        '<span class="txt"><span class="name">' + esc(it.name) + '</span>' + note +
          (o.tag ? '<span class="tag">' + esc(o.tag) + '</span>' : '') + '</span>' +
        (showQty ? '<span class="qty"><bdi>' + fmtQty(it.qty) + ' ' + esc(unit) + '</bdi></span>' : '') +
        (o.chip && lineOf(it) !== null ? '<span class="price"><bdi>' + fmtMoney(lineOf(it)) + '</bdi></span>' : '') +
        '<span class="mark">' + o.mark + '</span>' +
      '</button>' +
      (o.stepper ? stepper(it) : '') +
      '<button type="button" class="row-more" data-act="edit" data-id="' + it.id + '" aria-label="עריכת ' + esc(it.name) + '">' + svg(P.edit) + '</button>' +
    '</li>';
  }
  function rowCatalog(it, tag) {
    var need = it.state !== 'have';
    return row(it, { act: 'toggle', checked: need, cls: need ? 'is-need' : '', mark: need ? svg(P.cart) : '', stepper: need, tag: tag });
  }
  function rowList(it) {
    var inCart = it.state === 'cart';
    return row(it, { act: 'cart', checked: inCart, cls: inCart ? 'is-cart' : '', mark: inCart ? svg(P.check) : '', chip: true });
  }


  /* ---------- "כנראה נגמר": הצעות לפי קצב הקנייה ---------- */
  function dayNum(t) { return Math.floor((t || Date.now()) / 864e5); }
  function suggestions() {
    var today = dayNum(), dis = {};
    try { dis = JSON.parse(lsGet('basket.dis') || '{}'); } catch (e) { dis = {}; }
    return Store.items().map(function (i) {
      if (i.state !== 'have' || !i.buys) return null;
      var d = String(i.buys).split(',').map(Number).filter(Boolean);
      if (d.length < 2) return null;
      var sum = 0, k;
      for (k = 1; k < d.length; k++) sum += d[k] - d[k - 1];
      var avg = Math.max(2, sum / (d.length - 1)), last = d[d.length - 1], ratio = (today - last) / avg;
      return ratio >= 0.85 && dis[i.id] !== last ? { it: i, ratio: ratio, last: last } : null;
    }).filter(Boolean).sort(function (a, b) { return b.ratio - a.ratio; }).slice(0, 5);
  }
  function suggestCard() {
    var sg = suggestions();
    if (!sg.length) return '';
    return '<section class="suggest" aria-label="הצעות"><h2 class="sg-title">' + svg('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/>') + 'כנראה נגמר</h2>' +
      '<div class="sg-list">' + sg.map(function (x) {
        return '<span class="sg"><button type="button" class="sg-add" data-act="sg-add" data-id="' + x.it.id + '">' + svg(P.plus) + esc(x.it.name) + '</button>' +
          '<button type="button" class="sg-x" data-act="sg-x" data-id="' + x.it.id + '" data-last="' + x.last + '" aria-label="לא צריך את ' + esc(x.it.name) + '">' + svg('<path d="M6 6l12 12M18 6L6 18"/>') + '</button></span>';
      }).join('') + '</div></section>';
  }

  /* ---------- תצוגות ---------- */
  function listView(items) {
    var todo = items.filter(function (i) { return i.state !== 'have'; });
    if (!todo.length) {
      return suggestCard() + '<div class="empty"><span class="tile big" data-t="g">' + svg(P.basket) + '</span>' +
        '<h2>הרשימה ריקה</h2><p>חפשו מוצר למעלה או הכתיבו אותו, או עברו ל"כל המוצרים" וסמנו מה חסר.</p>' +
        '<button type="button" class="secondary" data-act="go-catalog">לכל המוצרים</button></div>';
    }
    var cartN = todo.filter(function (i) { return i.state === 'cart'; }).length, left0 = todo.length - cartN;
    var html = suggestCard() + summary(todo.length, cartN, left0);
    CATS.forEach(function (c) {
      var list = todo.filter(function (i) { return i.cat === c.id; });
      if (!list.length) return;
      list.sort(function (a, b) { return ((a.state === 'cart') - (b.state === 'cart')) || byName(a, b); });
      var left = list.filter(function (i) { return i.state === 'need'; }).length;
      html += '<section class="card cat">' +
        '<div class="cat-top">' + tile(c.id) + '<h2 class="cat-name">' + esc(c.name) + '</h2>' +
          (left ? '<span class="badge">' + left + '</span>' : '<span class="badge ok">' + svg(P.check) + '</span>') +
        '</div><ul class="items">' + list.map(rowList).join('') + '</ul></section>';
    });
    return html;
  }

  /* כרטיס סיכום בראש הרשימה: כמה נשאר ובעגלה, בפס מקוטע */
  function summary(total, cart, left) {
    var bar;
    if (total <= 16) {
      bar = '<div class="segs" aria-hidden="true">';
      for (var i = 0; i < total; i++) bar += '<i' + (i < cart ? ' class="on"' : '') + '></i>';
      bar += '</div>';
    } else {
      bar = '<div class="pbar" aria-hidden="true"><span style="width:' + Math.round(cart / total * 100) + '%"></span></div>';
    }
    var title = left ? 'נשארו לקנות <b>' + left + '</b>' : 'הכול בעגלה';
    var sub = cart ? cart + ' מתוך ' + total + ' כבר בעגלה' : total + (total === 1 ? ' מוצר ברשימה' : ' מוצרים ברשימה');
    var sum = 0, noPrice = 0;
    Store.items().forEach(function (i) { if (i.state === 'have') return; var l = lineOf(i); if (l === null) noPrice++; else sum += l; });
    var money = (sum || !noPrice) ? '<p class="sum-money">סה"כ משוער <b data-v="' + sum + '">' + fmtMoney(sum) + '</b>' +
      (noPrice ? '<span> · ללא מחיר: ' + noPrice + (noPrice === 1 ? ' מוצר' : ' מוצרים') + '</span>' : '') + '</p>' : '';
    return '<section class="summary"><h2 class="sum-title">' + title + '</h2><p class="sum-sub">' + sub + '</p>' + money + bar + '</section>';
  }

  var SYNC_LBL = { local: 'לא משותף עדיין', connecting: 'מתחבר…', online: 'מחוברים', offline: 'אין חיבור כרגע' };
  function syncRow() {
    var s = Sync.state();
    return '<button type="button" class="sync-row" data-act="open-sync">' +
      '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>' +
      '<span class="sync-txt">שיתוף וסנכרון · <span id="sync-lbl">' + SYNC_LBL[s] + '</span></span><i class="sdot" id="sync-sdot" data-s="' + s + '"></i></button>';
  }

  /* סדר א׳-ב׳ בתוך כל קטגוריה */
  function byName(a, b) { return a.name.localeCompare(b.name, 'he'); }

  function catalogView(items) {
    var cats = CATS.filter(function (c) { return items.some(function (i) { return i.cat === c.id; }); });
    if (!cats.length) return syncRow();
    var cur = cats.filter(function (c) { return c.id === ui.cat; })[0] || cats[0];
    ui.cat = cur.id;
    var html = '<div class="chips" role="group" aria-label="קטגוריות">' + cats.map(function (c) {
      var n = items.filter(function (i) { return i.cat === c.id && i.state !== 'have'; }).length;
      return '<button type="button" class="chip" data-act="chip" data-cat="' + c.id + '" aria-pressed="' + (c.id === cur.id) + '">' +
        svg(B.ICONS[c.id] || B.ICONS.misc) + esc(c.name) + (n ? '<span class="badge">' + n + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    var list = items.filter(function (i) { return i.cat === cur.id; }).sort(byName);
    html += '<section class="card"><ul class="items">' + list.map(function (i) { return rowCatalog(i); }).join('') + '</ul></section>';
    return html + syncRow();
  }

  function searchView() {
    var res = searchResults(ui.q), nq = norm(ui.q);
    var exact = res.some(function (r) { return norm(r.name) === nq; });
    var html = '';
    if (!exact) {
      html += '<button type="button" class="add-new" data-act="new">' + svg(P.plus) +
        '<span>הוספת <em>' + esc(ui.q.trim()) + '</em> כמוצר חדש</span></button>';
    }
    if (!res.length) return html + '<div class="empty slim"><p>לא נמצא ברשימת המוצרים. אפשר להוסיף אותו עכשיו.</p></div>';
    var shown = res.slice(0, 40);
    html += '<section class="card"><ul class="items">' + shown.map(function (it) { return rowCatalog(it, catName(it.cat)); }).join('') + '</ul></section>';
    if (res.length > shown.length) html += '<p class="hint">מוצגות ' + shown.length + ' תוצאות ראשונות. דייקו את החיפוש.</p>';
    return html;
  }

  function render(focusId, focusAct) {
    var items = Store.items();
    var need = items.filter(function (i) { return i.state === 'need'; }).length;
    var cart = items.filter(function (i) { return i.state === 'cart'; }).length;
    var total = need + cart;

    var st = $('#status');
    if (!total) st.textContent = 'הרשימה ריקה';
    else if (ui.mode === 'list' && cart) st.innerHTML = '<b>' + cart + '</b> מתוך ' + total + ' בעגלה';
    else st.innerHTML = '<b>' + total + '</b> ' + (total === 1 ? 'מוצר חסר' : 'מוצרים חסרים');

    var cl = $('#count-list');
    cl.hidden = !need; cl.textContent = need;
    document.querySelectorAll('.tabs button').forEach(function (b) {
      if (b.dataset.mode === ui.mode) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });

    var main = $('#main');
    var oldChips = main.querySelector('.chips'), chipsX = oldChips ? oldChips.scrollLeft : null;
    main.classList.toggle('enter', !!ui.enter); ui.enter = false;
    if (ui.q.trim()) main.innerHTML = searchView();
    else main.innerHTML = ui.mode === 'catalog' ? catalogView(items) : listView(items);

    $('#finish').hidden = !(ui.mode === 'list' && cart > 0 && !ui.q.trim());
    pinSearch();
    keepChips(chipsX);

    if (focusId) {
      var el = main.querySelector('[data-id="' + focusId + '"]' + (focusAct ? '[data-act="' + focusAct + '"]' : '[data-act]'));
      if (el) {
        el.focus({ preventScroll: true });
        if (focusAct === 'qty-inc' || focusAct === 'qty-dec') {
          var qo = el.closest('.qstep'); qo = qo && qo.querySelector('output bdi'); if (qo) qo.classList.add('bump');
        }
        if (focusAct === 'toggle' || focusAct === 'cart') {
          var rw = el.closest('.row'); if (rw) rw.classList.add('pulse');
        }
      }
    }
    var segs = main.querySelectorAll('.segs i.on');
    if (ui.cartPrev != null && cart > ui.cartPrev && segs.length) segs[segs.length - 1].classList.add('fresh');
    if (!need && cart && ui.cartPrev != null && cart > ui.cartPrev) {
      main.querySelectorAll('.segs i').forEach(function (sg, k) { sg.style.setProperty('--i', k); });
      var sgs = main.querySelector('.segs'); if (sgs) sgs.classList.add('wave');
    }
    ui.cartPrev = cart;
    var sm = main.querySelector('.sum-money b');
    if (sm) { var sv = Number(sm.dataset.v); if (ui.prevSum != null && ui.prevSum !== sv) countUp(sm, ui.prevSum, sv); ui.prevSum = sv; }
    if (ui.fresh) {
      var first = null;
      ui.fresh.forEach(function (fid) {
        var fm = main.querySelector('.row-main[data-id="' + fid + '"]'), fr = fm && fm.closest('.row');
        if (fr) { fr.classList.add('is-new'); if (!first) first = fr; }
      });
      if (first && !RM) first.scrollIntoView({ block: 'nearest' });
      ui.fresh = null;
    }
  }

  /* שורת הקטגוריות נבנית מחדש בכל עדכון: שומרים את מקום הגלילה, והקטגוריה הנבחרת תמיד נראית */
  function keepChips(x) {
    var box = $('#main').querySelector('.chips'); if (!box) return;
    if (x !== null) box.scrollLeft = x;
    var on = box.querySelector('[aria-pressed="true"]'); if (!on) return;
    var b = box.getBoundingClientRect(), c = on.getBoundingClientRect();
    if (c.left < b.left || c.right > b.right) box.scrollLeft += (c.left + c.width / 2) - (b.left + b.width / 2);
  }

  /* הכותרת גוללת החוצה, ורק שורת החיפוש נשארת נעוצה למעלה */
  function pinSearch() {
    var top = $('#top'), form = $('#search-form');
    var pt = parseFloat(getComputedStyle(top).paddingTop) || 14;   /* כולל אזור בטוח של האייפון */
    var visible = (pt - 2) + form.offsetHeight + 12;               /* מה שנשאר גלוי כשהכותרת נעוצה */
    top.style.top = -Math.max(0, top.offsetHeight - visible) + 'px';
    document.documentElement.style.setProperty('--pin', Math.min(visible, top.offsetHeight) + 'px');
  }

  /* ---------- פעולות ---------- */
  function buzz() { if (navigator.vibrate) { try { navigator.vibrate(8); } catch (e) { /* ignore */ } } }

  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el, from, to) {
    if (RM) return;
    var t0 = performance.now(), dur = 450;
    (function step(now) {
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtMoney(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function celebrate() {
    var ov = document.createElement('div'), cols = ['#1D63D8', '#3B82F0', '#2FA66A', '#F5B83D', '#E8618C'], h = '';
    for (var i = 0; i < 26; i++) {
      var a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 170;
      h += '<i style="background:' + cols[i % cols.length] + ';--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d - 40) + 'px;--r:' + Math.round(Math.random() * 540 - 270) + 'deg;animation-delay:' + Math.round(Math.random() * 80) + 'ms"></i>';
    }
    ov.className = 'party'; ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = h + '<span class="party-check">' + svg(P.check) + '</span>';
    document.body.appendChild(ov);
    setTimeout(function () { ov.remove(); }, 1300);
  }
  /* מוצר מוצע "עף" אל טאב העגלה */
  function fly(el) {
    if (RM || !el.animate) return;
    var tab = document.querySelector('.tabs [data-mode="list"]'); if (!tab) return;
    var r = el.getBoundingClientRect(), t = tab.getBoundingClientRect(), g = el.cloneNode(true);
    g.style.cssText = 'position:fixed;margin:0;z-index:70;pointer-events:none;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;background:var(--card);border:1.5px solid var(--primary);border-radius:999px;';
    document.body.appendChild(g);
    var dx = (t.left + t.width / 2) - (r.left + r.width / 2), dy = (t.top + t.height / 2) - (r.top + r.height / 2);
    g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + dx * 0.5 + 'px,' + (dy * 0.5 - 40) + 'px) scale(.8)', opacity: 1, offset: 0.5 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.25)', opacity: .15 }],
      { duration: 560, easing: 'cubic-bezier(.45,0,.25,1)' }).onfinish = function () {
      g.remove();
      var c = $('#count-list'); if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
    };
  }

  var toastTimer;
  function toast(msg, undo) {
    var t = $('#toast');
    $('#toast-msg').textContent = msg;
    var u = $('#toast-undo');
    u.hidden = !undo;
    u.onclick = function () { undo(); hideToast(); render(); };
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 5500);
  }
  function hideToast() { $('#toast').hidden = true; }

  $('#main').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act, id = btn.dataset.id, it;
    if (act === 'head') {
      ui.open[btn.dataset.cat] = !ui.open[btn.dataset.cat];
      render();
      var h = $('[data-cat="' + btn.dataset.cat + '"]'); if (h) h.focus({ preventScroll: true });
    } else if (act === 'toggle') {
      it = Store.find(id); if (!it) return;
      Store.update(id, { state: it.state === 'have' ? 'need' : 'have', qty: it.state === 'have' ? it.qty : 1 });
      buzz(); render(id, 'toggle');
    } else if (act === 'cart') {
      it = Store.find(id); if (!it) return;
      Store.update(id, { state: it.state === 'cart' ? 'need' : 'cart' });
      buzz(); render(id, 'cart');
    } else if (act === 'qty-inc' || act === 'qty-dec') {
      it = Store.find(id); if (!it) return;
      var stp = stepOf(unitOf(it));
      if (act === 'qty-dec' && it.qty <= stp) {
        var snapQ = Store.snapshot();
        Store.update(id, { state: 'have', qty: 1 }); buzz(); render();
        toast('"' + it.name + '" הוסר מהעגלה', function () { Store.restore(snapQ); });
        return;
      }
      var next = Math.max(stp, Math.min(99, it.qty + (act === 'qty-inc' ? stp : -stp)));
      if (next !== it.qty) { Store.update(id, { qty: next }); buzz(); }
      render(id, act);
    } else if (act === 'chip') {
      ui.cat = btn.dataset.cat; lsSet('basket.cat', ui.cat);
      render();
      var chip = $('.chip[data-cat="' + ui.cat + '"]'); if (chip) chip.focus({ preventScroll: true });
      /* אם כבר גללנו למטה, הקטגוריה החדשה מתחילה מהמוצר הראשון */
      var y = $('#main').offsetTop - parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pin'));
      if (window.scrollY > y) window.scrollTo(0, Math.max(0, y));
    } else if (act === 'open-sync') {
      openSync();
    } else if (act === 'sg-add') {
      fly(btn); ui.fresh = [id];
      Store.update(id, { state: 'need', qty: 1 }); render();
    } else if (act === 'sg-x') {
      var dm = {}; try { dm = JSON.parse(lsGet('basket.dis') || '{}'); } catch (e2) { dm = {}; }
      dm[id] = Number(btn.dataset.last); lsSet('basket.dis', JSON.stringify(dm)); render();
    } else if (act === 'edit') {
      openSheet(Store.find(id));
    } else if (act === 'new') {
      var near = searchResults(ui.q)[0];
      openSheet({ name: ui.q.trim(), cat: near && near.cat });
    } else if (act === 'go-catalog') {
      setMode('catalog');
    }
  });

  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });
  function setMode(m) {
    ui.mode = m; lsSet('basket.mode', m);
    clearSearch(true);
    ui.enter = true;
    render();
    window.scrollTo(0, 0);
  }

  var finishing = false;
  $('#finish-btn').addEventListener('click', function () {
    if (finishing) return;
    var rows = $('#main').querySelectorAll('.row.is-cart');
    if (RM || !rows.length) { doFinish(); return; }
    finishing = true; celebrate();
    if (navigator.vibrate) { try { navigator.vibrate([18, 40, 18]); } catch (e) { /* ignore */ } }
    rows.forEach(function (r) { r.classList.add('leaving'); });
    setTimeout(function () { finishing = false; doFinish(); }, 520);
  });
  function doFinish() {
    var snap = Store.snapshot(), n = 0;
    Store.batch(function (items) {
      var day = dayNum();
      items.forEach(function (i) {
        if (i.state !== 'cart') return;
        var d = i.buys ? String(i.buys).split(',').filter(Boolean) : [];
        if (String(d[d.length - 1]) !== String(day)) d.push(day);
        i.buys = d.slice(-8).join(',');
        i.state = 'have'; i.qty = 1; n++;
      });
    });
    render();
    toast('הקנייה הסתיימה: ' + n + ' מוצרים סומנו "יש בבית"', function () { Store.restore(snap); });
  }

  /* ---------- חיפוש והוספה ---------- */
  var q = $('#q');
  function clearSearch(silent) {
    q.value = ''; ui.q = ''; $('#clear').hidden = true;
    if (!silent) render();
  }
  q.addEventListener('input', function () {
    ui.q = q.value;
    $('#clear').hidden = !q.value;
    render();
  });
  $('#clear').addEventListener('click', function () { clearSearch(); q.focus(); });
  $('#search-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = q.value.trim();
    if (!text) return;
    var parts = parseText(text);
    var recognized = parts.filter(function (p) { return p.item; }).length;
    if (/[,،\n]/.test(text) || recognized > 1 || parts.some(function (p) { return p.qty; })) { openReview(text, false); q.blur(); return; }
    var res = searchResults(text);
    var exact = res.filter(function (r) { return norm(r.name) === norm(text); })[0];
    if (exact) {
      if (exact.state === 'have') Store.update(exact.id, { state: 'need' });
      toast('"' + exact.name + '" ברשימה');
      clearSearch(); q.blur();
    } else if (!res.length) {
      openSheet({ name: text });
    } else {
      q.blur();
    }
  });

  /* התאמה חלקית: "חלב" -> "חלב רגיל" (הראשון מבין המתאימים) */
  function fuzzy(name) {
    var words = name.split(' ');
    var cands = Store.items().filter(function (it) {
      var iw = norm(it.name).split(' ');
      return words.every(function (w) { return iw.some(function (x) { return x === w || (w.length > 2 && x.indexOf(w) === 0); }); });
    });
    return cands[0] || null;
  }

  var QW = { 'חצי': 0.5, 'אחד': 1, 'אחת': 1, 'שני': 2, 'שתי': 2, 'שניים': 2, 'שתיים': 2, 'זוג': 2, 'שלוש': 3, 'שלושה': 3, 'ארבע': 4, 'ארבעה': 4, 'חמש': 5, 'חמישה': 5, 'שש': 6, 'שישה': 6, 'שבע': 7, 'שבעה': 7, 'שמונה': 8, 'תשע': 9, 'תשעה': 9, 'עשר': 10, 'עשרה': 10 };
  var SKIPW = { 'קצת': 1, 'כמה': 1, 'עוד': 1, 'תוסיף': 1, 'תוסיפי': 1, 'להוסיף': 1, 'צריך': 1, 'צריכה': 1, 'צריכים': 1, 'אני': 1, 'גם': 1, 'קילו': 1, 'קילוגרם': 1, 'יחידות': 1, 'יחידה': 1, 'חבילות': 1, 'חבילה': 1, 'בבקשה': 1 };
  function qtyVal(tk) {
    var b = tk.length > 2 && tk.charAt(0) === 'ו' ? tk.slice(1) : tk;
    if (/^\d+(\.\d+)?$/.test(tk)) return Number(tk);
    if (QW[tk] !== undefined) return QW[tk];
    if (QW[b] !== undefined) return QW[b];
    return null;
  }

  /* פירוק טקסט חופשי / הכתבה: "חלב, שתי ביצים ולחם" */
  function parseText(text) {
    var index = {};
    Store.items().forEach(function (i) { index[norm(i.name)] = i; });
    var out = [];
    text.split(/[,،;\n]+/).forEach(function (seg) {
      var w = norm(seg).split(' ').filter(Boolean), i = 0, loose = [], matchedBefore = false, pq = null;
      function flush() {
        if (!loose.length) return;
        var first = loose[0];
        if (matchedBefore && first.length > 2 && first.charAt(0) === 'ו') loose[0] = first.slice(1);
        var nm = loose.join(' '), cand = fuzzy(nm);
        out.push(cand ? { item: cand, qty: pq } : { name: nm, qty: pq });
        pq = null; loose = [];
      }
      while (i < w.length) {
        var hit = null, len = 0;
        for (var n = Math.min(4, w.length - i); n >= 1; n--) {
          var span = w.slice(i, i + n).join(' ');
          hit = index[span] || (span.charAt(0) === 'ו' ? index[span.slice(1)] : null);
          if (hit) { len = n; break; }
        }
        var qv = hit ? null : qtyVal(w[i]);
        if (hit) { flush(); out.push({ item: hit, qty: pq }); pq = null; i += len; matchedBefore = true; }
        else if (qv !== null) { flush(); pq = qv; i++; }
        else if (SKIPW[w[i]]) { i++; }
        else if (w[i] === 'ו' || w[i] === 'וגם') { flush(); i++; }
        else { loose.push(w[i]); i++; }
      }
      flush();
    });
    return out;
  }
  function addFromText(text) {
    var snap = Store.snapshot(), added = 0, created = 0, seen = {}, fresh = [];
    Store.batch(function (items) {
      parseText(text).forEach(function (p) {
        if (p.item) {
          if (seen[p.item.id]) return; seen[p.item.id] = 1;
          if (p.item.state === 'have') { p.item.state = 'need'; added++; p.item.qty = p.qty || 1; fresh.push(p.item.id); }
          else if (p.qty) p.item.qty = p.qty;
        } else if (p.name) {
          var nid = 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); fresh.push(nid);
          items.push({ id: nid, name: p.name, note: '', cat: guessCat(p.name) || 'misc', state: 'need', qty: p.qty || 1 });
          created++;
        }
      });
    });
    clearSearch(true);
    ui.fresh = fresh;
    render();
    if (!added && !created) { toast('הכול כבר ברשימה'); return; }
    var msg = [];
    if (added) msg.push(added + ' נוספו לרשימה');
    if (created) msg.push(created + (created === 1 ? ' חדש' : ' חדשים'));
    toast(msg.join(' · '), function () { Store.restore(snap); });
  }

  /* הכתבה בקול. באייפון, באפליקציה שמותקנת במסך הבית, הדפדפן לא מאפשר זאת:
     שם מספיק ללחוץ על המיקרופון במקלדת ולשלוח, והטקסט מפורק באותה דרך. */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var standaloneIOS = window.navigator.standalone === true;
  var mic = $('#mic'), rec = null;
  if (SR && !standaloneIOS) {
    mic.hidden = false;
    mic.addEventListener('click', listen);
  }
  function listen() {
    if (!SR) return;
    if (rec) { rec.stop(); return; }
    rec = new SR();
    rec.lang = 'he-IL'; rec.interimResults = false; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onstart = function () { mic.setAttribute('aria-pressed', 'true'); toast('מקשיבים… אפשר להגיד כמה מוצרים ברצף'); };
    rec.onend = function () { mic.setAttribute('aria-pressed', 'false'); rec = null; };
    rec.onerror = function (e) {
      toast(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'צריך לאשר גישה למיקרופון' : 'לא שמעתי, נסו שוב');
    };
    rec.onresult = function (e) { hideToast(); openReview(e.results[0][0].transcript, true); };
    try { rec.start(); } catch (err) { rec = null; }
  }

  /* ---------- סיכום לפני הוספה: מה שמענו, מה כבר בפנים, מה חדש ---------- */
  var review = $('#review'), rvBody = $('#review-body'), rv = null;
  function openReview(text, heard) {
    var seen = {}, plan = [];
    parseText(text).forEach(function (p) {
      if (p.item) {
        if (seen[p.item.id]) return; seen[p.item.id] = 1;
        if (p.item.state === 'have') plan.push({ k: 'add', item: p.item, qty: p.qty || 1, on: true });
        else plan.push({ k: 'in', item: p.item, qty: p.qty || p.item.qty });
      } else if (p.name) plan.push({ k: 'unk', name: p.name });
    });
    if (!plan.some(function (x) { return x.k !== 'unk'; })) { toast('לא זיהיתי מוצרים מהקטלוג, נסו שוב'); return; }
    rv = { text: text, heard: heard, plan: plan };
    renderReview();
    document.body.classList.add('sheet-open');
    if (!review.open) review.showModal();
  }
  function qtyLabel(x) { var u = unitOf(x.item); return fmtQty(x.qty) + (u && u !== "יח'" ? ' ' + u : ''); }
  function rvStepper(i, x) {
    return '<div class="rv-step" role="group" aria-label="כמות ' + esc(x.item.name) + '">' +
      '<button type="button" data-step="-1" data-i="' + i + '" aria-label="פחות"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>' +
      '<output id="rv-q' + i + '">' + esc(qtyLabel(x)) + '</output>' +
      '<button type="button" data-step="1" data-i="' + i + '" aria-label="יותר"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg></button></div>';
  }
  function renderReview() {
    var P = rv.plan;
    var nAdd = P.filter(function (x) { return x.k === 'add'; }).length, nIn = P.filter(function (x) { return x.k === 'in'; }).length;
    var unk = P.filter(function (x) { return x.k === 'unk'; }).map(function (x) { return x.name; });
    var bits = [];
    if (nAdd) bits.push(nAdd + ' יתווספו לעגלה');
    if (nIn) bits.push(nIn + ' כבר בעגלה');
    var total = nAdd + nIn;
    var head = 'שמעתי ' + (total === 1 ? 'מוצר אחד' : total + ' מוצרים') + ': ' + bits.join(', ');
    var h = '<div class="sheet-handle" aria-hidden="true"></div><h2 id="review-title">' + esc(head) + '</h2>';
    if (rv.heard) h += '<p class="rv-heard">שמעתי: ״' + esc(rv.text) + '״ <button type="button" class="rv-again" data-rv="again">להקליט שוב</button></p>';
    var adds = '', ins = '';
    P.forEach(function (x, i) {
      if (x.k === 'add') {
        adds += '<li class="rv-row"><div class="rv-top"><label class="rv-check"><input type="checkbox" data-i="' + i + '"' + (x.on ? ' checked' : '') + '><span class="rv-name">' + esc(x.item.name) + '</span></label>' + rvStepper(i, x) + '</div><span class="rv-sub">' + esc(catName(x.item.cat)) + '</span></li>';
      } else if (x.k === 'in') {
        ins += '<li class="rv-row"><div class="rv-top"><span class="rv-name">' + esc(x.item.name) + '</span>' + rvStepper(i, x) + '</div><span class="rv-sub">' + esc(catName(x.item.cat)) + ' · בעגלה עכשיו: ' + esc(fmtQty(x.item.qty)) + '</span></li>';
      }
    });
    if (adds) h += '<h3 class="rv-h">יתווספו לעגלה</h3><ul class="rv-list">' + adds + '</ul>';
    if (ins) h += '<h3 class="rv-h">כבר בעגלה, אפשר לעדכן כמות</h3><ul class="rv-list">' + ins + '</ul>';
    if (!nAdd) h += '<p class="rv-none">הכול כבר בעגלה, אין צורך להוסיף.</p>';
    if (unk.length) h += '<p class="rv-unk">לא זיהיתי בקטלוג: ' + esc(unk.join(', ')) + '</p>';
    h += '<div class="sheet-actions"><button type="button" class="primary" data-rv="ok"></button><button type="button" class="ghost" data-rv="close" id="rv-cancel">ביטול</button></div>';
    rvBody.innerHTML = h;
    rvSync();
  }
  function rvChanges() {
    var a = rv.plan.filter(function (x) { return x.k === 'add' && x.on; }).length;
    var u = rv.plan.filter(function (x) { return x.k === 'in' && x.qty !== x.item.qty; }).length;
    return { a: a, u: u };
  }
  function rvSync() {
    var c = rvChanges(), ok = review.querySelector('[data-rv="ok"]'), cancel = $('#rv-cancel');
    if (!ok) return;
    ok.textContent = c.a && c.u ? 'הוספה ועדכון כמות' : c.a ? (c.a === 1 ? 'הוספת מוצר אחד' : 'הוספת ' + c.a + ' מוצרים') : c.u ? 'עדכון כמות' : 'סגירה';
    cancel.hidden = !(c.a || c.u);
  }
  review.addEventListener('change', function (e) {
    var i = e.target.dataset.i;
    if (i !== undefined) { rv.plan[i].on = e.target.checked; rvSync(); }
  });
  review.addEventListener('click', function (e) {
    if (e.target === review) { review.close(); return; }
    var b = e.target.closest('[data-rv],[data-step]'); if (!b) return;
    if (b.dataset.step !== undefined) {
      var x = rv.plan[b.dataset.i], st = stepOf(unitOf(x.item));
      x.qty = Math.max(st, Math.min(99, x.qty + Number(b.dataset.step) * st)); buzz();
      $('#rv-q' + b.dataset.i).textContent = qtyLabel(x); rvSync(); return;
    }
    var act = b.dataset.rv;
    if (act === 'close') { review.close(); clearSearch(true); render(); }
    else if (act === 'again') { review.close(); listen(); }
    else if (act === 'ok') {
      var c = rvChanges();
      if (!c.a && !c.u) { review.close(); clearSearch(true); render(); return; }
      var snap = Store.snapshot(), fresh = [];
      Store.batch(function () {
        rv.plan.forEach(function (x) {
          if (x.k === 'add' && x.on) { x.item.state = 'need'; x.item.qty = x.qty; fresh.push(x.item.id); }
          else if (x.k === 'in' && x.qty !== x.item.qty) x.item.qty = x.qty;
        });
      });
      review.close(); clearSearch(true); ui.fresh = fresh; render();
      var msg = [];
      if (c.a) msg.push(c.a === 1 ? 'מוצר אחד נוסף לעגלה' : c.a + ' נוספו לעגלה');
      if (c.u) msg.push(c.u === 1 ? 'כמות אחת עודכנה' : c.u + ' כמויות עודכנו');
      toast(msg.join(' · '), function () { Store.restore(snap); });
    }
  });
  review.addEventListener('close', function () { document.body.classList.remove('sheet-open'); });

  /* ---------- בוטום שיט: מוצר חדש / עריכה ---------- */
  var sheet = $('#sheet'), form = $('#sheet-form'), editing = null, qty = 1, canZero = false;
  var sel = $('#f-cat'), catTouched = false;
  sel.innerHTML = CATS.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('');


  /* ניחוש קטגוריה לשם מוצר חדש: התאמה למוצר קיים, ואז מילות מפתח */
  var CAT_WORDS = {
    veg: ['ירק', 'עלים', 'עלי ', 'מנגולד', 'כרישה', 'סלרי', 'כוסברה', 'פטרוזיליה', 'נענע', 'בזיליקום', 'שמיר', 'חסה', 'עגבני', 'מלפפון', 'גזר', 'בצל', 'שום', 'פלפל', 'כרוב', 'חציל', 'קישוא', 'דלעת', 'תרד', 'סלק', 'ברוקולי', 'כרובית', 'פטרית', 'פטריות', 'שומר', 'צנון', 'תירס', 'בטטה', 'עשבי'],
    fruit: ['תפוח', 'תפוז', 'בננ', 'ענב', 'אגס', 'אפרסק', 'שזיף', 'תות', 'אבטיח', 'מלון', 'לימון', 'אשכולית', 'קלמנטינ', 'מנגו', 'אבוקדו', 'רימון', 'תאנ', 'פירות'],
    bakery: ['לחם', 'פית', 'לחמני', 'חלה', 'בגט', 'טורטי', 'באגט', 'לחמניות', 'מאפה', 'בורקס'],
    dairy: ['חלב', 'ביצ', 'יוגורט', 'שמנת', 'חמאה', 'קפיר', 'לבן', 'משקה סויה', 'מעדן'],
    cheese: ['גבינ', 'קוטג', 'מוצרלה', 'פטה', 'צהובה', 'בולגרית', 'ריקוטה', 'פרמזן', 'לאבנה'],
    meat: ['עוף', 'בשר', 'חזה', 'שניצל', 'נקניק', 'פרגית', 'דג', 'סלמון', 'טונה טרי', 'קציצ', 'כנפיים', 'כבד', 'סטייק', 'המבורגר', 'נקניקיות', 'טחון'],
    frozen: ['קפוא', 'גלידה', 'מוקפא'],
    canned: ['שימור', 'רוטב', 'טונה', 'קטשופ', 'מיונז', 'חרדל', 'חומוס', 'טחינה', 'זיתים', 'מלפפונים חמוצים', 'רסק', 'עגבניות מרוסקות', 'תירס משומר'],
    dry: ['אורז', 'פסטה', 'ספגטי', 'עדשים', 'קטניות', 'קוסקוס', 'בורגול', 'שעועית', 'גרגירי חומוס', 'אטריות', 'קינואה'],
    baking: ['קמח', 'סוכר', 'שמרים', 'אבקת אפייה', 'וניל', 'קקאו', 'שוקולד צ', 'סודה לשתייה'],
    spices: ['תבלין', 'פפריקה', 'כורכום', 'כמון', 'קינמון', 'מלח', 'פלפל שחור', 'אורגנו', 'זעתר', 'בהרט'],
    nuts: ['אגוז', 'שקד', 'פיסטוק', 'קשיו', 'בוטנ', 'פירות יבשים', 'צימוקים', 'תמר', 'חמוציות', 'גרעינ'],
    snacks: ['חטיף', 'שוקולד', 'ממתק', 'עוגי', 'ביסלי', 'במבה', 'צ\'יפס', 'וופל', 'סוכריות', 'קרקר', 'פופקורן', 'עוגה'],
    drinks: ['קפה', 'תה', 'מיץ', 'קולה', 'סודה', 'מים', 'בירה', 'יין', 'משקה', 'נס'],
    clean: ['סבון כלים', 'אקונומיקה', 'נייר', 'מגבונ', 'שקיות', 'אבקת כביסה', 'מרכך', 'ניקוי', 'ספוג', 'מטליות', 'מגבת', 'כביסה', 'כלים'],
    care: ['שמפו', 'מרכך שיער', 'משחת שיניים', 'דאודורנט', 'קרם', 'תחבושת', 'טמפון', 'סבון', 'ויטמין', 'מברשת', 'כדורים', 'פלסטר', 'חיתול']
  };
  function wstem(w) { w = w.replace(/[^א-ת0-9]/g, ''); return w.length > 4 && /(ים|ות)$/.test(w) ? w.slice(0, -2) : (w.length > 3 && /[הי]$/.test(w) ? w.slice(0, -1) : w); }
  function guessCat(name) {
    name = (name || '').trim();
    if (name.length < 2) return null;
    var items = Store.all ? Store.all() : Store.items(), nm = name.replace(/\s+/g, ' ');
    var i, ex = items.filter(function (x) { return x.name === nm; })[0];
    if (ex) return ex.cat;
    if (/^גבינ/.test(nm)) return 'cheese';
    var toks = nm.split(' ').map(wstem).filter(function (t) { return t.length >= 2; });
    if (!toks.length) return null;
    /* התאמה למוצר קיים: מילה ראשונה זהה, או כל מילות הקלט בשם */
    var best = null, bestScore = 0;
    items.forEach(function (x) {
      var words = x.name.split(' ').map(wstem), sc = 0;
      toks.forEach(function (t, k) { if (words.some(function (w) { return w === t || (Math.min(w.length, t.length) >= 5 && (w.indexOf(t) === 0 || t.indexOf(w) === 0)); })) sc += k === 0 ? 2 : 1; });
      if (sc > bestScore) { bestScore = sc; best = x; }
    });
    if (best && bestScore >= 2) return best.cat;
    for (var c in CAT_WORDS) { if (CAT_WORDS[c].some(function (k) { return nm.indexOf(k) !== -1; })) return c; }
    return best ? best.cat : null;
  }

  function curStep() { return stepOf($('#f-unit').value); }
  function setQty(n) { qty = Math.max(canZero ? 0 : curStep(), Math.min(99, n)); $('#qty-out').textContent = fmtQty(qty); }
  $('#qty-minus').addEventListener('click', function () { setQty(qty - curStep()); });
  $('#qty-plus').addEventListener('click', function () { setQty(qty + curStep()); });
  sel.addEventListener('change', function () { catTouched = true; });
  $('#f-name').addEventListener('input', function () {
    if (editing || catTouched) return;
    var g = guessCat(this.value); if (g) { sel.value = g; if (!$('#f-unit').dataset.touched) $('#f-unit').value = B.UNIT_NAME[this.value.trim()] || B.UNIT_CAT[g] || "יח'"; }
  });
  $('#f-unit').addEventListener('change', function () { this.dataset.touched = '1'; });
  $('#f-unit').addEventListener('change', function () { setQty(qty); });

  function openSheet(it) {
    editing = it && it.id ? it : null;
    canZero = !!(editing && editing.state !== 'have');
    $('#sheet-title').textContent = editing ? 'עריכת מוצר' : 'מוצר חדש';
    $('#f-name').value = it.name || '';
    $('#f-note').value = it.note || '';
    catTouched = !!(it.id || it.cat);
    sel.value = it.cat || guessCat(it.name) || lsGet('basket.lastCat') || 'misc';
    var pr = $('#f-price'); pr.value = (it.id && it.price !== undefined && it.price !== null && it.price !== '') ? it.price : '';
    var dp = B.PRICE[it.name]; pr.placeholder = dp !== undefined ? 'משוער ' + dp : 'לא ידוע';
    delete $('#f-unit').dataset.touched;
    $('#f-unit').value = it.id ? unitOf(it) : (B.UNIT_NAME[it.name] || B.UNIT_CAT[sel.value] || "יח'");
    setQty(it.qty || 1);
    $('#sheet-save').textContent = editing ? 'שמירה' : 'הוספה לרשימה';
    $('#sheet-unlist').hidden = !(editing && editing.state !== 'have');
    $('#sheet-delete').hidden = !editing;
    document.body.classList.add('sheet-open');
    sheet.showModal();
    if (!editing) setTimeout(function () { sel.focus(); }, 60);
  }
  sheet.addEventListener('close', function () { document.body.classList.remove('sheet-open'); });
  $('#sheet-cancel').addEventListener('click', function () { sheet.close(); });
  sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#f-name').value.trim(), note = $('#f-note').value.trim();
    if (!name) return;
    var cat = sel.value, unit = $('#f-unit').value, priceRaw = $('#f-price').value.trim(), price = priceRaw === '' || isNaN(Number(priceRaw)) ? '' : Number(priceRaw);
    lsSet('basket.lastCat', cat);
    if (editing) {
      if (qty === 0) {
        var snapE = Store.snapshot();
        Store.update(editing.id, { name: name, note: note, cat: cat, unit: unit, price: price, state: 'have', qty: 1 });
        sheet.close(); render();
        toast('"' + name + '" הוסר מהעגלה', function () { Store.restore(snapE); });
      } else {
        Store.update(editing.id, { name: name, note: note, cat: cat, unit: unit, price: price, qty: qty });
        sheet.close(); render(editing.id);
      }
    } else {
      var dup = Store.items().filter(function (i) { return norm(i.name) === norm(name); })[0];
      if (dup) {
        ui.fresh = [dup.id];
        Store.update(dup.id, { state: dup.state === 'have' ? 'need' : dup.state, qty: qty, unit: unit });
        toast('"' + dup.name + '" כבר ברשימת המוצרים, סימנתי כחסר');
      } else {
        ui.fresh = [Store.add({ name: name, note: note, cat: cat, unit: unit, price: price, qty: qty, state: 'need' }).id];
        toast('"' + name + '" נוסף ל' + catName(cat));
      }
      sheet.close(); clearSearch(true);
      render();
    }
  });
  $('#sheet-unlist').addEventListener('click', function () {
    if (!editing) return;
    var snap = Store.snapshot(), name = editing.name;
    Store.update(editing.id, { state: 'have', qty: 1 });
    sheet.close(); render();
    toast('"' + name + '" הוסר מהעגלה', function () { Store.restore(snap); });
  });
  $('#sheet-delete').addEventListener('click', function () {
    if (!editing) return;
    var snap = Store.snapshot(), name = editing.name;
    Store.remove(editing.id);
    sheet.close(); render();
    toast('"' + name + '" נמחק מהרשימה', function () { Store.restore(snap); });
  });
  /* ---------- שיתוף וסנכרון ---------- */
  var Sync = B.Sync, syncSheet = $('#sync-sheet'), syncBody = $('#sync-body'), invite = '', syncErr = '';
  var STATE_TXT = {
    online: 'מחוברים. כל שינוי מתעדכן אצל כולם תוך שניות',
    connecting: 'מתחבר…',
    offline: 'אין חיבור כרגע. השינויים נשמרים וישלחו כשהחיבור יחזור',
    local: 'לא מחוברים'
  };
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t);
    return new Promise(function (res, rej) {
      var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } ta.remove();
    });
  }
  function renderSync() {
    var st = Sync.state(), h = '<div class="sheet-handle" aria-hidden="true"></div><h2 id="sync-title" class="sheet-title">';
    if (!Sync.available()) {
      h += 'שיתוף בין מכשירים</h2><p class="sync-note">כדי לסנכרן בין שניכם צריך להגדיר פעם אחת שרת משותף (Firebase). עד אז הרשימה נשמרת רק במכשיר הזה.</p>' +
        '<button type="button" class="ghost" data-do="close">הבנתי</button>';
    } else if (invite) {
      h += 'הוזמנתם לרשימה משותפת</h2><p class="sync-note">ההצטרפות תחליף את הרשימה שבמכשיר הזה בזו המשותפת.</p>' +
        (syncErr ? '<p class="sync-note" style="color:var(--danger)">' + esc(syncErr) + '</p>' : '') +
        '<button type="button" class="primary" data-do="confirm-join">הצטרפות</button>' +
        '<button type="button" class="ghost" data-do="cancel-join">לא עכשיו</button>';
    } else if (Sync.code()) {
      var link = Sync.link();
      h += 'הרשימה המשותפת</h2><div class="sync-state" data-s="' + st + '"><i></i><span>' + STATE_TXT[st] + '</span></div>' +
        '<div class="linkbox"><label class="field"><span>קישור להצטרפות</span><input id="sync-link" readonly value="' + esc(link) + '"></label>' +
        '<div class="row2"><button type="button" class="secondary sm" data-do="copy-link">העתקת קישור</button>' +
        (navigator.share ? '<button type="button" class="secondary sm" data-do="share">שליחה</button>' : '<button type="button" class="secondary sm" data-do="copy-code">העתקת קוד</button>') + '</div></div>' +
        '<p class="sync-note">מי שמחזיק בקישור רואה ועורך את הרשימה. שלחו אותו רק למי שאתם רוצים. באייפון, באפליקציה שמותקנת במסך הבית, אפשר להדביק את הקישור בשדה "הצטרפות" אחרי שפותחים אותה.</p>' +
        '<button type="button" class="ghost danger" data-do="leave">ניתוק (העותק במכשיר נשמר)</button>' +
        '<button type="button" class="ghost" data-do="close">סגירה</button>';
    } else {
      h += 'שיתוף בין מכשירים</h2><p class="sync-note">רשימה אחת לשניכם, מתעדכנת בזמן אמת. בלי הרשמה: קישור סודי אחד.</p>' +
        '<button type="button" class="primary" data-do="create">יצירת רשימה משותפת</button>' +
        '<div class="or">או</div>' +
        '<label class="field"><span>כבר יש לכם קישור או קוד?</span><input id="join-code" inputmode="url" autocomplete="off" placeholder="הדביקו כאן"></label>' +
        (syncErr ? '<p class="sync-note" style="color:var(--danger)">' + esc(syncErr) + '</p>' : '') +
        '<button type="button" class="secondary" data-do="join">הצטרפות (מחליף את הרשימה כאן)</button>' +
        '<button type="button" class="ghost" data-do="close">סגירה</button>';
    }
    syncBody.innerHTML = h;
  }
  function openSync() { syncErr = ''; renderSync(); document.body.classList.add('sheet-open'); if (!syncSheet.open) syncSheet.showModal(); }
  function closeSync() { invite = ''; syncSheet.close(); }
  syncSheet.addEventListener('close', function () { document.body.classList.remove('sheet-open'); });
  syncSheet.addEventListener('click', function (e) { if (e.target === syncSheet) closeSync(); });
  $('#sync-warn').addEventListener('click', openSync);

  function doJoin(raw) {
    syncErr = '';
    return Sync.join(raw).then(function () {
      invite = ''; closeSync(); render(); toast('הצטרפתם לרשימה המשותפת');
    }).catch(function (err) {
      syncErr = err && err.message === 'missing' ? 'לא נמצאה רשימה עם הקוד הזה. בדקו שהקישור שלם.' : 'לא הצלחנו להתחבר. בדקו חיבור לאינטרנט ונסו שוב.';
      renderSync();
    });
  }
  syncBody.addEventListener('click', function (e) {
    var b = e.target.closest('[data-do]'); if (!b) return;
    var d = b.dataset.do;
    if (d === 'close') closeSync();
    else if (d === 'create') { Sync.create(); renderSync(); }
    else if (d === 'join') { var v = ($('#join-code') || {}).value; if (v && v.trim()) doJoin(v); }
    else if (d === 'confirm-join') doJoin(invite);
    else if (d === 'cancel-join') closeSync();
    else if (d === 'copy-link') copyText(Sync.link()).then(function () { toast('הקישור הועתק'); }, function () { toast('לא הצלחתי להעתיק, סמנו את הקישור ידנית'); });
    else if (d === 'copy-code') copyText(Sync.code()).then(function () { toast('הקוד הועתק'); });
    else if (d === 'share') navigator.share({ title: 'הסל של השושים', text: 'הצטרפו לרשימת הקניות שלנו', url: Sync.link() }).catch(function () { /* ביטול */ });
    else if (d === 'leave') { Sync.leave(); renderSync(); toast('התנתקתם. העותק במכשיר נשמר'); }
  });
  Sync.onState(function (s) {
    syncIndicators(s);
    if (syncSheet.open && Sync.code()) { var el = $('.sync-state', syncBody); if (el) { el.dataset.s = s; el.querySelector('span').textContent = STATE_TXT[s]; } }
  });
  /* תיקון חד-פעמי: "שמנז" הוא שמן זית, ושייך לשימורים ורטבים (ההתאמה היא לפי שם, ובטוחה לחזרה) */
  function migrate() {
    var it = Store.items().filter(function (i) { return i.name === 'שמנז'; })[0];
    if (it) Store.update(it.id, { name: 'שמן זית', cat: 'canned' });
  }
  Store.onRemote(function () { migrate(); render(); });
  function syncIndicators(s) {
    $('#sync-warn').hidden = s !== 'offline';
    var d = $('#sync-sdot'); if (d) d.dataset.s = s;
    var l = $('#sync-lbl'); if (l) l.textContent = SYNC_LBL[s];
  }
  syncIndicators(Sync.state());

  /* קישור הזמנה: #h=קוד */
  var hm = location.hash.match(/[#&]h=([A-Za-z0-9_-]+)/);
  if (hm) {
    history.replaceState(null, '', location.pathname + location.search);
    if (hm[1].toLowerCase() !== Sync.code()) { invite = hm[1]; setTimeout(openSync, 300); }
  }

  /* ---------- אתחול ---------- */
  document.addEventListener('error', function (e) {
    var t = e.target; if (t && t.tagName === 'IMG' && t.closest('.pic')) t.remove();
  }, true);
  window.addEventListener('resize', pinSearch);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(pinSearch);
  migrate();
  render();
  if (Sync.code()) Sync.start();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ });
  }
})();
