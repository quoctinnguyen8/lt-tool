// combat_simulator_v10_1_2/report_v10_1_2.js
// Console report: winrate, số lượt trung bình theo level, HP còn lại
// So sánh v10.1 vs v10.1.2 (buff/debuff giảm 50%).
'use strict';

const sim12 = require('./simulator_v10_1_2.js');
const sim11 = require('../combat_simulator_v10_1/simulator_v10_1.js');

const { MS, EL, EL_NAME, EL_EMOJI, TARGET_TURNS, drRate, passiveChance, statsAtLv } = sim12;

const N = 2000;
const COUNTER_PAIRS = [
    { name: 'Búa vs Kéo', counter: 'ROCK', victim: 'SCISSORS' },
    { name: 'Kéo vs Bao', counter: 'SCISSORS', victim: 'PAPER' },
    { name: 'Bao vs Búa', counter: 'PAPER', victim: 'ROCK' }
];

const n1 = x => Number(x).toFixed(1);
const pct = x => Math.round(x);
const bar = (pass, total) => `${pass}/${total} (${pct(total > 0 ? pass / total * 100 : 0)}%)`;

function runPair(counter, victim, lv, sim, goFirst = 'A') {
    return sim.runBattles(counter, victim, lv, N, goFirst);
}

// ============================================================
// REPORT
// ============================================================
function generateReport() {
    const W = 100;
    const header = (title) => {
        console.log('\n' + '='.repeat(W));
        console.log('  🐾 LING THÚ - COMBAT SIMULATOR v10.1.2 - BÁO CÁO CÂN BẰNG');
        console.log('  Buff/Debuff GIẢM 50% so với v10.1 (COUNTER ÷2, MIRROR ÷2, PASSIVE bonus ÷2)');
        console.log('='.repeat(W));
        console.log(`  ${title}`);
        console.log(`  Số trận mỗi simulation: ${N}\n`);
    };

    header('① CHỈ SỐ GỐC THEO LEVEL (giống v10.1, không đổi)');
    for (const el of EL) {
        console.log(`\n  ${EL_EMOJI[el]} ${EL_NAME[el]}:`);
        console.log('  Lv     | HP       | ATK     | DEF     | LUCK    | DR%     | PC%');
        for (const lv of MS) {
            const s = statsAtLv(el, lv);
            console.log(`  Lv.${String(lv).padStart(2)}  | ${String(n1(s.hp)).padStart(8)} | ${String(n1(s.atk)).padStart(7)} | ${String(n1(s.def)).padStart(7)} | ${String(n1(s.luck)).padStart(7)} | ${String(n1(drRate(s.def)*100)).padStart(6)}% | ${String(n1(passiveChance(s.luck)*100)).padStart(5)}%`);
        }
    }

    // ── ② MIRROR: số lượt trung bình ──
    console.log('\n' + '─'.repeat(W));
    console.log('  ⚔️  ② SỐ LƯỢT ĐÁNH TRUNG BÌNH (CÙNG HỆ - MIRROR)');
    console.log('─'.repeat(W));
    console.log('  Định dạng: [v10.1] → [v10.1.2] (target)');
    let t11 = 0, t12 = 0;
    for (const lv of MS) {
        let row = `  Lv.${String(lv).padStart(2)}  |`;
        for (const el of EL) {
            const r11 = sim11.runBattles(el, el, lv, N, 'A');
            const r12 = sim12.runBattles(el, el, lv, N, 'A');
            const tgt = TARGET_TURNS[el][lv];
            row += ` ${EL_NAME[el]}: ${n1(r11.avgTurns)}→${n1(r12.avgTurns)} (${n1(tgt)}) |`;
        }
        console.log(row);
    }
    // tổng hợp số mốc đạt target cho v10.1.2
    for (const lv of MS) {
        const tol = lv < 10 ? 1.0 : 0.7;
        for (const el of EL) {
            const r = sim12.runBattles(el, el, lv, N, 'A');
            if (Math.abs(r.avgTurns - TARGET_TURNS[el][lv]) <= tol) t12++;
            const r11 = sim11.runBattles(el, el, lv, N, 'A');
            if (Math.abs(r11.avgTurns - TARGET_TURNS[el][lv]) <= tol) t11++;
        }
    }
    console.log(`\n  📈 Turn đạt target: v10.1 = ${bar(t11, 27)} | v10.1.2 = ${bar(t12, 27)}`);

    // ── ③ COUNTER: winrate + hp còn lại ──
    console.log('\n' + '─'.repeat(W));
    console.log('  🏆 ③ TỈ LỆ THẮNG & HP CÒN LẠI (KHẮC CHẾ - COUNTER)');
    console.log('─'.repeat(W));
    console.log('  Cột 1: bên khắc chế đi trước | Cột 2: bên khắc chế đi sau');
    console.log('  Định dạng: [v10.1] → [v10.1.2]   (WR% | HP còn lại %)');
    let wr11 = 0, wr12 = 0, wrT = 0, hp11 = 0, hp12 = 0, hpT = 0;
    for (const cp of COUNTER_PAIRS) {
        console.log(`\n  ⚡ ${cp.name} (${EL_NAME[cp.counter]} khắc chế ${EL_NAME[cp.victim]}):`);
        for (const lv of MS) {
            const a11 = runPair(cp.counter, cp.victim, lv, sim11, 'A');
            const a12 = runPair(cp.counter, cp.victim, lv, sim12, 'A');
            const b11 = runPair(cp.counter, cp.victim, lv, sim11, 'B');
            const b12 = runPair(cp.counter, cp.victim, lv, sim12, 'B');
            const rv11 = runPair(cp.victim, cp.counter, lv, sim11, 'A');
            const rv12 = runPair(cp.victim, cp.counter, lv, sim12, 'A');
            const w2_11 = 100 - rv11.wr, w2_12 = 100 - rv12.wr;
            if (lv >= 10) {
                wrT += 2;
                if (a11.wr >= 95) wr11++; if (w2_11 >= 95) wr11++;
                if (a12.wr >= 95) wr12++; if (w2_12 >= 95) wr12++;
                hpT += 2;
                if (a11.avgHp >= 10 && a11.avgHp <= 50) hp11++;
                if (b11.avgHp >= 10 && b11.avgHp <= 50) hp11++;
                if (a12.avgHp >= 10 && a12.avgHp <= 50) hp12++;
                if (b12.avgHp >= 10 && b12.avgHp <= 50) hp12++;
            }
            const note = lv < 10 ? ' (pre-PvP)' : '';
            console.log(
                `  Lv.${String(lv).padStart(2)}  | ` +
                `Đi trước: ${n1(a11.wr)}%→${n1(a12.wr)}%  HP ${n1(a11.avgHp)}%→${n1(a12.avgHp)}% | ` +
                `Đi sau:   ${n1(w2_11)}%→${n1(w2_12)}%  HP ${n1(b11.avgHp)}%→${n1(b12.avgHp)}% | ` +
                `Lượt: ${n1(a11.avgTurns)}→${n1(a12.avgTurns)}${note}`
            );
        }
    }
    console.log(`\n  📈 WR ≥95%: v10.1 = ${bar(wr11, wrT)} | v10.1.2 = ${bar(wr12, wrT)}`);
    console.log(`  📈 HP 10-50%: v10.1 = ${bar(hp11, hpT)} | v10.1.2 = ${bar(hp12, hpT)}`);

    // ── ④ TỔNG KẾT ──
    console.log('\n' + '='.repeat(W));
    console.log('  📋 TỔNG KẾT');
    console.log('='.repeat(W));
    console.log(`  Mục tiêu 1 - Lượt đánh:   v10.1 = ${bar(t11, 27)} | v10.1.2 = ${bar(t12, 27)}`);
    console.log(`  Mục tiêu 2a - WR≥95%:     v10.1 = ${bar(wr11, wrT)} | v10.1.2 = ${bar(wr12, wrT)}`);
    console.log(`  Mục tiêu 2b - HP 10-50%:  v10.1 = ${bar(hp11, hpT)} | v10.1.2 = ${bar(hp12, hpT)}`);

    return { t11, t12, wr11, wr12, hp11, hp12, wrT, hpT };
}

generateReport();
