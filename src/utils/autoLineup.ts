import { Batter } from '../types/game';

export type LineupStyle = 'MODERN' | 'TRADITIONAL';

interface DerivedBatter {
  batter: Batter;
  obpScore: number;
  slgScore: number;
  opsScore: number;
}

function calcDerived(batter: Batter): DerivedBatter {
  const obpScore = 0.5 * batter.con + 0.35 * batter.eye + 0.15 * batter.spd;
  const slgScore = 0.65 * batter.pwr + 0.25 * batter.con + 0.1 * batter.spd;
  const opsScore = (obpScore + slgScore) / 2.0;
  return { batter, obpScore, slgScore, opsScore };
}

function calculateSlotScore(item: DerivedBatter, slot: number, style: LineupStyle): number {
  const { batter, obpScore, slgScore, opsScore } = item;
  const { con, eye, spd } = batter;

  if (slot === 1) {
    return 0.55 * obpScore + 0.35 * spd + 0.1 * con;
  }
  if (slot === 2) {
    if (style === 'MODERN') {
      return 0.5 * opsScore + 0.3 * obpScore + 0.2 * spd;
    }
    return 0.5 * con + 0.35 * spd + 0.15 * eye;
  }
  if (slot === 3) {
    if (style === 'MODERN') {
      return 0.45 * con + 0.35 * slgScore + 0.2 * eye;
    }
    return 0.5 * opsScore + 0.3 * con + 0.2 * slgScore;
  }
  if (slot === 4) {
    return 0.65 * slgScore + 0.25 * con + 0.1 * eye;
  }
  if (slot === 5) {
    return 0.55 * slgScore + 0.3 * eye + 0.15 * con;
  }
  if (slot === 6) {
    return 0.4 * opsScore + 0.3 * spd + 0.3 * con;
  }
  if (slot === 9) {
    return 0.45 * spd + 0.35 * obpScore + 0.2 * con;
  }
  // slot 7, 8
  return opsScore;
}

/**
 * 依據《棒球遊戲自動排棒次演算法規格書》生成最佳化 9 人打序：
 * 1. 計算 OBP_Score、SLG_Score、OPS_Score 衍生指標
 * 2. 依戰術優先序（MODERN / TRADITIONAL）進行貪婪槽位分配
 * 3. 第 1~5 棒套用左右打交錯懲罰（同慣用手且非兩打者 × 0.95）
 * 4. 慢腳重砲防塞車微調（4、5 棒 SPD < 45 且 6 棒 SPD > 65 時互換 5、6 棒）
 */
export function generateAutoLineup(
  roster: Batter[],
  style: LineupStyle = 'MODERN',
  enableZigzag = true
): Batter[] {
  if (roster.length !== 9) {
    return [...roster];
  }

  const derived = roster.map(calcDerived);
  const priorityOrder =
    style === 'MODERN'
      ? [2, 4, 1, 3, 5, 6, 9, 7, 8]
      : [4, 3, 1, 2, 5, 6, 9, 7, 8];

  const lineup: Record<number, DerivedBatter> = {};
  const available = [...derived];

  for (const slot of priorityOrder) {
    let bestIdx = 0;
    let bestScore = -Infinity;

    available.forEach((candidate, idx) => {
      let score = calculateSlotScore(candidate, slot, style);

      // 1~5 棒套用左右打交錯修正 (Zig-Zag Penalty)
      if (enableZigzag && slot >= 1 && slot <= 5 && candidate.batter.bats !== 'S') {
        const prev = lineup[slot - 1]?.batter;
        const next = lineup[slot + 1]?.batter;
        if (
          (prev && prev.bats === candidate.batter.bats) ||
          (next && next.bats === candidate.batter.bats)
        ) {
          score *= 0.95;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });

    const [picked] = available.splice(bestIdx, 1);
    lineup[slot] = picked;
  }

  // 慢腳重砲防塞車微調 (4、5 棒皆慢，且 6 棒快)
  if (
    lineup[4].batter.spd < 45 &&
    lineup[5].batter.spd < 45 &&
    lineup[6].batter.spd > 65
  ) {
    const temp = lineup[5];
    lineup[5] = lineup[6];
    lineup[6] = temp;
  }

  const ordered: Batter[] = [];
  for (let slot = 1; slot <= 9; slot++) {
    ordered.push(lineup[slot].batter);
  }
  return ordered;
}
