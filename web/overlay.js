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
    '#t13 .dlg .row{display:flex;gap:10px;justify-content:flex-end;margin-top:14px}' +
    '#t13 .opts{display:flex;flex-wrap:wrap;gap:10px;margin:6px 0 4px}#t13 .opts .btn{flex:1 0 28%;font-size:17px;padding:11px 0}' +
    '#t13 .sum{background:#fffaf0;border-radius:16px;padding:14px 16px;width:min(92%,700px);max-height:92%;display:flex;flex-direction:column;color:#222}' +
    '#t13 .sum h3{margin:0 0 4px;font-size:20px;text-align:center}#t13 .sum .sub{text-align:center;color:#888;font-size:13px;margin-bottom:8px}' +
    '#t13 .sum .tb{overflow:auto;-webkit-overflow-scrolling:touch;flex:1}' +
    '#t13 .sum table{border-collapse:collapse;width:100%;font-size:14px;white-space:nowrap}' +
    '#t13 .sum th,#t13 .sum td{padding:6px 8px;text-align:center;border-bottom:1px solid #eee}' +
    '#t13 .sum th{background:#f3e7cf;position:sticky;top:0}#t13 .sum td.n{text-align:left;font-weight:600}' +
    '#t13 .sum .p{color:#d9363e;font-weight:700}#t13 .sum .m{color:#2f7d32;font-weight:700}' +
    '#t13 .sum .rk{display:inline-block;width:22px;height:22px;line-height:22px;border-radius:50%;background:#ccc;color:#fff;font-size:12px;margin-right:6px}' +
    '#t13 .sum tr.r1 .rk{background:#f0b400}#t13 .sum tr.r2 .rk{background:#a8b0b8}#t13 .sum tr.r3 .rk{background:#c98a4b}' +
    '#t13 .sum tr.me td{background:#fff1c7}' +
    '#t13 .sum .row{display:flex;gap:10px;justify-content:center;margin-top:12px}#t13 .sum .row .btn{padding:10px 22px;font-size:16px}';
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
      if (s.maxRounds) {
        var rr = el('span', '', s.matchOver ? '本场 ' + s.maxRounds + ' 局已结束' : '第 <b>' + Math.max(s.round, 0) + '</b>/' + s.maxRounds + ' 局');
        if (s.round > 0) { rr.style.textDecoration = 'underline'; rr.style.pointerEvents = 'auto'; rr.onclick = function () { cbs.summary && cbs.summary(); }; }
        bar.appendChild(rr);
      }
      if (s.isPrivate && s.status === 1) {
        var inv = el('button', 'btn o', '邀请好友');
        inv.onclick = function () { UI.share(s.code); };
        bar.appendChild(inv);
      }
      if (s.status === 1) {
        bar.appendChild(el('span', '', '玩家 ' + s.humans + '/4' + (s.queue ? ' 排队' + s.queue : '')));
        if (s.isPrivate && s.isOwner && (s.humans < 4 || s.matchOver)) {
          var go = el('button', 'btn g', s.matchOver ? '重新开局' : '开始(空位补电脑)');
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
    // 选项弹窗：options=[{label,value}]，cb(value|null)
    choose: function (title, options, cb) {
      var m = el('div', 'mask'); m.style.display = 'flex';
      var dlg = el('div', 'dlg'); dlg.appendChild(el('h3', '', title));
      var box = el('div', 'opts');
      options.forEach(function (o, i) {
        var b = el('button', 'btn ' + (i === options.length - 1 ? 'x' : 'g'), o.label);
        b.onclick = function () { m.remove(); cb(o.value); };
        box.appendChild(b);
      });
      dlg.appendChild(box);
      var row = el('div', 'row'); var c = el('button', 'btn x', '取消'); c.onclick = function () { m.remove(); cb(null); };
      row.appendChild(c); dlg.appendChild(row); m.appendChild(dlg); root.appendChild(m);
    },
    // 场次结算清单：sum={rounds,maxRounds,rows:[{name,total,per[],wins,shots,homeruns}]}
    summary: function (sum, opt) {
      opt = opt || {};
      var old = root.querySelector('.summask'); if (old) old.remove();
      var m = el('div', 'mask summask'); m.style.display = 'flex';
      var box = el('div', 'sum');
      box.appendChild(el('h3', '', opt.final ? '🏆 本场结算' : '本场战绩'));
      box.appendChild(el('div', 'sub', '房号 ' + sum.code + ' · 已打 ' + sum.rounds + (sum.maxRounds ? ' / ' + sum.maxRounds : '') + ' 局'));
      var tb = el('div', 'tb'), t = '<table><tr><th style="text-align:left">玩家</th><th>总分</th><th>赢局</th><th>打枪</th><th>全垒打</th>';
      for (var i = 0; i < sum.rounds; i++) t += '<th>' + (i + 1) + '</th>';
      t += '</tr>';
      var esc = function (x) { return String(x).replace(/[<>&"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
      var cls = function (v) { return v > 0 ? 'p' : v < 0 ? 'm' : ''; };
      var sg = function (v) { return v > 0 ? '+' + v : '' + v; };
      sum.rows.forEach(function (r, k) {
        t += '<tr class="r' + (k + 1) + (opt.me && r.name === opt.me ? ' me' : '') + '"><td class="n"><span class="rk">' + (k + 1) + '</span>' + esc(r.name) + '</td>' +
          '<td class="' + cls(r.total) + '">' + sg(r.total) + '</td><td>' + r.wins + '</td><td>' + r.shots + '</td><td>' + r.homeruns + '</td>';
        r.per.forEach(function (v) { t += '<td class="' + cls(v) + '">' + (v == null ? '-' : sg(v)) + '</td>'; });
        t += '</tr>';
      });
      tb.innerHTML = t + '</table>'; box.appendChild(tb);
      var row = el('div', 'row');
      if (opt.final && opt.isOwner) { var a = el('button', 'btn g', '重新开局（积分清零）'); a.onclick = function () { m.remove(); cbs.restart && cbs.restart(); }; row.appendChild(a); }
      if (opt.final && !opt.isOwner) row.appendChild(el('span', '', '等房主重新开局…'));
      if (opt.final) { var lv = el('button', 'btn o', '离开房间'); lv.onclick = function () { m.remove(); cbs.leave && cbs.leave(); }; row.appendChild(lv); }
      var c = el('button', 'btn x', '关闭'); c.onclick = function () { m.remove(); }; row.appendChild(c);
      box.appendChild(row); m.appendChild(box); root.appendChild(m);
    },
    closeSummary: function () { var o = root.querySelector('.summask'); if (o) o.remove(); },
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
