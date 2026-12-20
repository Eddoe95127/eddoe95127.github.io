// 佛斯特先生 FirstFix 官網購物：商品規格、購物車（存在瀏覽器）、結帳送單到 ERP、查詢訂單
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbyod0NxOc342BpbXnwMwhpVUi9i1Tn8QJbdBZCzrod6101-0ui-LhG5Fj4YFTagHDV1/exec';
  var KEY = 'ff_cart_v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var money = function (n) { return 'NT$' + Number(n || 0).toLocaleString('en-US'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var cart = function () { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  var save = function (c) { localStorage.setItem(KEY, JSON.stringify(c)); badge(); };
  function badge() {
    var n = cart().reduce(function (s, i) { return s + i.qty; }, 0), b = $('.ff-cartbadge');
    if (b) { b.textContent = n; b.hidden = !n; }
  }
  function api(action, data) {
    return fetch(API, { method: 'POST', body: JSON.stringify(Object.assign({ action: action }, data)) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || '發生錯誤，請稍後再試'); return j; });
  }

  // ---------- 商品頁 ----------
  function productPage(P) {
    var box = $('#ff-opts'), sel = [], fields = P.fields.length ? P.fields : [];
    var multi = P.variants.length > 1 || (P.variants[0] && P.variants[0].opts.length);
    function match() {
      return P.variants.filter(function (v) { return sel.every(function (s, i) { return s == null || v.opts[i] === s; }); });
    }
    function current() { var m = match(); return sel.length === fields.length && sel.every(function (s) { return s != null; }) ? m[0] : (!multi ? P.variants[0] : null); }
    function render() {
      if (multi) {
        box.innerHTML = fields.map(function (f, i) {
          var vals = []; P.variants.forEach(function (v) { if (v.opts[i] && vals.indexOf(v.opts[i]) < 0) vals.push(v.opts[i]); });
          return '<div class="ff-opt"><b>' + esc(f) + '</b>' + vals.map(function (val) {
            var ok = P.variants.some(function (v) { return v.opts[i] === val && v.stock && sel.every(function (s, j) { return j === i || s == null || v.opts[j] === s; }); });
            return '<button type="button" data-i="' + i + '" data-v="' + esc(val) + '" class="' + (sel[i] === val ? 'on' : '') + '"' + (ok ? '' : ' disabled') + '>' + esc(val) + '</button>';
          }).join('') + '</div>';
        }).join('');
      }
      var v = current(), pr = $('#ff-price'), add = $('#ff-add');
      if (v) {
        pr.innerHTML = money(v.price) + (v.was ? '<s>' + money(v.was) + '</s>' : '');
        add.disabled = !v.stock || !v.price; add.textContent = !v.stock ? '已售完' : (!v.price ? '請洽門市' : '加入購物車');
      } else { add.disabled = true; add.textContent = '請先選擇規格'; }
    }
    if (multi) { for (var i = 0; i < fields.length; i++) sel.push(null); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      var i = +b.dataset.i; sel[i] = sel[i] === b.dataset.v ? null : b.dataset.v; render();
    });
    $('#ff-add').addEventListener('click', function () {
      var v = current(); if (!v) return;
      var c = cart(), q = Math.max(1, Math.min(99, parseInt($('#ff-qty').value, 10) || 1));
      if (c.length && c.some(function (x) { return !!x.travel !== !!P.travel; })) {
        var m = $('#ff-msg'); m.className = 'ff-msg err'; m.textContent = '旅遊網卡要跟其他商品分開結帳，請先結帳或清空購物車。'; return;
      }
      var hit = c.filter(function (x) { return x.id === P.id && x.key === v.key; })[0];
      if (hit) hit.qty = Math.min(99, hit.qty + q); else c.push({ id: P.id, key: v.key, qty: q, travel: !!P.travel });
      save(c); var m2 = $('#ff-msg'); m2.className = 'ff-msg'; m2.innerHTML = '已加入購物車 ✓ <a href="/cart/">前往結帳</a>';
    });
    render();
  }

  // ---------- 購物車＋結帳 ----------
  var DEL = { store: ['門市自取（永和店）', '新北市永和區中山路一段2號，週一至週六 12:00–21:00'], esim: ['eSIM 寄到 Email', '請確認 Email 正確，eSIM 會寄到這個信箱'], tcat: ['黑貓宅急便', '台灣本島與部分離島'], sf: ['順豐宅配', ''] };
  var PAY = { store_pay: ['門市付款', '到門市取貨時付款（可刷卡）'], bank: ['銀行轉帳／ATM', '下單後會顯示匯款帳號，匯款後請告知後五碼'], travel_bank: ['銀行轉帳／ATM（旅遊網卡）', '下單後會顯示匯款帳號'] };
  function cartPage() {
    fetch('/shop/catalog.json').then(function (r) { return r.json(); }).then(function (CAT) {
      var byId = {}; CAT.products.forEach(function (p) { byId[p.id] = p; });
      var form = $('#ff-checkout');
      function lines() {
        return cart().map(function (i) {
          var p = byId[i.id], v = p && p.variants.filter(function (x) { return x.key === i.key; })[0];
          return p && v ? { i: i, p: p, v: v } : null;
        }).filter(Boolean);
      }
      function travelCart() { var L = lines(); return L.length > 0 && L.every(function (l) { return l.p.travel; }); }
      function opts() {
        var t = travelCart(), del = t ? ['esim', 'store', 'tcat', 'sf'] : ['store', 'tcat', 'sf'];
        var curD = (form.querySelector('[name=delivery]:checked') || {}).value;
        if (del.indexOf(curD) < 0) curD = del[0];
        $('#ff-del').innerHTML = del.map(function (k) {
          var fee = CAT.delivery[k] || 0;
          return '<label><input type="radio" name="delivery" value="' + k + '"' + (k === curD ? ' checked' : '') + '><span>' + DEL[k][0] + (fee ? '（運費 ' + money(fee) + '）' : '（免運費）') + (DEL[k][1] ? '<br><span class="sub">' + DEL[k][1] + '</span>' : '') + '</span></label>';
        }).join('');
        var pays = curD === 'store' ? ['store_pay', t ? 'travel_bank' : 'bank'] : [t ? 'travel_bank' : 'bank'];
        var curP = (form.querySelector('[name=payment]:checked') || {}).value;
        if (pays.indexOf(curP) < 0) curP = pays[0];
        $('#ff-pay').innerHTML = pays.map(function (k) {
          return '<label><input type="radio" name="payment" value="' + k + '"' + (k === curP ? ' checked' : '') + '><span>' + PAY[k][0] + '<br><span class="sub">' + PAY[k][1] + '</span></span></label>';
        }).join('');
        $('#ff-addr-wrap').hidden = !(curD === 'tcat' || curD === 'sf');
        form.address.required = !$('#ff-addr-wrap').hidden;
        total();
      }
      function total() {
        var sub = lines().reduce(function (s, l) { return s + l.v.price * l.i.qty; }, 0);
        var d = (form.querySelector('[name=delivery]:checked') || {}).value, fee = CAT.delivery[d] || 0;
        $('#ff-total').innerHTML = '商品小計 ' + money(sub) + '<br>運費 ' + money(fee) + '<br>總計 <b>' + money(sub + fee) + '</b>';
      }
      function draw() {
        var L = lines(), box = $('#ff-cart');
        if (!L.length) { box.innerHTML = '<p>購物車是空的。</p><a class="ff-btn" href="/products/">去逛逛</a>'; form.hidden = true; return; }
        box.innerHTML = L.map(function (l, n) {
          return '<div class="ff-line"><img src="' + esc(l.p.img) + '" alt=""><div><a href="' + esc(l.p.url) + '">' + esc(l.p.title) + '</a>' + (l.v.label ? '<div class="v">' + esc(l.v.label) + '</div>' : '') +
            '<div class="q"><button type="button" data-n="' + n + '" data-d="-1">−</button><span>' + l.i.qty + '</span><button type="button" data-n="' + n + '" data-d="1">＋</button> <button type="button" class="rm" data-n="' + n + '" data-d="x">移除</button></div>' +
            (l.v.stock ? '' : '<div class="ff-so">已售完，請移除</div>') + '</div><div>' + money(l.v.price * l.i.qty) + '</div></div>';
        }).join('');
        form.hidden = false; opts();
      }
      $('#ff-cart').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-n]'); if (!b) return;
        var c = cart(), L = lines(), it = L[+b.dataset.n].i, k = c.findIndex(function (x) { return x.id === it.id && x.key === it.key; });
        if (b.dataset.d === 'x') c.splice(k, 1); else c[k].qty = Math.max(1, Math.min(99, c[k].qty + (+b.dataset.d)));
        save(c); draw();
      });
      form.addEventListener('change', function (e) { if (e.target.name === 'delivery') opts(); else total(); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var L = lines(); if (!L.length) return;
        if (L.some(function (l) { return !l.v.stock; })) { msg('購物車裡有售完的商品，請先移除。', true); return; }
        var btn = $('#ff-submit'); btn.disabled = true; msg('送出中…');
        if (!form.dataset.rid) form.dataset.rid = Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
        var order = {
          requestId: form.dataset.rid,
          items: L.map(function (l) { return { productId: l.p.id, variantKey: l.v.key, qty: l.i.qty }; }),
          customer: { name: form.name.value.trim(), phone: form.phone.value.trim(), email: form.email.value.trim() },
          delivery: { method: form.querySelector('[name=delivery]:checked').value, address: form.address.value.trim() },
          payment: { method: form.querySelector('[name=payment]:checked').value },
          note: form.note.value.trim()
        };
        api('webOrderCreate', { order: order }).then(function (r) {
          save([]); form.hidden = true; $('#ff-cart').hidden = true;
          var d = $('#ff-done'); d.hidden = false;
          d.innerHTML = '<h2>訂單已送出 ✓</h2><p>訂單編號：<b>' + esc(r.id) + '</b>　總計 <b>' + money(r.total) + '</b></p>' +
            (r.payInfo ? '<div class="ff-box">' + esc(r.payInfo) + '</div>' : '') +
            '<p>訂單明細已寄到 ' + esc(order.customer.email) + '。可以到 <a href="/order/">查詢訂單</a> 看處理進度。</p>';
          window.scrollTo(0, 0);
        }).catch(function (err) { btn.disabled = false; msg(err.message + '（也可以直接 LINE 我們下單）', true); });
      });
      function msg(t, err) { var m = $('#ff-cmsg'); m.className = 'ff-msg' + (err ? ' err' : ''); m.textContent = t; }
      draw();
    });
  }

  // ---------- 查詢訂單 ----------
  function lookupPage() {
    var f = $('#ff-lookup'), out = $('#ff-lookup-out');
    f.addEventListener('submit', function (e) {
      e.preventDefault(); out.textContent = '查詢中…';
      api('webOrderLookup', { id: f.id.value.trim(), phone: f.phone.value.trim() }).then(function (r) {
        var o = r.order || {};
        out.innerHTML = '<div class="ff-box">訂單 ' + esc(o.id) + (o.createdAt ? '（' + esc(o.createdAt) + '）' : '') + '\n狀態：' + esc(o.status) +
          '\n取貨：' + esc(o.deliveryText || o.delivery) + (o.address ? '　' + esc(o.address) : '') + '\n付款：' + esc(o.paymentText || o.payment) +
          (o.tracking ? '\n物流單號：' + esc(o.tracking) : '') + '\n總計：' + money(o.total) + (o.payInfo ? '\n\n' + esc(o.payInfo) : '') +
          '\n\n' + (o.items || []).map(function (i) { return '・' + i.title + (i.label ? '（' + i.label + '）' : '') + ' × ' + i.qty; }).map(esc).join('\n') + '</div>';
      }).catch(function (err) { out.textContent = err.message; });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    badge();
    if (window.FF_PRODUCT) productPage(window.FF_PRODUCT);
    if ($('#ff-checkout')) cartPage();
    if ($('#ff-lookup')) lookupPage();
  });
})();
