/* Shop Desk – shared logic for dashboard, inventory, orders, reports, settings.
   Data is kept in localStorage, so every page sees the same products, orders and settings. */
   (function () {
    'use strict';
  
    var KEY = 'shopdesk.v1';
    var DAY = 864e5;
  
    /* ---------- small helpers ---------- */
    var $ = function (s, r) { return (r || document).querySelector(s); };
    var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
    var pad2 = function (n) { return String(n).padStart(2, '0'); };
    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function num(n) { n = Math.round(n * 100) / 100; return n.toLocaleString('en-US'); }
    function money(n) { return D.settings.currency + num(n); }
    function today() { return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  
    /* ---------- data ---------- */
    function seed() {
      var P = [
        ['Cola Drink', 'DR-001', 'Drinks', 25, 18],
        ['Fresh Milk', 'DA-014', 'Dairy', 42, 5],
        ['Loaf Bread', 'BK-006', 'Bakery', 55, 12],
        ['Instant Noodles', 'GR-022', 'Grocery', 15, 3],
        ['Brown Eggs', 'DA-009', 'Dairy', 95, 24],
        ['Sardines', 'CN-018', 'Canned Goods', 28, 7],
        ['Rice (5 kg)', 'GR-030', 'Grocery', 240, 4]
      ].map(function (a, i) { return { id: i + 1, name: a[0], sku: a[1], cat: a[2], price: a[3], stock: a[4] }; });
      var value = P.reduce(function (s, p) { return s + p.price * p.stock; }, 0);
      var low = P.filter(function (p) { return p.stock <= 5; }).length;
      function o(id, items, total, pay, date, st) { return { id: id, items: items, lines: [], total: total, pay: pay, date: date, status: st }; }
      return {
        v: 1, session: true,
        settings: {
          store: 'SepStore', phone: '0910 015 4609', email: 'josephcleofe30@gmail.com',
          address: 'Daet Camarines Norte, Philippines', currency: '₱', level: 5, dark: false,
          pay: { Cash: true, GCash: true, Maya: false }, pwDate: Date.now() - 30 * DAY
        },
        products: P, nextPid: P.length + 1,
        orders: [
          o('OR-1048', 'Cola Drink, Bread', 80, 'Cash', 'Nov 12, 2026', 'Completed'),
          o('OR-1047', 'Fresh Milk x2', 84, 'GCash', 'Nov 12, 2026', 'Completed'),
          o('OR-1046', 'Noodles x3, Eggs', 140, 'Cash', 'Nov 12, 2026', 'Pending'),
          o('OR-1045', 'Sardines, Rice', 73, 'GCash', 'Nov 11, 2026', 'Completed'),
          o('OR-1044', 'Bread, Milk', 97, 'Cash', 'Nov 11, 2026', 'Completed')
        ],
        stats: { sales: 4820, today: 24, done: 19, pend: 5 },
        /* offsets keep the numbers you already designed (124 products, 08 low, ₱24,680) */
        off: { prod: 124 - P.length, val: 24680 - value, low: 8 - low },
        rep: {
          sales: 0, orders: 0,
          sold: { 'Rice (5 kg)': 42, 'Fresh Milk': 36, 'Loaf Bread': 29, 'Cola Drink': 24, 'Instant Noodles': 21, 'Brown Eggs': 18, 'Sardines': 15 }
        }
      };
    }
    function load() {
      try { var d = JSON.parse(localStorage.getItem(KEY)); if (d && d.v === 1) return d; } catch (e) {}
      return seed();
    }
    var D = load();
    function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
    var isLow = function (p) { return p.stock <= D.settings.level; };
    var lowCount = function () { return D.off.low + D.products.filter(isLow).length; };
    var stockValue = function () { return D.off.val + D.products.reduce(function (s, p) { return s + p.price * p.stock; }, 0); };
  
    /* ---------- UI: toast, modal, confirm ---------- */
    var css = document.createElement('style');
    css.textContent = [
      'html.dark,html.dark body{background:#050505}',
      'html.dark .main{filter:invert(1) hue-rotate(180deg)}',
      'html.dark .main img{filter:invert(1) hue-rotate(180deg)}',
      '.sd-ov{position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:999;padding:20px}',
      '.sd-md{background:#fafafa;color:#121212;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-top:4px solid #002FA7;padding:32px;font-family:"Inter",Arial,sans-serif}',
      'html.dark .sd-md{background:#1c1c1c;color:#fafafa}',
      '.sd-md h3{font-family:"Playfair Display",serif;font-size:32px;margin-bottom:20px}',
      '.sd-md label{display:block;font-family:"JetBrains Mono",monospace;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#6b6b6b;margin:16px 0 4px}',
      '.sd-md input,.sd-md select{width:100%;padding:10px 0;border:none;border-bottom:1px solid currentColor;background:none;color:inherit;font-family:"JetBrains Mono",monospace;font-size:14px;outline:none}',
      '.sd-md input:focus,.sd-md select:focus{border-bottom-color:#002FA7}',
      '.sd-md select option{color:#121212}',
      '.sd-row2{display:flex;gap:20px}.sd-row2>div{flex:1}',
      '.sd-err{color:#c0182b;font-family:"JetBrains Mono",monospace;font-size:12px;min-height:18px;margin-top:14px}',
      '.sd-ft{display:flex;gap:12px;justify-content:flex-end;margin-top:12px}',
      '.sd-btn{padding:12px 22px;border:1px solid #002FA7;background:#002FA7;color:#fff;font-family:"JetBrains Mono",monospace;font-size:12px;text-transform:uppercase;letter-spacing:1.5px;cursor:pointer}',
      '.sd-btn:hover{background:#121212;border-color:#121212}',
      '.sd-btn.ghost{background:none;color:inherit;border-color:currentColor}',
      '.sd-btn.ghost:hover{background:#121212;color:#fff}',
      '.sd-btn.danger{background:#c0182b;border-color:#c0182b}',
      '.sd-line{display:flex;gap:12px;align-items:flex-end;margin-top:10px}',
      '.sd-line select{flex:1}.sd-line input{width:70px}',
      '.sd-x{border:none;background:none;color:inherit;font-size:22px;cursor:pointer;padding:0 6px}',
      '.sd-total{font-family:"Playfair Display",serif;font-size:26px;margin-top:20px}',
      '.sd-ph{width:84px;height:72px;display:flex;align-items:center;justify-content:center;background:#fff;border:1px solid #ddd;font-family:"Playfair Display",serif;font-size:28px;color:#002FA7}',
      '.sd-empty{text-align:center;color:#6b6b6b;font-family:"JetBrains Mono",monospace;font-size:13px;padding:40px 0!important}',
      '.sd-toast{position:fixed;right:24px;bottom:24px;background:#121212;color:#fff;border-left:4px solid #3D6BFF;padding:14px 20px;font-family:"JetBrains Mono",monospace;font-size:13px;z-index:1000;opacity:0;transform:translateY(10px);transition:.25s}',
      '.sd-toast.show{opacity:1;transform:none}',
      'tbody tr[data-id],.top-list li[data-go],.sd-click{cursor:pointer}',
      '.sd-dl{font-family:"JetBrains Mono",monospace;font-size:14px;line-height:2}'
    ].join('\n');
    document.head.appendChild(css);
  
    var toastTimer;
    function toast(msg) {
      var t = $('.sd-toast') || document.body.appendChild(Object.assign(document.createElement('div'), { className: 'sd-toast' }));
      t.textContent = msg; t.classList.add('show');
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
    }
    function closeModal() { var o = $('.sd-ov'); if (o) o.remove(); }
    function showErr(o, msg) { $('.sd-err', o).textContent = msg; return false; }
    function modal(title, body, buttons) {
      closeModal();
      var o = document.createElement('div');
      o.className = 'sd-ov';
      o.innerHTML = '<div class="sd-md" role="dialog" aria-modal="true"><h3>' + title + '</h3><div>' + body + '</div><div class="sd-err"></div><div class="sd-ft"></div></div>';
      var primary;
      buttons.forEach(function (b, i) {
        var x = document.createElement('button');
        x.type = 'button'; x.className = 'sd-btn ' + (b.cls || ''); x.textContent = b.label;
        x.onclick = function () { if (b.fn && b.fn(o) === false) return; closeModal(); };
        if (i === buttons.length - 1) primary = x;
        $('.sd-ft', o).appendChild(x);
      });
      o.addEventListener('mousedown', function (e) { if (e.target === o) closeModal(); });
      o.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); primary.click(); } });
      document.body.appendChild(o);
      var f = $('input,select', o); if (f) f.focus();
      return o;
    }
    function confirmBox(title, msg, label, fn) {
      modal(title, '<p>' + msg + '</p>', [{ label: 'Cancel', cls: 'ghost' }, { label: label, cls: 'danger', fn: function () { fn(); } }]);
    }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
  
    /* ---------- order actions (shared by dashboard + orders) ---------- */
    function createOrder(lines, pay) {
      var total = 0;
      lines.forEach(function (l) {
        var p = D.products.filter(function (x) { return x.id === l.pid; })[0];
        p.stock -= l.qty; total += p.price * l.qty;
        D.rep.sold[p.name] = (D.rep.sold[p.name] || 0) + l.qty;
      });
      var max = D.orders.reduce(function (m, o) { return Math.max(m, parseInt(o.id.slice(3), 10) || 0); }, 1000);
      var order = {
        id: 'OR-' + (max + 1), lines: lines, total: total, pay: pay, date: today(), status: 'Pending',
        items: lines.map(function (l) { return l.qty > 1 ? l.name + ' x' + l.qty : l.name; }).join(', ')
      };
      D.orders.unshift(order);
      D.stats.today++; D.stats.pend++; D.rep.orders++;
      save(); return order;
    }
    function setStatus(o, st) {
      if (o.status === st) return;
      var sign = st === 'Completed' ? 1 : -1;
      D.stats.done += sign; D.stats.pend -= sign;
      D.stats.sales += sign * o.total; D.rep.sales += sign * o.total;
      o.status = st; save();
    }
    function removeOrder(o) {
      if (o.status === 'Completed') { D.stats.done--; D.stats.sales -= o.total; D.rep.sales -= o.total; } else { D.stats.pend--; }
      D.stats.today--; D.rep.orders--;
      o.lines.forEach(function (l) {
        var p = D.products.filter(function (x) { return x.id === l.pid; })[0];
        if (p) p.stock += l.qty;
        if (D.rep.sold[l.name]) D.rep.sold[l.name] -= l.qty;
      });
      D.orders = D.orders.filter(function (x) { return x !== o; });
      save();
    }
    function newOrderModal(after) {
      var methods = Object.keys(D.settings.pay).filter(function (k) { return D.settings.pay[k]; });
      if (!D.products.some(function (p) { return p.stock > 0; })) return toast('No products in stock.');
      if (!methods.length) return toast('Turn on a payment method in Settings first.');
      function line() {
        return '<div class="sd-line"><select class="l-p">' + D.products.map(function (p) {
          return '<option value="' + p.id + '"' + (p.stock < 1 ? ' disabled' : '') + '>' + esc(p.name) + ' · ' + money(p.price) + ' (' + p.stock + ' left)</option>';
        }).join('') + '</select><input class="l-q" type="number" min="1" step="1" value="1"><button type="button" class="sd-x" title="Remove">×</button></div>';
      }
      var o = modal('New Order',
        '<label>Items</label><div id="sd-lines">' + line() + '</div>' +
        '<button type="button" class="sd-btn ghost" id="sd-add" style="margin-top:14px">+ Add item</button>' +
        '<label>Payment</label><select id="sd-pay">' + methods.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select>' +
        '<div class="sd-total" id="sd-tot"></div>',
        [{ label: 'Cancel', cls: 'ghost' }, {
          label: 'Create Order', fn: function (o) {
            var map = {};
            $$('.sd-line', o).forEach(function (r) {
              var pid = +$('.l-p', r).value, q = parseInt($('.l-q', r).value, 10);
              map[pid] = (map[pid] || 0) + (q > 0 ? q : 0);
            });
            var lines = [];
            for (var pid in map) {
              var p = D.products.filter(function (x) { return x.id === +pid; })[0];
              if (map[pid] < 1) return showErr(o, 'Quantity must be at least 1.');
              if (map[pid] > p.stock) return showErr(o, 'Only ' + p.stock + ' of ' + p.name + ' left.');
              lines.push({ pid: p.id, name: p.name, qty: map[pid] });
            }
            var ord = createOrder(lines, $('#sd-pay', o).value);
            toast(ord.id + ' created.'); after && after();
          }
        }]);
      function total() {
        var t = 0;
        $$('.sd-line', o).forEach(function (r) {
          var p = D.products.filter(function (x) { return x.id === +$('.l-p', r).value; })[0], q = parseInt($('.l-q', r).value, 10);
          if (p && q > 0) t += p.price * q;
        });
        $('#sd-tot', o).textContent = 'Total: ' + money(t);
      }
      o.addEventListener('input', total); o.addEventListener('change', total);
      $('#sd-add', o).onclick = function () { $('#sd-lines', o).insertAdjacentHTML('beforeend', line()); total(); };
      o.addEventListener('click', function (e) {
        if (e.target.classList.contains('sd-x') && $$('.sd-line', o).length > 1) { e.target.parentNode.remove(); total(); }
      });
      total();
    }
    function orderDetail(id, after) {
      var o = D.orders.filter(function (x) { return x.id === id; })[0]; if (!o) return;
      var done = o.status === 'Completed';
      modal(esc(o.id),
        '<div class="sd-dl">Items: ' + esc(o.items) + '<br>Total: ' + money(o.total) + '<br>Payment: ' + esc(o.pay) + '<br>Date: ' + esc(o.date) + '<br>Status: ' + o.status + '</div>',
        [{ label: 'Delete', cls: 'danger', fn: function () { setTimeout(function () { confirmBox('Delete ' + o.id + '?', 'This removes the order and returns its items to stock.', 'Delete', function () { removeOrder(o); toast('Order deleted.'); after && after(); }); }, 0); } },
         { label: 'Close', cls: 'ghost' },
         { label: done ? 'Mark Pending' : 'Mark Completed', fn: function () { setStatus(o, done ? 'Pending' : 'Completed'); toast(o.id + ' is now ' + o.status.toLowerCase() + '.'); after && after(); } }]);
    }
    function orderRow(o, full) {
      return '<tr data-id="' + esc(o.id) + '"><td class="order-id">' + esc(o.id) + '</td><td class="items">' + esc(o.items) + '</td><td class="mono">' + money(o.total) + '</td>' +
        (full ? '<td>' + esc(o.pay) + '</td><td class="mono">' + esc(o.date) + '</td>' : '') +
        '<td><span class="badge ' + (o.status === 'Completed' ? 'done' : 'pending') + '">' + o.status + '</span></td></tr>';
    }
    function setStats(vals) { $$('.stat .value').forEach(function (el, i) { if (vals[i] !== undefined) el.textContent = vals[i]; }); }
  
    /* ---------- pages ---------- */
    var pages = {};
  
    pages.dashboard = function () {
      var tbody = $('tbody'), list = $('.low-list');
      function render() {
        setStats([money(D.stats.sales), D.stats.today, pad2(lowCount())]);
        tbody.innerHTML = D.orders.slice(0, 4).map(function (o) { return orderRow(o, false); }).join('') || '<tr><td colspan="4" class="sd-empty">No orders yet.</td></tr>';
        var low = D.products.filter(isLow).sort(function (a, b) { return a.stock - b.stock; }).slice(0, 3);
        list.innerHTML = low.map(function (p, i) {
          return '<li data-go="inventory.html"><span class="rank">' + pad2(i + 1) + '</span><span class="name">' + esc(p.name) + '</span><span class="sold">' + p.stock + ' left</span></li>';
        }).join('') || '<li><span class="name">Everything is well stocked.</span></li>';
      }
      $('.add-btn').onclick = function () { newOrderModal(render); };
      tbody.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-id]'); if (tr) orderDetail(tr.dataset.id, render); });
      list.addEventListener('click', function (e) { var li = e.target.closest('li[data-go]'); if (li) location.href = li.dataset.go; });
      render();
    };
  
    pages.inventory = function () {
      var tbody = $('tbody'), q = $('.search-box input'), cat = $('.category-box select');
      var BASE = ['Drinks', 'Dairy', 'Bakery', 'Grocery', 'Canned Goods'];
      function cats() {
        var all = BASE.slice();
        D.products.forEach(function (p) { if (all.indexOf(p.cat) < 0) all.push(p.cat); });
        return all;
      }
      function render() {
        var keep = cat.value;
        cat.innerHTML = '<option>All Categories</option>' + cats().map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
        cat.value = cats().concat('All Categories').indexOf(keep) >= 0 ? keep : 'All Categories';
        var t = q.value.trim().toLowerCase();
        var rows = D.products.filter(function (p) {
          return (cat.value === 'All Categories' || p.cat === cat.value) &&
            (!t || (p.name + ' ' + p.sku + ' ' + p.cat).toLowerCase().indexOf(t) >= 0);
        });
        tbody.innerHTML = rows.map(function (p) {
          var low = isLow(p);
          return '<tr data-id="' + p.id + '"><td><div class="product"><img src="' + slug(p.name) + '.png" alt="' + esc(p.name) + '" onerror="this.outerHTML=\'<div class=sd-ph>\'+this.alt.charAt(0)+\'</div>\'"><span>' + esc(p.name) + '</span></div></td>' +
            '<td>' + esc(p.sku) + '</td><td>' + esc(p.cat) + '</td><td>' + money(p.price) + '</td><td class="center">' + p.stock + '</td>' +
            '<td><span class="badge ' + (low ? 'low' : 'in') + '">' + (low ? 'Low Stock' : 'In Stock') + '</span></td></tr>';
        }).join('') || '<tr><td colspan="6" class="sd-empty">No products found.</td></tr>';
        setStats([D.off.prod + D.products.length, pad2(lowCount()), money(stockValue())]);
      }
      function form(p) {
        p = p || { name: '', sku: '', cat: '', price: '', stock: '' };
        var isNew = !p.id;
        var btns = [{ label: 'Cancel', cls: 'ghost' }];
        if (!isNew) btns.unshift({ label: 'Delete', cls: 'danger', fn: function () {
          setTimeout(function () { confirmBox('Delete ' + esc(p.name) + '?', 'This removes the product from inventory.', 'Delete', function () {
            D.products = D.products.filter(function (x) { return x !== p; }); save(); render(); toast('Product deleted.'); }); }, 0); } });
        btns.push({ label: isNew ? 'Add Product' : 'Save', fn: function (o) {
          var v = function (id) { return $('#' + id, o).value.trim(); };
          var name = v('f-name'), sku = v('f-sku').toUpperCase(), c = v('f-cat'), price = parseFloat(v('f-price')), stock = parseInt(v('f-stock'), 10);
          if (!name || !sku || !c) return showErr(o, 'Name, SKU and category are required.');
          if (D.products.some(function (x) { return x !== p && x.sku === sku; })) return showErr(o, 'That SKU is already used.');
          if (!(price >= 0)) return showErr(o, 'Enter a valid price.');
          if (!(stock >= 0)) return showErr(o, 'Enter a valid stock number (0 or more).');
          if (isNew) { D.products.push({ id: D.nextPid++, name: name, sku: sku, cat: c, price: price, stock: stock }); }
          else { p.name = name; p.sku = sku; p.cat = c; p.price = price; p.stock = stock; }
          save(); render(); toast(isNew ? 'Product added.' : 'Product updated.');
        } });
        modal(isNew ? 'Add Product' : 'Edit Product',
          '<label>Product name</label><input id="f-name" value="' + esc(p.name) + '">' +
          '<div class="sd-row2"><div><label>SKU</label><input id="f-sku" value="' + esc(p.sku) + '"></div>' +
          '<div><label>Category</label><input id="f-cat" list="f-cats" value="' + esc(p.cat) + '"><datalist id="f-cats">' + cats().map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist></div></div>' +
          '<div class="sd-row2"><div><label>Price (' + esc(D.settings.currency) + ')</label><input id="f-price" type="number" min="0" step="0.01" value="' + p.price + '"></div>' +
          '<div><label>Stock</label><input id="f-stock" type="number" min="0" step="1" value="' + p.stock + '"></div></div>', btns);
      }
      $('.add-btn').onclick = function () { form(); };
      q.addEventListener('input', render); cat.addEventListener('change', render);
      tbody.addEventListener('click', function (e) {
        var tr = e.target.closest('tr[data-id]'); if (!tr) return;
        form(D.products.filter(function (x) { return x.id === +tr.dataset.id; })[0]);
      });
      render();
    };
  
    pages.orders = function () {
      var tbody = $('tbody'), q = $('.search-box input'), st = $('.category-box select'), note = $('.table-note');
      function render() {
        setStats([D.stats.today, D.stats.done, pad2(D.stats.pend)]);
        var t = q.value.trim().toLowerCase();
        var rows = D.orders.filter(function (o) {
          return (st.value === 'All Status' || o.status === st.value) &&
            (!t || (o.id + ' ' + o.items + ' ' + o.pay + ' ' + o.date).toLowerCase().indexOf(t) >= 0);
        });
        tbody.innerHTML = rows.map(function (o) { return orderRow(o, true); }).join('') || '<tr><td colspan="6" class="sd-empty">No orders found.</td></tr>';
        note.textContent = 'Showing ' + rows.length + ' of ' + D.orders.length + ' orders';
      }
      $('.add-btn').onclick = function () { newOrderModal(render); };
      q.addEventListener('input', render); st.addEventListener('change', render);
      tbody.addEventListener('click', function (e) { var tr = e.target.closest('tr[data-id]'); if (tr) orderDetail(tr.dataset.id, render); });
      render();
    };
  
    pages.reports = function () {
      var R = {
        '7': { label: 'Last 7 Days', note: 'Sales per day, last 7 days', labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], vals: [3090, 5260, 4460, 6400, 8230, 11440, 9380], orders: 326, mult: 1 },
        '30': { label: 'Last 30 Days', note: 'Sales per week, last 30 days', labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'], vals: [41200, 46800, 52100, 48260], orders: 1274, mult: 4 },
        'm': { label: 'This Month', note: 'Sales per week, this month', labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'], vals: [36500, 41900, 39200, 22700], orders: 950, mult: 3 }
      };
      var sel = $('.range-box select');
      sel.innerHTML = Object.keys(R).map(function (k) { return '<option value="' + k + '">' + R[k].label + '</option>'; }).join('');
      function calc() {
        var r = R[sel.value];
        var sales = r.vals.reduce(function (a, b) { return a + b; }, 0) + D.rep.sales;
        var orders = r.orders + D.rep.orders;
        var top = Object.keys(D.rep.sold).map(function (n) { return [n, Math.round(D.rep.sold[n] * r.mult)]; })
          .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
        return { r: r, sales: sales, orders: orders, avg: orders ? Math.round(sales / orders) : 0, top: top };
      }
      function render() {
        var c = calc(), r = c.r, max = Math.max.apply(null, r.vals);
        setStats([money(c.sales), num(c.orders), money(c.avg)]);
        $('.panel.chart .note').textContent = r.note;
        $('.bars').innerHTML = r.vals.map(function (v, i) {
          return '<div class="bar-col"><div class="bar" style="height:' + (v / max * 100) + '%" title="' + r.labels[i] + ': ' + money(v) + '"></div></div>';
        }).join('');
        $('.days').innerHTML = r.labels.map(function (l) { return '<span>' + l + '</span>'; }).join('');
        $('.top-list').innerHTML = c.top.map(function (t, i) {
          return '<li><span class="rank">' + pad2(i + 1) + '</span><span class="name">' + esc(t[0]) + '</span><span class="sold">' + t[1] + ' sold</span></li>';
        }).join('');
      }
      function exportCsv() {
        var c = calc(), r = c.r, q = function (s) { return '"' + String(s).replace(/"/g, '""') + '"'; };
        var rows = [['Shop Desk report', r.label], ['Generated', today()], [], ['Total sales', c.sales], ['Orders', c.orders], ['Average order', c.avg], [], ['Period', 'Sales']];
        r.labels.forEach(function (l, i) { rows.push([l, r.vals[i]]); });
        rows.push([], ['Top products', 'Units sold']);
        c.top.forEach(function (t) { rows.push(t); });
        var csv = rows.map(function (x) { return x.map(q).join(','); }).join('\r\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        a.download = 'shopdesk-report-' + sel.value + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
        toast('Report exported.');
      }
      sel.addEventListener('change', render);
      $('.add-btn').onclick = exportCsv;
      render();
    };
  
    pages.settings = function () {
      var S = D.settings, f = function (id) { return $('#' + id); };
      ['store', 'phone', 'email', 'address', 'level'].forEach(function (k) { f(k).value = S[k]; });
      f('currency').value = S.currency;
      var rows = {};
      $$('.row').forEach(function (r) { rows[$('.title', r).textContent.trim()] = r; });
      var sw = function (name) { return $('.switch input', rows[name]); };
      var maya = sw('Maya'); maya.removeAttribute('onclick');
  
      function stats() {
        var on = Object.keys(S.pay).filter(function (k) { return S.pay[k]; }).length;
        setStats([1, on, pad2(S.level)]);
      }
      function pwText() {
        var d = Math.floor((Date.now() - S.pwDate) / DAY);
        $('.desc', rows.Password).textContent = d < 1 ? 'Last changed today' : 'Last changed ' + d + ' day' + (d > 1 ? 's' : '') + ' ago';
      }
      var dm = sw('Darkmode'); dm.checked = !!S.dark;
      dm.addEventListener('change', function () { S.dark = dm.checked; save(); applyTheme(); });
      ['Cash', 'GCash', 'Maya'].forEach(function (m) {
        var c = sw(m); c.checked = !!S.pay[m];
        c.addEventListener('change', function () { S.pay[m] = c.checked; save(); stats(); toast(m + (c.checked ? ' enabled.' : ' disabled.')); });
      });
  
      function saveProfile() {
        var v = function (id) { return f(id).value.trim(); };
        if (!v('store')) return toast('Store name is required.');
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return toast('Enter a valid email address.');
        var lvl = parseInt(v('level'), 10);
        if (!(lvl >= 0)) return toast('Low stock level must be 0 or more.');
        S.store = v('store'); S.phone = v('phone'); S.email = v('email'); S.address = v('address');
        S.currency = f('currency').value; S.level = lvl;
        save(); common(); stats(); toast('Settings saved.');
      }
      $('.add-btn').onclick = saveProfile;
      $('form').addEventListener('submit', function (e) { e.preventDefault(); saveProfile(); });
  
      $('.ghost-btn', rows.Password).onclick = function () {
        modal('Change Password',
          '<label>New password</label><input id="pw1" type="password" autocomplete="new-password"><label>Confirm password</label><input id="pw2" type="password" autocomplete="new-password">',
          [{ label: 'Cancel', cls: 'ghost' }, { label: 'Update', fn: function (o) {
            var a = $('#pw1', o).value, b = $('#pw2', o).value;
            if (a.length < 8) return showErr(o, 'Use at least 8 characters.');
            if (a !== b) return showErr(o, 'Passwords do not match.');
            S.pwDate = Date.now(); save(); pwText(); toast('Password updated.');
          } }]);
      };
      $('.ghost-btn', rows.Session).onclick = function () {
        confirmBox('Log out?', 'You will need to sign in again to use Shop Desk.', 'Log Out', function () { D.session = false; save(); guard(); });
      };
      pwText(); stats();
    };
  
    /* ---------- shared startup ---------- */
    function applyTheme() { document.documentElement.classList.toggle('dark', !!D.settings.dark); }
    function common() {
      var seps = $('.seps'); if (seps) seps.textContent = D.settings.store;
      var h = $('.topbar h1'); if (h) document.title = D.settings.store + ' - ' + h.textContent;
    }
    function guard() {
      var l = $('.sd-lock'); if (l) l.remove();
      if (D.session !== false) return;
      var o = document.createElement('div');
      o.className = 'sd-ov sd-lock'; o.style.background = '#121212'; o.style.zIndex = 2000;
      o.innerHTML = '<div class="sd-md"><h3>Logged out</h3><p>You have been signed out of ' + esc(D.settings.store) + '.</p><div class="sd-ft"><button class="sd-btn" type="button">Sign In</button></div></div>';
      $('button', o).onclick = function () { D.session = true; save(); o.remove(); };
      document.body.appendChild(o);
    }
  
    function init() {
      applyTheme(); common(); guard();
      var a = $('.nav a.active'); if (!a) return;
      var page = a.getAttribute('href').replace('.html', '');
      if (pages[page]) pages[page]();
    }
    window.addEventListener('storage', function (e) { if (e.key === KEY) location.reload(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  })();