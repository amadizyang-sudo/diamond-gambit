import { Batter, DoctrineDef, DoctrineId, Pitcher } from '../types/game';

export const DOCTRINES: DoctrineDef[] = [
  {
    id: 'obp_moneyball',
    name: '上壘魔球主義',
    tag: 'OBP 至上',
    starterModelId: 'M01',
    starterCardId: 'T02',
    passiveTitle: '選球紀律',
    passiveDesc: '全隊打者 EYE +6；每場首次獲得四壞保送時額外 +2G',
    synergyDesc: '高選球打者（EYE ≥ 72）',
    recommendedLineupStyle: 'OBP_SPEED',
  },
  {
    id: 'small_market_gm',
    name: '小市場魔球GM',
    tag: '低薪高能',
    starterModelId: 'M04',
    starterCardId: 'T10',
    passiveTitle: '精算板凳',
    passiveDesc: '開打鎖定方針後起始資金 +4G；板凳奇兵代打時該打席威力 +25',
    synergyDesc: '低身價球員（身價 ≤ 4G）',
    recommendedLineupStyle: 'MODERN',
  },
  {
    id: 'launch_angle',
    name: '飛球仰角革命',
    tag: '長打砲瓦',
    starterModelId: 'M02',
    starterCardId: 'T09',
    passiveTitle: '長打動能',
    passiveDesc: '全隊打者 PWR +5；擊出全壘打（HR）時額外回復 1 點指揮能量',
    synergyDesc: '長打重砲（PWR ≥ 72）',
    recommendedLineupStyle: 'POWER',
  },
  {
    id: 'small_ball',
    name: '小球閃電戰',
    tag: '速度推進',
    starterModelId: 'M08',
    starterCardId: 'T05',
    passiveTitle: '戰術壓迫',
    passiveDesc: '盜壘基礎成功率 +15%；戰術短打（SAC）成功時下棒打者威力 +20',
    synergyDesc: '快腿打者（SPD ≥ 72）',
    recommendedLineupStyle: 'OBP_SPEED',
  },
  {
    id: 'platoon_analytics',
    name: '左右病精算師',
    tag: '對位調度',
    starterModelId: 'M05',
    starterCardId: 'T06',
    passiveTitle: '對位情報',
    passiveDesc: '打者與投手慣用手相反（或 S）時 EYE +8；每場額外 +1 次免費代打',
    synergyDesc: '左右開弓（S）或左打（L）',
    recommendedLineupStyle: 'MODERN',
  },
];

export const DOCTRINE_MAP: Record<DoctrineId, DoctrineDef> = Object.fromEntries(
  DOCTRINES.map((d) => [d.id, d])
) as Record<DoctrineId, DoctrineDef>;

export interface PlayerTraitBadge {
  label: string;
  tone: 'amber' | 'cyan' | 'emerald' | 'rose' | 'violet';
}

/** 依打者素質動態計算選秀室能力標籤（最多取 2 個） */
export function getBatterTraitBadges(batter: Batter): PlayerTraitBadge[] {
  const badges: PlayerTraitBadge[] = [];
  if (batter.cost <= 4) badges.push({ label: '低薪', tone: 'emerald' });
  if (batter.pwr >= 72) badges.push({ label: '長打砲', tone: 'rose' });
  if (batter.eye >= 72) badges.push({ label: '高選球', tone: 'cyan' });
  if (batter.spd >= 72) badges.push({ label: '快腿', tone: 'amber' });
  if (batter.bats === 'S') badges.push({ label: '左右開弓', tone: 'violet' });
  return badges.slice(0, 2);
}

/** 依投手素質動態計算選秀室能力標籤（最多取 2 個） */
export function getPitcherTraitBadges(pitcher: Pitcher): PlayerTraitBadge[] {
  const badges: PlayerTraitBadge[] = [];
  if (pitcher.cost <= 4) badges.push({ label: '低薪', tone: 'emerald' });
  if (pitcher.stf >= 72) badges.push({ label: '三振型', tone: 'rose' });
  if (pitcher.ctl >= 72) badges.push({ label: '控球穩', tone: 'cyan' });
  if (pitcher.sta >= 75) badges.push({ label: '耐投', tone: 'amber' });
  return badges.slice(0, 2);
}

/** 判斷打者是否契合當前選定建隊方針 */
export function isBatterDoctrineSynergy(batter: Batter, doctrineId?: DoctrineId): boolean {
  if (!doctrineId) return false;
  switch (doctrineId) {
    case 'obp_moneyball':
      return batter.eye >= 72;
    case 'small_market_gm':
      return batter.cost <= 4;
    case 'launch_angle':
      return batter.pwr >= 72;
    case 'small_ball':
      return batter.spd >= 72;
    case 'platoon_analytics':
      return batter.bats === 'S' || batter.bats === 'L';
  }
}

/** 計算打者對指定方針的契合分數（用於板凳推薦替換與方針排棒加權） */
export function scoreBatterForDoctrine(batter: Batter, doctrineId?: DoctrineId): number {
  const baseOps = 0.35 * batter.con + 0.25 * batter.eye + 0.25 * batter.pwr + 0.15 * batter.spd;
  if (!doctrineId) return baseOps;

  switch (doctrineId) {
    case 'obp_moneyball':
      return baseOps + (batter.eye >= 72 ? 25 : 0) + batter.eye * 0.45;
    case 'small_market_gm':
      return baseOps + (batter.cost <= 4 ? 30 : 0) - batter.cost * 2;
    case 'launch_angle':
      return baseOps + (batter.pwr >= 72 ? 25 : 0) + batter.pwr * 0.45;
    case 'small_ball':
      return baseOps + (batter.spd >= 72 ? 25 : 0) + batter.spd * 0.45;
    case 'platoon_analytics':
      return baseOps + (batter.bats === 'S' ? 24 : batter.bats === 'L' ? 14 : 0);
  }
}
