import { Batter, DoctrineId } from '../types/game';
import { DOCTRINE_MAP, scoreBatterForDoctrine } from '../data/doctrines';
import { planBatterReplacement } from './positions';

export type LineupStyle = 'MODERN' | 'TRADITIONAL' | 'POWER' | 'OBP_SPEED' | 'DOCTRINE';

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

function calculateSlotScore(
  item: DerivedBatter,
  slot: number,
  style: LineupStyle,
  doctrineId?: DoctrineId
): number {
  const { batter, obpScore, slgScore, opsScore } = item;
  const { con, eye, pwr, spd } = batter;

  const effectiveStyle =
    style === 'DOCTRINE' && doctrineId ? DOCTRINE_MAP[doctrineId].recommendedLineupStyle : style;

  let baseScore: number;
  if (effectiveStyle === 'POWER') {
    if (slot === 1) baseScore = 0.45 * obpScore + 0.3 * spd + 0.25 * pwr;
    else if (slot === 2 || slot === 3) baseScore = 0.5 * slgScore + 0.3 * opsScore + 0.2 * eye;
    else if (slot === 4) baseScore = 0.75 * pwr + 0.15 * con + 0.1 * eye;
    else if (slot === 5) baseScore = 0.65 * slgScore + 0.25 * pwr + 0.1 * con;
    else if (slot === 9) baseScore = 0.4 * spd + 0.35 * obpScore + 0.25 * con;
    else baseScore = 0.6 * slgScore + 0.4 * opsScore;
  } else if (effectiveStyle === 'OBP_SPEED') {
    if (slot === 1) baseScore = 0.45 * eye + 0.4 * spd + 0.15 * con;
    else if (slot === 2) baseScore = 0.45 * obpScore + 0.35 * spd + 0.2 * eye;
    else if (slot === 3) baseScore = 0.45 * obpScore + 0.35 * opsScore + 0.2 * con;
    else if (slot === 4) baseScore = 0.55 * slgScore + 0.3 * obpScore + 0.15 * eye;
    else if (slot === 5) baseScore = 0.5 * opsScore + 0.3 * eye + 0.2 * spd;
    else if (slot === 9) baseScore = 0.55 * spd + 0.35 * eye + 0.1 * con;
    else baseScore = 0.6 * obpScore + 0.4 * spd;
  } else if (slot === 1) {
    baseScore = 0.55 * obpScore + 0.35 * spd + 0.1 * con;
  } else if (slot === 2) {
    baseScore =
      effectiveStyle === 'MODERN'
        ? 0.5 * opsScore + 0.3 * obpScore + 0.2 * spd
        : 0.5 * con + 0.35 * spd + 0.15 * eye;
  } else if (slot === 3) {
    baseScore =
      effectiveStyle === 'MODERN'
        ? 0.45 * con + 0.35 * slgScore + 0.2 * eye
        : 0.5 * opsScore + 0.3 * con + 0.2 * slgScore;
  } else if (slot === 4) {
    baseScore = 0.65 * slgScore + 0.25 * con + 0.1 * eye;
  } else if (slot === 5) {
    baseScore = 0.55 * slgScore + 0.3 * eye + 0.15 * con;
  } else if (slot === 6) {
    baseScore = 0.4 * opsScore + 0.3 * spd + 0.3 * con;
  } else if (slot === 9) {
    baseScore = 0.45 * spd + 0.35 * obpScore + 0.2 * con;
  } else {
    baseScore = opsScore;
  }

  // 若為「依方針自動排棒」，將契合方針的球員適度往前段棒次拉升
  if (style === 'DOCTRINE' && doctrineId && slot <= 5) {
    baseScore += scoreBatterForDoctrine(batter, doctrineId) * 0.15;
  }
  return baseScore;
}

/**
 * 依據《棒球遊戲自動排棒次演算法規格書》生成最佳化 9 人打序：
 * 1. 計算 OBP_Score、SLG_Score、OPS_Score 衍生指標
 * 2. 依戰術優先序（MODERN / TRADITIONAL / POWER / OBP_SPEED / DOCTRINE）進行貪婪槽位分配
 * 3. 第 1~5 棒套用左右打交錯懲罰（同慣用手且非兩打者 × 0.95）
 * 4. 慢腳重砲防塞車微調（4、5 棒 SPD < 45 且 6 棒 SPD > 65 時互換 5、6 棒）
 */
export function generateAutoLineup(
  roster: Batter[],
  style: LineupStyle = 'MODERN',
  enableZigzag = true,
  doctrineId?: DoctrineId
): Batter[] {
  if (roster.length !== 9) {
    return [...roster];
  }

  const derived = roster.map(calcDerived);
  const resolvedStyle =
    style === 'DOCTRINE' && doctrineId ? DOCTRINE_MAP[doctrineId].recommendedLineupStyle : style;
  const priorityOrder =
    resolvedStyle === 'MODERN' || resolvedStyle === 'OBP_SPEED'
      ? [2, 4, 1, 3, 5, 6, 9, 7, 8]
      : [4, 3, 1, 2, 5, 6, 9, 7, 8];

  const lineup: Record<number, DerivedBatter> = {};
  const available = [...derived];

  for (const slot of priorityOrder) {
    let bestIdx = 0;
    let bestScore = -Infinity;

    available.forEach((candidate, idx) => {
      let score = calculateSlotScore(candidate, slot, style, doctrineId);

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

/** 找出板凳奇兵對當前建隊方針的最佳可替換先發（僅當板凳分數明顯更優時回傳） */
export function findBestDoctrineBenchSwap(
  lineup: Batter[],
  bench: Batter | null,
  doctrineId?: DoctrineId
): { starterIndex: number; scoreGain: number } | null {
  if (!bench || !doctrineId) return null;
  const benchScore = scoreBatterForDoctrine(bench, doctrineId);
  let bestIndex = -1;
  let bestGain = 0;

  lineup.forEach((starter, idx) => {
    if (!planBatterReplacement(lineup, idx, bench)) return;
    const gain = benchScore - scoreBatterForDoctrine(starter, doctrineId);
    if (gain > bestGain) {
      bestGain = gain;
      bestIndex = idx;
    }
  });

  return bestIndex >= 0 && bestGain >= 3 ? { starterIndex: bestIndex, scoreGain: Math.round(bestGain) } : null;
}
