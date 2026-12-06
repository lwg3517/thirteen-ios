/* 十三张 HTML 浮层：弹窗/提示/房间栏/邀请分享。与 Egret 画布一样整体旋转 90°。 */
(function () {
  var css = '' +
    '#t13{position:fixed;top:0;left:100vw;width:100vh;height:100vw;transform-origin:0 0;transform:rotate(90deg);pointer-events:none;z-index:99;font-family:-apple-system,"PingFang SC",sans-serif}' +
    '#t13 *{box-sizing:border-box}' +
    '#t13 .bar{position:absolute;top:8px;left:50%;transform:translateX(-50%);display:none;align-items:center;gap:8px;padding:6px 8px;border-radius:22px;background:rgba(0,0,0,.45);color:#fff;font-size:14px;pointer-events:auto;white-space:nowrap}' +
    '#t13 .bar.mini{left:110px;transform:none;top:auto;bottom:8px;padding:4px 10px;font-size:12px;background:rgba(0,0,0,.3)}#t13 .bar.mini b{font-size:13px}' +
    '#t13 .bar b{font-size:17px;letter-spacing:1px;color:#ffd25a}' +
    '#t13 .btn{border:0;border-radius:16px;padding:7px 14px;font-size:14px;color:#fff;background:#4299d6}' +
    '#t13 .btn.g{background:#72c753}#t13 .btn.o{background:#e8913a}#t13 .btn.x{background:#888}' +
    '#t13 .toast{position:absolute;left:50%;bottom:22%;transform:translateX(-50%);background:rgba(0,0,0,.78);color:#fff;padding:10px 18px;border-radius:18px;font-size:15px;opacity:0;transition:opacity .25s;max-width:80%;text-align:center}' +
    '#t13 .mask{position:absolute;inset:0;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;pointer-events:auto}' +
    '#t13 .dlg{background:#fff;border-radius:16px;padding:18px;width:300px;color:#222}' +
    '#t13 .dlg h3{margin:0 0 12px;font-size:18px}' +
    '#t13 .dlg input{width:100%;font-size:22px;padding:8px 10px;border:1px solid #ccc;border-radius:10px;letter-spacing:2px;-webkit-user-select:text;user-select:text}' +
    '#t13 .dlg .row{display:flex;gap:10px;justify-content:flex-end;margin-top:14px}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var root, bar, toastEl, mask, h3, input, okBtn, cbs = {}, promptCb = null, toastTimer;
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function init() {
    root = el('div'); root.id = 't13';
    bar = el('div', 'bar'); root.appendChild(bar);
    toastEl = el('div', 'toast'); root.appendChild(toastEl);
    mask = el('div', 'mask');
    var dlg = el('div', 'dlg'); h3 = el('h3'); input = el('input');
    var row = el('div', 'row'); var cancel = el('button', 'btn x', '取消'); okBtn = el('button', 'btn g', '确定');
    row.appendChild(cancel); row.appendChild(okBtn); dlg.appendChild(h3); dlg.appendChild(input); dlg.appendChild(row); mask.appendChild(dlg);
    root.appendChild(mask);
    cancel.onclick = function () { closePrompt(null); };
    okBtn.onclick = function () { closePrompt(input.value.trim()); };
    input.onkeydown = function (e) { if (e.key === 'Enter') closePrompt(input.value.trim()); };
    document.body.appendChild(root);
  }
  function closePrompt(v) { mask.style.display = 'none'; input.blur(); var cb = promptCb; promptCb = null; if (cb) cb(v); }
  function stop(e) { e.stopPropagation(); }

  var UI = {
    bind: function (o) { cbs = o || {}; },
    toast: function (msg, ms) {
      toastEl.textContent = msg; toastEl.style.opacity = 1;
      clearTimeout(toastTimer); toastTimer = setTimeout(function () { toastEl.style.opacity = 0; }, ms || 2200);
    },
    prompt: function (title, value, placeholder, numeric, cb) {
      h3.textContent = title; input.value = value || ''; input.placeholder = placeholder || '';
      input.inputMode = numeric ? 'numeric' : 'text'; input.maxLength = numeric ? 6 : 8;
      promptCb = cb; mask.style.display = 'flex';
      setTimeout(function () { input.focus(); }, 50);
    },
    roomBar: function (s) {
      bar.innerHTML = '';
      bar.className = 'bar' + (s.status === 1 ? '' : ' mini');
      bar.appendChild(el('span', '', s.isPrivate ? '房号 <b>' + s.code + '</b>' : '匹配房'));
      if (s.isPrivate && s.status === 1) {
        var inv = el('button', 'btn o', '邀请好友');
        inv.onclick = function () { UI.share(s.code); };
        bar.appendChild(inv);
      }
      if (s.status === 1) {
        bar.appendChild(el('span', '', '玩家 ' + s.humans + '/4' + (s.queue ? ' 排队' + s.queue : '')));
        if (s.isPrivate && s.isOwner && s.humans < 4) {
          var go = el('button', 'btn g', '开始(空位补电脑)');
          go.onclick = function () { cbs.start && cbs.start(); };
          bar.appendChild(go);
        } else if (s.isPrivate && !s.isOwner) {
          bar.appendChild(el('span', '', '等房主开局'));
        }
      } else if (s.queue) {
        bar.appendChild(el('span', '', s.queue + '人下局入座'));
      }
      bar.style.display = 'flex';
    },
    hideRoomBar: function () { bar.style.display = 'none'; },
    share: function (code) {
      var link = 'https://lqa888.cc.cd/thirteen/#room=' + code;
      var text = '来打十三张！房号 ' + code + '\n装了 App 点这里直接进房：thirteen://room/' + code + '\n或在 App 里点「加入」输入房号\n没装 App：浏览器打开 ' + link;
      try {
        if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.share) {
          window.webkit.messageHandlers.share.postMessage(text); return;
        }
      } catch (e) { }
      if (navigator.share) { navigator.share({ text: text }).catch(function () { }); return; }
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); UI.toast('邀请信息已复制，发给好友吧'); } catch (e) { UI.prompt('复制房号发给好友', code, '', true, function () { }); }
      document.body.removeChild(ta);
    },
    pendingRoom: function () {
      var m = /room=(\d{6})/.exec(location.hash || '');
      var code = window.T13PendingRoom || (m && m[1]) || null;
      window.T13PendingRoom = null;
      if (m) history.replaceState(null, '', location.pathname + location.search);
      return code;
    }
  };
  // 原生 App 通过 URL scheme 打开时调用
  window.T13Join = function (code) { if (cbs.join) cbs.join(String(code)); else window.T13PendingRoom = String(code); };
  window.T13UI = UI;
  function boot() {
    init();
    // 浮层上的点击不要冒泡到 Egret（冒泡阶段拦，按钮自己的 onclick 不受影响）
    ['touchstart', 'touchmove', 'touchend', 'mousedown', 'mousemove', 'mouseup'].forEach(function (t) {
      root.addEventListener(t, stop, false);
    });
  }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
