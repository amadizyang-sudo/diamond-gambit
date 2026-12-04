import { Batter, Pitcher, TrainingBadge, TrainingVoucherDef, TrainingVoucherId } from '../types/game';
import { canConvertToUt } from '../utils/positions';

export const TRAINING_BADGE_META: Record<
  TrainingBadge,
  { name: string; short: string; desc: string; badgeClass: string }
> = {
  model_contract: {
    name: '模範生合約',
    short: '📜模範生',
    desc: '身價永久 -2G（最低 1G），更容易吃滿 M04 低價模型；若被其他徽章覆蓋將還原身價',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
  },
  tactic_commander: {
    name: '戰術指揮官',
    short: '📣指揮官',
    desc: '輪到該打者上場時免費抽 1 張戰術牌；若當打席有打出戰術牌，進攻威力額外 +20',
    badgeClass: 'bg-amber-500/20 border-amber-400/60 text-amber-200',
  },
  clutch_master: {
    name: '關鍵先生',
    short: '🔥關鍵先生',
    desc: '第 7 局（或該場最後一局）及延長賽時，該球員攻守倍率額外 ×1.3',
    badgeClass: 'bg-rose-500/20 border-rose-400/60 text-rose-200',
  },
  two_way_aura: {
    name: '雙面二刀流',
    short: '🛡️二刀流',
    desc: '團隊光環：我方守備局全隊基礎壓制力永久 +8（坐板凳席亦生效）',
    badgeClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
  },
};

export const TRAINING_VOUCHERS: TrainingVoucherDef[] = [
  {
    id: 'V_UT_CONVERT',
    name: '工具人轉型特訓 (UT★)',
    price: 4,
    desc: '指定 1 名 IF 或 OF 打者永久轉職為 UT★（可自由守 IF / OF / DH），無身價懲罰。',
    isBadge: false,
    targets: ['batter'],
  },
  {
    id: 'V_SWITCH_HITTER',
    name: '左右開弓特訓營',
    price: 5,
    desc: '指定 1 名單手打者（左打或右打）永久轉為 S（左右開弓兩打），且擊球 CON 永久 +8。',
    isBadge: false,
    targets: ['batter'],
  },
  {
    id: 'V_STEAL_SIGN',
    name: '球探暗號特訓',
    price: 5,
    desc: '指定 1 名野手學會二壘暗號偵測：只要站上二壘，我方全隊免費 100% 揭露敵投球路。',
    isBadge: false,
    targets: ['batter'],
  },
  {
    id: 'V_IRON_ARM',
    name: '鋼鐵手臂肌力訓練',
    price: 5,
    desc: '指定 1 名投手最大體力 STA 永久 +25，且體力衰減門檻從 35% 放寬至 25%。',
    isBadge: false,
    targets: ['pitcher'],
  },
  {
    id: 'V_BADGE_MODEL_CONTRACT',
    name: '【徽章】模範生合約',
    price: 4,
    desc: '指定 1 名球員身價永久 -2G（最低 1G），利於吃滿 M04（≤4G 攻守 ×1.35）。覆蓋時還原身價。',
    isBadge: true,
    badgeType: 'model_contract',
    targets: ['batter', 'pitcher'],
  },
  {
    id: 'V_BADGE_TACTIC_COMMANDER',
    name: '【徽章】戰術指揮官',
    price: 5,
    desc: '指定 1 名野手：輪到上場時免費抽 1 張戰術牌；若當打席有打出戰術牌，進攻威力 +20。',
    isBadge: true,
    badgeType: 'tactic_commander',
    targets: ['batter'],
  },
  {
    id: 'V_BADGE_CLUTCH_MASTER',
    name: '【徽章】關鍵先生',
    price: 6,
    desc: '指定 1 名球員（野手或投手）：第 7 局（或該場最後一局）及延長賽時，攻守倍率額外 ×1.3。',
    isBadge: true,
    badgeType: 'clutch_master',
    targets: ['batter', 'pitcher'],
  },
  {
    id: 'V_BADGE_TWO_WAY_AURA',
    name: '【徽章】雙面二刀流',
    price: 6,
    desc: '指定 1 名野手獲得團隊光環：我方守備局全隊基礎壓制力永久 +8（板凳席亦生效）。',
    isBadge: true,
    badgeType: 'two_way_aura',
    targets: ['batter'],
  },
];

export const VOUCHER_MAP: Record<TrainingVoucherId, TrainingVoucherDef> = Object.fromEntries(
  TRAINING_VOUCHERS.map((v) => [v.id, v])
) as Record<TrainingVoucherId, TrainingVoucherDef>;

export function rollTrainingVoucher(rand: () => number = Math.random): TrainingVoucherDef {
  const idx = Math.floor(rand() * TRAINING_VOUCHERS.length);
  return { ...TRAINING_VOUCHERS[idx] };
}

export interface VoucherEligibility {
  ok: boolean;
  reason?: string;
  overwriteBadge?: TrainingBadge;
}

export function checkVoucherBatterEligibility(
  voucher: TrainingVoucherDef,
  batter: Batter
): VoucherEligibility {
  if (!voucher.targets.includes('batter')) {
    return { ok: false, reason: '僅限投手使用' };
  }
  switch (voucher.id) {
    case 'V_UT_CONVERT':
      if (!canConvertToUt(batter)) {
        return {
          ok: false,
          reason:
            batter.position === 'UT'
              ? '已是 UT 工具人'
              : batter.position === 'C'
              ? '捕手專職不可轉職'
              : '純 DH 不可轉職',
        };
      }
      return { ok: true };
    case 'V_SWITCH_HITTER':
      if (batter.bats === 'S' || batter.switchHitterTrained) {
        return { ok: false, reason: '已是左右開弓（S）打者' };
      }
      return { ok: true };
    case 'V_STEAL_SIGN':
      if (batter.stealSignTrained) {
        return { ok: false, reason: '已習得球探暗號特訓' };
      }
      return { ok: true };
    default:
      if (voucher.isBadge && voucher.badgeType) {
        if (batter.trainingBadge === voucher.badgeType) {
          return { ok: false, reason: '已持有此徽章' };
        }
        return { ok: true, overwriteBadge: batter.trainingBadge };
      }
      return { ok: false, reason: '不適用此特訓' };
  }
}

export function checkVoucherPitcherEligibility(
  voucher: TrainingVoucherDef,
  pitcher: Pitcher
): VoucherEligibility {
  if (!voucher.targets.includes('pitcher')) {
    return { ok: false, reason: '僅限野手使用' };
  }
  if (voucher.id === 'V_IRON_ARM') {
    if (pitcher.ironArmTrained) {
      return { ok: false, reason: '已完成鋼鐵手臂特訓' };
    }
    return { ok: true };
  }
  if (voucher.isBadge && voucher.badgeType) {
    if (pitcher.trainingBadge === voucher.badgeType) {
      return { ok: false, reason: '已持有此徽章' };
    }
    return { ok: true, overwriteBadge: pitcher.trainingBadge };
  }
  return { ok: false, reason: '不適用此特訓' };
}

/**
 * 覆蓋徽章時先還原舊「模範生合約」減免的身價，再套用新徽章
 */
function applyBadgeWithCostRestore<
  T extends { cost: number; trainingBadge?: TrainingBadge; modelContractDiscount?: number }
>(player: T, newBadge: TrainingBadge): T {
  let restoredCost = player.cost;
  if (player.trainingBadge === 'model_contract' && (player.modelContractDiscount ?? 0) > 0) {
    restoredCost += player.modelContractDiscount ?? 0;
  }
  let nextCost = restoredCost;
  let nextDiscount = 0;

  if (newBadge === 'model_contract') {
    nextCost = Math.max(1, restoredCost - 2);
    nextDiscount = restoredCost - nextCost;
  }

  return {
    ...player,
    cost: nextCost,
    trainingBadge: newBadge,
    modelContractDiscount: nextDiscount > 0 ? nextDiscount : undefined,
  };
}

export function applyVoucherToBatter(
  voucher: TrainingVoucherDef,
  batter: Batter
): { updated: Batter; txSummary: string } {
  switch (voucher.id) {
    case 'V_UT_CONVERT': {
      const oldPos = batter.position;
      return {
        updated: {
          ...batter,
          position: 'UT',
          convertedToUt: true,
        },
        txSummary: `工具人轉型特訓：【${batter.name}】由 ${oldPos} 轉職為 UT★（無身價懲罰）`,
      };
    }
    case 'V_SWITCH_HITTER': {
      const nextCon = Math.min(99, batter.con + 8);
      return {
        updated: {
          ...batter,
          bats: 'S',
          con: nextCon,
          switchHitterTrained: true,
        },
        txSummary: `左右開弓特訓營：【${batter.name}】轉為兩打 (S)，CON ${batter.con}→${nextCon}`,
      };
    }
    case 'V_STEAL_SIGN':
      return {
        updated: {
          ...batter,
          stealSignTrained: true,
        },
        txSummary: `球探暗號特訓：【${batter.name}】學會二壘偷暗號（站上二壘全隊免費揭露球路）`,
      };
    default: {
      if (voucher.isBadge && voucher.badgeType) {
        const prevBadge = batter.trainingBadge;
        const updated = applyBadgeWithCostRestore(batter, voucher.badgeType);
        const meta = TRAINING_BADGE_META[voucher.badgeType];
        const overwriteNote = prevBadge
          ? `（覆蓋原徽章【${TRAINING_BADGE_META[prevBadge].name}】${
              prevBadge === 'model_contract' ? `，還原身價` : ''
            }）`
          : '';
        const costNote =
          voucher.badgeType === 'model_contract'
            ? `（身價 ${batter.cost}G→${updated.cost}G）`
            : '';
        return {
          updated,
          txSummary: `授予徽章【${meta.name}】給【${batter.name}】${costNote}${overwriteNote}`,
        };
      }
      return { updated: batter, txSummary: '' };
    }
  }
}

export function applyVoucherToPitcher(
  voucher: TrainingVoucherDef,
  pitcher: Pitcher
): { updated: Pitcher; txSummary: string } {
  if (voucher.id === 'V_IRON_ARM') {
    const nextSta = pitcher.sta + 25;
    return {
      updated: {
        ...pitcher,
        sta: nextSta,
        ironArmTrained: true,
      },
      txSummary: `鋼鐵手臂肌力訓練：【${pitcher.name}】STA ${pitcher.sta}→${nextSta}（衰減門檻降至 25%）`,
    };
  }
  if (voucher.isBadge && voucher.badgeType) {
    const prevBadge = pitcher.trainingBadge;
    const updated = applyBadgeWithCostRestore(pitcher, voucher.badgeType);
    const meta = TRAINING_BADGE_META[voucher.badgeType];
    const overwriteNote = prevBadge
      ? `（覆蓋原徽章【${TRAINING_BADGE_META[prevBadge].name}】${
          prevBadge === 'model_contract' ? `，還原身價` : ''
        }）`
      : '';
    const costNote =
      voucher.badgeType === 'model_contract'
        ? `（身價 ${pitcher.cost}G→${updated.cost}G）`
        : '';
    return {
      updated,
      txSummary: `授予徽章【${meta.name}】給投手【${pitcher.name}】${costNote}${overwriteNote}`,
    };
  }
  return { updated: pitcher, txSummary: '' };
}
