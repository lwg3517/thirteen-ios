/* 闪点娱乐 · 十三水 —— 客户端（纯 HTML，替换原 Egret 界面）
 * 协议沿用服务端：guestLogin / quickMatch / createRoom / joinRoom / startGame / wNum / clearDesk / leaveRoom / chatInfo / matchSummary / me
 * 依赖：rules13.js（window.Rules13）、socket.io 2.x */
(function () {
  'use strict';
  var W = 812, H = 375, SEATS = ['p1', 'p2', 'p3', 'p4'];
  var CAT = ['乌龙', '对子', '两对', '三条', '顺子', '同花', '葫芦', '铁支', '同花顺'];
  var SND = ['wulong', 'duizi', 'liangdui', 'santiao', 'shunzi', 'tonghua', 'hulu', 'tiezhi', 'tonghuashun'];
  var SP_SND = { '十三水': 'shisanshui', '至尊清龙': 'zhizun', '六对半': 'liudui', '三同花': 'santonghua', '三顺子': 'sanshunzi' };
  var R = window.Rules13;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, html, parent) {
    var e = document.createElement(tag); if (cls) e.className = cls;
    if (html != null) e.innerHTML = html; if (parent) parent.appendChild(e); return e;
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[<>&"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function sgn(n) { return n > 0 ? '+' + n : '' + n; }
  function pn(n) { return n > 0 ? 'pos' : n < 0 ? 'neg' : ''; }
  function sum(a) { return (a || []).reduce(function (x, y) { return x + y; }, 0); }

  /* ---------------- 舞台适配：竖持手机时整体旋转 90° 横屏显示 ---------------- */
  var FIT = { rot: false, s: 1, tx: 0, ty: 0 };
  function insets() {
    var p = el('div', null, null, document.body);
    p.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    var c = getComputedStyle(p), r = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
    p.remove(); return r;
  }
  function fit() {
    var vw = window.innerWidth, vh = window.innerHeight, st = $('#stage'), i = insets();
    FIT.rot = vh > vw;
    if (FIT.rot) {
      var ay = vh - Math.max(i.t, 20) - Math.max(i.b, 8), ax = vw - i.l - i.r;
      FIT.s = Math.min(ay / W, ax / H);
      FIT.tx = i.l + (ax + H * FIT.s) / 2; FIT.ty = Math.max(i.t, 20) + (ay - W * FIT.s) / 2;
      st.style.transform = 'translate(' + FIT.tx + 'px,' + FIT.ty + 'px) rotate(90deg) scale(' + FIT.s + ')';
    } else {
      var ax2 = vw - Math.max(i.l, 8) - Math.max(i.r, 8), ay2 = vh - i.t - i.b;
      FIT.s = Math.min(ax2 / W, ay2 / H);
      FIT.tx = Math.max(i.l, 8) + (ax2 - W * FIT.s) / 2; FIT.ty = i.t + (ay2 - H * FIT.s) / 2;
      st.style.transform = 'translate(' + FIT.tx + 'px,' + FIT.ty + 'px) scale(' + FIT.s + ')';
    }
  }
  // 屏幕位移 → 舞台本地位移
  function toLocalDelta(dx, dy) { return FIT.rot ? [dy / FIT.s, -dx / FIT.s] : [dx / FIT.s, dy / FIT.s]; }

  /* ---------------- 声音 ---------------- */
  var audioCache = {}, soundOn = true, musicOn = true;
  try { soundOn = localStorage.getItem('fd_sound') !== '0'; musicOn = localStorage.getItem('fd_music') !== '0'; } catch (e) { }
  /* ---- 背景音乐：Web Audio 解码后无缝循环，增益节点控制音量（iOS 上 audio.volume 是只读的，不能用）
   *  大厅/房间 0.35，摆牌 0.2，比牌 0.08 给语音让路 ---- */
  var BGM = { ctx: null, gain: null, src: null, buf: null, loading: false, vol: 0.35, unlocked: false, playing: false };
  function bgmCtx() {
    if (!BGM.ctx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      BGM.ctx = new AC(); BGM.gain = BGM.ctx.createGain(); BGM.gain.gain.value = 0; BGM.gain.connect(BGM.ctx.destination);
    }
    return BGM.ctx;
  }
  function bgmLoad(cb) {
    if (BGM.buf) return cb();
    if (BGM.loading) return; BGM.loading = true;
    var x = new XMLHttpRequest(); x.open('GET', 'snd/bgm.mp3'); x.responseType = 'arraybuffer';
    x.onload = function () {
      var ctx = bgmCtx(); if (!ctx) return;
      var done = function (b) { BGM.buf = b; BGM.loading = false; cb(); };
      var fail = function () { BGM.loading = false; };
      var p = ctx.decodeAudioData(x.response, done, fail); if (p && p.catch) p.catch(fail);
    };
    x.onerror = function () { BGM.loading = false; };
    x.send();
  }
  function bgmLevel(v) {
    if (!BGM.gain) return;
    var g = BGM.gain.gain, now = BGM.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + 0.6);
  }
  function bgmPlay() {
    if (!musicOn || !BGM.unlocked) return;
    var ctx = bgmCtx(); if (!ctx) return;
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    bgmLoad(function () {
      if (!musicOn) return;
      if (!BGM.playing) {
        var src = ctx.createBufferSource(); src.buffer = BGM.buf; src.loop = true; src.connect(BGM.gain); src.start(0);
        BGM.src = src; BGM.playing = true;
      }
      bgmLevel(S.playing ? 0.2 : BGM.vol);
    });
  }
  function bgmDuck(on) { if (BGM.playing) bgmLevel(on ? 0.08 : BGM.vol); }
  function bgmStop() {
    if (!BGM.playing) return;
    bgmLevel(0); var src = BGM.src; BGM.src = null; BGM.playing = false;
    setTimeout(function () { try { src.stop(); } catch (e) { } }, 700);
  }
  // 切到后台暂停，回来继续
  document.addEventListener('visibilitychange', function () { if (!BGM.ctx) return; if (document.hidden) { if (BGM.ctx.suspend) BGM.ctx.suspend(); } else if (musicOn && BGM.unlocked) { BGM.ctx.resume && BGM.ctx.resume(); } });
  var SND_MS = {};   // 语音时长（毫秒），预加载后读到，比牌节奏按它排
  function audioOf(name) {
    var a = audioCache[name];
    if (!a) {
      a = audioCache[name] = new Audio('snd/' + name + '.mp3'); a.preload = 'auto';
      a.addEventListener('loadedmetadata', function () { if (isFinite(a.duration)) SND_MS[name] = Math.round(a.duration * 1000); });
      try { a.load(); } catch (e) { }
    }
    return a;
  }
  function preloadSounds() {
    ['wulong', 'duizi', 'liangdui', 'santiao', 'shunzi', 'tonghua', 'hulu', 'tiezhi', 'tonghuashun', 'chongsan', 'daqiang', 'quanleida',
      'shisanshui', 'zhizun', 'liudui', 'santonghua', 'sanshunzi', 'beginC', 'chupai', 's001', 's004'].forEach(audioOf);
  }
  // 返回这条语音占用的毫秒数（没开声音 / 没加载时按 650ms 估）
  function play(name) {
    if (!name) return 0;
    var ms = SND_MS[name] || 650;
    if (!soundOn) return ms;
    try {
      var a = audioOf(name);
      var b = a.paused ? a : a.cloneNode(); b.currentTime = 0; var p = b.play(); if (p && p.catch) p.catch(function () { });
    } catch (e) { }
    return ms;
  }

  /* ---------------- 扑克牌 / 头像 / 牌型标签 ---------------- */
  var SUIT = ['♦', '♣', '♥', '♠'];
  function rankTxt(v) { var r = (v >> 2) + 2; return r <= 10 ? '' + r : 'JQKA'[r - 11]; }
  function cardEl(v, size) {
    var c = el('div', 'card' + (size ? ' ' + size : ''));
    if (v == null) { c.classList.add('back'); return c; }
    var s = v & 3; if (s === 0 || s === 2) c.classList.add('r');
    el('div', 'ix', rankTxt(v) + '<s>' + SUIT[s] + '</s>', c); el('div', 'pip', SUIT[s], c);
    c.dataset.v = v; return c;
  }
  function tagEl(cat) { return el('span', 'tag c' + cat, CAT[cat]); }
  var avFrames = null;
  (function () { var x = new XMLHttpRequest(); x.open('GET', 'av/system_avatar.json'); x.onload = function () { try { avFrames = JSON.parse(x.responseText).frames; document.querySelectorAll('.av[data-a]').forEach(function (e) { paintAv(e, e.dataset.a); }); } catch (e) { } }; x.send(); })();
  function paintAv(e, name) {
    var f = avFrames && avFrames[name]; if (!f) return;
    var size = e.offsetWidth || 44, k = size / f.w;
    e.style.backgroundImage = 'url(av/system_avatar.png)';
    e.style.backgroundSize = (512 * k) + 'px ' + (1024 * k) + 'px';
    e.style.backgroundPosition = (-f.x * k) + 'px ' + (-f.y * k) + 'px';
  }
  function avEl(name, bot, parent) {
    var e = el('div', 'av' + (bot ? ' bot' : ''), null, parent); e.dataset.a = name || 'system_avatar_1';
    requestAnimationFrame(function () { paintAv(e, e.dataset.a); }); return e;
  }

  /* ---------------- 弹窗 / 提示 ---------------- */
  var toastT;
  function toast(msg, ms) { var t = $('#toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(function () { t.style.opacity = 0; }, ms || 2200); }
  function modal(title, body, acts, sub) {
    var m = $('#mask'); m.innerHTML = '';
    var d = el('div', 'dlg', null, m);
    el('h3', null, esc(title), d); if (sub) el('div', 'sub', esc(sub), d);
    var b = el('div', 'body', null, d); if (typeof body === 'string') b.innerHTML = body; else if (body) b.appendChild(body);
    if (acts && acts.length) {
      var a = el('div', 'acts', null, d);
      acts.forEach(function (x) { var k = el('button', 'btn ' + (x.cls || ''), esc(x.label), a); k.onclick = function () { if (x.keep !== true) closeModal(); x.fn && x.fn(); }; });
    }
    m.classList.add('on'); m.onclick = function (e) { if (e.target === m && !m.dataset.lock) closeModal(); };
    return d;
  }
  function closeModal() { var m = $('#mask'); m.classList.remove('on'); m.innerHTML = ''; delete m.dataset.lock; }
  function prompt(title, val, ph, numeric, cb) {
    var inp = el('input'); inp.value = val || ''; inp.placeholder = ph || '';
    if (numeric) { inp.inputMode = 'numeric'; inp.maxLength = 6; } else inp.maxLength = 8;
    modal(title, inp, [{ label: '取消', cls: 'ghost' }, { label: '确定', cls: 'gold', fn: function () { cb(inp.value.trim()); } }]);
    inp.onkeydown = function (e) { if (e.key === 'Enter') { closeModal(); cb(inp.value.trim()); } };
    setTimeout(function () { inp.focus(); }, 60);
  }

  /* ---------------- 网络 ---------------- */
  var socket = io(window.THIRTEEN_SERVER || location.origin, { path: window.THIRTEEN_PATH || '/thirteen/socket.io', transports: ['websocket'] });
  var S = { me: null, seat: null, desk: null, seats: {}, room: null, inRoom: false, playing: false, waitingQueue: false };
  function show(id) { document.querySelectorAll('.scr').forEach(function (x) { x.classList.toggle('on', x.id === id); }); }

  function login() {
    var uid = ''; try { uid = localStorage.getItem('thirteen_uid') || ''; } catch (e) { }
    socket.emit('guestLogin', { userId: uid }, function (u) {
      try { localStorage.setItem('thirteen_uid', u.userId); } catch (e) { }
      S.me = u; renderMe(); $('#boot').style.display = 'none';
      var pend = pendingRoom(); if (pend && !S.inRoom) joinRoom(pend);
    });
  }
  socket.on('connect', login);
  socket.on('reconnect', function () {
    if (S.inRoom) { S.inRoom = false; S.playing = false; show('lobby'); toast('网络断开过，已回到大厅'); }
  });
  socket.on('me', function (u) { S.me = u; renderMe(); });
  function refreshMe() { socket.emit('me', {}, function (r) { if (r && r.ok) { S.me = r.user; renderMe(); } }); }

  /* ---------------- 大厅 ---------------- */
  function renderMe() {
    if (!S.me) return;
    var box = $('#lobby .me'); box.innerHTML = '';
    avEl(S.me.useravatar, false, box);
    var t = el('div', null, null, box);
    el('div', 'nm', esc(S.me.username) + ' <i>✎ 改名</i>', t);
    el('div', 'sc', '总积分 <b class="' + pn(S.me.score) + '">' + S.me.score + '</b>', t);
    renderRoomBar();
  }
  function initLobby() {
    $('#lobby .me').onclick = function () {
      prompt('修改昵称（最多 8 个字）', S.me && S.me.username, '', false, function (n) {
        if (!n) return;
        socket.emit('setName', n, function (r) { if (!r || !r.ok) return toast((r && r.msg) || '修改失败'); S.me = r.user; renderMe(); toast('昵称已改为 ' + r.user.username); });
      });
    };
    $('#btnQuick').onclick = function () { enter('quickMatch', {}); };
    $('#btnCreate').onclick = function () {
      var g = el('div', 'grid');
      [[5, '局'], [10, '局'], [20, '局'], [30, '局'], [0, '不限']].forEach(function (x) {
        var b = el('button', 'btn ' + (x[0] ? 'gold' : ''), x[0] ? x[0] + '<small>局</small>' : '∞<small>不限局数</small>', g);
        b.onclick = function () { closeModal(); enter('createRoom', { rounds: x[0] }); };
      });
      modal('选择本场局数', g, [{ label: '取消', cls: 'ghost' }], '打满局数后弹出结算清单，重新开局积分清零');
    };
    $('#btnJoin').onclick = function () { prompt('输入 6 位房号', '', '例如 123456', true, function (c) { if (c) joinRoom(c); }); };
    $('#btnRules').onclick = showRules;
    $('#btnSound').onclick = function () { soundOn = !soundOn; try { localStorage.setItem('fd_sound', soundOn ? '1' : '0'); } catch (e) { } $('#btnSound').textContent = soundOn ? '🔊 音效' : '🔇 音效'; };
    $('#btnSound').textContent = soundOn ? '🔊 音效' : '🔇 音效';
    $('#btnMusic').onclick = function () {
      musicOn = !musicOn; try { localStorage.setItem('fd_music', musicOn ? '1' : '0'); } catch (e) { }
      $('#btnMusic').textContent = musicOn ? '🎵 音乐' : '🎵 关'; if (musicOn) { BGM.unlocked = true; bgmPlay(); } else bgmStop();
    };
    $('#btnMusic').textContent = musicOn ? '🎵 音乐' : '🎵 关';
  }
  function joinRoom(code) { enter('joinRoom', { code: code }); }
  function enter(ev, data) {
    socket.emit(ev, data, function (r) {
      if (!r || !r.ok) return toast((r && r.msg) || '操作失败');
      S.inRoom = true; S.waitingQueue = !!r.waiting;
      if (r.waiting) { S.desk = r.code; S.seat = null; S.seats = {}; toast('这局正在打，下局自动入座'); }
      show('room'); renderRoom();
    });
  }
  function leaveRoom() {
    if (S.playing) return toast('正在对局，打完这局再走');
    socket.emit('leaveRoom', {}); S.inRoom = false; S.seat = null; S.seats = {}; S.room = null;
    closeModal(); show('lobby'); refreshMe();
  }
  function pendingRoom() {
    var m = /room=(\d{6})/.exec(location.hash || ''), c = window.T13PendingRoom || (m && m[1]) || null;
    window.T13PendingRoom = null; if (m) history.replaceState(null, '', location.pathname + location.search); return c;
  }
  window.T13Join = function (code) { if (!S.me) { window.T13PendingRoom = String(code); return; } if (S.inRoom) return toast('先退出当前房间'); joinRoom(String(code)); };

  function showRules() {
    var X = R.SCORE;
    var h = '<div class="rules">' +
      '<h4>基本</h4>4 人一桌，每人 13 张，摆成头墩 3 张 / 中墩 5 张 / 尾墩 5 张，必须 尾墩 ≥ 中墩 ≥ 头墩（否则倒水）。摆牌限时 30 秒，超时按推荐自动出牌。每两家之间三墩逐一比较。' +
      '<h4>牌型（大 → 小）</h4>同花顺 › 铁支 › 葫芦 › 同花 › 顺子 › 三条 › 两对 › 对子 › 乌龙。顺子 10JQKA 最大，A2345 第二大。头墩只认三条 / 对子 / 乌龙。' +
      '<h4>墩分（水）</h4><table>' +
      '<tr><td>每墩普通赢</td><td>1</td></tr><tr><td>头墩三条（冲三）</td><td>' + X.headTrips + '</td></tr>' +
      '<tr><td>中墩 葫芦 / 铁支 / 同花顺</td><td>' + X.midFull + ' / ' + X.midQuads + ' / ' + X.midSF + '</td></tr>' +
      '<tr><td>尾墩 铁支 / 同花顺</td><td>' + X.tailQuads + ' / ' + X.tailSF + '</td></tr>' +
      '<tr><td>打枪（三墩全赢某家）</td><td>×' + X.shotMul + '</td></tr>' +
      '<tr><td>全垒打（打枪所有人）</td><td>×' + X.homerunMul + '</td></tr></table>' +
      '<h4>特殊牌型（直接收分，不比墩）</h4><table>' +
      '<tr><td>十三水 / 至尊清龙</td><td>' + X.dragon + '</td></tr><tr><td>六对半 / 三同花 / 三顺子</td><td>' + X.special + '</td></tr></table></div>';
    modal('玩法规则', h, [{ label: '知道了', cls: 'gold' }]);
  }

  /* ---------------- 房间（等待 / 座位） ---------------- */
  function ring() { var i = SEATS.indexOf(S.seat); if (i < 0) i = 0; return [0, 1, 2, 3].map(function (k) { return SEATS[(i + k) % 4]; }); }
  socket.on('joinT', function (d) { S.seat = d.mySeatNo; S.desk = d.deskNo; S.seats = d.seats || {}; S.waitingQueue = false; if (S.inRoom) renderRoom(); });
  socket.on('t_begin', function (seats) {
    S.seats = seats || {};
    var me = S.seat && S.seats[S.seat];
    if (me && S.me && me.userId === S.me.userId) S.myGold = me.gold;
    if (S.inRoom && !S.playing) renderRoom();
  });
  socket.on('roomState', function (st) { S.room = st; if (S.inRoom) renderRoomBar(); if (S.inRoom && !S.playing) renderRoom(); });
  socket.on('seatReady', function (x) { var b = $('#show .p-' + x.seatNo + ' .wt'); if (b) b.textContent = '已摆好 ✓'; });
  socket.on('roomChats', function (d) {
    var pos = ring().indexOf(d.curNo); if (pos < 0) return;
    var b = el('div', 'bub', esc(d.mes), $('#stage'));
    var xy = [[360, 290], [560, 110], [360, 110], [90, 110]][pos]; b.style.left = xy[0] + 'px'; b.style.top = xy[1] + 'px';
    setTimeout(function () { b.remove(); }, 2600);
  });

  function renderRoomBar() {
    var bar = $('#room .bar'); if (!bar) return; bar.innerHTML = '';
    var back = el('button', 'btn', '‹ 退出', bar); back.onclick = function () {
      if (S.playing) return toast('正在对局，打完这局再走');
      modal('离开房间？', '', [{ label: '再想想', cls: 'ghost' }, { label: '离开', cls: 'gold', fn: leaveRoom }]);
    };
    var st = S.room || {};
    el('span', 'chip', st.isPrivate ? '房号 <b>' + esc(st.code || S.desk) + '</b>' : '匹配房', bar);
    if (st.maxRounds) {
      var c = el('span', 'chip', st.matchOver ? '本场 ' + st.maxRounds + ' 局已结束' : '第 <b>' + st.round + '</b> / ' + st.maxRounds + ' 局', bar);
      if (st.round > 0) c.onclick = function () { socket.emit('matchSummary', {}, function (r) { if (r && r.ok) showSummary(r, false); }); };
    }
    el('span', 'sp', null, bar);
    var me = S.seat && S.seats[S.seat];
    if (me) el('span', 'chip', (st.maxRounds ? '本场 ' : '积分 ') + '<b class="' + pn(+me.gold) + '">' + me.gold + '</b>', bar);
    var r = el('button', 'btn', '规则', bar); r.onclick = showRules;
    var ch = el('button', 'btn', '💬', bar); ch.onclick = function () { $('#chatbox').classList.toggle('on'); };
  }
  function renderRoom() {
    renderRoomBar();
    var box = $('#room .seats'); box.innerHTML = '';
    ring().forEach(function (p, k) {
      var s = S.seats[p], d = el('div', 'seat glass s' + k + (s ? '' : ' empty'), null, box);
      if (!s) { el('div', 'av bot', null, d); el('div', null, '<div class="nm">等待加入…</div>', d); return; }
      avEl(s.useravatar, s.isBot, d);
      el('div', null, '<div class="nm">' + esc(s.username) + '</div><div class="sc">' + ((S.room && S.room.maxRounds) ? '本场 ' : '积分 ') + '<b class="' + pn(+s.gold) + '">' + esc(s.gold) + '</b></div>', d);
      var rs = S.room || {};
      if (rs.owner && s.userId === rs.owner) el('span', 'st', '房主', d);
      else if (rs.isPrivate && !s.isBot) el('span', 'st' + ((rs.ready || []).indexOf(p) >= 0 ? '' : ' no'), (rs.ready || []).indexOf(p) >= 0 ? '已准备' : '未准备', d);
    });
    var c = $('#room .center'); c.innerHTML = '';
    var st = S.room || {}, n = SEATS.filter(function (p) { return S.seats[p]; }).length, humans = SEATS.filter(function (p) { return S.seats[p] && !S.seats[p].isBot; }).length;
    var isOwner = st.owner && S.me && st.owner === S.me.userId;
    if (S.waitingQueue) { el('div', 'msg', '这局正在进行，下局自动入座', c); return; }
    if (st.status === 4 || st.status === 5) { el('div', 'msg', '对局进行中…', c); return; }
    if (st.isPrivate) {
      el('div', 'msg', st.matchOver ? '本场已结束' : ('玩家 ' + humans + ' / 4' + (n < 4 ? ' · 邀请好友或空位补电脑' : '')), c);
      var row = el('div', null, null, c); row.style.cssText = 'display:flex;gap:10px;justify-content:center;align-items:center';
      var inv = el('button', 'btn', '📨 邀请好友', row); inv.onclick = function () { share(st.code || S.desk); };
      if (isOwner) {
        var go = el('button', 'btn gold', st.matchOver ? '重新开局' : '开始游戏', row);
        go.disabled = !st.allReady; go.onclick = startGame;
        if (!st.allReady) el('div', 'msg', '等其他玩家点「准备」', c).style.marginTop = '8px';
      } else {
        var meReady = (st.ready || []).indexOf(S.seat) >= 0;
        var rb = el('button', 'btn ' + (meReady ? '' : 'green'), meReady ? '取消准备' : '准 备', row);
        rb.onclick = function () { socket.emit('setReady', { ready: !meReady }, function (r) { if (r && !r.ok) toast(r.msg); }); };
        el('span', 'chip', meReady ? '已准备，等房主开局' : '点准备后房主才能开局', row);
      }
    } else el('div', 'msg', '正在匹配玩家，凑不齐自动补电脑…', c);
  }
  function startGame() { closeModal(); socket.emit('startGame', {}, function (r) { if (r && !r.ok) toast(r.msg); }); }
  function share(code) {
    var link = 'https://lwg3517.ccwu.cc/thirteen/#room=' + code;
    var text = '来「闪点娱乐」打十三水！房号 ' + code + '\n装了 App 点这里直接进房：thirteen://room/' + code + '\n没装 App 用浏览器打开 ' + link;
    try { if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.share) { window.webkit.messageHandlers.share.postMessage(text); return; } } catch (e) { }
    if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
    var ta = el('textarea', null, null, document.body); ta.value = text; ta.select();
    try { document.execCommand('copy'); toast('邀请信息已复制，发给好友吧'); } catch (e) { prompt('复制房号发给好友', code, '', true, function () { }); }
    ta.remove();
  }
  function initChat() {
    var box = $('#chatbox');
    ['快点吧，等到花儿都谢了', '这手牌稳了 😎', '打枪警告！', '大家好，交个朋友', '不要走，决战到天亮', '再来一局！'].forEach(function (t) {
      var b = el('button', null, esc(t), box); b.onclick = function () { socket.emit('chatInfo', { mes: t }); box.classList.remove('on'); };
    });
  }

  /* ---------------- 摆牌 ---------------- */
  var AR = null;
  socket.on('start', function (d) {
    S.playing = true; closeModal(); $('#chatbox').classList.remove('on');
    if (d.seats) Object.keys(d.seats).forEach(function (p) { if (S.seats[p] && d.seats[p]) S.seats[p].gold = d.seats[p].gold; });
    play('chupai'); if (BGM.playing) bgmLevel(0.2); arrange(d);
  });
  function arrange(d) {
    show('arrange');
    var scr = $('#arrange'); scr.innerHTML = '';
    var vals = d.cardList.map(function (c) { return c.val; });
    var A = AR = { place: {}, sel: {}, rec: -1, done: false, left: d.seconds || 30, total: d.seconds || 30, bySuit: false };
    vals.forEach(function (v) { A.place[v] = -1; });
    var CAP = [3, 5, 5], NAME = ['头<br>墩', '中<br>墩', '尾<br>墩'];
    var rowsBox = el('div', 'rows', null, scr), rows = [];
    for (var k = 0; k < 3; k++) (function (k) {
      var r = el('div', 'row', null, rowsBox); r.onclick = function (e) { if (!e.target.closest('.card')) moveTo(selList(), k); }; rows.push(r);
    })(k);
    var hand = el('div', 'hand', null, scr);
    hand.onclick = function (e) { if (!e.target.closest('.card')) moveTo(selList().filter(function (v) { return A.place[v] !== -1; }), -1); };
    var side = el('div', 'side', null, scr);
    var head = el('div', 'head', null, side), cd = el('div', 'cd', '<span>' + A.left + '</span>', head);
    el('div', 't', '拖动牌到任意墩或另一张牌上可放入/对调<br>点一张再点另一张也能对调', head);
    if (d.special) el('div', 'spc', '★ 特殊牌型「' + esc(d.special) + '」直接收分', side);
    var rec = el('div', 'rec glass', null, side);
    var ops = el('div', 'ops', null, side);
    var bSwap = el('button', 'btn', '⇄ 交换', ops), bBack = el('button', 'btn', '↺ 收回', ops), bSort = el('button', 'btn', '♠ 花色', ops);
    var bGo = el('button', 'btn gold go', '出 牌', side);

    var recs = [];
    (d.ways || []).forEach(function (w, i) { if (w && w.length) recs.push({ i: i, w: w }); });
    recs.forEach(function (x, n) {
      var it = el('div', 'it', null, rec);
      el('b', null, n === 0 ? '推荐' : '' + (n + 1), it);
      var ts = el('div', 'ts', null, it);
      [2, 1, 0].forEach(function (j) { ts.appendChild(tagEl(+x.w[j][0])); });
      it.onclick = function () { applyRec(n); }; x.dom = it;
    });
    function rk(v) { return (v >> 2) + 2; }
    function inDun(k) { return vals.filter(function (v) { return A.place[v] === k; }); }
    function selList() { return vals.filter(function (v) { return A.sel[v]; }); }
    function sortCards(a) { return a.sort(A.bySuit ? function (x, y) { return (x & 3) - (y & 3) || rk(y) - rk(x); } : function (x, y) { return rk(y) - rk(x) || (y & 3) - (x & 3); }); }
    function applyRec(n) {
      var w = recs[n].w; vals.forEach(function (v) { A.place[v] = -1; });
      [[2, 0], [1, 1], [0, 2]].forEach(function (p) { w[p[0]].slice(1).forEach(function (v) { A.place[+v] = p[1]; }); });
      A.sel = {}; A.rec = n; render();
    }
    function moveTo(cards, k) {
      if (!cards.length) return;
      if (k >= 0) {
        if (cards.length > CAP[k]) return toast(['头墩', '中墩', '尾墩'][k] + '最多 ' + CAP[k] + ' 张');
        var stay = inDun(k).filter(function (v) { return cards.indexOf(v) < 0; }), over = stay.length + cards.length - CAP[k];
        if (over > 0) {
          var from = A.place[cards[0]], same = cards.every(function (v) { return A.place[v] === from; });
          stay.sort(function (a, b) { return rk(a) - rk(b); }).slice(0, over).forEach(function (v) { A.place[v] = same ? from : -1; });
        }
      }
      cards.forEach(function (v) { A.place[v] = k; }); A.sel = {}; A.rec = -1; autoFill(); render();
    }
    function swap(a, b) { var x = A.place[a]; A.place[a] = A.place[b]; A.place[b] = x; A.sel = {}; A.rec = -1; autoFill(); render(); }
    function autoFill() {
      var h = inDun(-1); if (!h.length) return;
      var open = [0, 1, 2].filter(function (k) { return inDun(k).length < CAP[k]; });
      if (open.length === 1 && CAP[open[0]] - inDun(open[0]).length === h.length) h.forEach(function (v) { A.place[v] = open[0]; });
    }
    function tap(v) {
      var s = selList();
      if (s.length === 1 && s[0] !== v && A.place[s[0]] !== A.place[v]) return swap(s[0], v);
      A.sel[v] = !A.sel[v]; render();
    }
    // 拖拽
    var drag = null;
    function down(e, v, node) { drag = { v: v, node: node, x: e.clientX, y: e.clientY, moved: false }; try { node.setPointerCapture(e.pointerId); } catch (x) { } }
    scr.onpointermove = function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      if (!drag.moved) { drag.moved = true; drag.node.style.zIndex = 50; drag.node.style.pointerEvents = 'none'; }
      var l = toLocalDelta(dx, dy); drag.node.style.transform = 'translate(' + l[0] + 'px,' + l[1] + 'px) scale(1.08)';
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      rows.forEach(function (r) { r.classList.toggle('tgt', !!(hit && r.contains(hit))); });
    };
    scr.onpointerup = function (e) {
      if (!drag) return; var dd = drag; drag = null;
      if (!dd.moved) return tap(dd.v);
      var hit = document.elementFromPoint(e.clientX, e.clientY), other = hit && hit.closest && hit.closest('.card[data-v]');
      var cards = A.sel[dd.v] ? selList() : [dd.v];
      if (other && +other.dataset.v !== dd.v && A.place[+other.dataset.v] !== A.place[dd.v] && cards.length === 1) return swap(dd.v, +other.dataset.v);
      for (var k = 0; k < 3; k++) if (hit && rows[k].contains(hit)) return moveTo(cards, k);
      if (hit && hand.contains(hit)) return moveTo(cards, -1);
      render();
    };
    scr.onpointercancel = function () { if (drag) { drag = null; render(); } };
    function cardBtn(v) {
      var c = cardEl(v); if (A.sel[v]) c.classList.add('sel'); c.style.touchAction = 'none';
      c.onpointerdown = function (e) { e.stopPropagation(); down(e, v, c); }; return c;
    }
    function check() {
      var dd = [inDun(2), inDun(1), inDun(0)];
      if (dd[0].length !== 5 || dd[1].length !== 5 || dd[2].length !== 3) return { full: false };
      var e = dd.map(R.evaluate);
      return { full: true, foul: R.compare(e[0], e[1]) < 0 || R.compare(e[1], e[2]) < 0, duns: dd };
    }
    function render() {
      var ck = check(), sel = selList();
      for (var k = 0; k < 3; k++) {
        var r = rows[k]; r.innerHTML = ''; el('div', 'lab', NAME[k], r);
        var cs = sortCards(inDun(k)); cs.forEach(function (v) { r.appendChild(cardBtn(v)); });
        for (var i = cs.length; i < CAP[k]; i++) el('div', 'slot', null, r);
        var ty = el('div', 'ty', null, r);
        if (cs.length === CAP[k]) ty.appendChild(tagEl(R.evaluate(cs).cat));
        r.classList.toggle('tgt', sel.length > 0 && sel.some(function (v) { return A.place[v] !== k; }));
      }
      if (ck.full && ck.foul) { var t = rows[1].querySelector('.ty'); t.innerHTML = '<span class="tag bad">倒水！</span>'; }
      hand.innerHTML = '';
      var hs = sortCards(inDun(-1)), step = hs.length > 1 ? Math.min(56, (500 - 52) / (hs.length - 1)) : 0;
      hs.forEach(function (v, i) { var c = cardBtn(v); c.style.left = (i * step) + 'px'; hand.appendChild(c); });
      if (!hs.length) el('div', 'tip', ck.foul ? '⚠ 倒水了：需要 尾墩 ≥ 中墩 ≥ 头墩' : '✓ 摆好了，可以出牌', hand);
      recs.forEach(function (x, n) { x.dom.classList.toggle('on', n === A.rec); });
      bSwap.disabled = !(sel.length === 2 && A.place[sel[0]] !== A.place[sel[1]]);
      bGo.disabled = !(ck.full && !ck.foul);
    }
    bSwap.onclick = function () { var s = selList(); if (s.length === 2) swap(s[0], s[1]); };
    bBack.onclick = function () { var s = selList(); (s.length ? s : vals).forEach(function (v) { A.place[v] = -1; }); A.sel = {}; A.rec = -1; render(); };
    bSort.onclick = function () { A.bySuit = !A.bySuit; bSort.textContent = A.bySuit ? '9 点数' : '♠ 花色'; render(); };
    bGo.onclick = function () { submit(); };
    function submit() {
      if (A.done) return; A.done = true; clearInterval(A.timer);
      var ck = check(), duns = ck.full && !ck.foul ? ck.duns : null, n = duns ? 0 : (recs.length ? recs[0].i : 0);
      var way = duns ? R.normalize(duns, vals).way : d.ways[n];
      socket.emit('wNum', { n: n, duns: duns });
      waiting(way);
    }
    A.timer = setInterval(function () {
      A.left--; cd.innerHTML = '<span>' + Math.max(0, A.left) + '</span>';
      cd.style.setProperty('--p', Math.max(0, A.left / A.total * 100) + '%'); cd.classList.toggle('warn', A.left <= 5);
      if (A.left <= 5 && A.left > 0) play('s001');
      if (A.left <= 0) { toast('时间到，自动出牌'); submit(); }
    }, 1000);
    if (recs.length) applyRec(0); else render();
  }

  /* ---------------- 比牌桌 ---------------- */
  function table(seats) {
    show('show'); var scr = $('#show'); scr.innerHTML = '';
    var T = { b: {} };
    ring().forEach(function (p, k) {
      var s = seats[p]; if (!s) return;
      var b = el('div', 'pl glass p' + k + ' p-' + p, null, scr);
      var hd = el('div', 'hd', null, b); avEl(s.useravatar, s.isBot, hd);
      el('span', 'nm', (p === S.seat ? '我 · ' : '') + esc(s.username), hd);
      var gs = el('span', 'gs', esc(s.gold), hd);
      var rows = [];
      for (var i = 0; i < 3; i++) {
        var r = el('div', 'dr', null, b), rk = el('div', 'rk', null, r), cs = el('div', 'cs', null, r), ty = el('div', 'ty', null, r), sc = el('div', 'sc', null, r);
        for (var j = 0; j < (i ? 5 : 3); j++) cs.appendChild(cardEl(null, 'sm'));
        rows.push({ r: r, rk: rk, cs: cs, ty: ty, sc: sc });
      }
      T.b[p] = { el: b, rows: rows, gs: gs, wt: el('div', 'wt', '', b) };
    });
    T.ctr = el('div', 'ctr', '', scr);
    return T;
  }
  function fill(blk, way, withTag) { [2, 1, 0].forEach(function (wi, k) { reveal(blk, k, way[wi], withTag); }); }
  function reveal(blk, k, dun, withTag) {
    var r = blk.rows[k]; r.cs.innerHTML = '';
    dun.slice(1).forEach(function (v) { var c = cardEl(+v, 'sm'); c.classList.add('flip'); r.cs.appendChild(c); });
    if (withTag) { r.ty.innerHTML = ''; var t = tagEl(+dun[0]); t.classList.add('pop'); r.ty.appendChild(t); }
  }
  function waiting(myWay) {
    var T = table(S.seats);
    if (myWay && T.b[S.seat]) fill(T.b[S.seat], myWay, true);
    ring().slice(1).forEach(function (p) { var b = T.b[p]; if (b) b.wt.textContent = '摆牌中…'; });
    T.ctr.textContent = '等待其他玩家摆牌';
  }

  var Q = [], RUN = 0;
  socket.on('beginCompare', function (data) {
    var run = ++RUN; bgmDuck(true);
    Q.forEach(clearTimeout); Q = [];
    var fin = false;
    function finish() {
      if (fin || run !== RUN) return; fin = true; Q.forEach(clearTimeout); Q = [];
      S.playing = false; socket.emit('clearDesk', {});
      SEATS.forEach(function (p) { if (data.seats[p] && S.seats[p]) S.seats[p].gold = data.seats[p].gold; });
      show('room'); renderRoom(); bgmDuck(false);
      if (pendingSummary) { var ps = pendingSummary; pendingSummary = null; showSummary(ps, true); }   // 场次最后一局：动画一结束立刻弹结算
    }
    // 步骤队列：每步执行后返回「这一步要占多少毫秒」，下一步等它结束再开始 → 语音和画面同步
    var steps = [];
    function step(fn) { steps.push(fn); }
    function next() {
      if (fin || run !== RUN) return;
      var fn = steps.shift(); if (!fn) return finish();
      var ms = 300;
      try { ms = fn() || 0; } catch (e) { if (window.console) console.error('比牌步骤出错', e); ms = 0; }
      Q.push(setTimeout(next, ms));
    }
    var T, det = data.detail || [], idx = function (p) { return SEATS.indexOf(p); }, players, normal, specials;
    step(function () {
      T = table(data.seats);
      players = ring().filter(function (p) { return T.b[p] && data.seats[p] && data.seats[p].ways && data.seats[p].ways[0]; });
      normal = players.filter(function (p) { return !(det[idx(p)] && det[idx(p)].special); });
      specials = players.filter(function (p) { return det[idx(p)] && det[idx(p)].special; });
      T.ctr.textContent = '开始比牌'; T.ctr.className = 'ctr pop';
      // 跳过按钮：不想看动画直接出结果（最后一局直接弹结算清单）
      var last = data.maxRounds && data.round >= data.maxRounds;
      var sk = el('button', 'btn skip', last ? '看结算 ›' : '跳过 ›', $('#show'));
      sk.onclick = function () { finish(); };
      return Math.max(play('beginC'), 900);
    });
    [0, 1, 2].forEach(function (k) {
      var nm = ['头墩', '中墩', '尾墩'][k], ord = null;
      step(function () {
        var ev = {}; normal.forEach(function (p) { ev[p] = R.evaluate(data.seats[p].ways[0][2 - k].slice(1).map(Number)); });
        ord = normal.slice().sort(function (a, b) { return R.compare(ev[a], ev[b]); });
        T.ctr.textContent = nm + ' · 小的先亮'; T.ctr.className = 'ctr pop';
        // 把本墩每家亮牌插到队首，按顺序一家一家来
        steps.unshift.apply(steps, ord.map(function (p, n) {
          return function () {
            var blk = T.b[p], dun = data.seats[p].ways[0][2 - k];
            reveal(blk, k, dun, true);
            blk.rows[k].rk.textContent = n + 1; blk.rows[k].r.classList.add('hot');
            setTimeout(function () { blk.rows[k].r.classList.remove('hot'); }, 700);
            var r = data.result[idx(p)]; if (r && r[k]) { var v = sum(r[k]); blk.rows[k].sc.textContent = sgn(v); blk.rows[k].sc.className = 'sc ' + pn(v); }
            var ms = play(k === 0 && +dun[0] === 3 ? 'chongsan' : SND[+dun[0]]);
            return Math.max(ms + 250, 800);          // 语音播完再停一下，才亮下一家
          };
        }));
        return 600;
      });
    });
    step(function () {
      specials.forEach(function (p) {
        var blk = T.b[p], name = det[idx(p)].special;
        fill(blk, data.seats[p].ways[0], false);
        var b = el('div', 'big', null, blk.el); el('span', 'tag sp pop', '★ ' + esc(name), b);
        var r = data.result[idx(p)]; if (r) { var v = sum(r[0]); blk.rows[0].sc.textContent = sgn(v); blk.rows[0].sc.className = 'sc ' + pn(v); }
        steps.unshift(function () { return Math.max(play(SP_SND[name] || 'shisanshui') + 300, 1000); });
      });
      return 0;
    });
    det.forEach(function (d, i) {
      (d.shot || []).forEach(function (j) { step(function () { gun(T, SEATS[i], SEATS[j]); return 1500; }); });
    });
    step(function () {
      players.forEach(function (p) {
        var r = data.result[idx(p)], v = r && r[3] ? sum(r[3]) : 0;
        if (v) el('div', 'x2 pop ' + pn(v), '翻倍 ' + sgn(v), T.b[p].el);
      });
      return 0;
    });
    det.forEach(function (d) { if (d.homerun) step(function () { homerun(T); return 1700; }); });
    step(function () {
      players.forEach(function (p) {
        var d = det[idx(p)], blk = T.b[p]; if (!d) return;
        el('div', 'tot pop ' + pn(d.total), sgn(d.total), blk.el);
        blk.gs.textContent = data.seats[p].gold;
      });
      var me = det[idx(S.seat)];
      if (me) { T.ctr.textContent = me.total > 0 ? '本局 ' + sgn(me.total) + ' 水 🎉' : me.total < 0 ? '本局 ' + me.total + ' 水' : '本局打平'; T.ctr.className = 'ctr pop'; }
      var m = data.seats[S.seat]; if (m) { S.seats[S.seat] = Object.assign(S.seats[S.seat] || {}, { gold: m.gold }); }
      refreshMe();
      return (data.maxRounds && data.round >= data.maxRounds) ? 1800 : 3500;
    });
    next();
    // 兜底：动画再怎么出问题，40 秒后也一定回房间（服务端 45 秒强制下一局）
    setTimeout(finish, 40000);
  });
  function center(T, p) { var b = T.b[p]; if (!b) return [406, 188]; return [b.el.offsetLeft + 125, b.el.offsetTop + 80]; }
  function gun(T, from, to) {
    var a = center(T, from), b = center(T, to), scr = $('#show');
    var g = el('div', 'fx gun', '🔫', scr), left = b[0] < a[0] - 5;
    g.style.left = (a[0] - 28) + 'px'; g.style.top = (a[1] - 34) + 'px';
    var ang = Math.atan2(b[1] - a[1], Math.abs(b[0] - a[0]) || 1) * 180 / Math.PI;
    g.style.transform = (left ? '' : 'scaleX(-1) ') + 'rotate(' + (left ? -ang : ang) + 'deg)';
    T.ctr.textContent = '打枪！'; T.ctr.className = 'ctr pop'; play('daqiang');
    for (var i = 0; i < 3; i++) (function (i) {
      setTimeout(function () {
        play('s004');
        var h = el('div', 'fx hole', null, scr); h.style.left = (b[0] - 60 + Math.random() * 110) + 'px'; h.style.top = (b[1] - 40 + Math.random() * 70) + 'px';
        var f = el('div', 'fx flash', null, scr); f.style.left = (a[0] + (left ? -66 : 20)) + 'px'; f.style.top = (a[1] - 42) + 'px';
        setTimeout(function () { f.remove(); }, 140);
        T.b[to].el.classList.remove('shake'); void T.b[to].el.offsetWidth; T.b[to].el.classList.add('shake');
      }, 250 + i * 260);
    })(i);
    setTimeout(function () { g.remove(); }, 1200);
  }
  function homerun(T) {
    var b = el('div', 'fx banner', '全垒打 ×' + R.SCORE.homerunMul, $('#show'));
    play('quanleida'); $('#stage').classList.add('shake');
    setTimeout(function () { b.remove(); $('#stage').classList.remove('shake'); }, 1500);
  }

  /* ---------------- 场次结算 ---------------- */
  var pendingSummary = null;
  // 最后一局：服务端和 beginCompare 一起发 matchOver；比牌动画还在播就先存着，播完立刻弹
  socket.on('matchOver', function (s) {
    if (S.playing) { pendingSummary = s; return; }
    if ($('#mask').classList.contains('on') && $('#mask .sum')) return;   // 已经弹过了
    showSummary(s, true);
  });
  function showSummary(s, final) {
    var st = S.room || {}, isOwner = st.owner && S.me && st.owner === S.me.userId, myName = S.me && S.me.username;
    var h = '<table class="sum"><tr><th style="text-align:left">玩家</th><th>总分</th><th>赢局</th><th>打枪</th><th>全垒打</th>';
    for (var i = 0; i < s.rounds; i++) h += '<th>' + (i + 1) + '</th>';
    h += '</tr>';
    s.rows.forEach(function (r, k) {
      h += '<tr class="r' + (k + 1) + (r.name === myName ? ' me' : '') + '"><td class="n"><span class="rk">' + (k + 1) + '</span>' + esc(r.name) + '</td>' +
        '<td class="' + pn(r.total) + '"><b>' + sgn(r.total) + '</b></td><td>' + r.wins + '</td><td>' + r.shots + '</td><td>' + r.homeruns + '</td>';
      r.per.forEach(function (v) { h += '<td class="' + pn(v) + '">' + (v == null ? '-' : sgn(v)) + '</td>'; });
      h += '</tr>';
    });
    h += '</table>';
    var acts = [];
    if (final && isOwner) acts.push({ label: '重新开局（积分清零）', cls: 'gold', fn: startGame });
    if (final) acts.push({ label: '离开房间', fn: leaveRoom });
    acts.push({ label: '关闭', cls: 'ghost' });
    var d = modal(final ? '🏆 本场结算' : '本场战绩', h, acts, '房号 ' + s.code + ' · 已打 ' + s.rounds + (s.maxRounds ? ' / ' + s.maxRounds : '') + ' 局' + (final && !isOwner ? ' · 等房主重新开局' : ''));
    d.style.width = '760px';
  }

  /* ---------------- 启动 ---------------- */
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 200); });
  document.addEventListener('DOMContentLoaded', function () { fit(); initLobby(); initChat(); renderMe(); });
  if (document.readyState !== 'loading') { fit(); initLobby(); initChat(); }
  preloadSounds();
  // 解锁音频：iOS 只认 touchend / click 这类真实手势，每次点都试，直到 AudioContext 真的跑起来
  function unlockAudio() {
    BGM.unlocked = true;
    var ctx = bgmCtx();
    if (ctx) {
      if (ctx.state !== 'running' && ctx.resume) { var r = ctx.resume(); if (r && r.catch) r.catch(function () { }); }
      try { var b = ctx.createBuffer(1, 1, 22050), s0 = ctx.createBufferSource(); s0.buffer = b; s0.connect(ctx.destination); s0.start(0); } catch (e) { }
    }
    var a = audioOf('s004'); a.muted = true; var p = a.play();
    if (p && p.then) p.then(function () { a.pause(); a.muted = false; }).catch(function () { a.muted = false; });
    bgmPlay();
    if (ctx && ctx.state === 'running') ['touchend', 'click'].forEach(function (ev) { document.removeEventListener(ev, unlockAudio, true); });
  }
  ['touchend', 'click'].forEach(function (ev) { document.addEventListener(ev, unlockAudio, true); });
  window.FD = { S: S, socket: socket, fit: fit, showSummary: showSummary, table: table, SND_MS: SND_MS, BGM: BGM };
})();
