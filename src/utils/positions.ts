import { Batter, FieldPosition, LineupSlotRole } from '../types/game';

export const ALL_LINEUP_ROLES: LineupSlotRole[] = ['C', 'IF', 'OF', 'DH'];

const REQUIRED_QUOTAS: Record<LineupSlotRole, number> = {
  C: 1,
  IF: 4,
  OF: 3,
  DH: 1,
};

/** 具有站位敏感被動的工具人，調度時的移動懲罰權重（越大越保護其現有站位不被隨意改動） */
const SLOT_SENSITIVE_PENALTY_WEIGHTS: Record<string, number> = {
  utility_slot_adapt: 20,
  super_utility_swiss: 100,
};
const SLOT_SENSITIVE_PASSIVES = new Set(Object.keys(SLOT_SENSITIVE_PENALTY_WEIGHTS));

/**
 * 判斷指定守位的打者是否可放置於目標先發格位（slot）
 * - C / IF / OF：可放同守備位置或 DH
 * - UT（工具人）：可放 IF、OF 或 DH
 * - DH（指定打擊）：僅可放 DH
 */
export function canBatterPlaySlot(position: FieldPosition, slot: LineupSlotRole): boolean {
  if (position === 'UT') {
    return slot === 'IF' || slot === 'OF' || slot === 'DH';
  }
  if (position === 'DH') {
    return slot === 'DH';
  }
  return slot === position || slot === 'DH';
}

/**
 * 取得打者在先發打序中的實際守備格位（相容舊存檔未帶 slotRole 的情況）
 */
export function resolveLineupSlotRole(
  batter: Pick<Batter, 'position' | 'slotRole'>
): LineupSlotRole {
  if (batter.slotRole) return batter.slotRole;
  return batter.position === 'UT' ? 'IF' : batter.position;
}

/**
 * 格式化打者的原生守位標籤（若經由特訓卡轉職為 UT，附上 ★ 特殊標示）
 */
export function formatNaturalPosition(
  batter: Pick<Batter, 'position' | 'convertedToUt'>
): string {
  return batter.convertedToUt && batter.position === 'UT' ? 'UT★' : batter.position;
}

/**
 * 格式化打者在打序中的守位徽章文字（例如 IF、DH (OF)、IF (UT)、OF (UT★)）
 */
export function formatSlotBadge(
  batter: Pick<Batter, 'position' | 'slotRole' | 'convertedToUt'>,
  compact = false
): string {
  const role = resolveLineupSlotRole(batter);
  const nat = formatNaturalPosition(batter);
  if (role === batter.position && !batter.convertedToUt) return role;
  return compact ? `${role}(${nat})` : `${role} (${nat})`;
}

export interface SlotShiftChange {
  index: number;
  batterId: string;
  batterName: string;
  fromRole: LineupSlotRole;
  toRole: LineupSlotRole;
  isSlotSensitive: boolean;
}

export interface SlotAssignmentPlan {
  roles: LineupSlotRole[];
  changes: SlotShiftChange[];
  targetRole: LineupSlotRole;
}

/**
 * 9 人最小變動合法守位匹配（恆維持 1C + 4IF + 3OF + 1DH）
 * - freeIndex：該索引的球員為本次主動調動／新簽入對象，分配任何合法守位不計隊友變動成本
 * - lockedIndex + lockedRole：強制該索引球員取得 lockedRole
 */
function solveMinimumShiftAssignment(
  lineup: Batter[],
  currentRoles: LineupSlotRole[],
  options: {
    lockedIndex?: number;
    lockedRole?: LineupSlotRole;
    freeIndex?: number;
  } = {}
): LineupSlotRole[] | null {
  if (lineup.length !== 9) return null;
  const { lockedIndex, lockedRole, freeIndex } = options;

  const quotas: Record<LineupSlotRole, number> = { ...REQUIRED_QUOTAS };
  const assigned: (LineupSlotRole | null)[] = new Array(9).fill(null);

  if (lockedIndex !== undefined && lockedRole !== undefined) {
    if (!canBatterPlaySlot(lineup[lockedIndex].position, lockedRole)) return null;
    assigned[lockedIndex] = lockedRole;
    quotas[lockedRole] -= 1;
  }

  // 取得每位待分配打者的候選守位（優先嘗試保持原守位以加速剪枝）
  const unassignedIndices: number[] = [];
  const candidateRolesMap: LineupSlotRole[][] = new Array(9);

  for (let i = 0; i < 9; i++) {
    if (assigned[i] !== null) continue;
    const cur = currentRoles[i];
    const eligible = ALL_LINEUP_ROLES.filter((r) => canBatterPlaySlot(lineup[i].position, r));
    if (eligible.length === 0) return null;
    // 優先排序：保持原守位排最前面
    eligible.sort((a, b) => (a === cur ? -1 : b === cur ? 1 : 0));
    candidateRolesMap[i] = eligible;
    unassignedIndices.push(i);
  }

  // 依候選守位數由少到多排序（MRV 啟發式），9 人搜尋節點數極小
  unassignedIndices.sort((a, b) => candidateRolesMap[a].length - candidateRolesMap[b].length);

  let bestCost = Infinity;
  let bestRoles: LineupSlotRole[] | null = null;

  const dfs = (step: number, costSoFar: number) => {
    if (costSoFar >= bestCost) return;
    if (step === unassignedIndices.length) {
      bestCost = costSoFar;
      bestRoles = assigned.slice() as LineupSlotRole[];
      return;
    }

    const idx = unassignedIndices[step];
    const batter = lineup[idx];
    const curRole = currentRoles[idx];
    const isFree = idx === freeIndex;
    const sensitiveWeight = SLOT_SENSITIVE_PENALTY_WEIGHTS[batter.passiveId] ?? 1;

    for (const role of candidateRolesMap[idx]) {
      if (quotas[role] <= 0) continue;
      const moveCost = isFree || role === curRole ? 0 : sensitiveWeight;
      if (costSoFar + moveCost >= bestCost) continue;

      assigned[idx] = role;
      quotas[role] -= 1;
      dfs(step + 1, costSoFar + moveCost);
      quotas[role] += 1;
      assigned[idx] = null;
    }
  };

  dfs(0, 0);
  return bestRoles;
}

/**
 * 計算將 lineup[targetIndex] 改守 targetRole 時的最小變動合法方案
 */
export function planSlotReassignment(
  lineup: Batter[],
  targetIndex: number,
  targetRole: LineupSlotRole
): SlotAssignmentPlan | null {
  if (targetIndex < 0 || targetIndex >= lineup.length) return null;
  const currentRoles = lineup.map((b) => resolveLineupSlotRole(b));
  if (!canBatterPlaySlot(lineup[targetIndex].position, targetRole)) return null;

  if (currentRoles[targetIndex] === targetRole) {
    return { roles: currentRoles, changes: [], targetRole };
  }

  const solved = solveMinimumShiftAssignment(lineup, currentRoles, {
    lockedIndex: targetIndex,
    lockedRole: targetRole,
    freeIndex: targetIndex,
  });
  if (!solved) return null;

  const changes: SlotShiftChange[] = [];
  for (let i = 0; i < lineup.length; i++) {
    if (i === targetIndex) continue;
    if (solved[i] !== currentRoles[i]) {
      changes.push({
        index: i,
        batterId: lineup[i].id,
        batterName: lineup[i].name,
        fromRole: currentRoles[i],
        toRole: solved[i],
        isSlotSensitive: SLOT_SENSITIVE_PASSIVES.has(lineup[i].passiveId),
      });
    }
  }

  return { roles: solved, changes, targetRole };
}

/**
 * 計算簽下 incomingBatter 替換 lineup[replaceIndex] 時是否合法，以及是否需要隊友自動補位
 */
export function planBatterReplacement(
  lineup: Batter[],
  replaceIndex: number,
  incomingBatter: Batter
): SlotAssignmentPlan | null {
  if (replaceIndex < 0 || replaceIndex >= lineup.length) return null;
  const currentRoles = lineup.map((b) => resolveLineupSlotRole(b));
  const oldRole = currentRoles[replaceIndex];

  const candidateLineup = lineup.map((b, idx) =>
    idx === replaceIndex ? { ...incomingBatter, slotRole: undefined } : b
  );

  // 情況 1：新打者可直接接手被替換者的原格位（0 隊友變動）
  if (canBatterPlaySlot(incomingBatter.position, oldRole)) {
    const roles = [...currentRoles];
    return { roles, changes: [], targetRole: oldRole };
  }

  // 情況 2：透過隊中 UT 或原 DH 自動補位，尋找最小變動合法編制
  const solved = solveMinimumShiftAssignment(candidateLineup, currentRoles, {
    freeIndex: replaceIndex,
  });
  if (!solved) return null;

  const changes: SlotShiftChange[] = [];
  for (let i = 0; i < lineup.length; i++) {
    if (i === replaceIndex) continue;
    if (solved[i] !== currentRoles[i]) {
      changes.push({
        index: i,
        batterId: lineup[i].id,
        batterName: lineup[i].name,
        fromRole: currentRoles[i],
        toRole: solved[i],
        isSlotSensitive: SLOT_SENSITIVE_PASSIVES.has(lineup[i].passiveId),
      });
    }
  }

  return {
    roles: solved,
    changes,
    targetRole: solved[replaceIndex],
  };
}

/**
 * 判斷打者是否符合「工具人轉型特訓（UT 資格證）」的使用資格
 * 規則：僅限 IF 與 OF（捕手 C、純 DH 與已是 UT 者不可使用）
 */
export function canConvertToUt(batter: Pick<Batter, 'position'>): boolean {
  return batter.position === 'IF' || batter.position === 'OF';
}
