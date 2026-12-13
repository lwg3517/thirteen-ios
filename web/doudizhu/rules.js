/* 闪点娱乐 · 斗地主 —— 牌型识别、比大小与出牌提示引擎（前后端共用 UMD 模块）
 * 54 张牌编码：
 *   0..51: rank = c >> 2 (0='3', 1='4', ..., 11='A', 12='2'), suit = c & 3 (0=♦, 1=♣, 2=♥, 3=♠)
 *   52: 小王 (rank = 13)
 *   53: 大王 (rank = 14)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.DdzRules = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RANK_LABELS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'];
  var SUIT_SYMBOLS = ['♦', '♣', '♥', '♠'];

  var TYPES = {
    SINGLE: 'SINGLE',
    PAIR: 'PAIR',
    TRIPLE: 'TRIPLE',
    TRIPLE_SINGLE: 'TRIPLE_SINGLE',
    TRIPLE_PAIR: 'TRIPLE_PAIR',
    STRAIGHT: 'STRAIGHT',
    DOUBLE_STRAIGHT: 'DOUBLE_STRAIGHT',
    AIRPLANE: 'AIRPLANE',
    AIRPLANE_SINGLE: 'AIRPLANE_SINGLE',
    AIRPLANE_PAIR: 'AIRPLANE_PAIR',
    FOUR_TWO_SINGLE: 'FOUR_TWO_SINGLE',
    FOUR_TWO_PAIR: 'FOUR_TWO_PAIR',
    BOMB: 'BOMB',
    ROCKET: 'ROCKET'
  };

  var TYPE_NAMES = {
    SINGLE: '单张',
    PAIR: '对子',
    TRIPLE: '三张',
    TRIPLE_SINGLE: '三带一',
    TRIPLE_PAIR: '三带二',
    STRAIGHT: '顺子',
    DOUBLE_STRAIGHT: '连对',
    AIRPLANE: '飞机',
    AIRPLANE_SINGLE: '飞机带单',
    AIRPLANE_PAIR: '飞机带对',
    FOUR_TWO_SINGLE: '四带二',
    FOUR_TWO_PAIR: '四带两对',
    BOMB: '炸弹',
    ROCKET: '王炸'
  };

  function rankOf(c) {
    if (c === 53) return 14;
    if (c === 52) return 13;
    return c >> 2;
  }

  function suitOf(c) {
    if (c >= 52) return -1;
    return c & 3;
  }

  function rankLabel(r) {
    return RANK_LABELS[r] || '';
  }

  function cardText(c) {
    if (c === 52) return '小王';
    if (c === 53) return '大王';
    return SUIT_SYMBOLS[suitOf(c)] + RANK_LABELS[rankOf(c)];
  }

  function sortDesc(cards) {
    return cards.slice().sort(function (a, b) {
      return rankOf(b) - rankOf(a) || b - a;
    });
  }

  function sortAsc(cards) {
    return cards.slice().sort(function (a, b) {
      return rankOf(a) - rankOf(b) || a - b;
    });
  }

  function createDeck() {
    var deck = [];
    for (var i = 0; i < 54; i++) deck.push(i);
    return deck;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function deal() {
    var deck = shuffle(createDeck());
    return {
      hands: [
        sortDesc(deck.slice(0, 17)),
        sortDesc(deck.slice(17, 34)),
        sortDesc(deck.slice(34, 51))
      ],
      bottom: sortDesc(deck.slice(51, 54))
    };
  }

  function groupByRank(cards) {
    var counts = new Array(15);
    var buckets = new Array(15);
    for (var i = 0; i < 15; i++) {
      counts[i] = 0;
      buckets[i] = [];
    }
    for (var k = 0; k < cards.length; k++) {
      var c = cards[k];
      var r = rankOf(c);
      counts[r]++;
      buckets[r].push(c);
    }
    for (var r2 = 0; r2 < 15; r2++) {
      if (buckets[r2].length > 1) buckets[r2].sort(function (a, b) { return a - b; });
    }
    return { counts: counts, buckets: buckets };
  }

  function isValidCardList(cards) {
    if (!Array.isArray(cards) || cards.length === 0 || cards.length > 20) return false;
    var seen = {};
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (typeof c !== 'number' || (c | 0) !== c || c < 0 || c > 53) return false;
      if (seen[c]) return false;
      seen[c] = true;
    }
    return true;
  }

  /**
   * 识别牌型（返回所有合法解释，绝大多数情况只有 0 或 1 个，极少数如 33334444 有 2 个）
   */
  function evaluateAll(cards) {
    if (!isValidCardList(cards)) return [];
    var n = cards.length;
    var g = groupByRank(cards);
    var cnt = g.counts;
    var results = [];

    var distinctRanks = [];
    var byCount = { 1: [], 2: [], 3: [], 4: [] };
    for (var r = 0; r < 15; r++) {
      if (cnt[r] > 0) {
        distinctRanks.push(r);
        byCount[cnt[r]].push(r);
      }
    }

    // 1. 单张
    if (n === 1) {
      results.push({ type: TYPES.SINGLE, mainRank: distinctRanks[0], len: 1, count: 1, name: TYPE_NAMES.SINGLE });
      return results;
    }

    // 2. 王炸 / 对子
    if (n === 2) {
      if (cnt[13] === 1 && cnt[14] === 1) {
        results.push({ type: TYPES.ROCKET, mainRank: 14, len: 2, count: 2, name: TYPE_NAMES.ROCKET });
        return results;
      }
      if (byCount[2].length === 1) {
        results.push({ type: TYPES.PAIR, mainRank: byCount[2][0], len: 1, count: 2, name: TYPE_NAMES.PAIR });
        return results;
      }
      return results;
    }

    // 3. 三张
    if (n === 3) {
      if (byCount[3].length === 1) {
        results.push({ type: TYPES.TRIPLE, mainRank: byCount[3][0], len: 1, count: 3, name: TYPE_NAMES.TRIPLE });
      }
      return results;
    }

    // 4. 炸弹 / 三带一
    if (n === 4) {
      if (byCount[4].length === 1) {
        results.push({ type: TYPES.BOMB, mainRank: byCount[4][0], len: 1, count: 4, name: TYPE_NAMES.BOMB });
        return results;
      }
      if (byCount[3].length === 1 && byCount[1].length === 1) {
        results.push({ type: TYPES.TRIPLE_SINGLE, mainRank: byCount[3][0], len: 1, count: 4, name: TYPE_NAMES.TRIPLE_SINGLE });
        return results;
      }
      return results;
    }

    // 5. 三带二
    if (n === 5 && byCount[3].length === 1 && byCount[2].length === 1) {
      results.push({ type: TYPES.TRIPLE_PAIR, mainRank: byCount[3][0], len: 1, count: 5, name: TYPE_NAMES.TRIPLE_PAIR });
      return results;
    }

    // 6. 顺子 (≥5 张连续单牌，最大到 A=11)
    if (n >= 5 && byCount[1].length === n) {
      var minS = byCount[1][0], maxS = byCount[1][n - 1];
      if (maxS <= 11 && maxS - minS + 1 === n) {
        results.push({ type: TYPES.STRAIGHT, mainRank: maxS, len: n, count: n, name: TYPE_NAMES.STRAIGHT });
      }
    }

    // 7. 连对 (≥3 对连续对子，最大到 A=11)
    if (n >= 6 && n % 2 === 0 && byCount[2].length === n / 2) {
      var kPair = n / 2;
      var minP = byCount[2][0], maxP = byCount[2][kPair - 1];
      if (maxP <= 11 && maxP - minP + 1 === kPair) {
        results.push({ type: TYPES.DOUBLE_STRAIGHT, mainRank: maxP, len: kPair, count: n, name: TYPE_NAMES.DOUBLE_STRAIGHT });
      }
    }

    // 8. 飞机（不带翼，≥2 个连续三张，最大到 A=11）
    if (n >= 6 && n % 3 === 0 && byCount[3].length === n / 3) {
      var kTri = n / 3;
      var minT = byCount[3][0], maxT = byCount[3][kTri - 1];
      if (maxT <= 11 && maxT - minT + 1 === kTri) {
        results.push({ type: TYPES.AIRPLANE, mainRank: maxT, len: kTri, count: n, name: TYPE_NAMES.AIRPLANE });
      }
    }

    // 9. 飞机带单（k ≥ 2 个连续三张 + k 张单牌，总计 4k 张）
    if (n >= 8 && n % 4 === 0) {
      var kAS = n / 4;
      if (kAS >= 2) {
        var bestAS = -1;
        for (var end = 11; end >= kAS - 1; end--) {
          var okAS = true;
          for (var j = 0; j < kAS; j++) {
            if (cnt[end - j] < 3) { okAS = false; break; }
          }
          if (okAS) {
            // 剩下的 kAS 张牌作为单翼（不允许带双王构成王炸？标准斗地主可带任意单牌，这里放行）
            bestAS = end;
            break;
          }
        }
        if (bestAS >= 0) {
          results.push({ type: TYPES.AIRPLANE_SINGLE, mainRank: bestAS, len: kAS, count: n, name: TYPE_NAMES.AIRPLANE_SINGLE });
        }
      }
    }

    // 10. 飞机带对（k ≥ 2 个连续三张 + k 对，总计 5k 张）
    if (n >= 10 && n % 5 === 0) {
      var kAP = n / 5;
      if (kAP >= 2) {
        var bestAP = -1;
        for (var endP = 11; endP >= kAP - 1; endP--) {
          var okAP = true;
          for (var jp = 0; jp < kAP; jp++) {
            if (cnt[endP - jp] < 3) { okAP = false; break; }
          }
          if (!okAP) continue;
          // 检查剩余牌全部能两两成对
          var pairsLeft = 0;
          var evenOk = true;
          for (var rp = 0; rp < 15; rp++) {
            var rem = cnt[rp] - (rp <= endP && rp > endP - kAP ? 3 : 0);
            if (rem < 0 || rem % 2 !== 0) { evenOk = false; break; }
            pairsLeft += rem / 2;
          }
          if (evenOk && pairsLeft === kAP) {
            bestAP = endP;
            break;
          }
        }
        if (bestAP >= 0) {
          results.push({ type: TYPES.AIRPLANE_PAIR, mainRank: bestAP, len: kAP, count: n, name: TYPE_NAMES.AIRPLANE_PAIR });
        }
      }
    }

    // 11. 四带二（单）(6张)
    if (n === 6 && byCount[4].length === 1) {
      results.push({ type: TYPES.FOUR_TWO_SINGLE, mainRank: byCount[4][0], len: 1, count: 6, name: TYPE_NAMES.FOUR_TWO_SINGLE });
    }

    // 12. 四带两对 (8张)
    if (n === 8 && byCount[4].length >= 1) {
      // 取点数最大的四张为主牌，其余 4 张必须全为对子（或另一副四张拆两对）
      for (var qi = byCount[4].length - 1; qi >= 0; qi--) {
        var qr = byCount[4][qi];
        var ok42 = true;
        var pCount = 0;
        for (var r4 = 0; r4 < 15; r4++) {
          var rem4 = cnt[r4] - (r4 === qr ? 4 : 0);
          if (rem4 % 2 !== 0) { ok42 = false; break; }
          pCount += rem4 / 2;
        }
        if (ok42 && pCount === 2) {
          results.push({ type: TYPES.FOUR_TWO_PAIR, mainRank: qr, len: 1, count: 8, name: TYPE_NAMES.FOUR_TWO_PAIR });
          break;
        }
      }
    }

    return results;
  }

  function canBeat(play, prev) {
    if (!play) return false;
    if (!prev) return true;
    if (play.type === TYPES.ROCKET) return true;
    if (prev.type === TYPES.ROCKET) return false;
    if (play.type === TYPES.BOMB) {
      if (prev.type !== TYPES.BOMB) return true;
      return play.mainRank > prev.mainRank;
    }
    return play.type === prev.type && play.len === prev.len && play.mainRank > prev.mainRank;
  }

  /**
   * 识别牌型；如果提供 prev（上家牌型），优先返回能压过 prev 的合法解释
   */
  function evaluate(cards, prev) {
    var all = evaluateAll(cards);
    if (!all.length) return null;
    if (prev) {
      for (var i = 0; i < all.length; i++) {
        if (canBeat(all[i], prev)) return all[i];
      }
    }
    return all[0];
  }

  function isSubset(hand, playCards) {
    var map = {};
    for (var i = 0; i < hand.length; i++) map[hand[i]] = true;
    for (var j = 0; j < playCards.length; j++) {
      if (!map[playCards[j]]) return false;
    }
    return true;
  }

  function removeCards(hand, playCards) {
    var del = {};
    for (var i = 0; i < playCards.length; i++) del[playCards[i]] = true;
    return hand.filter(function (c) { return !del[c]; });
  }

  function isBombOrRocket(combo) {
    return !!combo && (combo.type === TYPES.BOMB || combo.type === TYPES.ROCKET);
  }

  /* ---------------- 合法压牌 / 提示生成器 ---------------- */

  function pickSingles(buckets, excludeMap, need) {
    var out = [];
    // 优先挑单张，其次拆对子，再拆三张，尽量不拆炸弹和王
    var passes = [1, 2, 3, 4];
    for (var p = 0; p < passes.length && out.length < need; p++) {
      var targetCnt = passes[p];
      for (var r = 0; r < 15 && out.length < need; r++) {
        if (excludeMap[r]) continue;
        if (buckets[r].length === targetCnt) {
          for (var k = 0; k < buckets[r].length && out.length < need; k++) {
            out.push(buckets[r][k]);
          }
        }
      }
    }
    return out.length === need ? out : null;
  }

  function pickPairs(buckets, excludeMap, need) {
    var out = [];
    // 优先挑对子，其次拆三张，最后拆四张
    var passes = [2, 3, 4];
    for (var p = 0; p < passes.length && out.length < need * 2; p++) {
      var targetCnt = passes[p];
      for (var r = 0; r <= 12 && out.length < need * 2; r++) {
        if (excludeMap[r]) continue;
        if (buckets[r].length === targetCnt) {
          out.push(buckets[r][0], buckets[r][1]);
        }
      }
    }
    return out.length === need * 2 ? out : null;
  }

  /**
   * 找出手牌中所有可压过 prev 的牌组（按「同型小→大，炸弹小→大，王炸」排序）
   * 若 prev 为空（首出），返回推荐的若干可出牌组
   */
  function findBeatingPlays(hand, prev) {
    if (!hand || !hand.length) return [];
    var g = groupByRank(hand);
    var cnt = g.counts;
    var b = g.buckets;
    var plays = [];

    function pushUnique(cards) {
      if (!cards || !cards.length) return;
      var sorted = sortDesc(cards);
      var ev = evaluate(sorted, prev);
      if (!ev || !canBeat(ev, prev)) return;
      var key = sorted.join(',');
      for (var i = 0; i < plays.length; i++) {
        if (plays[i].key === key) return;
      }
      plays.push({ cards: sorted, combo: ev, key: key });
    }

    if (!prev) {
      // 首出提示：优先生成非炸弹最小牌型（单、对、三带一/二、顺子、连对、飞机），再附炸弹与王炸
      // 1. 顺子
      for (var sStart = 0; sStart <= 7; sStart++) {
        var sCards = [];
        for (var r = sStart; r <= 11 && cnt[r] >= 1; r++) {
          sCards.push(b[r][0]);
          if (sCards.length >= 5) pushUnique(sCards.slice());
        }
      }
      // 2. 连对
      for (var pStart = 0; pStart <= 9; pStart++) {
        var pCards = [];
        for (var rp = pStart; rp <= 11 && cnt[rp] >= 2; rp++) {
          pCards.push(b[rp][0], b[rp][1]);
          if (pCards.length >= 6) pushUnique(pCards.slice());
        }
      }
      // 3. 飞机 / 飞机带单 / 飞机带对
      for (var aStart = 0; aStart <= 10; aStart++) {
        var aCards = [];
        var ex = {};
        for (var ra = aStart; ra <= 11 && cnt[ra] >= 3; ra++) {
          aCards.push(b[ra][0], b[ra][1], b[ra][2]);
          ex[ra] = true;
          var kAir = aCards.length / 3;
          if (kAir >= 2) {
            var ks = pickSingles(b, ex, kAir);
            if (ks) pushUnique(aCards.concat(ks));
            var kp = pickPairs(b, ex, kAir);
            if (kp) pushUnique(aCards.concat(kp));
            pushUnique(aCards.slice());
          }
        }
      }
      // 4. 三带一 / 三带二 / 三张
      for (var rt = 0; rt <= 12; rt++) {
        if (cnt[rt] === 3) {
          var ex3 = {}; ex3[rt] = true;
          var k1 = pickSingles(b, ex3, 1);
          if (k1) pushUnique(b[rt].concat(k1));
          var k2 = pickPairs(b, ex3, 1);
          if (k2) pushUnique(b[rt].concat(k2));
          pushUnique(b[rt]);
        }
      }
      // 5. 对子（纯对子优先）
      for (var r2 = 0; r2 <= 12; r2++) {
        if (cnt[r2] === 2) pushUnique(b[r2]);
      }
      // 6. 单张（纯单张优先）
      for (var r1 = 0; r1 <= 14; r1++) {
        if (cnt[r1] === 1) pushUnique(b[r1]);
      }
      // 如果全是大牌拆不出纯单，加任意最小对/单
      if (!plays.length) {
        for (var rf = 0; rf <= 14; rf++) {
          if (cnt[rf] >= 1) { pushUnique([b[rf][0]]); break; }
        }
      }
      // 7. 炸弹与王炸放后面
      for (var rb = 0; rb <= 12; rb++) {
        if (cnt[rb] === 4) pushUnique(b[rb]);
      }
      if (cnt[13] === 1 && cnt[14] === 1) pushUnique([52, 53]);
      return plays;
    }

    // 有上家牌型：若上家是王炸则无解
    if (prev.type === TYPES.ROCKET) return [];

    // 同型压牌
    if (prev.type === TYPES.SINGLE) {
      // 优先出纯单张，其次拆对子，其次拆三张，尽量不拆炸弹（炸弹单独作为炸弹压）
      [1, 2, 3].forEach(function (targetCnt) {
        for (var r = prev.mainRank + 1; r <= 14; r++) {
          if (cnt[r] === targetCnt) {
            if (r >= 13 && cnt[13] === 1 && cnt[14] === 1 && targetCnt === 1) continue; // 王炸留后
            pushUnique([b[r][0]]);
          }
        }
      });
      // 若手里有双王，也可以拆单大王/小王压单张
      if (cnt[13] === 1 && cnt[14] === 1) {
        if (13 > prev.mainRank) pushUnique([52]);
        if (14 > prev.mainRank) pushUnique([53]);
      }
    } else if (prev.type === TYPES.PAIR) {
      [2, 3].forEach(function (targetCnt) {
        for (var r = prev.mainRank + 1; r <= 12; r++) {
          if (cnt[r] === targetCnt) pushUnique([b[r][0], b[r][1]]);
        }
      });
    } else if (prev.type === TYPES.TRIPLE) {
      for (var r = prev.mainRank + 1; r <= 12; r++) {
        if (cnt[r] === 3) pushUnique(b[r]);
      }
    } else if (prev.type === TYPES.TRIPLE_SINGLE) {
      for (var r = prev.mainRank + 1; r <= 12; r++) {
        if (cnt[r] >= 3 && cnt[r] < 4) {
          var ex = {}; ex[r] = true;
          var k1 = pickSingles(b, ex, 1);
          if (k1) pushUnique(b[r].slice(0, 3).concat(k1));
        }
      }
    } else if (prev.type === TYPES.TRIPLE_PAIR) {
      for (var r = prev.mainRank + 1; r <= 12; r++) {
        if (cnt[r] >= 3 && cnt[r] < 4) {
          var ex = {}; ex[r] = true;
          var k2 = pickPairs(b, ex, 1);
          if (k2) pushUnique(b[r].slice(0, 3).concat(k2));
        }
      }
    } else if (prev.type === TYPES.STRAIGHT) {
      var L = prev.len;
      for (var end = prev.mainRank + 1; end <= 11; end++) {
        var start = end - L + 1;
        if (start < 0) continue;
        var ok = true, arr = [];
        for (var r = start; r <= end; r++) {
          if (cnt[r] < 1) { ok = false; break; }
          arr.push(b[r][0]);
        }
        if (ok) pushUnique(arr);
      }
    } else if (prev.type === TYPES.DOUBLE_STRAIGHT) {
      var LP = prev.len;
      for (var end = prev.mainRank + 1; end <= 11; end++) {
        var start = end - LP + 1;
        if (start < 0) continue;
        var ok = true, arr = [];
        for (var r = start; r <= end; r++) {
          if (cnt[r] < 2) { ok = false; break; }
          arr.push(b[r][0], b[r][1]);
        }
        if (ok) pushUnique(arr);
      }
    } else if (prev.type === TYPES.AIRPLANE || prev.type === TYPES.AIRPLANE_SINGLE || prev.type === TYPES.AIRPLANE_PAIR) {
      var LA = prev.len;
      for (var end = prev.mainRank + 1; end <= 11; end++) {
        var start = end - LA + 1;
        if (start < 0) continue;
        var ok = true, arr = [], ex = {};
        for (var r = start; r <= end; r++) {
          if (cnt[r] < 3) { ok = false; break; }
          arr.push(b[r][0], b[r][1], b[r][2]);
          ex[r] = true;
        }
        if (!ok) continue;
        if (prev.type === TYPES.AIRPLANE) {
          pushUnique(arr);
        } else if (prev.type === TYPES.AIRPLANE_SINGLE) {
          var ks = pickSingles(b, ex, LA);
          if (ks) pushUnique(arr.concat(ks));
        } else {
          var kp = pickPairs(b, ex, LA);
          if (kp) pushUnique(arr.concat(kp));
        }
      }
    } else if (prev.type === TYPES.FOUR_TWO_SINGLE) {
      for (var r = prev.mainRank + 1; r <= 12; r++) {
        if (cnt[r] === 4) {
          var ex = {}; ex[r] = true;
          var ks4 = pickSingles(b, ex, 2);
          if (ks4) pushUnique(b[r].concat(ks4));
        }
      }
    } else if (prev.type === TYPES.FOUR_TWO_PAIR) {
      for (var r = prev.mainRank + 1; r <= 12; r++) {
        if (cnt[r] === 4) {
          var ex = {}; ex[r] = true;
          var kp4 = pickPairs(b, ex, 2);
          if (kp4) pushUnique(b[r].concat(kp4));
        }
      }
    }

    // 炸弹压牌
    var minBombRank = prev.type === TYPES.BOMB ? prev.mainRank + 1 : 0;
    for (var rb = minBombRank; rb <= 12; rb++) {
      if (cnt[rb] === 4) pushUnique(b[rb]);
    }

    // 王炸压牌
    if (cnt[13] === 1 && cnt[14] === 1) {
      pushUnique([52, 53]);
    }

    return plays;
  }

  return {
    RANK_LABELS: RANK_LABELS,
    SUIT_SYMBOLS: SUIT_SYMBOLS,
    TYPES: TYPES,
    TYPE_NAMES: TYPE_NAMES,
    rankOf: rankOf,
    suitOf: suitOf,
    rankLabel: rankLabel,
    cardText: cardText,
    sortDesc: sortDesc,
    sortAsc: sortAsc,
    createDeck: createDeck,
    shuffle: shuffle,
    deal: deal,
    groupByRank: groupByRank,
    evaluateAll: evaluateAll,
    evaluate: evaluate,
    canBeat: canBeat,
    isSubset: isSubset,
    removeCards: removeCards,
    isBombOrRocket: isBombOrRocket,
    findBeatingPlays: findBeatingPlays
  };
});
