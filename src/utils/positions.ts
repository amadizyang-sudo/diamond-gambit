import { Batter, FieldPosition, LineupSlotRole } from '../types/game';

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
