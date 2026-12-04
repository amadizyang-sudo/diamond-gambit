import { Batter, Pitcher, LineupSlotRole } from '../types/game';
import { generateAutoLineup } from '../utils/autoLineup';
import basicPlayersData from './basic_players.json';
import freeAgentsData from './free_agents.json';

/**
 * 基礎球員庫（唯一資料來源：src/data/basic_players.json）
 * - 開局隨機分配：捕手 (C) 1 人、內野手 (IF) 4 人、外野手 (OF) 3 人、指定打擊 (DH) 1 人
 * - 基礎投手抽籤：先發 (SP) 1 人、中繼/守護神 (RP/CP) 2 人
 */
export const BASIC_BATTERS: Batter[] = basicPlayersData.BASIC_BATTERS as Batter[];
export const BASIC_PITCHERS: Pitcher[] = basicPlayersData.BASIC_PITCHERS as Pitcher[];

/**
 * 自由市場進階球員池（唯一資料來源：src/data/free_agents.json）
 */
export const ADVANCED_BATTERS: Batter[] = freeAgentsData.ADVANCED_BATTERS as Batter[];
export const ADVANCED_PITCHERS: Pitcher[] = freeAgentsData.ADVANCED_PITCHERS as Pitcher[];

function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 開局隨機分配（從基礎庫抽出：1C + 4IF + 3OF + 1DH = 9 打者，與 1SP + 2RP/CP = 3 投手）
 * 並內建防卡死保底（至少 1 名 EYE>=72、1 名 PWR>=72、1 名 SPD>=75）與建議棒次排序
 */
export function generateRandomStarterRoster(
  rand: () => number = Math.random
): { lineup: Batter[]; pitchers: Pitcher[] } {
  let chosenBatters: Batter[] = [];

  for (let attempt = 0; attempt < 30; attempt++) {
    const catchers = shuffle(BASIC_BATTERS.filter((b) => b.position === 'C'), rand);
    const pureInfielders = shuffle(BASIC_BATTERS.filter((b) => b.position === 'IF'), rand);
    const pureOutfielders = shuffle(BASIC_BATTERS.filter((b) => b.position === 'OF'), rand);
    const utilities = shuffle(BASIC_BATTERS.filter((b) => b.position === 'UT'), rand);
    const pureDhs = shuffle(BASIC_BATTERS.filter((b) => b.position === 'DH'), rand);

    const cPick: Batter = { ...catchers[0], slotRole: 'C' as LineupSlotRole };

    // 若純外野不足 3 人，先保留必要數量的 UT 給 OF 格位，避免 UT 全被 IF 抽走
    const reservedUtForOf = Math.max(0, 3 - pureOutfielders.length);
    const utForOfReserve = utilities.slice(0, reservedUtForOf);
    const utFlexible = utilities.slice(reservedUtForOf);

    const ifCandidates = shuffle([...pureInfielders, ...utFlexible], rand);
    const ifPicks: Batter[] = ifCandidates
      .slice(0, 4)
      .map((b) => ({ ...b, slotRole: 'IF' as LineupSlotRole }));
    const pickedIfIds = new Set(ifPicks.map((b) => b.id));

    const remainingUt = [...utForOfReserve, ...utFlexible.filter((b) => !pickedIfIds.has(b.id))];
    const ofCandidates = shuffle([...pureOutfielders, ...remainingUt], rand);
    const ofPicks: Batter[] = ofCandidates
      .slice(0, 3)
      .map((b) => ({ ...b, slotRole: 'OF' as LineupSlotRole }));

    const usedIds = new Set<string>([
      cPick.id,
      ...ifPicks.map((b) => b.id),
      ...ofPicks.map((b) => b.id),
    ]);
    const remainingPool = shuffle(
      [
        ...catchers.slice(1),
        ...pureInfielders,
        ...pureOutfielders,
        ...utilities,
        ...pureDhs,
      ].filter((b) => !usedIds.has(b.id)),
      rand
    );
    const dhPick: Batter = { ...remainingPool[0], slotRole: 'DH' as LineupSlotRole };

    const candidate = [cPick, ...ifPicks, ...ofPicks, dhPick];
    const hasEye = candidate.some((b) => b.eye >= 72);
    const hasPwr = candidate.some((b) => b.pwr >= 72);
    const hasSpd = candidate.some((b) => b.spd >= 75);

    chosenBatters = candidate;
    if (hasEye && hasPwr && hasSpd) break;
  }

  // 依《自動排棒次演算法規格書》現代數據流自動排定初始 1～9 棒
  const orderedLineup = generateAutoLineup(chosenBatters, 'MODERN', true);

  // 投手抽籤：1 SP + 2 RP/CP
  const sps = shuffle(BASIC_PITCHERS.filter((p) => p.role === 'SP'), rand);
  const relievers = shuffle(BASIC_PITCHERS.filter((p) => p.role !== 'SP'), rand);
  const pitchers: Pitcher[] = [{ ...sps[0] }, { ...relievers[0] }, { ...relievers[1] }];

  return { lineup: orderedLineup, pitchers };
}
