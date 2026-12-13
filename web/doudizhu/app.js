/* 闪点娱乐 · 斗地主 —— 前端客户端（纯原生 HTML/CSS/JS，适配 812×375 横屏 + fit() 旋转）
 * 协议：socket.io 2.x，path: /doudizhu/socket.io
 * 依赖：../socket.io.min.js、rules.js（window.DdzRules） */
(function () {
  'use strict';

  var W = 812, H = 375;
  var R = window.DdzRules;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, html, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  function esc(x) {
    return String(x == null ? '' : x).replace(/[<>&"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  function sgn(n) { return n > 0 ? '+' + n : '' + n; }
  function pn(n) { return n > 0 ? 'pos' : n < 0 ? 'neg' : ''; }

  /* ---------------- 舞台适配：竖持手机时整体旋转 90° 横屏显示（与十三水一致） ---------------- */
  var FIT = { rot: false, s: 1, tx: 0, ty: 0 };
  function insets() {
    var p = el('div', null, null, document.body);
    p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    var c = getComputedStyle(p);
    var r = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
    p.remove();
    return r;
  }
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight, st = $('#stage'), i = insets();
    FIT.rot = vh > vw;
    if (FIT.rot) {
      var ay = vh - Math.max(i.t, 20) - Math.max(i.b, 8), ax = vw - i.l - i.r;
      FIT.s = Math.min(ay / W, ax / H);
      FIT.tx = i.l + (ax + H * FIT.s) / 2;
      FIT.ty = Math.max(i.t, 20) + (ay - W * FIT.s) / 2;
      st.style.transform = 'translate(' + FIT.tx + 'px,' + FIT.ty + 'px) rotate(90deg) scale(' + FIT.s + ')';
    } else {
      var ax2 = vw - Math.max(i.l, 8) - Math.max(i.r, 8), ay2 = vh - i.t - i.b;
      FIT.s = Math.min(ax2 / W, ay2 / H);
      FIT.tx = Math.max(i.l, 8) + (ax2 - W * FIT.s) / 2;
      FIT.ty = i.t + (ay2 - H * FIT.s) / 2;
      st.style.transform = 'translate(' + FIT.tx + 'px,' + FIT.ty + 'px) scale(' + FIT.s + ')';
    }
  }

  /* ---------------- 声音系统（复用素材 + Web Audio 合成清脆提示音） ---------------- */
  var soundOn = true;
  try { soundOn = localStorage.getItem('fd_sound') !== '0'; } catch (e) { }
  var audioCache = {};
  var actx = null;
  function getAudioCtx() {
    if (!actx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC();
    }
    if (actx && actx.state === 'suspended' && actx.resume) actx.resume().catch(function () { });
    return actx;
  }
  function beep(freq, dur, type, vol) {
    if (!soundOn) return;
    try {
      var ctx = getAudioCtx(); if (!ctx) return;
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'triangle'; o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.12));
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + (dur || 0.12));
    } catch (e) { }
  }
  function playSnd(name) {
    if (!soundOn) return;
    var map = {
      deal: '../snd/chupai.mp3',
      play: '../snd/chupai.mp3',
      bomb: '../snd/zhadan.mp3',
      pair: '../snd/duizi.mp3',
      triple: '../snd/santiao.mp3',
      straight: '../snd/shunzi.mp3',
      tick: '../snd/s001.mp3',
      click: '../snd/s004.mp3'
    };
    var url = map[name];
    if (!url) {
      if (name === 'bid') beep(540, 0.12, 'triangle', 0.12);
      else if (name === 'pass') beep(280, 0.09, 'sine', 0.09);
      else if (name === 'win') { beep(523, 0.12); setTimeout(function () { beep(659, 0.12); }, 110); setTimeout(function () { beep(784, 0.24); }, 220); }
      return;
    }
    try {
      var a = audioCache[url];
      if (!a) { a = audioCache[url] = new Audio(url); a.preload = 'auto'; }
      var b = a.paused ? a : a.cloneNode();
      b.currentTime = 0;
      var p = b.play(); if (p && p.catch) p.catch(function () { });
    } catch (e) { }
  }
  function updateSoundBtns() {
    var txt = soundOn ? '🔊 音效' : '🔇 音效';
    var b1 = $('#btnSound'), b2 = $('#btnTblSound');
    if (b1) b1.textContent = txt;
    if (b2) b2.textContent = soundOn ? '🔊' : '🔇';
  }
  function toggleSound() {
    soundOn = !soundOn;
    try { localStorage.setItem('fd_sound', soundOn ? '1' : '0'); } catch (e) { }
    updateSoundBtns();
  }

  /* ---------------- 头像雪碧图（复用 ../av/system_avatar） ---------------- */
  var avFrames = null;
  (function () {
    var x = new XMLHttpRequest();
    x.open('GET', '../av/system_avatar.json');
    x.onload = function () {
      try {
        avFrames = JSON.parse(x.responseText).frames;
        document.querySelectorAll('.av[data-a]').forEach(function (e) { paintAv(e, e.dataset.a); });
      } catch (e) { }
    };
    x.send();
  })();
  function paintAv(e, name) {
    var f = avFrames && avFrames[name]; if (!f) return;
    var size = e.offsetWidth || 38, k = size / f.w;
    e.style.backgroundImage = 'url(../av/system_avatar.png)';
    e.style.backgroundSize = (512 * k) + 'px ' + (1024 * k) + 'px';
    e.style.backgroundPosition = (-f.x * k) + 'px ' + (-f.y * k) + 'px';
  }
  function avEl(name, bot, extraCls, parent) {
    var e = el('div', 'av' + (bot ? ' bot' : '') + (extraCls ? ' ' + extraCls : ''), null, parent);
    e.dataset.a = name || 'system_avatar_1';
    requestAnimationFrame(function () { paintAv(e, e.dataset.a); });
    return e;
  }

  /* ---------------- 扑克牌渲染 ---------------- */
  function cardEl(v, size) {
    var c = el('div', 'card' + (size ? ' ' + size : ''));
    if (v == null || v < 0) {
      c.classList.add('back');
      return c;
    }
    if (v === 53) {
      c.classList.add('joker-big');
      el('div', 'ix', '大王', c);
      el('div', 'pip', '👑', c);
    } else if (v === 52) {
      c.classList.add('joker-small');
      el('div', 'ix', '小王', c);
      el('div', 'pip', '🃏', c);
    } else {
      var s = R.suitOf(v), r = R.rankOf(v);
      if (s === 0 || s === 2) c.classList.add('r');
      el('div', 'ix', R.RANK_LABELS[r] + '<s>' + R.SUIT_SYMBOLS[s] + '</s>', c);
      el('div', 'pip', R.SUIT_SYMBOLS[s], c);
    }
    c.dataset.v = v;
    return c;
  }

  /* ---------------- 弹窗与提示 ---------------- */
  var toastT;
  function toast(msg, ms) {
    var t = $('#toast'); t.textContent = msg; t.style.opacity = 1;
    clearTimeout(toastT);
    toastT = setTimeout(function () { t.style.opacity = 0; }, ms || 2200);
  }
  function modal(title, body, acts, sub, opts) {
    opts = opts || {};
    var m = $('#mask'); m.innerHTML = '';
    var d = el('div', 'dlg', null, m);
    if (opts.width) d.style.width = opts.width;
    el('h3', null, esc(title), d);
    if (sub) el('div', 'sub', esc(sub), d);
    var b = el('div', 'body', null, d);
    if (typeof body === 'string') b.innerHTML = body;
    else if (body) b.appendChild(body);
    if (acts && acts.length) {
      var a = el('div', 'acts', null, d);
      acts.forEach(function (x) {
        var k = el('button', 'btn ' + (x.cls || 'btn-paper'), esc(x.label), a);
        k.onclick = function () { if (x.keep !== true) closeModal(); x.fn && x.fn(); };
      });
    }
    m.classList.add('on');
    if (opts.lock) m.dataset.lock = '1'; else delete m.dataset.lock;
    m.onclick = function (e) { if (e.target === m && !m.dataset.lock) closeModal(); };
    return d;
  }
  function closeModal() {
    var m = $('#mask'); m.classList.remove('on'); m.innerHTML = ''; delete m.dataset.lock;
  }
  function promptBox(title, val, ph, numeric, cb) {
    var inp = el('input'); inp.value = val || ''; inp.placeholder = ph || '';
    if (numeric) { inp.inputMode = 'numeric'; inp.maxLength = 6; } else inp.maxLength = 8;
    modal(title, inp, [
      { label: '取消', cls: 'btn-ghost' },
      { label: '确定', cls: 'btn-red', fn: function () { cb(inp.value.trim()); } }
    ]);
    inp.onkeydown = function (e) { if (e.key === 'Enter') { closeModal(); cb(inp.value.trim()); } };
    setTimeout(function () { inp.focus(); }, 60);
  }

  /* ---------------- 状态与网络 ---------------- */
  var SERVER_URL = window.DOUDIZHU_SERVER || window.THIRTEEN_SERVER || location.origin;
  var SOCKET_PATH = window.DOUDIZHU_PATH || '/doudizhu/socket.io';
  var socket = io(SERVER_URL, { path: SOCKET_PATH, transports: ['websocket', 'polling'] });

  var S = {
    me: null,
    inRoom: false,
    code: null,
    mySeat: -1,
    room: null,          // roomState
    game: null,          // live gameState
    selected: {},        // cardVal -> true
    hints: [],
    hintIdx: 0,
    counterOpen: true,
    turnLeft: 0,
    clockTimer: null,
    roomListTimer: null
  };

  function showScreen(id) {
    document.querySelectorAll('.scr').forEach(function (x) { x.classList.toggle('on', x.id === id); });
    $('#chatbox').classList.remove('on');
    if (id === 'lobby') startRoomPolling();
    else stopRoomPolling();
  }

  function login() {
    var uid = '';
    try { uid = localStorage.getItem('thirteen_uid') || localStorage.getItem('ddz_uid') || ''; } catch (e) { }
    socket.emit('guestLogin', { userId: uid }, function (u) {
      if (!u) return;
      try { localStorage.setItem('ddz_uid', u.userId); if (!localStorage.getItem('thirteen_uid')) localStorage.setItem('thirteen_uid', u.userId); } catch (e) { }
      S.me = u;
      renderMe();
      $('#boot').style.display = 'none';
      if (u.activeRoom) {
        S.inRoom = true;
        S.code = u.activeRoom;
        S.mySeat = u.activeSeat;
        toast('已自动回到对局房间 ' + u.activeRoom);
      } else {
        var pend = pendingRoomCode();
        if (pend) joinRoom(pend);
        else loadRoomList();
      }
    });
  }

  function pendingRoomCode() {
    var m = /room=(\d{6})/.exec(location.hash || '');
    if (m) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
      return m[1];
    }
    return null;
  }

  socket.on('connect', login);
  socket.on('connect_error', function () {
    var sub = $('#boot .boot-sub');
    if (sub) sub.textContent = '连接牌桌服务中，请确认斗地主服务端已启动…';
  });
  socket.on('me', function (u) { S.me = u; renderMe(); });
  socket.on('toast', function (d) { if (d && d.msg) toast(d.msg); });

  /* ---------------- 大厅 & 房间列表 ---------------- */
  function renderMe() {
    if (!S.me) return;
    var box = $('#mePill');
    if (!box) return;
    box.innerHTML = '';
    avEl(S.me.useravatar, false, 'sm', box);
    var t = el('div', null, null, box);
    el('div', 'nm', esc(S.me.username) + ' <i>✎</i>', t);
    el('div', 'sc', '积分 <b>' + S.me.score + '</b>', t);
  }

  function loadRoomList() {
    if (!socket.connected || S.inRoom) return;
    socket.emit('roomList', {}, function (r) {
      if (!r || !r.ok) return;
      renderRoomList(r.rooms || []);
    });
  }

  function renderRoomList(list) {
    var box = $('#roomsList');
    var cnt = $('#roomCount');
    if (cnt) cnt.textContent = list.length;
    if (!box) return;
    box.innerHTML = '';
    if (!list.length) {
      el('div', 'rooms-empty', '暂无等待中的公开牌桌<br>点击左侧「快速开始」或「创建房间」即可开桌', box);
      return;
    }
    list.forEach(function (rm) {
      var row = el('div', 'room-item', null, box);
      el('div', 'ri-code', esc(rm.code), row);
      var info = el('div', 'ri-info', null, row);
      el('div', 'ri-host', esc(rm.hostName) + ' 的牌桌', info);
      el('div', 'ri-meta', '底分 ' + rm.baseScore + ' · ' + (rm.maxRounds ? rm.maxRounds + ' 局场' : '自由场'), info);
      el('div', 'ri-cnt', rm.players + '/3', row);
      var btn = el('button', 'btn btn-jade xs', '加入', row);
      btn.onclick = function () { joinRoom(rm.code); };
    });
  }

  function startRoomPolling() {
    stopRoomPolling();
    loadRoomList();
    S.roomListTimer = setInterval(loadRoomList, 5000);
  }
  function stopRoomPolling() {
    if (S.roomListTimer) { clearInterval(S.roomListTimer); S.roomListTimer = null; }
  }

  function enterRoom(ev, data) {
    socket.emit(ev, data || {}, function (r) {
      if (!r || !r.ok) return toast((r && r.msg) || '进入房间失败');
      S.inRoom = true;
      S.code = r.code;
      S.mySeat = r.seat;
      if (!r.rejoined) {
        showScreen('room');
        renderWaitRoom();
      }
    });
  }
  function joinRoom(code) { enterRoom('joinRoom', { code: code }); }

  function leaveRoom(force) {
    socket.emit('leaveRoom', { force: !!force }, function (r) {
      if (r && !r.ok) return toast(r.msg || '无法退出');
      stopClock();
      S.inRoom = false; S.code = null; S.mySeat = -1; S.room = null; S.game = null; S.selected = {};
      closeModal();
      showScreen('lobby');
      socket.emit('me', {}, function (res) { if (res && res.ok) { S.me = res.user; renderMe(); } });
    });
  }

  function showCreateDialog() {
    var selRounds = 6, selBase = 10;
    var wrap = el('div');
    el('div', 'opt-label', '选择局数', wrap);
    var g1 = el('div', 'opt-grid', null, wrap);
    var rBtns = [];
    [[3, '3局'], [6, '6局'], [10, '10局'], [0, '不限']].forEach(function (x) {
      var b = el('button', 'btn ' + (x[0] === selRounds ? 'btn-red' : 'btn-paper'), x[0] ? x[0] + '<small>局</small>' : '∞<small>自由场</small>', g1);
      b.onclick = function () {
        selRounds = x[0];
        rBtns.forEach(function (o) { o.btn.className = 'btn ' + (o.val === selRounds ? 'btn-red' : 'btn-paper'); });
      };
      rBtns.push({ val: x[0], btn: b });
    });

    el('div', 'opt-label', '选择底分', wrap);
    var g2 = el('div', 'opt-grid', null, wrap);
    var bBtns = [];
    [1, 10, 20, 50].forEach(function (v) {
      var b = el('button', 'btn ' + (v === selBase ? 'btn-brass' : 'btn-paper'), v + '<small>底分</small>', g2);
      b.onclick = function () {
        selBase = v;
        bBtns.forEach(function (o) { o.btn.className = 'btn ' + (o.val === selBase ? 'btn-brass' : 'btn-paper'); });
      };
      bBtns.push({ val: v, btn: b });
    });

    modal('创建斗地主房间', wrap, [
      { label: '取消', cls: 'btn-ghost' },
      { label: '创建牌桌', cls: 'btn-red', fn: function () { enterRoom('createRoom', { rounds: selRounds, baseScore: selBase, isPublic: true }); } }
    ], '支持 3 人好友同玩，空位可随时由电脑补齐');
  }

  function showRules() {
    var html = '<div class="rules-box">' +
      '<h4>基本规则</h4>54 张牌（含大小王），3 人对战。发牌每人 17 张，留 3 张底牌。随机首叫，轮流「叫地主 / 不叫」，有人叫后其余玩家可「抢地主」（每次抢地主倍数 ×2）。抢到者成为地主拿走 3 张底牌并先出牌。' +
      '<h4>合法牌型</h4>单张、对子、三张、三带一、三带二、顺子（≥5 张连续，最大到 A）、连对（≥3 对连续）、飞机（≥2 连续三张，可不带 / 带单 / 带对）、四带二（单或两对）、炸弹（四张同点）、王炸（大小王）。' +
      '<h4>大小与倍率</h4>点数：大王 › 小王 › 2 › A › K › Q › J › 10 › … › 3。同牌型且张数相同比主牌点数；炸弹压一切非炸弹牌型；王炸最大。每出 1 个炸弹或王炸，倍率 ×2；春天（地主赢且农民未出牌）或反春（农民赢且地主仅出 1 手）倍率 ×2。' +
      '<h4>胜负与记分</h4>地主先出完则地主胜（地主 +2×底分×倍率，农民各 -1×）；任一农民先出完则农民阵营胜（农民各 +1×，地主 -2×）。断线自动开启智能托管，重连可回到牌局。</div>';
    modal('斗地主玩法规则', html, [{ label: '知道了', cls: 'btn-red' }], null, { width: '600px' });
  }

  function shareRoom(code) {
    var link = location.origin + '/doudizhu/#room=' + code;
    var text = '来「闪点娱乐」打斗地主！房号 ' + code + '\n浏览器直接加入：' + link;
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.share) {
        window.webkit.messageHandlers.share.postMessage(text); return;
      }
    } catch (e) { }
    if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
    var ta = el('textarea', null, null, document.body); ta.value = text; ta.select();
    try { document.execCommand('copy'); toast('房号 ' + code + ' 邀请信息已复制'); }
    catch (e) { promptBox('复制房号发给好友', code, '', true, function () { }); }
    ta.remove();
  }

  /* ---------------- 座位视角映射（0=我，1=右家/下家，2=左家/上家） ---------------- */
  function seatOrder() {
    var base = S.mySeat >= 0 ? S.mySeat : 0;
    return [base, (base + 1) % 3, (base + 2) % 3];
  }
  function relPos(seatIdx) {
    var ord = seatOrder();
    return ord.indexOf(seatIdx); // 0=me, 1=right, 2=left
  }

  /* ---------------- 等待房间渲染 ---------------- */
  socket.on('roomState', function (st) {
    S.room = st;
    if (S.me && st.seats) {
      for (var i = 0; i < 3; i++) {
        if (st.seats[i] && st.seats[i].userId === S.me.userId) S.mySeat = i;
      }
    }
    if (!S.inRoom) return;
    if (st.status === 'WAITING') {
      showScreen('room');
      renderWaitRoom();
    } else if (S.game) {
      S.game.seats = st.seats;
      renderOpponents();
      renderMeBadge();
    }
  });

  function renderWaitRoom() {
    var st = S.room;
    var bar = $('#roomBar');
    if (bar) {
      bar.innerHTML = '';
      var back = el('button', 'btn btn-paper sm', '‹ 离开', bar);
      back.onclick = function () { leaveRoom(false); };
      el('span', 'pill', (st && st.isPrivate ? '私人房 ' : '匹配房 ') + '<b>' + esc((st && st.code) || S.code || '--') + '</b>', bar);
      if (st) {
        el('span', 'pill', '底分 <b>' + st.baseScore + '</b>', bar);
        if (st.maxRounds) el('span', 'pill', '第 <b>' + st.round + '</b> / ' + st.maxRounds + ' 局', bar);
      }
      el('span', 'sp', null, bar);
      var rBtn = el('button', 'btn btn-paper sm', '📖 规则', bar); rBtn.onclick = showRules;
      var cBtn = el('button', 'btn btn-paper sm', '💬', bar); cBtn.onclick = function () { $('#chatbox').classList.toggle('on'); };
    }

    var seatsBox = $('#waitSeats');
    if (seatsBox) {
      seatsBox.innerHTML = '';
      var seats = (st && st.seats) || [null, null, null];
      seatOrder().forEach(function (idx, k) {
        var s = seats[idx];
        var d = el('div', 'w-seat s' + k + (s ? '' : ' empty'), null, seatsBox);
        if (!s) {
          el('div', 'av bot', null, d);
          el('div', null, '<div class="ws-nm">空位（可补电脑）</div><div class="ws-sc">等待牌友加入…</div>', d);
          return;
        }
        avEl(s.useravatar, s.isBot, null, d);
        el('div', null, '<div class="ws-nm">' + (idx === S.mySeat ? '我 · ' : '') + esc(s.username) + '</div><div class="ws-sc">积分 <b>' + s.score + '</b></div>', d);
        if (st && st.owner === s.userId) el('span', 'ws-tag owner', '房主', d);
        else if (s.isBot) el('span', 'ws-tag', '电脑', d);
        else el('span', 'ws-tag ' + (s.ready ? '' : 'wait'), s.ready ? '已准备' : '未准备', d);
      });
    }

    var ctr = $('#waitCenter');
    if (ctr && st) {
      ctr.innerHTML = '';
      var seatsArr = st.seats || [];
      var cnt = seatsArr.filter(Boolean).length;
      var isOwner = S.me && st.owner === S.me.userId;
      el('div', 'wc-msg', st.isPrivate
        ? ('已入座 ' + cnt + ' / 3 人 · 不满 3 人开局自动补电脑')
        : '正在匹配牌友，马上自动补电脑开局…', ctr);
      var row = el('div', 'wc-btns', null, ctr);
      var inv = el('button', 'btn btn-paper', '📨 邀请好友', row);
      inv.onclick = function () { shareRoom(st.code); };

      if (st.isPrivate) {
        if (isOwner) {
          var go = el('button', 'btn btn-red', cnt < 3 ? '🔥 立即开局（补电脑）' : '🔥 开始游戏', row);
          go.disabled = !st.allReady;
          go.onclick = function () {
            socket.emit('startGame', {}, function (r) { if (r && !r.ok) toast(r.msg); });
          };
        } else {
          var meS = seatsArr[S.mySeat];
          var ready = !!(meS && meS.ready);
          var rb = el('button', 'btn ' + (ready ? 'btn-paper' : 'btn-jade'), ready ? '取消准备' : '✓ 准 备', row);
          rb.onclick = function () { socket.emit('setReady', { ready: !ready }, function (r) { if (r && !r.ok) toast(r.msg); }); };
        }
      } else {
        var fast = el('button', 'btn btn-red', '⚡ 立刻补电脑开局', row);
        fast.onclick = function () { socket.emit('startGame', {}, function (r) { if (r && !r.ok) toast(r.msg); }); };
      }
    }
  }

  /* ---------------- 对局事件同步 ---------------- */
  socket.on('gameState', function (g) {
    S.inRoom = true;
    S.code = g.code;
    S.mySeat = g.mySeat;
    S.game = g;
    S.selected = {};
    S.hints = [];
    S.hintIdx = 0;
    closeModal();
    showScreen('table');
    playSnd('deal');
    startClock(g.turnLeft || g.turnSeconds || 0);
    renderTableAll();
  });

  socket.on('handUpdate', function (d) {
    if (!S.game || !d || !Array.isArray(d.hand)) return;
    S.game.myHand = d.hand.slice();
    S.selected = {};
    S.hints = [];
    S.hintIdx = 0;
    renderHand();
    renderCounter();
    renderActionBar();
  });

  socket.on('bidUpdate', function (d) {
    if (!S.game) return;
    S.game.multiplier = d.multiplier;
    S.game.robCount = d.robCount;
    if (!S.game.bid) S.game.bid = { actions: [null, null, null], canRob: false };
    S.game.bid.actions[d.seat] = d.action;
    S.game.bid.canRob = !!d.canRob;
    S.game.currentTurn = d.nextTurn;

    playSnd(d.action === 'pass' ? 'pass' : 'bid');
    renderHud();
    renderPlayZones();
    renderOpponents();
    renderMeBadge();
    if (d.nextTurn !== null && d.nextTurn !== undefined) {
      startClock(d.turnSeconds || 15);
    } else {
      stopClock();
    }
    renderActionBar();
  });

  socket.on('landlordDecided', function (d) {
    if (!S.game) return;
    S.game.status = 'PLAYING';
    S.game.landlordSeat = d.landlordSeat;
    S.game.bottomCards = d.bottomCards.slice();
    S.game.multiplier = d.multiplier;
    S.game.currentTurn = d.currentTurn;
    S.game.seats = d.seats;
    S.game.lastPlay = null;
    S.game.tablePlays = [null, null, null];
    S.hints = [];
    S.hintIdx = 0;

    var lSeat = d.seats[d.landlordSeat];
    showFx('🎩 ' + (lSeat ? lSeat.username : '地主') + ' 成为地主！', '');
    playSnd('bid');
    startClock(d.turnSeconds || 25);
    renderTableAll(true);
  });

  socket.on('turnAction', function (d) {
    if (!S.game) return;
    S.game.multiplier = d.multiplier;
    S.game.bombCount = d.bombCount;
    S.game.seats = d.seats;
    S.game.currentTurn = d.nextTurn;

    if (d.action === 'play') {
      // 若之前已清桌或新一轮领出，清掉其他家旧展示
      if (!S.game.lastPlay || S.game.lastPlay.seat === d.seat) {
        S.game.tablePlays = [null, null, null];
      }
      S.game.lastPlay = { seat: d.seat, cards: d.cards.slice(), combo: d.combo };
      S.game.tablePlays[d.seat] = { action: 'play', cards: d.cards.slice(), combo: d.combo };
      S.game.playedCards = (S.game.playedCards || []).concat(d.cards);

      triggerComboFx(d.combo);
    } else {
      S.game.tablePlays[d.seat] = { action: 'pass', cards: [], combo: null };
      playSnd('pass');
      if (d.clearTrick) {
        S.game.lastPlay = null;
      }
    }

    S.hints = [];
    S.hintIdx = 0;
    if (d.nextTurn !== null && d.nextTurn !== undefined) {
      startClock(d.turnSeconds || 25);
    } else {
      stopClock();
    }
    renderHud();
    renderCounter();
    renderOpponents();
    renderMeBadge();
    renderPlayZones();
    renderActionBar();
  });

  socket.on('autoChange', function (d) {
    if (!S.game || !S.game.seats || !S.game.seats[d.seat]) return;
    S.game.seats[d.seat].auto = !!d.auto;
    if (typeof d.offline === 'boolean') S.game.seats[d.seat].online = !d.offline;
    renderOpponents();
    renderMeBadge();
    renderAutoState();
  });

  socket.on('roundOver', function (d) {
    stopClock();
    if (S.game) {
      S.game.status = 'ROUND_OVER';
      S.game.multiplier = d.multiplier;
      renderHud();
      renderActionBar();
    }
    if (d.spring === 'spring') showFx('🌸 春天！倍率 ×2', 'spring');
    else if (d.spring === 'anti_spring') showFx('🌸 反春！倍率 ×2', 'spring');
    playSnd('win');
    setTimeout(function () { showRoundSettlement(d); }, d.spring ? 1200 : 550);
  });

  socket.on('roomChats', function (d) {
    var pos = relPos(d.seat);
    if (pos < 0) return;
    var b = el('div', 'chat-bub', esc(d.mes), $('#stage'));
    var xy = [[320, 232], [536, 100], [136, 100]][pos];
    b.style.left = xy[0] + 'px';
    b.style.top = xy[1] + 'px';
    setTimeout(function () { b.remove(); }, 2500);
  });

  /* ---------------- 倒计时 ---------------- */
  function stopClock() {
    if (S.clockTimer) { clearInterval(S.clockTimer); S.clockTimer = null; }
  }
  function startClock(sec) {
    stopClock();
    S.turnLeft = Math.max(0, Math.ceil(sec || 0));
    updateClockDom();
    if (S.turnLeft <= 0) return;
    S.clockTimer = setInterval(function () {
      S.turnLeft = Math.max(0, S.turnLeft - 1);
      updateClockDom();
      if (S.game && S.game.currentTurn === S.mySeat && S.turnLeft > 0 && S.turnLeft <= 5) {
        playSnd('tick');
      }
      if (S.turnLeft <= 0) stopClock();
    }, 1000);
  }
  function updateClockDom() {
    var elMe = $('.turn-clock');
    if (elMe) {
      elMe.textContent = S.turnLeft;
      elMe.classList.toggle('warn', S.turnLeft <= 5);
    }
    document.querySelectorAll('.opp-clock').forEach(function (c) { c.textContent = S.turnLeft + 's'; });
  }

  /* ---------------- 牌桌全量渲染 ---------------- */
  function renderTableAll(flipBottom) {
    renderHud(flipBottom);
    renderCounter();
    renderOpponents();
    renderMeBadge();
    renderPlayZones();
    renderHand();
    renderActionBar();
    renderAutoState();
  }

  function renderHud(flipBottom) {
    var g = S.game; if (!g) return;
    var info = $('#hudRoomInfo');
    if (info) {
      info.innerHTML = '房 <b>' + esc(g.code) + '</b>' + (g.maxRounds ? (' · 第<b>' + g.round + '</b>/' + g.maxRounds + '局') : (' · 第<b>' + g.round + '</b>局'));
    }
    $('#hudBase').textContent = g.baseScore;
    $('#hudMul').textContent = g.multiplier;

    var bt = $('#bottomCards');
    if (bt) {
      bt.innerHTML = '';
      var cards = g.bottomCards || [-1, -1, -1];
      cards.forEach(function (v) {
        var c = cardEl(v, 'xs');
        if (flipBottom && v >= 0) c.classList.add('flip');
        bt.appendChild(c);
      });
    }
    var cb = $('#counterBar');
    if (cb) cb.classList.toggle('on', S.counterOpen);
  }

  /**
   * 记牌器（前端独立计算剩余未出牌堆：54张全牌 - 自己手牌 - 全场已出牌）
   */
  function renderCounter() {
    var box = $('#counterBar');
    if (!box || !S.game) return;
    // 初始各点数张数：rank 0..12 各 4 张，13(小王) 1 张，14(大王) 1 张
    var rem = new Array(15);
    for (var r = 0; r <= 12; r++) rem[r] = 4;
    rem[13] = 1; rem[14] = 1;

    var minus = (S.game.myHand || []).concat(S.game.playedCards || []);
    var seen = {};
    for (var i = 0; i < minus.length; i++) {
      var v = minus[i];
      if (v >= 0 && v <= 53 && !seen[v]) {
        seen[v] = true;
        rem[R.rankOf(v)] = Math.max(0, rem[R.rankOf(v)] - 1);
      }
    }

    // 从大王到 3 从左往右展示
    var order = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
    var shortLab = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小', '大'];
    box.innerHTML = '';
    order.forEach(function (rk) {
      var n = rem[rk];
      var cls = 'cc-cell' + (n === 0 ? ' zero' : '') + (n === 4 ? ' bomb' : '') + (rk >= 13 ? ' joker' : '');
      el('div', cls, '<span class="cc-r">' + shortLab[rk] + '</span><span class="cc-n">' + n + '</span>', box);
    });
  }

  function roleBadgeHtml(role) {
    if (role === 'landlord') return '<span class="role-tag landlord">🎩 地主</span>';
    if (role === 'farmer') return '<span class="role-tag farmer">🌾 农民</span>';
    return '<span class="role-tag none">待定</span>';
  }

  function renderOpponents() {
    var g = S.game; if (!g || !g.seats) return;
    var ord = seatOrder(); // [me, right, left]
    [[ord[2], '#oppLeft'], [ord[1], '#oppRight']].forEach(function (pair) {
      var idx = pair[0], box = $(pair[1]);
      var s = g.seats[idx];
      if (!box || !s) return;
      var isTurn = (g.status === 'BIDDING' || g.status === 'PLAYING') && g.currentTurn === idx;
      box.className = 'opp ' + (pair[1] === '#oppLeft' ? 'opp-left' : 'opp-right') + (isTurn ? ' active' : '');
      box.innerHTML = '';
      if (isTurn) el('div', 'opp-clock', S.turnLeft + 's', box);
      if (s.auto && !s.isBot) el('div', 'opp-auto', s.online ? '托管' : '断线托管', box);
      var top = el('div', 'opp-top', null, box);
      avEl(s.useravatar, s.isBot, 'sm', top);
      var meta = el('div', 'opp-meta', null, top);
      el('div', 'opp-nm', esc(s.username), meta);
      el('div', 'opp-sc', '分 ' + s.score, meta);
      var row = el('div', 'opp-row', null, box);
      row.innerHTML = roleBadgeHtml(s.role) +
        '<span class="cnt-pill' + (s.cardCount > 0 && s.cardCount <= 2 ? ' warn' : '') + '">🂠 ' + s.cardCount + '</span>';
    });
  }

  function renderMeBadge() {
    var g = S.game; if (!g || !g.seats) return;
    var s = g.seats[S.mySeat], box = $('#meBadge');
    if (!box || !s) return;
    var isTurn = (g.status === 'BIDDING' || g.status === 'PLAYING') && g.currentTurn === S.mySeat;
    box.className = 'me-badge' + (isTurn ? ' active' : '');
    box.innerHTML = '';
    var top = el('div', 'mb-top', null, box);
    avEl(s.useravatar, false, 'sm', top);
    var m = el('div', 'opp-meta', null, top);
    el('div', 'mb-nm', esc(s.username), m);
    el('div', 'mb-sc', '分 ' + s.score, m);
    var bot = el('div', 'mb-bot', null, box);
    bot.innerHTML = roleBadgeHtml(s.role) + '<span class="cnt-pill">' + (g.myHand ? g.myHand.length : 0) + '张</span>';
  }

  function renderPlayZones() {
    var g = S.game; if (!g) return;
    var ord = seatOrder(); // [me, right, left]
    var map = [
      { seat: ord[0], el: $('#playMe') },
      { seat: ord[1], el: $('#playRight') },
      { seat: ord[2], el: $('#playLeft') }
    ];
    map.forEach(function (item) {
      var box = item.el; if (!box) return;
      box.innerHTML = '';
      if (g.status === 'BIDDING') {
        var act = g.bid && g.bid.actions && g.bid.actions[item.seat];
        if (act === 'call') el('div', 'status-stamp call', '叫地主！', box);
        else if (act === 'rob') el('div', 'status-stamp rob', '抢地主！×2', box);
        else if (act === 'pass') el('div', 'status-stamp', '不叫', box);
        return;
      }
      var tp = g.tablePlays && g.tablePlays[item.seat];
      if (!tp) return;
      if (tp.action === 'pass') {
        el('div', 'status-stamp', '不要', box);
      } else if (tp.action === 'play' && tp.cards && tp.cards.length) {
        var st = el('div', 'played-stack' + (tp.cards.length > 8 ? ' tight' : ''), null, box);
        tp.cards.forEach(function (v) { st.appendChild(cardEl(v, 'md')); });
      }
    });
  }

  /* ---------------- 手牌区（点击选牌 + 滑动连选） ---------------- */
  var swipe = { active: false, targetSel: true, visited: {} };

  function renderHand() {
    var wrap = $('#handCards');
    if (!wrap || !S.game) return;
    var hand = S.game.myHand || [];
    var n = hand.length;
    wrap.innerHTML = '';
    if (!n) return;

    var maxW = 660;
    var cardW = 58;
    var step = n > 1 ? Math.min(36, (maxW - cardW) / (n - 1)) : 0;
    var totalW = cardW + step * (n - 1);
    wrap.style.width = totalW + 'px';

    var isLandlord = S.game.landlordSeat === S.mySeat;
    hand.forEach(function (v, i) {
      var c = cardEl(v);
      c.style.left = (i * step) + 'px';
      c.style.zIndex = i + 1;
      if (S.selected[v]) c.classList.add('sel');
      if (isLandlord && i === n - 1) c.classList.add('landlord-mark');
      c.onpointerdown = function (e) {
        e.preventDefault();
        swipe.active = true;
        swipe.targetSel = !S.selected[v];
        swipe.visited = {};
        applySwipeCard(v, c);
      };
      wrap.appendChild(c);
    });
  }

  function applySwipeCard(v, dom) {
    if (swipe.visited[v]) return;
    swipe.visited[v] = true;
    if (swipe.targetSel) S.selected[v] = true;
    else delete S.selected[v];
    if (dom) dom.classList.toggle('sel', !!S.selected[v]);
    playSnd('click');
    renderActionBar();
  }

  function bindHandSwipe() {
    var stage = $('#stage');
    stage.addEventListener('pointermove', function (e) {
      if (!swipe.active) return;
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      var card = hit && hit.closest && hit.closest('#handCards .card[data-v]');
      if (card) applySwipeCard(+card.dataset.v, card);
    });
    function endSwipe() { swipe.active = false; swipe.visited = {}; }
    window.addEventListener('pointerup', endSwipe);
    window.addEventListener('pointercancel', endSwipe);
  }

  function selectedCards() {
    var hand = (S.game && S.game.myHand) || [];
    return hand.filter(function (v) { return !!S.selected[v]; });
  }

  /* ---------------- 操作栏（叫地主 / 出牌 / 不要 / 提示） ---------------- */
  function renderActionBar() {
    var bar = $('#actionBar');
    if (!bar || !S.game) return;
    bar.innerHTML = '';
    var g = S.game;

    if (g.status === 'ROUND_OVER') {
      el('div', 'wait-tip', '本局已结束', bar);
      return;
    }

    var myTurn = g.currentTurn === S.mySeat;
    if (!myTurn) {
      var curS = g.seats && g.seats[g.currentTurn];
      var nm = curS ? curS.username : '玩家';
      el('div', 'wait-tip', '等待 ' + esc(nm) + (g.status === 'BIDDING' ? ' 叫地主…' : ' 出牌…'), bar);
      return;
    }

    // 叫地主交互
    if (g.status === 'BIDDING') {
      var canRob = !!(g.bid && g.bid.canRob);
      el('div', 'turn-clock' + (S.turnLeft <= 5 ? ' warn' : ''), S.turnLeft, bar);
      var bPass = el('button', 'btn btn-paper', canRob ? '不 抢' : '不 叫', bar);
      bPass.onclick = function () { socket.emit('bid', { action: false }, function (r) { if (r && !r.ok) toast(r.msg); }); };
      var bCall = el('button', 'btn btn-red', canRob ? '🔥 抢地主 (×2)' : '🎩 叫地主', bar);
      bCall.onclick = function () { socket.emit('bid', { action: true }, function (r) { if (r && !r.ok) toast(r.msg); }); };
      return;
    }

    // 出牌交互
    if (g.status === 'PLAYING') {
      var isLead = !g.lastPlay || g.lastPlay.seat === S.mySeat;
      var prevCombo = isLead ? null : g.lastPlay.combo;
      var sel = selectedCards();
      var ev = sel.length ? R.evaluate(sel, prevCombo) : null;
      var valid = !!ev && R.canBeat(ev, prevCombo);

      el('div', 'turn-clock' + (S.turnLeft <= 5 ? ' warn' : ''), S.turnLeft, bar);

      if (!isLead) {
        var bPass = el('button', 'btn btn-paper', '不要', bar);
        bPass.onclick = function () {
          S.selected = {};
          socket.emit('passTurn', {}, function (r) { if (r && !r.ok) toast(r.msg); });
        };
      }

      var bHint = el('button', 'btn btn-jade', '💡 提示', bar);
      bHint.onclick = function () { onHint(prevCombo); };

      var bClear = el('button', 'btn btn-paper', '↺ 重选', bar);
      bClear.disabled = sel.length === 0;
      bClear.onclick = function () { S.selected = {}; renderHand(); renderActionBar(); };

      var label = '出 牌' + (valid ? ' <span class="play-btn-tag">' + esc(ev.name) + '</span>' : '');
      var bPlay = el('button', 'btn btn-red', label, bar);
      bPlay.disabled = !valid;
      bPlay.onclick = function () {
        if (!valid) return;
        socket.emit('playCards', { cards: sel }, function (r) {
          if (r && !r.ok) toast(r.msg);
        });
      };
    }
  }

  function onHint(prevCombo) {
    if (!S.game || !S.game.myHand) return;
    if (!S.hints.length) {
      S.hints = R.findBeatingPlays(S.game.myHand, prevCombo);
      S.hintIdx = 0;
    }
    if (!S.hints.length) {
      toast('没有能压过上家的牌，请点「不要」');
      return;
    }
    var pick = S.hints[S.hintIdx % S.hints.length];
    S.hintIdx++;
    S.selected = {};
    pick.cards.forEach(function (v) { S.selected[v] = true; });
    playSnd('click');
    renderHand();
    renderActionBar();
  }

  function renderAutoState() {
    var g = S.game;
    var meS = g && g.seats && g.seats[S.mySeat];
    var isAuto = !!(meS && meS.auto && (g.status === 'BIDDING' || g.status === 'PLAYING'));
    var rib = $('#autoRibbon');
    if (rib) rib.classList.toggle('on', isAuto);
    var btn = $('#btnAuto');
    if (btn) btn.textContent = isAuto ? '🤖 取消托管' : '🤖 托管';
  }

  /* ---------------- 牌型特效 ---------------- */
  function showFx(text, cls) {
    var layer = $('#fxLayer'); if (!layer) return;
    var b = el('div', 'fx-banner ' + (cls || ''), esc(text), layer);
    setTimeout(function () { b.remove(); }, 1400);
  }

  function triggerComboFx(combo) {
    if (!combo) return;
    var t = combo.type;
    if (t === R.TYPES.ROCKET) {
      playSnd('bomb');
      showFx('🚀 王 炸！倍率 ×2', 'rocket');
      shakeStage();
    } else if (t === R.TYPES.BOMB) {
      playSnd('bomb');
      showFx('💥 炸 弹！倍率 ×2', '');
      shakeStage();
    } else if (t === R.TYPES.AIRPLANE || t === R.TYPES.AIRPLANE_SINGLE || t === R.TYPES.AIRPLANE_PAIR) {
      playSnd('straight');
      showFx('✈️ ' + combo.name, '');
    } else if (t === R.TYPES.DOUBLE_STRAIGHT) {
      playSnd('straight');
      showFx('⚡ 连 对', '');
    } else if (t === R.TYPES.STRAIGHT) {
      playSnd('straight');
      showFx('🔥 顺 子', '');
    } else if (t === R.TYPES.PAIR) {
      playSnd('pair');
    } else if (t === R.TYPES.TRIPLE || t === R.TYPES.TRIPLE_SINGLE || t === R.TYPES.TRIPLE_PAIR) {
      playSnd('triple');
    } else {
      playSnd('play');
    }
  }

  function shakeStage() {
    var st = $('#stage');
    st.classList.remove('shake');
    void st.offsetWidth;
    st.classList.add('shake');
    setTimeout(function () { st.classList.remove('shake'); }, 460);
  }

  /* ---------------- 结算画面 ---------------- */
  function showRoundSettlement(d) {
    var myRes = d.results.find(function (r) { return r.seat === S.mySeat; });
    var iWon = myRes ? myRes.won : false;

    var springTxt = d.spring === 'spring' ? ' · 🌸 春天 ×2' : d.spring === 'anti_spring' ? ' · 🌸 反春 ×2' : '';
    var titleBanner = (d.winnerRole === 'landlord' ? '🎩 地主获胜' : '🌾 农民获胜') + (iWon ? '（你赢了！）' : '（惜败）');

    var h = '<div class="settle-banner ' + (iWon ? 'win' : 'lose') + '">' + esc(titleBanner) + '</div>' +
      '<div class="settle-meta">' +
      '<span>底分 <b>' + d.baseScore + '</b></span>' +
      '<span>总倍率 <b>×' + d.multiplier + '</b></span>' +
      '<span>抢庄 <b>' + d.robCount + '</b>次</span>' +
      '<span>炸弹 <b>' + d.bombCount + '</b>个' + springTxt + '</span>' +
      '</div>';

    h += '<table class="sum"><tr><th style="text-align:left">玩家</th><th>身份</th><th>本局积分</th><th>总积分</th><th>剩余手牌</th></tr>';
    d.results.forEach(function (r) {
      var isMe = r.seat === S.mySeat;
      var remTxt = r.remainingCards && r.remainingCards.length
        ? r.remainingCards.map(function (c) { return R.cardText(c); }).join(' ')
        : '已出完 ✓';
      h += '<tr class="' + (isMe ? 'me' : '') + '">' +
        '<td class="n">' + (isMe ? '我 · ' : '') + esc(r.username) + '</td>' +
        '<td>' + roleBadgeHtml(r.role) + '</td>' +
        '<td class="' + pn(r.delta) + '"><b>' + sgn(r.delta) + '</b></td>' +
        '<td>' + r.totalScore + '</td>' +
        '<td><div class="rem-cards">' + esc(remTxt) + '</div></td>' +
        '</tr>';
    });
    h += '</table>';

    var acts = [];
    if (d.matchOver && d.summary) {
      acts.push({ label: '🏆 查看本场总结', cls: 'btn-brass', fn: function () { showMatchSummary(d.summary); } });
    }
    acts.push({
      label: d.matchOver ? '🔄 重新开局' : '🔥 再来一局',
      cls: 'btn-red',
      fn: function () {
        socket.emit('nextRound', {}, function (r) {
          if (r && !r.ok) toast(r.msg);
          else if (r && !r.started) toast('已准备，等待其他牌友确认下一局');
        });
      }
    });
    acts.push({ label: '离开房间', cls: 'btn-paper', fn: function () { leaveRoom(false); } });

    modal('本局结算', h, acts, '房号 ' + S.code + ' · 第 ' + d.round + (d.maxRounds ? ' / ' + d.maxRounds : '') + ' 局', { width: '630px', lock: true });
  }

  function showMatchSummary(sum) {
    var h = '<table class="sum"><tr><th style="text-align:left">排名 / 玩家</th><th>本场总分</th><th>胜局</th><th>当地主</th><th>炸弹</th><th>春天</th></tr>';
    (sum.rows || []).forEach(function (r, idx) {
      var isMe = S.me && r.userId === S.me.userId;
      h += '<tr class="' + (isMe ? 'me' : '') + '">' +
        '<td class="n">#' + (idx + 1) + ' ' + esc(r.name) + '</td>' +
        '<td class="' + pn(r.total) + '"><b>' + sgn(r.total) + '</b></td>' +
        '<td>' + r.wins + '</td><td>' + r.landlord + '</td><td>' + r.bombs + '</td><td>' + r.springs + '</td></tr>';
    });
    h += '</table>';
    modal('🏆 本场战绩清单', h, [
      { label: '重新开局', cls: 'btn-red', fn: function () { socket.emit('nextRound', {}, function () { }); } },
      { label: '返回大厅', cls: 'btn-paper', fn: function () { leaveRoom(false); } }
    ], '房号 ' + sum.code + ' · 共打 ' + sum.rounds + ' 局 · 底分 ' + sum.baseScore, { width: '580px' });
  }

  /* ---------------- 初始化事件绑定 ---------------- */
  function initUI() {
    updateSoundBtns();
    $('#mePill').onclick = function () {
      promptBox('修改昵称（最多 8 个字）', S.me && S.me.username, '', false, function (n) {
        if (!n) return;
        socket.emit('setName', n, function (r) {
          if (!r || !r.ok) return toast((r && r.msg) || '修改失败');
          S.me = r.user; renderMe(); toast('昵称已改为 ' + r.user.username);
        });
      });
    };
    $('#btnQuick').onclick = function () { enterRoom('quickMatch', { baseScore: 10 }); };
    $('#btnCreate').onclick = showCreateDialog;
    $('#btnJoin').onclick = function () { promptBox('输入 6 位房间号', '', '例如 123456', true, function (c) { if (c) joinRoom(c); }); };
    $('#btnRefreshRooms').onclick = loadRoomList;
    $('#btnRules').onclick = showRules;
    $('#btnSound').onclick = toggleSound;

    // 牌桌 HUD 按钮
    $('#btnTblLeave').onclick = function () {
      var playing = S.game && (S.game.status === 'BIDDING' || S.game.status === 'PLAYING');
      modal(
        playing ? '确定中途退出？' : '离开牌桌？',
        playing ? '当前正在对局中，退出后将由电脑接管本局剩余出牌。' : '确定返回斗地主大厅吗？',
        [
          { label: '继续打牌', cls: 'btn-ghost' },
          { label: '确认退出', cls: 'btn-red', fn: function () { leaveRoom(true); } }
        ]
      );
    };
    $('#btnAuto').onclick = function () {
      socket.emit('toggleAuto', {}, function (r) { if (r && !r.ok) toast(r.msg); });
    };
    $('#btnCancelAuto').onclick = function () {
      socket.emit('toggleAuto', { auto: false }, function (r) { if (r && !r.ok) toast(r.msg); });
    };
    $('#btnCounter').onclick = function () {
      S.counterOpen = !S.counterOpen;
      $('#counterBar').classList.toggle('on', S.counterOpen);
    };
    $('#btnTblChat').onclick = function () { $('#chatbox').classList.toggle('on'); };
    $('#btnTblSound').onclick = toggleSound;
    $('#btnTblRules').onclick = showRules;

    // 快捷聊天
    var chat = $('#chatbox');
    ['快点吧，茶都凉了 ☕', '这手牌稳如泰山！', '小心炸弹警告 💣', '合作愉快，配合起来！', '不要走，决战到天亮', '再来一局！'].forEach(function (t) {
      var b = el('button', null, esc(t), chat);
      b.onclick = function () { socket.emit('chatInfo', { mes: t }); chat.classList.remove('on'); };
    });

    bindHandSwipe();
  }

  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 200); });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { fit(); initUI(); });
  } else {
    fit(); initUI();
  }
})();
