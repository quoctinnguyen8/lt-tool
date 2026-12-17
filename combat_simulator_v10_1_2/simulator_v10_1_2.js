// combat_simulator_v10_1_2/simulator_v10_1_2.js
// Ling Thú combat simulator - phiên bản 10.1.2
// Kế thừa v10.1 (4 thuộc tính cộng/trừ cố định {hp,atk,def,luck}),
// TẤT CẢ hiệu ứng buff & debuff GIẢM 50% giá trị:
//   - COUNTER (buff khắc chế): giá trị cộng chia đôi
//   - MIRROR  (debuff cùng hệ): giá trị trừ chia đôi
//   - PASSIVE (crit/guard/heal): phần trăm bonus/rate chia đôi
// Chỉ số gốc STATS_CFG, công thức dmg, TARGET_TURNS: giữ nguyên v10.1.
'use strict';

// ============================================================
// MILESTONES & ELEMENTS
// ============================================================
const MS = [1, 5, 10, 15, 20, 25, 30, 35, 40];
const EL = ['SCISSORS', 'ROCK', 'PAPER'];
const EL_NAME = { SCISSORS: 'Kéo', ROCK: 'Búa', PAPER: 'Bao' };
const EL_EMOJI = { SCISSORS: '✂️', ROCK: '🔨', PAPER: '📄' };

// ============================================================
// TARGET TURN COUNTS (giữ nguyên như v10.1)
// ============================================================
const TARGET_TURNS = {
    SCISSORS: { 1: 7.0, 5: 8.0, 10: 8.8, 15: 9.5, 20: 10.2, 25: 11.0, 30: 11.8, 35: 12.8, 40: 14.0 },
    ROCK:     { 1: 8.5, 5: 9.8, 10: 10.8, 15: 11.8, 20: 12.8, 25: 14.0, 30: 15.2, 35: 16.5, 40: 18.0 },
    PAPER:    { 1: 7.5, 5: 8.5, 10: 9.5, 15: 10.5, 20: 11.5, 25: 12.5, 30: 13.5, 35: 14.8, 40: 16.0 }
};

// ============================================================
// CÔNG THỨC CƠ BẢN (giữ nguyên như v10.1)
// ============================================================
function drRate(def) {
    if (def <= 0) return 0;
    return Math.max(0, Math.min(0.95, 1 - Math.pow(0.98, Math.pow(def, 0.8))));
}
function passiveChance(luck) {
    if (luck <= 0) return 0;
    return Math.max(0, Math.min(0.90, 1 - Math.pow(0.99, Math.pow(luck, 0.75))));
}
function rawDmg(atk, def) { return atk * (1 - drRate(def)); }
function intDmg(d) { return Math.max(0, Math.floor(d)); }

// ============================================================
// STATS TABLES: base + growth per level theo 4 giai đoạn (giữ nguyên như v10.1)
// ============================================================
const STATS_CFG = {
    SCISSORS: {
        base:   { hp: 90, atk: 18, def: 2, luck: 7 },
        growth: {
            hp:   [10, 14, 10, 18],
            atk:  [1.5, 2.0, 1.0, 1.4],
            def:  [0.10, 0.15, 0.10, 0.15],
            luck: [0.7, 0.9, 0.5, 0.7]
        }
    },
    ROCK: {
        base:   { hp: 110, atk: 13, def: 7, luck: 4 },
        growth: {
            hp:   [12, 16, 24, 20],
            atk:  [0.9, 1.2, 1.4, 1.1],
            def:  [0.5, 0.6, 1.1, 0.6],
            luck: [0.25, 0.25, 0.35, 0.25]
        }
    },
    PAPER: {
        base:   { hp: 100, atk: 14, def: 4, luck: 6 },
        growth: {
            hp:   [14, 18, 14, 22],
            atk:  [1.1, 1.3, 1.0, 1.1],
            def:  [0.2, 0.25, 0.2, 0.25],
            luck: [0.7, 0.5, 0.4, 0.5]
        }
    }
};

function phaseIdx(lv) {
    if (lv <= 10) return 0;
    if (lv <= 20) return 1;
    if (lv <= 30) return 2;
    return 3;
}

function statsAtLv(el, lv, cfg = STATS_CFG) {
    const c = cfg[el];
    let hp = c.base.hp, atk = c.base.atk, def = c.base.def, luck = c.base.luck;
    for (let l = 2; l <= lv; l++) {
        const p = phaseIdx(l);
        hp   += c.growth.hp[p];
        atk  += c.growth.atk[p];
        def  += c.growth.def[p];
        luck += c.growth.luck[p];
    }
    return { element: el, level: lv, hp: Math.round(hp * 10) / 10,
             atk: Math.round(atk * 10) / 10, def: Math.round(def * 10) / 10,
             luck: Math.round(luck * 10) / 10, maxHp: Math.round(hp * 10) / 10 };
}

// ============================================================
// PASSIVE LUT (nội tại theo level, nội suy tuyến tính)
// v10.1.2: bonus/rate GIẢM 50% so với v10.1
// ============================================================
const PASSIVE = {
    scissorsCritLow:  { 1: 1.05, 5: 1.06, 10: 1.07, 15: 1.085, 20: 1.10, 25: 1.11, 30: 1.12, 35: 1.1225, 40: 1.125 },
    scissorsCritHigh: { 1: 1.10, 5: 1.125, 10: 1.15, 15: 1.175, 20: 1.20, 25: 1.215, 30: 1.23, 35: 1.24, 40: 1.25 },
    rockGuardBase:    { 1: 0.05, 5: 0.065, 10: 0.08, 15: 0.095, 20: 0.11, 25: 0.125, 30: 0.135, 35: 0.145, 40: 0.15 },
    rockGuardLowHp:   { 1: 0.10, 5: 0.135, 10: 0.17, 15: 0.20, 20: 0.23, 25: 0.25, 30: 0.27, 35: 0.285, 40: 0.30 },
    paperHealBase:    { 1: 0.10, 5: 0.115, 10: 0.13, 15: 0.145, 20: 0.16, 25: 0.175, 30: 0.185, 35: 0.195, 40: 0.20 },
    paperHealLowHp:   { 1: 0.20, 5: 0.24, 10: 0.28, 15: 0.31, 20: 0.34, 25: 0.36, 30: 0.375, 35: 0.39, 40: 0.40 }
};

function lutAt(table, lv) {
    const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
    if (lv <= keys[0]) return table[keys[0]];
    if (lv >= keys[keys.length - 1]) return table[keys[keys.length - 1]];
    for (let i = 0; i < keys.length - 1; i++) {
        if (lv >= keys[i] && lv <= keys[i + 1]) {
            const t = (lv - keys[i]) / (keys[i + 1] - keys[i]);
            return table[keys[i]] + (table[keys[i + 1]] - table[keys[i]]) * t;
        }
    }
    return table[keys[keys.length - 1]];
}

function zeroLut() { return { 1: 0, 5: 0, 10: 0, 15: 0, 20: 0, 25: 0, 30: 0, 35: 0, 40: 0 }; }

// ============================================================
// COUNTER (khắc chế) — v10.1.2: mọi giá trị cộng GIẢM 50% so với v10.1
// Búa > Kéo: Búa +def +hp | Kéo > Bao: Kéo +atk +luck | Bao > Búa: Bao +hp +luck
// ============================================================
const COUNTER = {
    rock_vs_scissors: {
        hp:   { 1: 2.5, 5: 6, 10: 12, 15: 19.5, 20: 27, 25: 27, 30: 27, 35: 27, 40: 27 },
        atk:  zeroLut(),
        def:  { 1: 0.5, 5: 2.5, 10: 5.75, 15: 8.75, 20: 12.35, 25: 12.35, 30: 12.35, 35: 12.35, 40: 12.35 },
        luck: zeroLut()
    },
    scissors_vs_paper: {
        hp:   zeroLut(),
        atk:  { 1: 0.25, 5: 0.7, 10: 2.9, 15: 5.55, 20: 6.9, 25: 10.15, 30: 15.95, 35: 15.95, 40: 15.95 },
        def:  zeroLut(),
        luck: { 1: 0.5, 5: 1, 10: 3.7, 15: 5.4, 20: 5.4, 25: 8.65, 30: 12.4, 35: 12.4, 40: 12.4 }
    },
    paper_vs_rock: {
        hp:   { 1: 2.5, 5: 7.5, 10: 7.5, 15: 7.5, 20: 7.5, 25: 78, 30: 161.5, 35: 161.5, 40: 161.5 },
        atk:  zeroLut(),
        def:  zeroLut(),
        luck: { 1: 0.5, 5: 1, 10: 1, 15: 1, 20: 1, 25: 10, 30: 19.6, 35: 19.6, 40: 19.6 }
    }
};

// ============================================================
// MIRROR (We are family) — v10.1.2: mọi giá trị trừ GIẢM 50% so với v10.1
// Kéo: giảm ATK | Búa: giảm DEF | Bao: giảm cả 4 chỉ số
// ============================================================
const MIRROR = {
    SCISSORS: {
        hp:   zeroLut(),
        atk:  { 1: -1.17, 5: -1.68, 10: -3.70125, 15: -4.87625, 20: -7.59625, 25: -8.89875, 30: -10.30125, 35: -11.47375, 40: -13.02375 },
        def:  zeroLut(),
        luck: zeroLut()
    },
    ROCK: {
        hp:   zeroLut(),
        atk:  zeroLut(),
        def:  { 1: -3.465, 5: -3.4425, 10: -4.0825, 15: -4.45875, 20: -5.1625, 25: -7.475, 30: -9.90375, 35: -9.135, 40: -7.67625 },
        luck: zeroLut()
    },
    PAPER: {
        hp:   { 1: -30, 5: -47.19, 10: -68.365, 15: -92.43, 20: -109.62, 25: -121.38, 30: -131.04, 35: -144.32, 40: -153.2 },
        atk:  { 1: -4.2, 5: -5.566, 10: -7.22975, 15: -8.892, 20: -9.963, 25: -10.6845, 30: -11.256, 35: -11.528, 40: -11.58 },
        def:  { 1: -1.2, 5: -1.452, 10: -1.7545, 15: -2.07675, 20: -2.241, 25: -2.3715, 30: -2.472, 35: -2.53, 40: -2.56 },
        luck: { 1: -1.8, 5: -2.662, 10: -3.72075, 15: -4.329, 20: -4.671, 25: -4.9215, 30: -5.112, 35: -5.236, 40: -5.26 }
    }
};

// ============================================================
// PREPARE FIGHT: áp dụng counter + mirror (giữ nguyên logic v10.1)
// ============================================================
function applyDelta(actor, deltaSet, level) {
    const dHp = lutAt(deltaSet.hp, level);
    const dAtk = lutAt(deltaSet.atk, level);
    const dDef = lutAt(deltaSet.def, level);
    const dLuck = lutAt(deltaSet.luck, level);
    actor.hp = Math.max(0, actor.hp + dHp);
    actor.maxHp = Math.max(1, actor.maxHp + dHp);
    actor.atk = Math.max(0, actor.atk + dAtk);
    actor.def = Math.max(0, actor.def + dDef);
    actor.luck = Math.max(0, actor.luck + dLuck);
}

function prepareFight(a, b, counterLUT, mirrorLUT) {
    const A = { ...a, maxHp: a.hp };
    const B = { ...b, maxHp: b.hp };

    // --- COUNTER ---
    if (A.element === 'ROCK' && B.element === 'SCISSORS') {
        applyDelta(A, counterLUT.rock_vs_scissors, A.level);
    } else if (B.element === 'ROCK' && A.element === 'SCISSORS') {
        applyDelta(B, counterLUT.rock_vs_scissors, B.level);
    } else if (A.element === 'SCISSORS' && B.element === 'PAPER') {
        applyDelta(A, counterLUT.scissors_vs_paper, A.level);
    } else if (B.element === 'SCISSORS' && A.element === 'PAPER') {
        applyDelta(B, counterLUT.scissors_vs_paper, B.level);
    } else if (A.element === 'PAPER' && B.element === 'ROCK') {
        applyDelta(A, counterLUT.paper_vs_rock, A.level);
    } else if (B.element === 'PAPER' && A.element === 'ROCK') {
        applyDelta(B, counterLUT.paper_vs_rock, B.level);
    }

    // --- MIRROR ---
    if (A.element === B.element) {
        applyDelta(A, mirrorLUT[A.element], A.level);
        applyDelta(B, mirrorLUT[B.element], B.level);
    }

    return { A, B };
}

// ============================================================
// TẤN CÔNG 1 LƯỢT (giữ nguyên logic v10.1; giá trị PASSIVE đã giảm ở trên)
// ============================================================
function attackOnce(attacker, defender) {
    let dmg = rawDmg(attacker.atk, defender.def);

    // Kéo passive: crit
    let crit = false;
    if (attacker.element === 'SCISSORS') {
        if (Math.random() < passiveChance(attacker.luck)) {
            const isHigh = (attacker.hp / attacker.maxHp) > 0.75;
            const mult = isHigh ? lutAt(PASSIVE.scissorsCritHigh, attacker.level)
                               : lutAt(PASSIVE.scissorsCritLow, attacker.level);
            dmg *= mult; crit = true;
        }
    }

    // Búa passive: guard (giảm sát thương nhận)
    let guard = false;
    if (defender.element === 'ROCK') {
        if (Math.random() < passiveChance(defender.luck)) {
            const isLow = (defender.hp / defender.maxHp) < 0.30;
            const r = isLow ? lutAt(PASSIVE.rockGuardLowHp, defender.level)
                           : lutAt(PASSIVE.rockGuardBase, defender.level);
            dmg *= (1 - r); guard = true;
        }
    }
    const dealt = intDmg(dmg);
    defender.hp = Math.max(0, defender.hp - dealt);

    // Bao passive: heal từ sát thương nhận
    let heal = 0;
    if (defender.element === 'PAPER' && defender.hp > 0 && dealt > 0) {
        if (Math.random() < passiveChance(defender.luck)) {
            const isLow = (defender.hp / defender.maxHp) < 0.25;
            const rate = isLow ? lutAt(PASSIVE.paperHealLowHp, defender.level)
                              : lutAt(PASSIVE.paperHealBase, defender.level);
            heal = Math.max(1, Math.floor(dealt * rate));
            defender.hp = Math.min(defender.maxHp, defender.hp + heal);
        }
    }
    return { dmg: dealt, crit, guard, heal };
}

// ============================================================
// MÔ PHỎNG 1 TRẬN (giữ nguyên như v10.1)
// ============================================================
function simulateBattle(a, b, goFirst = 'A', opts = {}) {
    const counterLUT = opts.counterLUT || COUNTER;
    const mirrorLUT  = opts.mirrorLUT  || MIRROR;
    const maxTurns   = opts.maxTurns   || 100;

    const first  = goFirst === 'B' ? b : a;
    const second = goFirst === 'B' ? a : b;
    const prep = prepareFight(first, second, counterLUT, mirrorLUT);
    const atk1 = prep.A, atk2 = prep.B;

    const aObj = goFirst === 'B' ? atk2 : atk1;
    const bObj = goFirst === 'B' ? atk1 : atk2;

    let turns = 0;
    while (turns < maxTurns && atk1.hp > 0 && atk2.hp > 0) {
        turns++;
        attackOnce(atk1, atk2);
        if (atk2.hp <= 0) break;
        attackOnce(atk2, atk1);
    }

    let winner;
    if (atk1.hp > 0 && atk2.hp <= 0)
        winner = goFirst === 'B' ? 'B' : 'A';
    else if (atk2.hp > 0 && atk1.hp <= 0)
        winner = goFirst === 'B' ? 'A' : 'B';
    else if (atk1.hp > atk2.hp)
        winner = goFirst === 'B' ? 'B' : 'A';
    else if (atk2.hp > atk1.hp)
        winner = goFirst === 'B' ? 'A' : 'B';
    else
        winner = 'DRAW';

    const wObj = winner === 'A' ? aObj : (winner === 'B' ? bObj : null);
    const lObj = winner === 'A' ? bObj : (winner === 'B' ? aObj : null);

    return {
        winner, turns,
        winnerHp: wObj ? wObj.hp : atk1.hp,
        winnerMaxHp: wObj ? wObj.maxHp : atk1.maxHp,
        winnerHpRatio: wObj ? wObj.hp / wObj.maxHp : 0,
        loserHp: lObj ? lObj.hp : 0,
        loserMaxHp: lObj ? lObj.maxHp : 1
    };
}

// ============================================================
// BATTLE RUNNER: chạy N trận giữa 2 pet (giữ nguyên như v10.1)
// ============================================================
function runBattles(aEl, bEl, lv, n, goFirst, opts = {}) {
    const sa = statsAtLv(aEl, lv);
    const sb = statsAtLv(bEl, lv);
    let wins = 0, hpSum = 0, turnSum = 0, draws = 0;
    for (let i = 0; i < n; i++) {
        const r = simulateBattle(sa, sb, goFirst, opts);
        turnSum += r.turns;
        if (r.winner === 'A') { wins++; hpSum += r.winnerHpRatio; }
        else if (r.winner === 'B') { /* B thắng */ }
        else { draws++; }
    }
    return {
        wr: wins / n * 100,
        avgHp: wins > 0 ? hpSum / wins * 100 : 0,
        avgTurns: turnSum / n,
        draws: draws / n * 100
    };
}

// Export
module.exports = {
    MS, EL, EL_NAME, EL_EMOJI, TARGET_TURNS,
    STATS_CFG, COUNTER, MIRROR, PASSIVE,
    drRate, passiveChance, rawDmg, intDmg,
    statsAtLv, lutAt, phaseIdx, zeroLut,
    prepareFight, attackOnce, simulateBattle,
    applyDelta,
    runBattles
};
