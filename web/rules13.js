/* 十三水规则引擎（替换原版 ThirteenRule 的摆牌 + Desk.compareResult 的比牌）
 *
 * 牌值编码沿用原工程 Card.data1：v ∈ [0,51]，点数 rank = floor(v/4)+2（2..14，A=14），花色 = v%4
 * 牌型编码沿用客户端：'0'乌龙 '1'对子 '2'两对 '3'三条 '4'顺子 '5'同花 '6'葫芦 '7'铁支 '8'同花顺
 * 摆法格式沿用客户端：[尾墩, 中墩, 头墩]，每墩首元素为牌型字符，其后是牌值
 */
'use strict';

const CAT_NAME = ['乌龙', '对子', '两对', '三条', '顺子', '同花', '葫芦', '铁支', '同花顺'];
const rankOf = v => (v >> 2) + 2;
const suitOf = v => v & 3;

/* ---------- 单墩评估 ---------- */
// 返回 { cat, key:[决胜点数...], cards:[按展示顺序排好的牌值] }
function evaluate(cards) {
  const n = cards.length;
  const byRank = {};
  for (const v of cards) (byRank[rankOf(v)] = byRank[rankOf(v)] || []).push(v);
  // 按 (张数 desc, 点数 desc) 分组
  const groups = Object.keys(byRank).map(Number)
    .map(r => ({ r, cs: byRank[r] }))
    .sort((a, b) => b.cs.length - a.cs.length || b.r - a.r);
  const counts = groups.map(g => g.cs.length);
  const ordered = [].concat(...groups.map(g => g.cs.slice().sort((a, b) => b - a)));
  const ranksDesc = groups.map(g => g.r);

  if (n === 3) {
    if (counts[0] === 3) return { cat: 3, key: [ranksDesc[0]], cards: ordered };
    if (counts[0] === 2) return { cat: 1, key: ranksDesc, cards: ordered };
    return { cat: 0, key: ranksDesc, cards: ordered };
  }

  const flush = cards.every(v => suitOf(v) === suitOf(cards[0]));
  let straightHigh = 0;
  if (groups.length === 5) {
    if (ranksDesc[0] - ranksDesc[4] === 4) straightHigh = ranksDesc[0] === 14 ? 15 : ranksDesc[0];   // 10JQKA 最大
    else if (ranksDesc[0] === 14 && ranksDesc[1] === 5) straightHigh = 14;   // A2345 第二大
  }
  let straightCards = ordered;
  if (straightHigh === 14) straightCards = ordered.slice(1).concat(ordered[0]);  // A 放最后

  if (straightHigh && flush) return { cat: 8, key: [straightHigh], cards: straightCards };
  if (counts[0] === 4) return { cat: 7, key: ranksDesc, cards: ordered };
  if (counts[0] === 3 && counts[1] === 2) return { cat: 6, key: ranksDesc, cards: ordered };
  if (flush) return { cat: 5, key: cards.map(rankOf).sort((a, b) => b - a), cards: ordered };
  if (straightHigh) return { cat: 4, key: [straightHigh], cards: straightCards };
  if (counts[0] === 3) return { cat: 3, key: ranksDesc, cards: ordered };
  if (counts[0] === 2 && counts[1] === 2) return { cat: 2, key: ranksDesc, cards: ordered };
  if (counts[0] === 2) return { cat: 1, key: ranksDesc, cards: ordered };
  return { cat: 0, key: ranksDesc, cards: ordered };
}

// a>b 返回正数；头墩(3张)与中墩(5张)比较时只比共同长度的决胜点
function compare(a, b) {
  if (a.cat !== b.cat) return a.cat - b.cat;
  const len = Math.min(a.key.length, b.key.length);
  for (let i = 0; i < len; i++) if (a.key[i] !== b.key[i]) return a.key[i] - b.key[i];
  return 0;
}

/* ---------- 计分规则（改玩法只动这里） ---------- */
const SCORE = {
  headTrips: 3,           // 头墩三条（冲三）
  midFull: 2, midQuads: 8, midSF: 10,   // 中墩 葫芦/铁支/同花顺
  tailQuads: 4, tailSF: 5,              // 尾墩 铁支/同花顺
  shotMul: 2,             // 打枪：三墩全胜，和这家的三墩得分 ×2
  homerunMul: 4,          // 全垒打：打枪所有对手，和每家的三墩得分 ×4（不是 2×4）
  dragon: 52,             // 十三水（一条龙 / 至尊清龙）
  special: 6,             // 其他特殊牌型
};
/* ---------- 加分（墩分） ---------- */
// dun: 0 头墩, 1 中墩, 2 尾墩
function dunBonus(dun, e) {
  if (dun === 0) return e.cat === 3 ? SCORE.headTrips : 1;
  if (dun === 1) return e.cat === 8 ? SCORE.midSF : e.cat === 7 ? SCORE.midQuads : e.cat === 6 ? SCORE.midFull : 1;
  return e.cat === 8 ? SCORE.tailSF : e.cat === 7 ? SCORE.tailQuads : 1;
}

/* ---------- 特殊牌型 ---------- */
function isStraight3(rs) {
  const s = rs.slice().sort((a, b) => a - b);
  if (s[0] + 1 === s[1] && s[1] + 1 === s[2]) return true;
  return s[0] === 2 && s[1] === 3 && s[2] === 14;   // A23
}
function isStraight5(rs) {
  const s = rs.slice().sort((a, b) => a - b);
  for (let i = 1; i < 5; i++) if (s[i] === s[i - 1]) return false;
  if (s[4] - s[0] === 4) return true;
  return s[4] === 14 && s[3] === 5;   // A2345
}
function combos(arr, k) {
  const out = [], cur = [];
  (function go(start) {
    if (cur.length === k) { out.push(cur.slice()); return; }
    for (let i = start; i <= arr.length - (k - cur.length); i++) { cur.push(arr[i]); go(i + 1); cur.pop(); }
  })(0);
  return out;
}
function special(cards) {
  const ranks = cards.map(rankOf);
  const uniq = new Set(ranks);
  if (uniq.size === 13) {
    const flush = cards.every(v => suitOf(v) === suitOf(cards[0]));
    return flush ? { name: '至尊清龙', pts: SCORE.dragon } : { name: '十三水', pts: SCORE.dragon };
  }
  const cnt = {};
  ranks.forEach(r => { cnt[r] = (cnt[r] || 0) + 1; });
  const pairs = Object.values(cnt).reduce((a, c) => a + (c >> 1), 0);
  if (pairs === 6) return { name: '六对半', pts: SCORE.special };
  // 三同花：各花色张数能否恰好拆成 3/5/5
  const sc = [0, 0, 0, 0];
  cards.forEach(v => sc[suitOf(v)]++);
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
    const need = [0, 0, 0, 0]; need[a] += 3; need[b] += 5; need[c] += 5;
    if (need.every((x, i) => x === sc[i])) return { name: '三同花', pts: SCORE.special };
  }
  // 三顺子
  const idx = cards.map((_, i) => i);
  for (const h of combos(idx, 3)) {
    if (!isStraight3(h.map(i => ranks[i]))) continue;
    const rest = idx.filter(i => !h.includes(i));
    for (const t of combos(rest, 5)) {
      if (!isStraight5(t.map(i => ranks[i]))) continue;
      const m = rest.filter(i => !t.includes(i));
      if (isStraight5(m.map(i => ranks[i]))) return { name: '三顺子', pts: SCORE.special };
    }
  }
  return null;
}

/* ---------- 摆牌 ----------
 * 用真实对局分布估算每墩胜率：TABLES[dun] 是大量模拟对局里该墩强度的分位表（gen_tables.js 生成）。
 * 期望分 = Σ(2p-1)×墩分 + 打枪项(三墩全胜概率 − 三墩全负概率)×3，按此挑摆法。 */
let TABLES = null;
try { if (typeof require === 'function') TABLES = require('./rules13_tables.json'); } catch (e) { TABLES = null; }
function setTables(t) { TABLES = t; }
// 把牌型+决胜点压成一个可比较的数（同墩内可比）
function strength(e) {
  let s = e.cat;
  for (let i = 0; i < 5; i++) s = s * 16 + (e.key[i] || 0);
  return s;
}
function winProb(dun, e) {
  const t = TABLES && TABLES[dun];
  if (!t) {   // 无表时的兜底估计
    const sig = x => 1 / (1 + Math.exp(-x)), nv = e.cat + (e.key[0] - 2) / 13 * 0.95;
    return dun === 2 ? sig((nv - 4.2) * 1.3) : dun === 1 ? sig((nv - 1.9) * 1.4) : sig((nv - 0.85) * 1.8);
  }
  const s = strength(e);
  let lo = 0, hi = t.length;          // 第一个 >= s
  while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < s) lo = m + 1; else hi = m; }
  let eq = lo; while (eq < t.length && t[eq] === s) eq++;
  return (lo + (eq - lo) / 2) / t.length;
}
function expectScore(t, m, h) {
  const ph = winProb(0, h), pm = winProb(1, m), pt = winProb(2, t);
  return (2 * ph - 1) * dunBonus(0, h) + (2 * pm - 1) * dunBonus(1, m) + (2 * pt - 1) * dunBonus(2, t)
    + (SCORE.shotMul - 1) * (dunBonus(0, h) + dunBonus(1, m) + dunBonus(2, t)) * (ph * pm * pt - (1 - ph) * (1 - pm) * (1 - pt));
}

function arrangeAll(cards) {
  const idx = cards.map((_, i) => i);
  // 5 张组合按强度升序；尾墩 T 只需配强度 <= T 的中墩，省掉一半以上的枚举
  const c5 = combos(idx, 5).map(ids => {
    const e = evaluate(ids.map(i => cards[i]));
    return { mask: ids.reduce((a, i) => a | (1 << i), 0), e, s: strength(e) };
  }).sort((a, b) => a.s - b.s);
  const c3 = new Map();
  const out = [];
  for (let ti = c5.length - 1; ti >= 0; ti--) {
    const T = c5[ti];
    for (let mi = 0; mi < c5.length && c5[mi].s <= T.s; mi++) {
      const M = c5[mi];
      if (M.mask & T.mask) continue;
      const hm = 0x1fff & ~(T.mask | M.mask);
      let H = c3.get(hm);
      if (!H) { const ids = idx.filter(i => hm & (1 << i)); H = evaluate(ids.map(i => cards[i])); c3.set(hm, H); }
      if (compare(M.e, H) < 0) continue;                     // 中 >= 头
      out.push({ t: T.e, m: M.e, h: H, score: expectScore(T.e, M.e, H) });
    }
  }
  return out;
}

// 返回 7 个槽位（不足补 []），第一个是期望分最高的；其余按「牌型组合不同」挑，给玩家不同思路
function arrange(cards) {
  const all = arrangeAll(cards);
  const best = new Map();
  for (const x of all) {
    const g = x.t.cat + '-' + x.m.cat + '-' + x.h.cat;
    const cur = best.get(g);
    if (!cur || x.score > cur.score) best.set(g, x);
  }
  const list = [...best.values()].sort((a, b) => b.score - a.score).slice(0, 7);
  const ways = list.map(x => [
    [String(x.t.cat)].concat(x.t.cards),
    [String(x.m.cat)].concat(x.m.cards),
    [String(x.h.cat)].concat(x.h.cards),
  ]);
  while (ways.length < 7) ways.push([]);
  return ways;
}

// 校验并规范化玩家手动摆的牌：duns = [尾5, 中5, 头3] 纯牌值；返回带牌型前缀的摆法或错误
function normalize(duns, hand) {
  if (!Array.isArray(duns) || duns.length !== 3) return { err: '格式错误' };
  const d = duns.map(x => (Array.isArray(x) ? x : []).map(Number));
  if (d[0].length !== 5 || d[1].length !== 5 || d[2].length !== 3) return { err: '张数不对' };
  const a = d.flat().sort((x, y) => x - y).join(','), b = hand.slice().map(Number).sort((x, y) => x - y).join(',');
  if (a !== b) return { err: '牌不匹配' };
  const [t, m, h] = d.map(evaluate);
  if (compare(t, m) < 0 || compare(m, h) < 0) return { err: '倒水' };
  return { way: [[String(t.cat)].concat(t.cards), [String(m.cat)].concat(m.cards), [String(h.cat)].concat(h.cards)] };
}

/* ---------- 结算 ---------- */
// ways: 每家选定的摆法 [尾, 中, 头]（带牌型前缀），hands: 每家 13 张牌值
// 返回 { result, detail }：result[i][dun] = [对另外两家的得分...]，dun 0 头 1 中 2 尾（客户端按此求和展示）
function settle(ways, hands, names) {
  const N = ways.length;
  const duns = ways.map(w => [w[2], w[1], w[0]].map(d => evaluate(d.slice(1).map(Number))));
  const sp = hands.map(special);
  const pair = {};       // pair[i][j] = [头,中,尾] i 对 j 的墩分（已含打枪倍数）
  const shots = [];      // 打枪记录
  const P = (i, j) => (pair[i] = pair[i] || {}, pair[i][j] = pair[i][j] || [0, 0, 0, 0]);   // 头 中 尾 打枪

  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const a = P(i, j), b = P(j, i);
    if (sp[i] || sp[j]) {
      // 特殊牌型直接收分，不比墩
      const pi = sp[i] ? sp[i].pts : 0, pj = sp[j] ? sp[j].pts : 0;
      const v = pi > pj ? pi : pj > pi ? -pj : 0;
      a[0] = v; b[0] = -v;
      continue;
    }
    let wi = 0, wj = 0;
    for (let k = 0; k < 3; k++) {
      const c = compare(duns[i][k], duns[j][k]);
      if (c > 0) { a[k] = dunBonus(k, duns[i][k]); wi++; }
      else if (c < 0) { a[k] = -dunBonus(k, duns[j][k]); wj++; }
      b[k] = -a[k];
    }
    if (wi === 3 || wj === 3) {          // 打枪：三墩得分翻倍，翻出来的部分记在第 4 格
      a[3] = (a[0] + a[1] + a[2]) * (SCORE.shotMul - 1); b[3] = -a[3];
      shots.push(wi === 3 ? [i, j] : [j, i]);
    }
  }
  // 全垒打：打枪所有对手（且至少 2 个对手）→ 和每家三墩得分 ×4（第 4 格 = 三墩和 × 3）
  const homerun = [];
  if (N >= 3) for (let i = 0; i < N; i++) {
    if (shots.filter(s => s[0] === i).length === N - 1) {
      homerun.push(i);
      for (let j = 0; j < N; j++) if (j !== i) {
        const base = pair[i][j][0] + pair[i][j][1] + pair[i][j][2];
        pair[i][j][3] = base * (SCORE.homerunMul - 1); pair[j][i][3] = -pair[i][j][3];
      }
    }
  }
  const result = [], detail = [];
  for (let i = 0; i < N; i++) {
    const r = [[], [], [], []];          // r[3] = 打枪/全垒打翻倍多出来的分
    let total = 0;
    for (let j = 0; j < N; j++) if (j !== i) for (let k = 0; k < 4; k++) { r[k].push(pair[i][j][k]); total += pair[i][j][k]; }
    result.push(r);
    detail.push({
      name: names ? names[i] : '',
      types: duns[i].map(e => CAT_NAME[e.cat]),      // 头 中 尾
      special: sp[i] ? sp[i].name : null,
      total,
      shot: shots.filter(s => s[0] === i).map(s => s[1]),
      shotBy: shots.filter(s => s[1] === i).map(s => s[0]),
      homerun: homerun.includes(i),
    });
  }
  return { result, detail };
}

const API = { SCORE, evaluate, compare, arrange, arrangeAll, normalize, settle, special, dunBonus, strength, winProb, setTables, CAT_NAME, rankOf };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
if (typeof window !== 'undefined') window.Rules13 = API;
