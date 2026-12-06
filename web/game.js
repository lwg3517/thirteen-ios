/* 十三张 对局浮层：摆牌（30 秒 / 推荐 / 手动调整）+ 开牌比牌（全员牌面正对自己 / 打枪 / 全垒打）
 * 挂在 overlay.js 的 #t13 根节点下（已整体旋转成横屏），内部按 812×375 设计后等比缩放。
 * 依赖 window.Rules13（rules13.js）做本地牌型判断。 */
(function () {
  var W = 812, H = 375;
  var CAT = ['乌龙', '对子', '两对', '三条', '顺子', '同花', '葫芦', '铁支', '同花顺'];
  var SND = ['wulong', 'duizi', 'liangdui', 'santiao', 'shunzi', 'tonghua', 'hulu', 'zhadan', 'tonghuashun'];
  var atlas = {};      // 'cards' / 'thirteen' → frames
  function loadAtlas(name, json) {
    var x = new XMLHttpRequest();
    x.open('GET', json); x.onload = function () { try { atlas[name] = JSON.parse(x.responseText).frames; } catch (e) { } }; x.send();
  }
  loadAtlas('cards', 'resource/assets/Cards/cards.json');
  loadAtlas('thirteen', 'resource/assets/thirteen/thirteen.json');
  var SHEET = { cards: ['resource/assets/Cards/cards.png', 1024, 2048], thirteen: ['resource/assets/thirteen/thirteen.png', 1024, 1024] };
  (function () {   // 读 thirteen.png 实际尺寸
    var im = new Image(); im.onload = function () { SHEET.thirteen[1] = im.naturalWidth; SHEET.thirteen[2] = im.naturalHeight; }; im.src = SHEET.thirteen[0];
    var im2 = new Image(); im2.onload = function () { SHEET.cards[1] = im2.naturalWidth; SHEET.cards[2] = im2.naturalHeight; }; im2.src = SHEET.cards[0];
  })();
  // 精灵：返回一个 div，宽 w（高按比例，或指定 h）
  function sprite(sheet, frame, w, h) {
    var d = document.createElement('div'), f = atlas[sheet] && atlas[sheet][frame];
    d.className = 'spr';
    if (!f) { d.style.width = w + 'px'; d.style.height = (h || w * 1.25) + 'px'; d.textContent = frame; return d; }
    var sx = w / f.w, sy = (h || f.h * sx) / f.h, S = SHEET[sheet];
    d.style.width = w + 'px'; d.style.height = (h || f.h * sx) + 'px';
    d.style.backgroundImage = 'url(' + S[0] + ')';
    d.style.backgroundSize = (S[1] * sx) + 'px ' + (S[2] * sy) + 'px';
    d.style.backgroundPosition = (-f.x * sx) + 'px ' + (-f.y * sy) + 'px';
    return d;
  }
  var urlOf = {};    // 牌值 → 'hearts_1'
  function cardEl(v, w) { var d = sprite('cards', v == null ? 'hide_card' : urlOf[v], w, w * 158 / 126); d.classList.add('card'); return d; }
  function typeEl(cat, w) { return sprite('thirteen', 'type' + (cat + 1), w || 62); }
  function play(name) { try { var a = new Audio('resource/assets/Sound/' + name + '.mp3'); a.play().catch(function () { }); } catch (e) { } }
  function el(tag, cls, txt, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; if (parent) parent.appendChild(e); return e; }
  function sgn(n) { return n > 0 ? '+' + n : '' + n; }

  var css = '' +
    '#t13g{position:absolute;left:0;top:0;width:812px;height:375px;transform-origin:0 0;pointer-events:auto;display:none;color:#fff;font-family:-apple-system,"PingFang SC",sans-serif;-webkit-user-select:none;user-select:none}' +
    '#t13gbg{position:absolute;inset:0;background:#0b5a3f;pointer-events:auto;display:none}' +
    '#t13g .spr{background-repeat:no-repeat;flex:none}' +
    '#t13g .card{border-radius:5px;box-shadow:0 1px 3px rgba(0,0,0,.45);transition:transform .15s,margin .15s}' +
    '#t13g .ab{position:absolute}' +
    '#t13g .row{position:absolute;left:8px;height:72px;display:flex;align-items:center;gap:4px;padding:2px 6px;border-radius:12px;background:rgba(255,255,255,.12)}' +
    '#t13g .row.tgt{background:rgba(255,210,90,.28);outline:2px dashed #ffd25a}' +
    '#t13g .row .lab{width:34px;font-size:14px;font-weight:700;color:#e6fff4;text-align:center;line-height:1.2}' +
    '#t13g .slot{width:52px;height:66px;border-radius:5px;background:rgba(0,0,0,.18);border:1px dashed rgba(255,255,255,.35)}' +
    '#t13g .sel{transform:translateY(-10px);outline:3px solid #ffd25a;outline-offset:-1px}' +
    '#t13g .rtype{min-width:96px;height:40px;display:flex;align-items:center;justify-content:center;font-size:13px}' +
    '#t13g .bad{color:#ff6b6b;font-weight:700}' +
    '#t13g .hand{position:absolute;left:8px;top:258px;width:520px;height:110px}' +
    '#t13g .hand .card{position:absolute;top:22px}' +
    '#t13g .panel{position:absolute;left:540px;top:8px;width:264px;height:359px;display:flex;flex-direction:column;gap:6px}' +
    '#t13g .rec{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;background:rgba(0,0,0,.22);border-radius:12px;padding:4px}' +
    '#t13g .rec div{padding:7px 8px;border-radius:9px;font-size:13px;margin:3px 0;background:rgba(255,255,255,.1)}' +
    '#t13g .rec div.on{background:#4299d6}#t13g .rec div b{color:#ffd25a;margin-right:4px}' +
    '#t13g .btns{display:flex;gap:6px;flex-wrap:wrap}' +
    '#t13g .b{flex:1;border:0;border-radius:14px;padding:9px 0;font-size:14px;color:#fff;background:#4a7d6a}' +
    '#t13g .b:disabled{opacity:.4}#t13g .b.go{background:#72c753;font-size:17px;font-weight:700;flex-basis:100%}' +
    '#t13g .cd{position:absolute;right:274px;top:8px;width:46px;height:46px;border-radius:50%;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700}' +
    '#t13g .cd.warn{background:#d9534f}' +
    '#t13g .tip{position:absolute;left:8px;top:236px;font-size:12px;color:#bfe;}' +
    '#t13g .spc{position:absolute;left:140px;top:236px;font-size:13px;color:#ffd25a;font-weight:700}' +
    /* 比牌桌 */
    '#t13g .pl{position:absolute;width:250px;height:165px}' +
    '#t13g .pl .nm{height:18px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-left:18px}' +
    '#t13g .pl .nm i{font-style:normal;color:#ffd25a;margin-left:6px}' +
    '#t13g .pl .dr{height:47px;display:flex;align-items:center;gap:4px;border-radius:8px;transition:background .3s}' +
    '#t13g .pl .dr.hot{background:rgba(255,210,90,.3)}' +
    '#t13g .pl .rk{width:14px;font-size:11px;color:#9fd;text-align:center}' +
    '#t13g .pl .cs{display:flex;width:124px}#t13g .pl .cs .card{margin-right:-12px}' +
    '#t13g .pl .ty{width:56px;height:30px;display:flex;align-items:center}' +
    '#t13g .pl .sc{font-size:15px;font-weight:700;min-width:30px}' +
    '#t13g .pos{color:#ffd25a}#t13g .neg{color:#9fd3ff}' +
    '#t13g .pl .st{position:absolute;left:50px;top:70px;font-size:14px;background:rgba(0,0,0,.5);padding:4px 10px;border-radius:12px}' +
    '#t13g .pl .big{position:absolute;left:30px;top:60px;font-size:24px;font-weight:800;color:#ffd25a;text-shadow:0 2px 4px #000}' +
    '#t13g .gunv{position:absolute;right:62px;top:-1px;font-size:13px;font-weight:700;background:rgba(0,0,0,.45);padding:1px 6px;border-radius:8px}' +
    '#t13g .tot{position:absolute;right:4px;top:-4px;font-size:20px;font-weight:800;text-shadow:0 2px 4px #000}' +
    '#t13g .ctr{position:absolute;left:256px;top:170px;width:300px;text-align:center;font-size:20px;font-weight:800;color:#ffd25a;text-shadow:0 2px 6px #000;pointer-events:none}' +
    '#t13g .fx{position:absolute;pointer-events:none;transition:all .35s}' +
    '@keyframes t13pop{0%{transform:scale(.3);opacity:0}60%{transform:scale(1.15);opacity:1}100%{transform:scale(1)}}' +
    '#t13g .pop{animation:t13pop .35s ease-out}' +
    '@keyframes t13kick{0%{transform:rotate(0)}30%{transform:rotate(-14deg)}100%{transform:rotate(0)}}' +
    '#t13g .kick{animation:t13kick .25s ease-out 3}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var g, bg, state = null;
  function mount() {
    if (g) return true;
    var root = document.getElementById('t13'); if (!root) return false;
    bg = el('div'); bg.id = 't13gbg'; root.insertBefore(bg, root.firstChild);
    g = el('div'); g.id = 't13g'; root.insertBefore(g, bg.nextSibling);
    window.addEventListener('resize', fit); fit();
    return true;
  }
  function fit() {
    if (!g) return;
    var root = document.getElementById('t13');
    var rw = root.clientWidth || window.innerHeight, rh = root.clientHeight || window.innerWidth;
    // 竖屏手机横着玩：浮层的左边 = 屏幕顶部（刘海/灵动岛/状态栏），右边 = 屏幕底部（Home 条）
    var pr = document.createElement('div');
    pr.style.cssText = 'position:fixed;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
    document.body.appendChild(pr);
    var cs = getComputedStyle(pr), top = Math.max(parseFloat(cs.paddingTop) || 0, 24), bot = Math.max(parseFloat(cs.paddingBottom) || 0, 8);
    pr.remove();
    var aw = rw - top - bot, s = Math.min(aw / W, rh / H);
    g.style.transform = 'translate(' + (top + (aw - W * s) / 2) + 'px,' + ((rh - H * s) / 2) + 'px) scale(' + s + ')';
  }
  function show(on) { mount(); g.style.display = bg.style.display = on ? 'block' : 'none'; if (on) fit(); }
  function clear() { if (g) g.innerHTML = ''; }

  /* ======================= 摆牌 ======================= */
  // opt: { cards:[{val,url}], ways, seconds, special, onSubmit(duns|null, wayIndex) }
  function startArrange(opt) {
    mount(); clear(); show(true);
    opt.cards.forEach(function (c) { urlOf[c.val] = c.url.replace('cards_json.', ''); });
    var R = window.Rules13;
    var S = state = {
      opt: opt, place: {}, sel: {}, sortBySuit: false, rec: -1, done: false,
      left: opt.seconds || 30, timer: null
    };
    opt.cards.forEach(function (c) { S.place[c.val] = -1; });   // -1 手牌, 0 头, 1 中, 2 尾
    var CAP = [3, 5, 5], NAME = ['头墩', '中墩', '尾墩'];

    var rows = [], cd = el('div', 'cd', '' + S.left, g);
    el('div', 'tip', '拖牌到任意墩/牌上即可放入或对调；也可点选一张再点另一张对调，点选后点墩放入', g);
    if (opt.special) el('div', 'spc', '★ 特殊牌型「' + opt.special + '」直接收分', g);
    for (var k = 0; k < 3; k++) {
      (function (k) {
        var r = el('div', 'row', null, g); r.style.top = (8 + k * 76) + 'px';
        r.onclick = function (e) { if (!e.target.closest('[data-v]')) moveSel(k); };
        rows.push(r);
      })(k);
    }
    var hand = el('div', 'hand', null, g);
    var panel = el('div', 'panel', null, g);
    var rec = el('div', 'rec', null, panel);
    var btns = el('div', 'btns', null, panel);
    var bSwap = el('button', 'b', '交换', btns), bBack = el('button', 'b', '收回', btns), bSort = el('button', 'b', '按花色', btns);
    var bGo = el('button', 'b go', '出牌', btns);

    var recs = [];
    (opt.ways || []).forEach(function (w, i) { if (w && w.length) recs.push({ i: i, w: w }); });
    recs.forEach(function (x, n) {
      var d = el('div', null, null, rec);
      var b = el('b', null, n === 0 ? '最优' : '' + (n + 1)); d.appendChild(b);
      d.appendChild(document.createTextNode(CAT[+x.w[2][0]] + ' / ' + CAT[+x.w[1][0]] + ' / ' + CAT[+x.w[0][0]]));
      d.onclick = function () { applyRec(n); };
      x.dom = d;
    });

    function applyRec(n) {
      var w = recs[n].w;
      for (var v in S.place) S.place[v] = -1;
      [[2, 0], [1, 1], [0, 2]].forEach(function (p) { w[p[0]].slice(1).forEach(function (v) { S.place[v] = p[1]; }); });
      S.sel = {}; S.rec = n; render();
    }
    function inDun(k) { return Object.keys(S.place).filter(function (v) { return S.place[v] === k; }).map(Number); }
    function selList() { return Object.keys(S.sel).filter(function (v) { return S.sel[v]; }).map(Number); }
    // 把 cards 放进第 k 墩（k=-1 收回手牌）；墩里放不下就把原来的牌（从最小的开始）挤回原处或手牌
    function moveTo(cards, k) {
      if (!cards.length) return;
      if (k >= 0) {
        var stay = inDun(k).filter(function (v) { return cards.indexOf(v) < 0; });
        var over = stay.length + cards.length - CAP[k];
        if (cards.length > CAP[k]) { window.T13UI && window.T13UI.toast(NAME[k] + '最多 ' + CAP[k] + ' 张'); return; }
        if (over > 0) {
          var from = S.place[cards[0]], same = cards.every(function (v) { return S.place[v] === from; });
          stay.sort(function (a, b) { return rk(a) - rk(b); }).slice(0, over).forEach(function (v) { S.place[v] = same ? from : -1; });
        }
      }
      cards.forEach(function (v) { S.place[v] = k; });
      S.sel = {}; S.rec = -1; autoFill(); render();
    }
    function moveSel(k) { moveTo(selList(), k); }
    function swap(a, b) { var x = S.place[a]; S.place[a] = S.place[b]; S.place[b] = x; S.sel = {}; S.rec = -1; autoFill(); render(); }
    // 只剩一墩没满、手牌刚好够填 → 自动补进去
    function autoFill() {
      var h = inDun(-1); if (!h.length) return;
      var open = [0, 1, 2].filter(function (k) { return inDun(k).length < CAP[k]; });
      if (open.length === 1 && CAP[open[0]] - inDun(open[0]).length === h.length) h.forEach(function (v) { S.place[v] = open[0]; });
    }
    // 点牌：已选 1 张且点的是别处的牌 → 直接对调；否则切换选中
    function tapCard(v) {
      var s = selList();
      if (s.length === 1 && s[0] !== v && S.place[s[0]] !== S.place[v]) { swap(s[0], v); return; }
      S.sel[v] = !S.sel[v]; render();
    }
    // 拖拽：拖到某墩 = 放进去（满了自动挤），拖到另一张牌上 = 对调，拖回手牌区 = 收回
    var drag = null;
    function localScale() { var r = g.getBoundingClientRect(); return Math.max(r.width, r.height) / W; }
    function dragStart(e, v, node) {
      if (e.button) return;
      drag = { v: v, node: node, x: e.clientX, y: e.clientY, moved: false };
      node.setPointerCapture && node.setPointerCapture(e.pointerId);
    }
    g.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      if (!drag.moved) {
        drag.moved = true; drag.node.style.zIndex = 50; drag.node.style.pointerEvents = 'none';
        drag.base = drag.node.style.transform || '';
        if (!S.sel[drag.v]) { S.sel = {}; }
      }
      var sc = localScale();
      // 浮层旋转了 90°：屏幕 +y = 本地 +x，屏幕 -x = 本地 +y
      drag.node.style.transform = 'translate(' + (dy / sc) + 'px,' + (-dx / sc) + 'px) scale(1.08)';
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      rows.forEach(function (r, k) { r.classList.toggle('tgt', !!(hit && r.contains(hit))); });
    });
    function dragEnd(e) {
      if (!drag) return;
      var d = drag; drag = null;
      if (!d.moved) { tapCard(d.v); return; }
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var other = hit && hit.closest && hit.closest('[data-v]');
      var cards = S.sel[d.v] ? selList() : [d.v];
      if (other && +other.dataset.v !== d.v && S.place[+other.dataset.v] !== S.place[d.v] && cards.length === 1) { swap(d.v, +other.dataset.v); return; }
      for (var k = 0; k < 3; k++) if (hit && rows[k].contains(hit)) { moveTo(cards, k); return; }
      if (hit && hand.contains(hit)) { moveTo(cards, -1); return; }
      render();
    }
    g.addEventListener('pointerup', dragEnd);
    g.addEventListener('pointercancel', function () { if (drag) { drag = null; render(); } });
    bSwap.onclick = function () {
      var s = selList(); if (s.length !== 2) return;
      swap(s[0], s[1]);
    };
    bBack.onclick = function () {
      var s = selList();
      if (s.length) s.forEach(function (v) { S.place[v] = -1; }); else for (var v in S.place) S.place[v] = -1;
      S.sel = {}; S.rec = -1; render();
    };
    bSort.onclick = function () { S.sortBySuit = !S.sortBySuit; bSort.textContent = S.sortBySuit ? '按点数' : '按花色'; render(); };
    bGo.onclick = function () { submit(false); };

    function rk(v) { return (v >> 2) + 2; }
    function sortCards(a) {
      return a.sort(S.sortBySuit ? function (x, y) { return (x & 3) - (y & 3) || rk(y) - rk(x); } : function (x, y) { return rk(y) - rk(x) || (y & 3) - (x & 3); });
    }
    function check() {
      var d = [inDun(2), inDun(1), inDun(0)];
      if (d[0].length !== 5 || d[1].length !== 5 || d[2].length !== 3) return { full: false };
      var e = d.map(R.evaluate);
      var foul = R.compare(e[0], e[1]) < 0 || R.compare(e[1], e[2]) < 0;
      return { full: true, foul: foul, e: e, duns: d };
    }
    function cardBtn(v, w) {
      var c = cardEl(v, w);
      if (S.sel[v]) c.classList.add('sel');
      c.dataset.v = v; c.style.touchAction = 'none';
      c.onpointerdown = function (e) { e.stopPropagation(); dragStart(e, v, c); };
      return c;
    }
    function render() {
      var ck = check(), sel = selList();
      for (var k = 0; k < 3; k++) {
        var r = rows[k]; r.innerHTML = '';
        el('div', 'lab', NAME[k], r);
        var cs = sortCards(inDun(k));
        cs.forEach(function (v) { r.appendChild(cardBtn(v, 52)); });
        for (var i = cs.length; i < CAP[k]; i++) el('div', 'slot', null, r);
        var t = el('div', 'rtype', null, r);
        if (cs.length === CAP[k]) {
          var e = R.evaluate(cs);
          t.appendChild(typeEl(e.cat, 70));
        }
        r.classList.toggle('tgt', sel.length > 0 && sel.some(function (v) { return S.place[v] !== k; }));
      }
      if (ck.full && ck.foul) {
        var bad = rows[1].querySelector('.rtype'); bad.innerHTML = ''; el('span', 'bad', '倒水！', bad);
      }
      hand.innerHTML = ''; hand.onclick = function (e) { if (!e.target.closest('[data-v]') && selList().length) moveTo(selList().filter(function (v) { return S.place[v] !== -1; }), -1); };
      var hs = sortCards(inDun(-1)), step = hs.length > 1 ? Math.min(62, (512 - 60) / (hs.length - 1)) : 0;
      hs.forEach(function (v, i) { var c = cardBtn(v, 60); c.style.left = (i * step) + 'px'; hand.appendChild(c); });
      if (!hs.length) el('div', 'tip', ck.foul ? '倒水了：尾墩 ≥ 中墩 ≥ 头墩' : '摆好了，可以出牌', hand).style.cssText = 'left:0;top:40px;font-size:15px';
      recs.forEach(function (x, n) { x.dom.classList.toggle('on', n === S.rec); });
      bSwap.disabled = !(sel.length === 2 && S.place[sel[0]] !== S.place[sel[1]]);
      bGo.disabled = !(ck.full && !ck.foul);
    }
    function submit(auto) {
      if (S.done) return;
      var ck = check();
      S.done = true; clearInterval(S.timer);
      if (ck.full && !ck.foul) opt.onSubmit([ck.duns[0], ck.duns[1], ck.duns[2]], -1, auto);
      else opt.onSubmit(null, recs.length ? recs[0].i : 0, auto);    // 超时没摆好 → 用推荐第一种
    }
    S.timer = setInterval(function () {
      S.left--; cd.textContent = Math.max(0, S.left); cd.classList.toggle('warn', S.left <= 5);
      if (S.left <= 5 && S.left > 0) play('s001');
      if (S.left <= 0) { window.T13UI && window.T13UI.toast('时间到，自动出牌'); submit(true); }
    }, 1000);
    if (recs.length) applyRec(0); else render();
  }

  /* ======================= 比牌桌（4 人） ======================= */
  // ctx: { me, seats, order:[me, 下家, 对家, 上家] }；我在下方，下家右，对家上，上家左 —— 所有人的牌都正向朝自己
  var POS = [[281, 210], [558, 104], [281, 0], [4, 104]];
  var SEATS = ['p1', 'p2', 'p3', 'p4'];
  function ring(me) { var i = SEATS.indexOf(me); return [0, 1, 2, 3].map(function (k) { return SEATS[(i + k) % 4]; }); }
  function buildTable(ctx) {
    mount(); clear(); show(true);
    var T = { blocks: {} };
    ring(ctx.me).forEach(function (p, pi) {
      var s = ctx.seats[p]; if (!s) return;
      (s.cardList || []).forEach(function (c) { urlOf[c.val] = c.url.replace('cards_json.', ''); });
      var b = el('div', 'pl', null, g); b.style.left = POS[pi][0] + 'px'; b.style.top = POS[pi][1] + 'px';
      var nm = el('div', 'nm', (p === ctx.me ? '我 · ' : '') + (s.username || ''), b);
      var sc = el('i', null, '积分 ' + s.gold); nm.appendChild(sc);
      var rows = [];
      for (var k = 0; k < 3; k++) {
        var r = el('div', 'dr', null, b), rk = el('div', 'rk', null, r), cs = el('div', 'cs', null, r), ty = el('div', 'ty', null, r), sco = el('div', 'sc', null, r);
        for (var i = 0; i < (k === 0 ? 3 : 5); i++) cs.appendChild(cardEl(null, 34));
        rows.push({ el: r, rk: rk, cs: cs, ty: ty, sc: sco });
      }
      var stx = el('div', 'st', '', b);
      T.blocks[p] = { el: b, rows: rows, st: stx, nm: sc };
    });
    T.ctr = el('div', 'ctr', '', g);
    return T;
  }
  var table = null;
  // 我出完牌、等别人时：我的牌正面，别人背面 + 状态
  function waiting(ctx, myWay) {
    table = buildTable(ctx); table.ctx = ctx;
    if (myWay) fillDuns(table.blocks[ctx.me], myWay, false);
    table.blocks[ctx.me].st.style.display = 'none';
    ring(ctx.me).slice(1).forEach(function (p) {
      var s = ctx.seats[p], b = table.blocks[p];
      if (b) b.st.textContent = s && s.thirteenStatus === 1 ? '已摆好 ✓' : '摆牌中…';
    });
  }
  function seatReady(seatNo) {
    if (table && table.blocks[seatNo] && seatNo !== table.ctx.me) table.blocks[seatNo].st.textContent = '已摆好 ✓';
  }
  function fillDuns(blk, way, withType) {
    [2, 1, 0].forEach(function (wi, k) { revealDun(blk, k, way[wi], withType); });
  }
  function revealDun(blk, k, dun, withType) {
    var r = blk.rows[k]; r.cs.innerHTML = '';
    dun.slice(1).forEach(function (v) { var c = cardEl(+v, 34); c.classList.add('pop'); r.cs.appendChild(c); });
    if (withType) { r.ty.innerHTML = ''; var t = typeEl(+dun[0], 56); t.classList.add('pop'); r.ty.appendChild(t); }
  }
  function setScore(node, n) { node.textContent = sgn(n); node.className = 'sc' + (n > 0 ? ' pos' : n < 0 ? ' neg' : ''); }

  // data: { seats, result, detail }；每一墩按牌力从小到大依次亮牌；done(): 动画结束
  function showdown(ctx, data, done) {
    var R = window.Rules13;
    table = buildTable(ctx); table.ctx = ctx;
    var players = ring(ctx.me).filter(function (p) { return table.blocks[p] && data.seats[p]; });
    var idx = function (p) { return SEATS.indexOf(p); };
    var det = data.detail || [];
    var normal = players.filter(function (p) { return !(det[idx(p)] && det[idx(p)].special); });
    var specials = players.filter(function (p) { return det[idx(p)] && det[idx(p)].special; });
    players.forEach(function (p) { table.blocks[p].st.style.display = 'none'; });
    var q = [], T = 0;
    function at(ms, fn) { q.push(setTimeout(fn, T += ms)); }
    var dunName = ['头墩', '中墩', '尾墩'];
    for (var k = 0; k < 3; k++) {
      (function (k) {
        // 本墩从小到大
        var ev = {};
        normal.forEach(function (p) { ev[p] = R.evaluate(data.seats[p].ways[0][2 - k].slice(1).map(Number)); });
        var ord = normal.slice().sort(function (a, b) { return R.compare(ev[a], ev[b]); });
        at(k ? 1200 : 300, function () { table.ctr.textContent = dunName[k] + ' · 小的先亮'; table.ctr.className = 'ctr pop'; });
        ord.forEach(function (p, n) {
          at(n ? 750 : 450, function () {
            var w = data.seats[p].ways[0], b = table.blocks[p], dun = w[2 - k];
            revealDun(b, k, dun, true); play(SND[+dun[0]] || 'wulong');
            b.rows[k].rk.textContent = n + 1; b.rows[k].el.classList.add('hot');
            setTimeout(function () { b.rows[k].el.classList.remove('hot'); }, 700);
            var r = data.result[idx(p)]; if (r && r[k]) setScore(b.rows[k].sc, r[k].reduce(function (a, x) { return a + x; }, 0));
          });
        });
      })(k);
    }
    // 特殊牌型最后整手亮出
    specials.forEach(function (p) {
      at(1000, function () {
        var b = table.blocks[p]; fillDuns(b, data.seats[p].ways[0], false);
        el('div', 'big pop', det[idx(p)].special, b.el); play('tonghuashun');
      });
    });
    // 打枪
    det.forEach(function (d, i) {
      (d.shot || []).forEach(function (j) { at(1300, function () { gun(SEATS[i], SEATS[j]); }); });
    });
    // 打枪/全垒打 额外得失分（result[i][3]）
    if (det.some(function (d) { return (d.shot || []).length; })) at(300, function () {
      players.forEach(function (p) {
        var r = data.result[idx(p)], b = table.blocks[p];
        var v = r && r[3] ? r[3].reduce(function (a, x) { return a + x; }, 0) : 0;
        if (v) { var x = el('div', 'gunv pop ' + (v > 0 ? 'pos' : 'neg'), '翻倍 ' + sgn(v), b.el); }
      });
    });
    det.forEach(function (d, i) {
      if (d.homerun) at(1500, function () { table.ctr.textContent = ''; homerun(SEATS[i]); });
    });
    // 总分
    at(1500, function () {
      players.forEach(function (p) {
        var d = det[idx(p)], b = table.blocks[p]; if (!d) return;
        el('div', 'tot pop ' + (d.total > 0 ? 'pos' : d.total < 0 ? 'neg' : ''), sgn(d.total), b.el);
        var s = data.seats[p]; if (s) b.nm.textContent = '积分 ' + s.gold;
      });
      var me = det[idx(ctx.me)];
      if (me) { table.ctr.textContent = me.total > 0 ? '本局 ' + sgn(me.total) + ' 分' : me.total < 0 ? '本局 ' + me.total + ' 分' : '本局打平'; table.ctr.className = 'ctr pop'; }
    });
    at(4000, function () { close(); done && done(); });
    table.q = q;
  }
  function center(p) {
    var b = table.blocks[p]; if (!b) return [406, 188];
    return [parseFloat(b.el.style.left) + 125, parseFloat(b.el.style.top) + 85];
  }
  function gun(from, to) {
    if (!table) return;
    var a = center(from), b = center(to);
    var gn = sprite('thirteen', 'gun', 110); gn.classList.add('fx');
    var left = b[0] < a[0] - 5;
    gn.style.left = (a[0] - 55) + 'px'; gn.style.top = (a[1] - 33) + 'px';
    var ang = Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0]) || 1) * 180 / Math.PI;
    gn.style.transform = (left ? 'scaleX(-1) ' : '') + 'rotate(' + ang + 'deg)';
    g.appendChild(gn);
    table.ctr.textContent = '打枪！'; table.ctr.className = 'ctr pop';
    for (var i = 0; i < 3; i++) {
      (function (i) {
        setTimeout(function () {
          if (!table) return;
          play('s004');
          var h = sprite('thirteen', 'hole', 30); h.classList.add('fx', 'pop');
          h.style.left = (b[0] - 60 + Math.random() * 120) + 'px'; h.style.top = (b[1] - 45 + Math.random() * 80) + 'px';
          g.appendChild(h);
          var bm = sprite('thirteen', 'boom1', 36); bm.classList.add('fx', 'pop');
          bm.style.left = (a[0] + (left ? -80 : 44)) + 'px'; bm.style.top = (a[1] - 44) + 'px';
          g.appendChild(bm); setTimeout(function () { bm.remove(); }, 200);
        }, 150 + i * 260);
      })(i);
    }
    setTimeout(function () { gn.remove(); }, 1150);
  }
  function homerun(p) {
    var t = sprite('thirteen', 'swat_title', 300); t.classList.add('fx', 'pop');
    t.style.left = '256px'; t.style.top = '138px';
    var tx = el('div', null, '全垒打 ×' + ((window.Rules13 && window.Rules13.SCORE.homerunMul) || 4), t);
    tx.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:#fff;text-shadow:0 2px 0 #b0306a,0 0 6px #b0306a;letter-spacing:2px';
    g.appendChild(t);
    play('tonghuashun');
    setTimeout(function () { t.remove(); }, 1500);
  }
  function close() {
    if (state) { clearInterval(state.timer); state = null; }
    if (table && table.q) table.q.forEach(clearTimeout);
    table = null;
    if (g) { clear(); show(false); }
  }

  window.T13Game = {
    arrange: startArrange,
    waiting: waiting,
    seatReady: seatReady,
    showdown: showdown,
    close: close
  };
})();
