import {
  ActiveAtBatModifiers,
  AtBatOutcome,
  BaseRunners,
  Batter,
  ClashCalculation,
  DefenseApproach,
  DifficultyId,
  EnemyActiveTactic,
  EnemyTeam,
  InningLength,
  MatchState,
  OffenseApproach,
  OutcomeProbabilities,
  Pitcher,
  PitchType,
  PlayLogEntry,
  RunState,
  SabermetricModel,
  ShopState,
  TacticCardInstance,
  TriggerStep,
} from '../types/game';
import { TACTIC_CARDS, TACTIC_MAP, getCardCost } from '../data/tactics';
import { SABERMETRIC_MODELS } from '../data/models';
import { ADVANCED_BATTERS, ADVANCED_PITCHERS, BASIC_BATTERS, BASIC_PITCHERS } from '../data/players';
import { DIFFICULTY_CONFIGS, ENEMY_MODELS } from '../data/enemies';
import { createSeededRng } from '../utils/rng';
import { planBatterReplacement, resolveLineupSlotRole, SlotAssignmentPlan } from '../utils/positions';
import { rollTrainingVoucher } from '../data/vouchers';

export function getActiveMatchLineup(run: RunState, match: MatchState): Batter[] {
  return match.matchLineup && match.matchLineup.length === 9 ? match.matchLineup : run.lineup;
}

export function getActiveMatchBench(run: RunState, match: MatchState): Batter | null {
  return match.matchBench !== undefined ? match.matchBench : (run.bench ?? null);
}

function getTeamBattersWithBench(lineup: Batter[], bench: Batter | null | undefined): Batter[] {
  return bench ? [...lineup, bench] : lineup;
}

function getFieldZoneSpeedAuras(lineup: Batter[]): {
  avgIfSpd: number;
  ifDpBonus: number;
  avgOfSpd: number;
  ofXbhMult: number;
} {
  const ifBatters = lineup.filter((b) => resolveLineupSlotRole(b) === 'IF');
  const ofBatters = lineup.filter((b) => resolveLineupSlotRole(b) === 'OF');
  const avgIfSpd =
    ifBatters.length > 0
      ? ifBatters.reduce((sum, b) => sum + b.spd, 0) / ifBatters.length
      : 55;
  const avgOfSpd =
    ofBatters.length > 0
      ? ofBatters.reduce(
          (sum, b) => sum + b.spd + (b.passiveId === 'utility_bench_spark' ? 12 : 0),
          0
        ) / ofBatters.length
      : 55;
  const ifDpBonus = Math.min(0.12, (avgIfSpd - 55) * 0.004);
  const ofXbhMult = Math.max(0.75, Math.min(1.0, 1 - (avgOfSpd - 55) * 0.005));
  return { avgIfSpd, ifDpBonus, avgOfSpd, ofXbhMult };
}

function getHalfInningLabel(playerIsHome: boolean | undefined, isPlayerOffense: boolean): '上' | '下' {
  const isTop = playerIsHome ? !isPlayerOffense : isPlayerOffense;
  return isTop ? '上' : '下';
}

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createEmptyAbMods(): ActiveAtBatModifiers {
  return {
    playedCardIds: [],
    offPowerAdd: 0,
    defPowerAdd: 0,
    offMult: 1,
    defMult: 1,
    conBonus: 0,
    eyeBonus: 0,
    pwrBonus: 0,
    stfBonus: 0,
    ctlBonus: 0,
    kWeightAdd: 0,
    bbWeightAdd: 0,
    noStrikeout: false,
    forceBuntSuccess: false,
    buntBonus: 0,
    bunt1BBonus: 0,
    dpRateOverride: null,
    extraBaseOnHit: false,
    halveEnemy1B2B: false,
    halveEnemyHR2B: false,
    launchAngleCard: false,
    revealPitch: false,
    forceGuessWin: false,
    noHR: false,
    pinchMaxStats: false,
    stealBonus: 0,
    blockEnemySteal: false,
    retriggerRightModels: false,
    doubleDefenseModels: false,
    healOnOut: false,
    debuffEnemyNextOnOut: false,
    energyRefundOnBBOrK: false,
    drawOnBB: false,
    energyAllInUsed: 0,
    freePinchHitUnlocked: false,
  };
}

function rollSmartEnemyPitch(
  pitcher: Pitcher,
  history: PitchType[],
  bases: BaseRunners,
  rand: () => number = Math.random
): PitchType {
  let fbRate = pitcher.fastballRate;

  // 1. 防連投慣性：連投 2 顆同球種後，下球換球種機率 +22%
  if (history.length >= 2) {
    const last1 = history[history.length - 1];
    const last2 = history[history.length - 2];
    if (last1 === 'fastball' && last2 === 'fastball') fbRate -= 22;
    else if (last1 === 'breaking' && last2 === 'breaking') fbRate += 22;
  }

  // 2. 危機配球傾向：得點圈有人時偏好投變化球（速球率 -15%）
  if (hasRISP(bases)) {
    fbRate -= 15;
  }

  // 3. 低體力傾向（<40%）：火球派更愛硬拚速球，變化派改以變化球周旋
  const staPct = ((pitcher.currentStamina ?? pitcher.sta) / Math.max(1, pitcher.sta)) * 100;
  if (staPct < 40) {
    fbRate += pitcher.fastballRate >= 60 ? 12 : -12;
  }

  const clamped = Math.min(90, Math.max(10, fbRate));
  return rand() * 100 < clamped ? 'fastball' : 'breaking';
}

/** 猜球倍率與風險報酬矩陣 */
export const PITCH_GUESS_MATRIX = {
  default: { win: 1.5, lose: 0.82 },
  gamblerOnly: { win: 1.85, lose: 0.72 },
  videoRoomOnly: { win: 2.1, lose: 0.9 },
  synergy: { win: 2.35, lose: 0.75 },
} as const;

export function getPitchGuessMultipliers(
  isGambler: boolean,
  hasVideoRoom: boolean
): { winMult: number; loseMult: number } {
  if (isGambler && hasVideoRoom) {
    return { winMult: PITCH_GUESS_MATRIX.synergy.win, loseMult: PITCH_GUESS_MATRIX.synergy.lose };
  }
  if (hasVideoRoom) {
    return { winMult: PITCH_GUESS_MATRIX.videoRoomOnly.win, loseMult: PITCH_GUESS_MATRIX.videoRoomOnly.lose };
  }
  if (isGambler) {
    return { winMult: PITCH_GUESS_MATRIX.gamblerOnly.win, loseMult: PITCH_GUESS_MATRIX.gamblerOnly.lose };
  }
  return { winMult: PITCH_GUESS_MATRIX.default.win, loseMult: PITCH_GUESS_MATRIX.default.lose };
}

const FASTBALL_TIRED_TELLS = [
  '呼吸急促，準備靠直球硬拚……',
  '眼神死盯著好球帶紅中，打算催球速了。',
  '深吸一口氣，握緊縫線準備全力直球對決。',
];

const BREAKING_TIRED_TELLS = [
  '頻頻擦汗，握球刻意藏在手套深處……',
  '抬腿節奏變慢，似乎想用變化球吊打。',
  '不斷調整手套角度，準備用變化球引誘出棒。',
];

const CRISIS_RISP_TELLS = [
  '頻頻回頭看二壘，打算用低角度變化球引誘滾地。',
  '表情緊繃，在得點圈壓力下傾向投邊角變化球。',
];

function rollEnemyBodyLanguageTell(
  pitcher: Pitcher,
  quirkId: string | undefined,
  bases: BaseRunners,
  inning: number,
  maxInnings: number,
  playerScore: number,
  enemyScore: number,
  rand: () => number = Math.random,
  catcherEye = 0
): string | null {
  if (quirkId === 'knuckle_fog') return null;
  const hasCatcherTellBoost = catcherEye >= 70;
  const staPct = ((pitcher.currentStamina ?? pitcher.sta) / Math.max(1, pitcher.sta)) * 100;
  if (staPct < 40) {
    const tiredChance = hasCatcherTellBoost ? 0.85 : 0.7;
    if (rand() >= tiredChance) return null;
    const pool = pitcher.fastballRate >= 60 ? FASTBALL_TIRED_TELLS : BREAKING_TIRED_TELLS;
    return pool[Math.floor(rand() * pool.length)];
  }
  const isBasesLoaded = Boolean(bases.first && bases.second && bases.third);
  const isLateTiedOrTrailingRisp = inning >= maxInnings && playerScore <= enemyScore && hasRISP(bases);
  const crisisChance = hasCatcherTellBoost ? 0.5 : 0.35;
  if ((isBasesLoaded || isLateTiedOrTrailingRisp) && rand() < crisisChance) {
    return CRISIS_RISP_TELLS[Math.floor(rand() * CRISIS_RISP_TELLS.length)];
  }
  return null;
}

function tryCatcherAutoScout(
  lineup: Batter[],
  enemyBatter: Batter | undefined,
  weaknesses: Record<string, PitchType>,
  fallbackWeakness: PitchType,
  revealedIds: string[],
  rand: () => number = Math.random
): { revealedIds: string[]; scoutedCatcherName?: string; scoutedCatcherEye?: number; weakness?: PitchType } {
  if (!enemyBatter || revealedIds.includes(enemyBatter.id)) {
    return { revealedIds };
  }
  const catcher = lineup.find((b) => resolveLineupSlotRole(b) === 'C');
  if (!catcher || catcher.eye < 55) {
    return { revealedIds };
  }
  const scoutProb = catcher.eye >= 75 ? 0.75 : catcher.eye >= 65 ? 0.55 : 0.35;
  if (rand() >= scoutProb) {
    return { revealedIds };
  }
  const weakness = weaknesses[enemyBatter.id] ?? fallbackWeakness;
  return {
    revealedIds: [...revealedIds, enemyBatter.id],
    scoutedCatcherName: catcher.name,
    scoutedCatcherEye: catcher.eye,
    weakness,
  };
}

function buildEnemyBatterWeaknesses(
  batters: Batter[],
  rand: () => number = Math.random
): Record<string, PitchType> {
  const map: Record<string, PitchType> = {};
  for (const b of batters) {
    let fastballWeakProb = 0.5;
    if (b.pwr >= b.con + 6) {
      // 重砲型：75% 易追打變化球
      fastballWeakProb = 0.25;
    } else if (b.con >= b.pwr + 4 || b.spd >= 78) {
      // 巧打快腿型：75% 怕內角速球
      fastballWeakProb = 0.75;
    }
    map[b.id] = rand() < fastballWeakProb ? 'fastball' : 'breaking';
  }
  return map;
}

export function getEnemyBatterWeakness(match: MatchState, batterId: string): PitchType {
  return match.enemyBatterWeaknesses?.[batterId] ?? match.enemyBatterWeakness;
}

export function isEnemyBatterWeaknessKnown(match: MatchState, batterId: string): boolean {
  const secondTimeThrough =
    (match.enemyPlateAppearances ?? 0) >= Math.max(1, match.enemyTeam.batters.length);
  return Boolean(
    match.abMods.revealPitch ||
      secondTimeThrough ||
      match.revealedEnemyBatterIds?.includes(batterId)
  );
}

export function getEnemyPitchScoutNote(
  pitcher: Pitcher,
  history: PitchType[],
  bases: BaseRunners
): string {
  const hints: string[] = [];
  if (history.length >= 2) {
    const l1 = history[history.length - 1];
    const l2 = history[history.length - 2];
    if (l1 === 'fastball' && l2 === 'fastball') {
      hints.push('連投 2 速球，下球換變化機率↑');
    } else if (l1 === 'breaking' && l2 === 'breaking') {
      hints.push('連投 2 變化球，下球回速球機率↑');
    }
  }
  if (hasRISP(bases)) {
    hints.push('得點圈危機，投手配球趨向謹慎變化');
  }
  const staPct = ((pitcher.currentStamina ?? pitcher.sta) / Math.max(1, pitcher.sta)) * 100;
  if (staPct < 40) {
    hints.push(pitcher.fastballRate >= 60 ? '體力見底，傾向硬拚速球' : '體力見底，偏靠變化球周旋');
  }
  if (hints.length === 0) {
    return pitcher.fastballRate >= 60
      ? '常規偏向速球對決'
      : pitcher.fastballRate <= 40
      ? '常規偏向變化球引誘'
      : '速球與變化球均衡配球';
  }
  return hints.join(' • ');
}

export function getEnemyBatterScoutClue(batter: Batter): string {
  if (batter.pwr >= batter.con + 6) return '重砲傾向：多半易追打變化球？';
  if (batter.con >= batter.pwr + 4 || batter.spd >= 78) return '巧打快腿：多半怕內角速球？';
  return '均衡打者：建議先試探或用暗號識破';
}

function drawCards(
  drawPile: TacticCardInstance[],
  discardPile: TacticCardInstance[],
  count: number,
  rand: () => number = Math.random
): { drawn: TacticCardInstance[]; drawPile: TacticCardInstance[]; discardPile: TacticCardInstance[] } {
  let dPile = [...drawPile];
  let disc = [...discardPile];
  const drawn: TacticCardInstance[] = [];

  for (let i = 0; i < count; i++) {
    if (dPile.length === 0) {
      if (disc.length === 0) break;
      dPile = shuffle(disc, rand);
      disc = [];
    }
    const card = dPile.pop();
    if (card) drawn.push(card);
  }
  return { drawn, drawPile: dPile, discardPile: disc };
}

function getStaminaFactor(pitcher: Pitcher): number {
  const cur = pitcher.currentStamina ?? pitcher.sta;
  const pct = (cur / Math.max(1, pitcher.sta)) * 100;
  const highThreshold = pitcher.ironArmTrained ? 25 : 35;
  const lowThreshold = pitcher.ironArmTrained ? 10 : 15;
  if (pct >= highThreshold) return 1.0;
  if (pct >= lowThreshold) return 0.8;
  return 0.6;
}

function countRunners(bases: BaseRunners): number {
  return (bases.first ? 1 : 0) + (bases.second ? 1 : 0) + (bases.third ? 1 : 0);
}

function hasRISP(bases: BaseRunners): boolean {
  return Boolean(bases.second || bases.third);
}

function hasBasesLoaded(bases: BaseRunners): boolean {
  return Boolean(bases.first && bases.second && bases.third);
}

/**
 * 敵方總教練關鍵戰術抽取（根據難度、階段與場上局勢發動，破解純掛機自動模擬）
 */
function rollEnemyTactic(
  difficulty: DifficultyId,
  stage: number,
  isPlayerOffense: boolean,
  bases: BaseRunners,
  inning: number,
  maxInnings: number,
  enemyBatterIndex: number,
  rand: () => number
): EnemyActiveTactic | null {
  const diff = DIFFICULTY_CONFIGS[difficulty] ?? DIFFICULTY_CONFIGS.pro;
  if (stage === 1 && difficulty === 'rookie') return null;

  const risp = hasRISP(bases);
  const lastInning = inning >= maxInnings;
  const enemyOrder = (enemyBatterIndex % 9) + 1;
  const isHeart = enemyOrder >= 3 && enemyOrder <= 5;

  const isLeverage = risp || lastInning || (!isPlayerOffense && isHeart);
  const baseChance = isLeverage ? diff.tacticChance : stage >= 7 ? diff.tacticChance * 0.35 : 0;
  const finalChance = stage === 1 ? baseChance * 0.25 : baseChance;

  if (rand() >= finalChance) return null;

  if (!isPlayerOffense) {
    // 敵方進攻戰術（考驗我方守備出牌／換投）
    if (rand() < 0.55) {
      return {
        id: 'ET_POWER',
        name: '全力強振',
        desc: `敵方下達強振暗號！本打席敵方進攻倍率 ×${diff.tacticOffMult} 且全壘打威脅大增`,
        isOffense: true,
        powerAdd: 0,
        mult: diff.tacticOffMult,
        hrWeightMult: 1.45,
      };
    }
    const mult = Number(Math.max(1.15, diff.tacticOffMult * 0.85).toFixed(2));
    return {
      id: 'ET_HIT_RUN',
      name: '積極強攻',
      desc: `敵方下達強攻戰術！本打席敵方基礎威力 +24 且進攻倍率 ×${mult}`,
      isOffense: true,
      powerAdd: 24,
      mult,
    };
  } else {
    // 敵方投球戰術（考驗我方打牌或猜球破解）
    if (rand() < 0.55) {
      return {
        id: 'ET_LOCK',
        name: '決勝配球',
        desc: `敵方啟動王牌配球！本打席敵方壓制倍率 ×${diff.tacticDefMult}`,
        isOffense: false,
        powerAdd: 0,
        mult: diff.tacticDefMult,
      };
    }
    const mult = Number(Math.max(1.15, diff.tacticDefMult * 0.85).toFixed(2));
    return {
      id: 'ET_K_TRAP',
      name: '三振封鎖令',
      desc: `敵方全力拚三振！本打席敵方壓制 +22、×${mult} 且三振權重 +14`,
      isOffense: false,
      powerAdd: 22,
      mult,
      kWeightAdd: 14,
    };
  }
}

export function initMatch(
  run: RunState,
  enemyTeam: EnemyTeam,
  rand: () => number = Math.random
): MatchState {
  const playerPitchers: Pitcher[] = run.pitchers.map((p, idx) => ({
    ...p,
    currentStamina: p.sta,
    battersFacedThisEntry: 0,
    usedInMatch: idx === 0,
  }));

  const enemyPitchers: Pitcher[] = enemyTeam.pitchers.map((p, idx) => ({
    ...p,
    currentStamina: p.sta,
    battersFacedThisEntry: 0,
    usedInMatch: idx === 0,
  }));

  const maxEnergy = enemyTeam.quirkId === 'boss_closer_empire' ? 2 : 3;
  // 每場比賽隨機決定先攻（客隊，打上半局）或後攻（主隊，打下半局）
  const playerIsHome = rand() < 0.5;
  const initialIsOff = !playerIsHome;
  const matchLineup: Batter[] = run.lineup.map((b) => ({ ...b }));
  const matchBench: Batter | null = run.bench ? { ...run.bench } : null;
  const allBatters = getTeamBattersWithBench(matchLineup, matchBench);
  const firstBatter = matchLineup[0];
  const firstIsSwissDh =
    initialIsOff &&
    firstBatter?.passiveId === 'super_utility_swiss' &&
    resolveLineupSlotRole(firstBatter) === 'DH';
  const firstIsTacticCommander =
    initialIsOff && firstBatter?.trainingBadge === 'tactic_commander';
  const hasExtraDraw = allBatters.some((b) => b.passiveId === 'team_extra_draw');
  const drawCount =
    (hasExtraDraw ? 5 : 4) + (firstIsSwissDh ? 1 : 0) + (firstIsTacticCommander ? 1 : 0);

  const shuffledDeck = shuffle(run.deck, rand);
  const { drawn, drawPile, discardPile } = drawCards(shuffledDeck, [], drawCount, rand);

  const activeEnemyPitcher = enemyPitchers[0];
  const emptyBases: BaseRunners = { first: null, second: null, third: null };
  const enemyBatterWeaknesses = buildEnemyBatterWeaknesses(enemyTeam.batters, rand);
  const firstEnemyBatter = enemyTeam.batters[0];
  const firstEnemyBatterId = firstEnemyBatter?.id ?? '';
  const initialLogs: MatchState['logs'] = [
    {
      id: 'log_start',
      inningText: '賽前',
      text: `開球！抽籤決定我方【${playerIsHome ? '後攻（主隊）' : '先攻（客隊）'}】對陣【${enemyTeam.name}】（${enemyTeam.quirkTitle}）`,
      isHighlight: true,
    },
  ];
  let initialRevealedEnemyBatterIds: string[] = [];
  if (!initialIsOff) {
    const scoutRes = tryCatcherAutoScout(
      matchLineup,
      firstEnemyBatter,
      enemyBatterWeaknesses,
      enemyBatterWeaknesses[firstEnemyBatterId] ?? 'fastball',
      initialRevealedEnemyBatterIds,
      rand
    );
    initialRevealedEnemyBatterIds = scoutRes.revealedIds;
    if (scoutRes.scoutedCatcherName && firstEnemyBatter) {
      const wLabel = scoutRes.weakness === 'fastball' ? '怕內角速球' : '易追打變化球';
      initialLogs.unshift({
        id: 'log_catcher_scout_init',
        inningText: `1${getHalfInningLabel(playerIsHome, initialIsOff)}`,
        text: `🧢【捕手暗號識破】先發捕手 ${scoutRes.scoutedCatcherName}（EYE ${scoutRes.scoutedCatcherEye}）看穿首棒 ${firstEnemyBatter.name} 弱點（${wLabel}）！`,
        isHighlight: true,
      });
    }
  }

  const baseState: MatchState = {
    enemyTeam,
    maxInnings: run.inningLength,
    inning: 1,
    playerIsHome,
    isPlayerOffense: initialIsOff,
    outs: 0,
    playerScore: 0,
    enemyScore: 0,
    inningScoresPlayer: [0],
    inningScoresEnemy: [0],
    bases: emptyBases,
    playerBatterIndex: 0,
    enemyBatterIndex: 0,
    matchLineup,
    matchBench,
    pinchHitUsed: false,
    emergencyCatcher: false,
    playerPitchers,
    activePlayerPitcherIdx: 0,
    pitcherSwitchesUsed: 0,
    enemyPitchers,
    activeEnemyPitcherIdx: 0,
    energy: maxEnergy + (firstIsSwissDh ? 1 : 0),
    maxEnergy,
    drawPile,
    hand: drawn,
    discardPile,
    halfInningWalks: 0,
    halfInningOnBase: 0,
    halfInningConsecutiveOnBase: 0,
    halfInningOutsByK: 0,
    halfInningEnergyRefunds: 0,
    matchWalksMult: 0,
    matchTeamPowerAdd: 0,
    nextBatterPowerBonus: 0,
    nextBatterMultBonus: 1,
    enemyNextDebuff: 0,
    halfInningEnemyCtlAdd: 0,
    halfInningTeamDefAdd: 0,
    enemyRunsSinceRetaliation: 0,
    enemyRetaliationActive: false,
    bossCloserTriggered: false,
    halfInningPowerBonus: 0,
    playerPitcherOutStreak: 0,
    cardsPlayedThisAb: 0,
    enemyActualPitch: rollSmartEnemyPitch(activeEnemyPitcher, [], emptyBases, rand),
    enemyBatterWeakness: enemyBatterWeaknesses[firstEnemyBatterId] ?? 'fastball',
    enemyPitchHistory: [],
    enemyBodyLanguageTell: rollEnemyBodyLanguageTell(
      activeEnemyPitcher,
      enemyTeam.quirkId,
      emptyBases,
      1,
      run.inningLength,
      0,
      0,
      rand,
      matchLineup.find((b) => resolveLineupSlotRole(b) === 'C')?.eye ?? 0
    ),
    enemyPlateAppearances: 0,
    enemyBatterWeaknesses,
    revealedEnemyBatterIds: initialRevealedEnemyBatterIds,
    pitchRevealed: initialIsOff && firstBatter?.passiveId === 'always_reveal_pitch',
    enemyActiveTactic: null,
    abMods: createEmptyAbMods(),
    autoSimMode: 'off',
    autoPauseReason: null,
    lastResultBanner: null,
    logs: initialLogs,
    stats: {
      playerTotals: { hits: 0, hr: 0, bb: 0, k: 0, sfSac: 0, dp: 0 },
      enemyTotals: { hits: 0, hr: 0, bb: 0, k: 0, sfSac: 0, dp: 0 },
      batterStats: run.lineup.map((b, idx) => ({
        batterId: b.id,
        name: b.name,
        position: resolveLineupSlotRole(b),
        order: idx + 1,
        ab: 0,
        h: 0,
        hr: 0,
        rbi: 0,
        bb: 0,
        k: 0,
        sfSac: 0,
      })),
      pitcherStats: playerPitchers.map((p) => ({
        pitcherId: p.id,
        name: p.name,
        role: p.role,
        bf: 0,
        outsRecorded: 0,
        h: 0,
        hr: 0,
        bb: 0,
        k: 0,
        er: 0,
      })),
      tacticsPlayed: 0,
      guessHits: 0,
      guessTotal: 0,
    },
    finished: false,
    playerWon: false,
    matchGoldEarned: 0,
  };

  return baseState;
}

/**
 * 預覽某張戰術卡打出後的暫態 Modifiers（不改變真實狀態，供 Hover 機率條預覽）
 */
export function applyCardEffectsToMods(
  mods: ActiveAtBatModifiers,
  card: TacticCardInstance,
  isPlayerOffense: boolean,
  match: MatchState
): ActiveAtBatModifiers {
  const next = { ...mods, playedCardIds: [...mods.playedCardIds, card.defId] };
  const up = card.upgraded;
  const runners = countRunners(match.bases);

  if (isPlayerOffense) {
    switch (card.defId) {
      case 'T01':
        next.offPowerAdd += up ? 35 : 20;
        next.conBonus += 15;
        break;
      case 'T02':
        next.eyeBonus += 30;
        next.drawOnBB = true;
        if (up) next.energyRefundOnBBOrK = true;
        break;
      case 'T03':
        next.pwrBonus += 35;
        next.offMult *= 1.25;
        next.kWeightAdd += up ? 7 : 15;
        break;
      case 'T04':
        next.forceBuntSuccess = true;
        next.buntBonus += 35;
        next.bunt1BBonus += up ? 50 : 35;
        break;
      case 'T05':
        next.stealBonus += up ? 20 : 0;
        if (runners > 0) next.offMult *= 1.3;
        break;
      case 'T06':
        next.revealPitch = true;
        break;
      case 'T07':
        next.extraBaseOnHit = true;
        next.offPowerAdd += up ? 30 : 15;
        break;
      case 'T08':
        next.noStrikeout = true;
        if (up) next.offMult *= 1.2;
        break;
      case 'T09':
        next.launchAngleCard = true;
        next.offMult *= 1.5;
        break;
      case 'T10':
        next.freePinchHitUnlocked = true;
        next.offMult *= up ? 1.755 : 1.35;
        break;
      case 'T11':
        next.offMult += runners * 0.4;
        break;
      case 'T12':
        next.offPowerAdd += 10;
        break;
      case 'T13':
        if (match.halfInningOnBase > 0) {
          next.offPowerAdd += match.halfInningOnBase * 25;
          next.offMult *= Math.pow(up ? 1.25 : 1.15, match.halfInningOnBase);
        }
        break;
      case 'T14':
        next.retriggerRightModels = true;
        break;
      case 'T15':
        next.forceGuessWin = true;
        if (!up) next.noHR = true;
        break;
      case 'T16': {
        const energySpent = Math.max(1, match.energy);
        next.energyAllInUsed += energySpent;
        next.offMult *= Math.pow(up ? 1.85 : 1.6, energySpent);
        break;
      }
    }
  } else {
    // 守備面效果
    switch (card.defId) {
      case 'T01':
        next.defPowerAdd += up ? 35 : 20;
        next.ctlBonus += 15;
        break;
      case 'T02':
        next.stfBonus += 15;
        next.kWeightAdd += 12;
        if (up) next.energyRefundOnBBOrK = true;
        break;
      case 'T03':
        next.stfBonus += 35;
        next.defMult *= 1.25;
        next.bbWeightAdd += up ? 6 : 12;
        break;
      case 'T04':
        next.dpRateOverride = 0.85;
        break;
      case 'T05':
        next.offPowerAdd -= up ? 40 : 25;
        next.blockEnemySteal = true;
        break;
      case 'T06':
        next.revealPitch = true;
        break;
      case 'T07':
        next.halveEnemy1B2B = true;
        if (up) next.defPowerAdd += 20;
        break;
      case 'T08':
        next.healOnOut = true;
        if (up) next.defMult *= 1.2;
        break;
      case 'T09':
        next.halveEnemyHR2B = true;
        break;
      case 'T10':
        next.defMult *= up ? 1.82 : 1.4;
        break;
      case 'T11':
        next.defMult += runners * 0.4;
        break;
      case 'T12':
        // heal + draw handled in playTacticCard
        break;
      case 'T13':
        if (match.outs > 0) {
          next.defPowerAdd += match.outs * 25;
          next.defMult *= Math.pow(up ? 1.25 : 1.15, match.outs);
        }
        break;
      case 'T14':
        next.doubleDefenseModels = true;
        break;
      case 'T15':
        next.debuffEnemyNextOnOut = true;
        break;
      case 'T16': {
        const energySpent = Math.max(1, match.energy);
        next.energyAllInUsed += energySpent;
        next.defMult *= Math.pow(up ? 1.85 : 1.6, energySpent);
        break;
      }
    }
  }
  return next;
}

/**
 * 核心攻守連乘與即時透明機率條演算（支援 Hover 預覽戰術卡與短打模式）
 */
export function calculateClash(
  run: RunState,
  match: MatchState,
  previewCard: TacticCardInstance | null = null,
  previewApproach?: OffenseApproach | DefenseApproach
): ClashCalculation {
  const isOff = match.isPlayerOffense;
  const mods = previewCard
    ? applyCardEffectsToMods(match.abMods, previewCard, isOff, match)
    : match.abMods;

  const activeLineup = getActiveMatchLineup(run, match);
  const activeBench = getActiveMatchBench(run, match);
  const allTeamBatters = getTeamBattersWithBench(activeLineup, activeBench);

  const rawBatter = isOff
    ? activeLineup[match.playerBatterIndex % activeLineup.length]
    : match.enemyTeam.batters[match.enemyBatterIndex % match.enemyTeam.batters.length];

  const rawPitcher = isOff
    ? match.enemyPitchers[match.activeEnemyPitcherIdx]
    : match.playerPitchers[match.activePlayerPitcherIdx];

  const batter = { ...rawBatter };
  if (isOff && mods.pinchMaxStats) {
    batter.pwr = Math.max(...activeLineup.map((b) => b.pwr));
    batter.con = Math.max(...activeLineup.map((b) => b.con));
  }

  let con = batter.con + (isOff ? mods.conBonus + (batter.nextAbConBonus ?? 0) : 0);
  let eye = batter.eye + (isOff ? mods.eyeBonus : 0);
  let pwr = batter.pwr + (isOff ? mods.pwrBonus : 0);
  const spd = batter.spd;

  const stf = rawPitcher.stf + (!isOff ? mods.stfBonus : 0);
  let ctl = Math.max(
    10,
    rawPitcher.ctl + (isOff ? (match.halfInningEnemyCtlAdd ?? 0) : mods.ctlBonus)
  );

  const runners = countRunners(match.bases);
  const risp = hasRISP(match.bases);
  const loaded = hasBasesLoaded(match.bases);
  const canSacFly = Boolean(match.bases.third) && match.outs < 2;
  const canBunt = isOff && runners > 0 && match.outs < 2;
  const isBuntMode = isOff && previewApproach === 'bunt';

  const triggers: TriggerStep[] = [];

  let offAdd = mods.offPowerAdd;
  let defAdd = mods.defPowerAdd;
  let offMult = mods.offMult;
  let defMult = mods.defMult;

  let sfWeightAdd = 0;
  let buntWeightAdd = mods.buntBonus;
  let bunt1BAdd = mods.bunt1BBonus;
  let kWeightAdd = mods.kWeightAdd;
  let bbWeightAdd = mods.bbWeightAdd;
  let noStrikeout = mods.noStrikeout;
  let zeroWalk = false;
  let halveHR2B = mods.halveEnemyHR2B;
  let threeTrueOutcomes = false;

  // === 1. 球員自身與團隊被動 ===
  if (isOff) {
    offAdd += match.matchTeamPowerAdd + match.halfInningPowerBonus + match.nextBatterPowerBonus;
    offAdd += (batter.matchPowerBonus ?? 0) + (batter.nextAbBonus ?? 0);
    offMult *= match.nextBatterMultBonus;

    // 球團董事會建隊方針被動
    if (run.doctrineId === 'obp_moneyball') {
      eye += 6;
      triggers.push({ sourceId: 'doc_obp', sourceName: '方針：上壘魔球', type: 'add', label: 'EYE +6' });
    } else if (run.doctrineId === 'launch_angle') {
      pwr += 5;
      triggers.push({ sourceId: 'doc_la', sourceName: '方針：飛球仰角', type: 'add', label: 'PWR +5' });
    } else if (run.doctrineId === 'small_market_gm' && batter.pinchHitFirstAb) {
      offAdd += 25;
      triggers.push({ sourceId: 'doc_sm', sourceName: '方針：小市場GM', type: 'add', label: '板凳代打威力 +25' });
    } else if (
      run.doctrineId === 'platoon_analytics' &&
      (batter.bats === 'S' || batter.bats !== rawPitcher.throws)
    ) {
      eye += 8;
      triggers.push({ sourceId: 'doc_pl', sourceName: '方針：左右病精算', type: 'add', label: '對位 EYE +8' });
    }

    if (batter.passiveId === 'revenge_k' && ((batter.nextAbBonus ?? 0) > 0 || (batter.nextAbConBonus ?? 0) > 0)) {
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'add', label: '復仇 CON+12/威力+25' });
    }
    if (batter.passiveId === 'empty_eye' && runners === 0) {
      eye += 15;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'add', label: '選球 +15' });
    }
    if (batter.passiveId === 'runners_power' && runners > 0) {
      offAdd += 20;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'add', label: '+20 威力' });
    }
    if (batter.passiveId === 'two_out_bomb' && match.outs === 2) {
      pwr += 25;
      offMult *= 1.25;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '兩出局 ×1.25' });
    }
    if (batter.passiveId === 'vs_lefty' && rawPitcher.throws === 'L') {
      offMult *= 1.35;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '左投殺手 ×1.35' });
    }
    if (batter.passiveId === 'vs_righty' && rawPitcher.throws === 'R') {
      offMult *= 1.25;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '右投拉打 ×1.25' });
    }
    if (batter.passiveId === 'bargain_lefty_killer' && rawPitcher.throws === 'L') {
      offMult *= 1.6;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '老球皮 ×1.6' });
    }
    if (batter.passiveId === 'always_platoon') {
      offMult *= 1.2;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '左右開弓 ×1.2' });
    }
    if (batter.passiveId === 'balanced_boost' && previewApproach === 'balanced') {
      offMult *= 1.2;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '穩打 ×1.2' });
    }
    if (batter.passiveId === 'sac_fly_specialist') {
      if (risp) {
        offAdd += 15;
        triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'add', label: '得點圈威力 +15' });
      }
      if (canSacFly) {
        sfWeightAdd += 45;
        triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'rule', label: 'SF +45' });
      }
    }
    if (batter.passiveId === 'sac_fly_no_out' && canSacFly) {
      sfWeightAdd += 45;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'rule', label: '免死高飛 SF+45' });
    }
    if (batter.passiveId === 'bunt_hit_boost' && isBuntMode) {
      bunt1BAdd += 18;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'rule', label: '快腿短打 +15%' });
    }
    if (batter.passiveId === 'ninja_bunt' && isBuntMode) {
      bunt1BAdd += 32;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'rule', label: '忍者短打 +30%' });
    }
    if (batter.passiveId === 'bases_loaded_god' && loaded) {
      offMult *= 2.2;
      noStrikeout = true;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '滿壘清道夫 ×2.2' });
    }
    if (batter.passiveId === 'cards_played_mult' && mods.playedCardIds.length > 0) {
      const addM = mods.playedCardIds.length * 0.25;
      offMult += addM;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: `戰術連段 +${addM.toFixed(2)}x` });
    }
    if (
      batter.passiveId === 'utility_slot_adapt' &&
      resolveLineupSlotRole(batter) === 'OF' &&
      runners > 0
    ) {
      offMult *= 1.25;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '外野補位 ×1.25' });
    }
    if (
      batter.passiveId === 'super_utility_swiss' &&
      resolveLineupSlotRole(batter) === 'OF'
    ) {
      offMult *= 1.35;
      triggers.push({ sourceId: batter.id, sourceName: batter.name, type: 'mult', label: '瑞士刀外野 ×1.35' });
    }
    if (batter.passiveId === 'utility_bench_spark' && batter.pinchHitFirstAb) {
      offMult *= 1.35;
      triggers.push({
        sourceId: batter.id,
        sourceName: batter.name,
        type: 'mult',
        label: '板凳奇兵 ×1.35',
      });
    }
    if (batter.passiveId === 'dh_or_pinch_power') {
      const role = resolveLineupSlotRole(batter);
      const isDh = role === 'DH';
      const isPinch = Boolean(batter.pinchHitEntered);
      if (isDh || isPinch) {
        offAdd += 15;
        triggers.push({
          sourceId: batter.id,
          sourceName: batter.name,
          type: 'add',
          label: isPinch && !isDh ? '代打重砲 +15' : 'DH重砲 +15',
        });
      } else {
        offAdd -= 15;
        triggers.push({
          sourceId: batter.id,
          sourceName: batter.name,
          type: 'add',
          label: '非DH守位 -15',
        });
      }
    }

    // 特訓徽章（進攻端）
    if (batter.trainingBadge === 'tactic_commander' && mods.playedCardIds.length > 0) {
      offAdd += 20;
      triggers.push({ sourceId: `${batter.id}_badge`, sourceName: '📣戰術指揮官', type: 'add', label: '出牌威力 +20' });
    }
    if (batter.trainingBadge === 'clutch_master' && (match.inning >= 7 || match.inning >= match.maxInnings)) {
      offMult *= 1.3;
      triggers.push({ sourceId: `${batter.id}_badge`, sourceName: '🔥關鍵先生', type: 'mult', label: '決勝局 ×1.3' });
    }

    // 敵方 Boss 詞條（進攻時）
    if (match.enemyTeam.quirkId === 'boss_lefty_hell' && batter.bats === 'L') {
      offAdd -= 20;
    }
    if (match.enemyTeam.quirkId === 'analytics_rival' && runners > 0) {
      defMult *= 1.25;
    }
  } else {
    // 守備局我方陣容光環（含板凳休息室 team_* 與雙面二刀流徽章） + 投手被動
    offAdd -= match.enemyNextDebuff;
    const defAura = allTeamBatters.filter((b) => b.passiveId === 'team_def_aura').length * 10;
    const twoWayDef = allTeamBatters.filter((b) => b.passiveId === 'two_way_legend').length * 25;
    const twoWayBadgeDef = allTeamBatters.filter((b) => b.trainingBadge === 'two_way_aura').length * 8;
    const utIfDef = activeLineup.reduce((sum, b) => {
      if (resolveLineupSlotRole(b) !== 'IF') return sum;
      if (b.passiveId === 'utility_slot_adapt') return sum + 12;
      if (b.passiveId === 'super_utility_swiss') return sum + 20;
      return sum;
    }, 0);
    const totalDefAura = defAura + twoWayDef + twoWayBadgeDef + utIfDef;
    if (totalDefAura > 0) {
      defAdd += totalDefAura;
      triggers.push({ sourceId: 'team_def', sourceName: '陣容守備光環', type: 'add', label: `壓制 +${totalDefAura}` });
    }
    if ((match.halfInningTeamDefAdd ?? 0) > 0) {
      defAdd += match.halfInningTeamDefAdd ?? 0;
      triggers.push({
        sourceId: 'half_inning_team_def',
        sourceName: '本半局守備氣勢',
        type: 'add',
        label: `壓制 +${match.halfInningTeamDefAdd}`,
      });
    }
    if (match.emergencyCatcher) {
      defAdd -= 10;
      triggers.push({ sourceId: 'emergency_c', sourceName: '緊急捕手代守', type: 'add', label: '壓制 -10' });
    } else {
      const catcher = getActiveMatchLineup(run, match).find((b) => resolveLineupSlotRole(b) === 'C');
      if (catcher && catcher.eye >= 60) {
        const framingSteps = Math.floor((catcher.eye - 55) / 5);
        const framingBonus = framingSteps * 2;
        if (framingBonus > 0) {
          ctl += framingBonus;
          defAdd += framingBonus;
          triggers.push({
            sourceId: `${catcher.id}_framing`,
            sourceName: `🧢 ${catcher.name}`,
            type: 'add',
            label: `偷好球 CTL+${framingBonus}/壓制+${framingBonus}`,
          });
        }
      }
    }
    if (rawPitcher.trainingBadge === 'clutch_master' && (match.inning >= 7 || match.inning >= match.maxInnings)) {
      defMult *= 1.3;
      triggers.push({ sourceId: `${rawPitcher.id}_badge`, sourceName: '🔥關鍵先生', type: 'mult', label: '決勝局 ×1.3' });
    }

    if (rawPitcher.passiveId === 'sp_fastball_king' && previewApproach === 'fastball') {
      defAdd += 20;
      kWeightAdd += 10;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'add', label: '火球 +20 / K+10' });
    }
    if (rawPitcher.passiveId === 'pitcher_vs_left' && batter.bats === 'L') {
      defMult *= 1.35;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: '左殺 ×1.35' });
    }
    if (rawPitcher.passiveId === 'pitcher_vs_right' && batter.bats === 'R') {
      defMult *= 1.45;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: '側投右殺 ×1.45' });
    }
    if (rawPitcher.passiveId === 'rp_runners_boost' && runners > 0 && (rawPitcher.battersFacedThisEntry ?? 0) < 2) {
      defMult *= 1.4;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: '危機拆彈 ×1.4' });
    }
    if (rawPitcher.passiveId === 'cp_final_inning' && match.inning >= match.maxInnings) {
      defMult *= 1.5;
      bbWeightAdd += 6;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: '關門火球 ×1.5' });
    }
    if (
      rawPitcher.passiveId === 'cp_breaking_ace' &&
      match.inning >= match.maxInnings &&
      previewApproach === 'breaking'
    ) {
      defMult *= 1.45;
      kWeightAdd += 15;
      triggers.push({
        sourceId: rawPitcher.id,
        sourceName: rawPitcher.name,
        type: 'mult',
        label: '側投滑球 ×1.45 / wK+15',
      });
    }
    if (
      rawPitcher.passiveId === 'cp_lefty_specialist' &&
      match.inning >= match.maxInnings &&
      batter.bats === 'L'
    ) {
      defMult *= 1.6;
      triggers.push({
        sourceId: rawPitcher.id,
        sourceName: rawPitcher.name,
        type: 'mult',
        label: '左腕關門 ×1.6',
      });
    }
    if (rawPitcher.passiveId === 'knuckleball_shield') {
      halveHR2B = true;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'rule', label: '蝴蝶球長打減半' });
    }
    if (rawPitcher.passiveId === 'risp_reliever' && risp) {
      defMult *= 1.7;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: '拆彈專家 ×1.7' });
    }
    if (rawPitcher.passiveId === 'long_reliever' && (rawPitcher.battersFacedThisEntry ?? 0) === 0) {
      zeroWalk = true;
    }
    if (rawPitcher.passiveId === 'sandman_closer' && match.inning >= match.maxInnings) {
      const m = 1.8 + match.outs * 0.3;
      defMult *= m;
      triggers.push({ sourceId: rawPitcher.id, sourceName: rawPitcher.name, type: 'mult', label: `砂時計 ×${m.toFixed(1)}` });
    }

    // 敵方詞條（守備時）
    if (match.enemyTeam.quirkId === 'analytics_rival' && runners > 0) {
      offMult *= 1.25;
    }
    if (match.enemyRetaliationActive) {
      offMult *= 1.35;
    }
  }

  // === 2. 數據分析模型由左至右依序觸發（Balatro 精髓！） ===
  const activeModels: SabermetricModel[] = [...run.models];
  if (isOff && mods.retriggerRightModels && activeModels.length > 0) {
    const rightCount = Math.min(2, activeModels.length);
    activeModels.push(...activeModels.slice(-rightCount));
  }
  const defModelRepeat = !isOff && mods.doubleDefenseModels ? 2 : 1;

  for (let rep = 0; rep < defModelRepeat; rep++) {
    for (const model of activeModels) {
      switch (model.id) {
        case 'M01':
          if (isOff && match.matchWalksMult > 0) {
            offMult += match.matchWalksMult;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: `+${match.matchWalksMult.toFixed(2)}x` });
          }
          break;
        case 'M02':
          if (isOff) {
            pwr += 25;
            kWeightAdd += 5;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'add', label: 'PWR +25' });
          }
          break;
        case 'M03': {
          const bonus = Math.min(0.8, Math.floor(run.gold / 5) * 0.1);
          if (bonus > 0) {
            if (isOff) offMult += bonus;
            else defMult += bonus;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: `省錢 +${bonus.toFixed(2)}x` });
          }
          break;
        }
        case 'M04': {
          const activePlayerCost = isOff ? batter.cost : rawPitcher.cost;
          if (activePlayerCost <= 4) {
            if (isOff) offMult *= 1.35;
            else defMult *= 1.35;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '低價怪才 ×1.35' });
          }
          break;
        }
        case 'M05':
          if (isOff && (batter.bats === 'S' || batter.bats !== rawPitcher.throws)) {
            offAdd += 35;
            offMult *= 1.2;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '左右病 +35 ×1.2' });
          }
          break;
        case 'M06':
          if (risp) {
            if (isOff) {
              offMult *= 1.75;
              triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '得點圈 ×1.75' });
            } else {
              defMult *= 1.5;
              triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '得點圈壓制 ×1.5' });
            }
          }
          break;
        case 'M07':
          if (isOff) {
            threeTrueOutcomes = true;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'rule', label: '三振或全壘打' });
          }
          break;
        case 'M08':
          if (isOff && match.halfInningConsecutiveOnBase > 0) {
            const add = match.halfInningConsecutiveOnBase * 20;
            offAdd += add;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'add', label: `連上壘 +${add}` });
          }
          break;
        case 'M09':
          if (!isOff && rawPitcher.role !== 'SP' && (rawPitcher.battersFacedThisEntry ?? 0) < 3) {
            defMult *= 1.6;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '牛棚輪盤 ×1.6' });
          }
          break;
        case 'M10':
          if (!isOff && previewApproach === 'fastball') {
            defAdd += 30;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'add', label: '高轉速 +30' });
          }
          break;
        case 'M13': {
          const orderNum = (match.playerBatterIndex % 9) + 1;
          if (isOff && orderNum >= 7) {
            offMult *= 1.5;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '後段逆襲 ×1.5' });
          }
          break;
        }
        case 'M14':
          if (isOff && match.outs > 0) {
            const addM = match.outs * 0.5;
            offMult += addM;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: `背水 +${addM.toFixed(1)}x` });
          }
          break;
        case 'M16':
          if (!isOff && rawPitcher.role === 'SP') {
            const pct = ((rawPitcher.currentStamina ?? rawPitcher.sta) / rawPitcher.sta) * 100;
            if (pct >= 60) {
              defAdd += 35;
              triggers.push({ sourceId: model.id, sourceName: model.name, type: 'add', label: '鐵人先發 +35' });
            }
          }
          break;
        case 'M17': {
          const stacks = model.stacks ?? 0;
          if (stacks > 0) {
            const addM = Math.min(1.05, stacks * 0.15);
            if (isOff) offMult += addM;
            else defMult += addM;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: `WAR 複利 +${addM.toFixed(2)}x` });
          }
          break;
        }
        case 'M18':
          if (match.inning >= match.maxInnings && match.playerScore <= match.enemyScore) {
            if (isOff) offMult *= 2.5;
            else defMult *= 2.5;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'mult', label: '再見劇本 ×2.5' });
          }
          break;
        case 'M19':
          if (isOff && canSacFly) {
            sfWeightAdd += 25;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'rule', label: '高飛理論 SF+25' });
          }
          break;
        case 'M20':
          if (isOff && isBuntMode) {
            bunt1BAdd += 20;
            triggers.push({ sourceId: model.id, sourceName: model.name, type: 'rule', label: '強迫取分 +20' });
          }
          break;
      }
    }
  }

  // === 2.5 敵方球團倍率曲線、敵方數據模型與敵方總教練關鍵戰術 ===
  const enemyBaseMult = match.enemyTeam.baseMult ?? 1.0;
  if (enemyBaseMult !== 1.0) {
    if (isOff) defMult *= enemyBaseMult;
    else offMult *= enemyBaseMult;
  }

  let enemyHrMult = 1;
  const enemyModelIds = match.enemyTeam.enemyModels ?? [];
  for (const emId of enemyModelIds) {
    const em = ENEMY_MODELS[emId];
    if (!em) continue;
    switch (emId) {
      case 'EM_RISP':
        if (risp) {
          if (isOff) defMult *= 1.25;
          else offMult *= 1.25;
          triggers.push({ sourceId: emId, sourceName: `敵・${em.name}`, type: 'mult', label: '×1.25' });
        }
        break;
      case 'EM_SCOUT':
        // 當我方選擇全面應對／穩健配球（或未主動猜球）時敵方情蒐生效
        if (!previewApproach || previewApproach === 'balanced') {
          if (isOff) defMult *= 1.22;
          else offMult *= 1.22;
          triggers.push({ sourceId: emId, sourceName: `敵・${em.name}`, type: 'mult', label: '反制穩打 ×1.22' });
        }
        break;
      case 'EM_MONEY':
        if (isOff) defAdd += 18;
        else offAdd += 18;
        break;
      case 'EM_CLUTCH_BP':
        if (match.inning >= match.maxInnings) {
          if (isOff) defMult *= 1.3;
          else offMult *= 1.3;
          triggers.push({ sourceId: emId, sourceName: `敵・${em.name}`, type: 'mult', label: '決勝局 ×1.3' });
        }
        break;
      case 'EM_HEART': {
        const eOrder = (match.enemyBatterIndex % 9) + 1;
        if (!isOff && eOrder >= 3 && eOrder <= 5) {
          offMult *= 1.35;
          triggers.push({ sourceId: emId, sourceName: `敵・${em.name}`, type: 'mult', label: '中心棒次 ×1.35' });
        }
        break;
      }
      case 'EM_LOCKDOWN':
        if (isOff && mods.playedCardIds.length === 0) {
          defAdd += 20;
          triggers.push({ sourceId: emId, sourceName: `敵・${em.name}`, type: 'add', label: '未出牌壓制 +20' });
        }
        break;
    }
  }

  // 敵方總教練關鍵戰術
  const eTactic = match.enemyActiveTactic;
  if (eTactic) {
    if (!isOff && eTactic.isOffense) {
      offAdd += eTactic.powerAdd;
      offMult *= eTactic.mult;
      if (eTactic.hrWeightMult) enemyHrMult *= eTactic.hrWeightMult;
      triggers.push({
        sourceId: eTactic.id,
        sourceName: `⚠️ 敵戰術：${eTactic.name}`,
        type: 'mult',
        label: `×${eTactic.mult}`,
      });
    } else if (isOff && !eTactic.isOffense) {
      defAdd += eTactic.powerAdd;
      defMult *= eTactic.mult;
      if (eTactic.kWeightAdd) kWeightAdd += eTactic.kWeightAdd;
      triggers.push({
        sourceId: eTactic.id,
        sourceName: `⚠️ 敵戰術：${eTactic.name}`,
        type: 'mult',
        label: `×${eTactic.mult}`,
      });
    }
  }

  // === 3. 基礎戰力與最終威力 ===
  const offBase = Math.round(0.45 * con + 0.3 * pwr + 0.25 * eye);
  const staFactor = getStaminaFactor(rawPitcher);
  const defBase = Math.round((0.55 * stf + 0.45 * ctl) * staFactor);

  // 球路猜拳預覽倍率（統一讀取 PITCH_GUESS_MATRIX）
  let guessMultOff = 1;
  let guessMultDef = 1;
  const hasVideoRoom = run.models.some((m) => m.id === 'M15');
  const isGambler = batter.passiveId === 'gambler_guess';
  const { winMult, loseMult } = getPitchGuessMultipliers(isGambler, hasVideoRoom);

  const hasSecondBaseSignSteal = isOff && Boolean(match.bases.second?.stealSignTrained);
  if (isOff && previewApproach && (previewApproach === 'fastball' || previewApproach === 'breaking')) {
    if (mods.forceGuessWin || match.pitchRevealed || mods.revealPitch || hasSecondBaseSignSteal) {
      const hit = mods.forceGuessWin || previewApproach === match.enemyActualPitch;
      guessMultOff = hit ? winMult : loseMult;
    }
  } else if (!isOff && previewApproach && (previewApproach === 'fastball' || previewApproach === 'breaking')) {
    const weaknessKnown =
      match.pitchRevealed || mods.revealPitch || isEnemyBatterWeaknessKnown(match, batter.id);
    if (weaknessKnown) {
      const actualWeakness = getEnemyBatterWeakness(match, batter.id);
      const hit = previewApproach === actualWeakness;
      const catcher = !match.emergencyCatcher
        ? getActiveMatchLineup(run, match).find((b) => resolveLineupSlotRole(b) === 'C')
        : undefined;
      const defHitMult = catcher && catcher.eye >= 75 ? 1.6 : 1.45;
      guessMultDef = hit ? defHitMult : 0.8;
      if (previewApproach === 'breaking' && hit) kWeightAdd += 12;
    }
  }

  // 單半局失分止血警戒（單局得超過 2 分即啟動漸進式止血防線與出局率加成懲罰）
  const halfInningRuns = isOff
    ? (match.inningScoresPlayer[match.inning - 1] ?? 0)
    : (match.inningScoresEnemy[match.inning - 1] ?? 0);
  const currentTeamScore = isOff ? match.playerScore : match.enemyScore;
  if (halfInningRuns >= 3) {
    defAdd += (halfInningRuns - 2) * 10;
  }

  const offFinal = Math.max(10, Math.round((offBase + offAdd) * Math.max(0.3, offMult) * guessMultOff));
  const defFinal = Math.max(10, Math.round((defBase + defAdd) * Math.max(0.3, defMult) * guessMultDef));
  const delta = offFinal - defFinal;

  // 平滑軟上限壓縮曲線（tanh 遞減收益）：高連乘依然強勢，但不會使出局率崩潰歸零造成單局灌百倍分數
  const effDelta = 52 * Math.tanh(delta / 85);

  // === 4. 機率條權重轉換（對齊真實棒球 .325 OBP / 67.5% 出局基準線） ===
  const weights: OutcomeProbabilities = {
    K: 0,
    OUT: 0,
    SF: 0,
    SAC: 0,
    BB: 0,
    '1B': 0,
    '2B': 0,
    '3B': 0,
    HR: 0,
  };

  if (isBuntMode) {
    // 戰術短打模式
    weights.SAC = canBunt ? Math.max(10, 48 + 0.25 * con + 0.12 * effDelta + buntWeightAdd) : 0;
    weights['1B'] = Math.max(4, 8 + 0.25 * (spd - 40) + 0.1 * con + 0.08 * effDelta + bunt1BAdd);
    weights.OUT = mods.forceBuntSuccess ? 0 : Math.max(6, 30 - 0.18 * con - 0.12 * effDelta);
    weights.BB = Math.max(2, 6 + 0.14 * (eye - ctl) + bbWeightAdd);
    weights.K = mods.forceBuntSuccess || noStrikeout ? 0 : Math.max(3, 11 + 0.15 * (stf - con) + kWeightAdd);
  } else {
    // 一般揮擊模式
    let wK = Math.max(8, 22 - 0.18 * effDelta + 0.16 * (stf - con) + kWeightAdd);
    let wSF = canSacFly
      ? Math.max(0, 10 + 0.06 * effDelta + 0.09 * (con + 0.5 * pwr - 75) + sfWeightAdd)
      : 0;
    let wOUT = Math.max(18, 46 - 0.3 * effDelta - wSF * 0.65);
    let wBB = zeroWalk ? 0 : Math.max(2, 8.5 + 0.06 * effDelta + 0.18 * (eye - ctl) + bbWeightAdd);
    let w1B = Math.max(3, 12 + 0.16 * effDelta + 0.08 * (con - 50));
    let w2B = Math.max(1, 5 + 0.11 * effDelta + 0.07 * (pwr - 50));
    let w3B = Math.max(0, 1 + 0.02 * effDelta + 0.03 * (spd - 50));
    let wHR = Math.max(0.5, 3.5 + 0.14 * effDelta + 0.1 * (pwr - 50));

    // 特殊規則改寫
    if (isOff && match.enemyTeam.quirkId === 'iron_defense') {
      w1B *= 0.75;
      wOUT += 7;
    }
    if (!isOff && match.enemyTeam.quirkId === 'slugger_guild') {
      const enemyOrder = (match.enemyBatterIndex % 9) + 1;
      if (enemyOrder >= 3 && enemyOrder <= 5) wHR *= 1.85;
    }
    if (!isOff && enemyHrMult > 1) {
      wHR *= enemyHrMult;
    }
    if (noStrikeout) {
      wBB += wK * 0.45;
      w1B += wK * 0.55;
      wK = 0;
    }
    if (isOff && mods.launchAngleCard) {
      w2B += w1B * 0.55;
      wHR += w1B * 0.45;
      w1B = 0;
    }
    if (isOff && mods.noHR) {
      w2B += wHR;
      wHR = 0;
    }
    if (!isOff && mods.halveEnemy1B2B) {
      wOUT += (w1B + w2B) * 0.5;
      w1B *= 0.5;
      w2B *= 0.5;
    }
    if (!isOff && halveHR2B) {
      wOUT += (wHR + w2B) * 0.5;
      wHR *= 0.5;
      w2B *= 0.5;
    }
    // 外野防線長打抑制（先發 3 名 OF 平均速度）
    if (!isOff) {
      const { avgOfSpd, ofXbhMult } = getFieldZoneSpeedAuras(activeLineup);
      if (ofXbhMult < 0.995) {
        const reduced2B = w2B * (1 - ofXbhMult);
        const reduced3B = w3B * (1 - ofXbhMult);
        w2B *= ofXbhMult;
        w3B *= ofXbhMult;
        wOUT += reduced2B + reduced3B;
        triggers.push({
          sourceId: 'of_speed_aura',
          sourceName: `外野防線 (均速 ${Math.round(avgOfSpd)})`,
          type: 'rule',
          label: `敵長打 ×${ofXbhMult.toFixed(2)}`,
        });
      }
    }
    if (threeTrueOutcomes) {
      wK += wOUT * 0.58;
      wHR += wOUT * 0.42;
      wOUT = 0;
    }

    // 出局率軟保底護欄（單局得超過 2 分後啟動漸進式出局率加成懲罰，並兼顧全場上限）
    const outSum = wK + wOUT;
    const hitSum = wBB + w1B + w2B + w3B + wHR + wSF;
    const inningOutFloor =
      halfInningRuns >= 5
        ? Math.min(0.72, 0.55 + (halfInningRuns - 4) * 0.06)
        : halfInningRuns === 4
        ? 0.55
        : halfInningRuns === 3
        ? 0.48
        : 0.4;
    const scoreOutFloor =
      currentTeamScore >= 16 ? 0.76 : currentTeamScore >= 12 ? 0.64 : 0.4;
    const minOutRatio = Math.max(inningOutFloor, scoreOutFloor);
    if (!noStrikeout && outSum / Math.max(1, outSum + hitSum) < minOutRatio) {
      const targetOutSum = (minOutRatio / (1 - minOutRatio)) * hitSum;
      const scale = targetOutSum / Math.max(1, outSum);
      wK *= scale;
      wOUT *= scale;
    }

    weights.K = wK;
    weights.OUT = wOUT;
    weights.SF = wSF;
    weights.BB = wBB;
    weights['1B'] = w1B;
    weights['2B'] = w2B;
    weights['3B'] = w3B;
    weights.HR = wHR;
  }

  // 正規化為 100%
  const total = Object.values(weights).reduce((acc, v) => acc + Math.max(0, v), 0) || 1;
  const probs: OutcomeProbabilities = {
    K: (Math.max(0, weights.K) / total) * 100,
    OUT: (Math.max(0, weights.OUT) / total) * 100,
    SF: (Math.max(0, weights.SF) / total) * 100,
    SAC: (Math.max(0, weights.SAC) / total) * 100,
    BB: (Math.max(0, weights.BB) / total) * 100,
    '1B': (Math.max(0, weights['1B']) / total) * 100,
    '2B': (Math.max(0, weights['2B']) / total) * 100,
    '3B': (Math.max(0, weights['3B']) / total) * 100,
    HR: (Math.max(0, weights.HR) / total) * 100,
  };

  const offStatItems: string[] = [];
  if (con !== batter.con) offStatItems.push(`CON ${batter.con}→${con} (${con > batter.con ? '+' : ''}${con - batter.con})`);
  if (pwr !== batter.pwr) offStatItems.push(`PWR ${batter.pwr}→${pwr} (${pwr > batter.pwr ? '+' : ''}${pwr - batter.pwr})`);
  if (eye !== batter.eye) offStatItems.push(`EYE ${batter.eye}→${eye} (${eye > batter.eye ? '+' : ''}${eye - batter.eye})`);

  const defStatItems: string[] = [];
  if (stf !== rawPitcher.stf) defStatItems.push(`STF ${rawPitcher.stf}→${stf} (${stf > rawPitcher.stf ? '+' : ''}${stf - rawPitcher.stf})`);
  if (ctl !== rawPitcher.ctl) defStatItems.push(`CTL ${rawPitcher.ctl}→${ctl} (${ctl > rawPitcher.ctl ? '+' : ''}${ctl - rawPitcher.ctl})`);
  const staPct = Math.round(((rawPitcher.currentStamina ?? rawPitcher.sta) / Math.max(1, rawPitcher.sta)) * 100);
  defStatItems.push(`體力 ${staPct}% → 係數 ×${staFactor.toFixed(2)}`);

  const offAddItems: string[] = [];
  const offMultItems: string[] = [];
  const defAddItems: string[] = [];
  const defMultItems: string[] = [];

  if (mods.offPowerAdd !== 0) offAddItems.push(`戰術牌 ${mods.offPowerAdd > 0 ? '+' : ''}${mods.offPowerAdd}`);
  if (mods.offMult !== 1) offMultItems.push(`戰術牌 ×${mods.offMult.toFixed(2)}`);
  if (mods.defPowerAdd !== 0) defAddItems.push(`戰術牌 ${mods.defPowerAdd > 0 ? '+' : ''}${mods.defPowerAdd}`);
  if (mods.defMult !== 1) defMultItems.push(`戰術牌 ×${mods.defMult.toFixed(2)}`);

  if (isOff) {
    if (match.matchTeamPowerAdd !== 0) offAddItems.push(`全場團隊威力 +${match.matchTeamPowerAdd}`);
    if (match.halfInningPowerBonus !== 0) offAddItems.push(`本半局威力 +${match.halfInningPowerBonus}`);
    if (match.nextBatterPowerBonus !== 0) offAddItems.push(`前棒次傳承 +${match.nextBatterPowerBonus}`);
    if ((batter.matchPowerBonus ?? 0) !== 0) offAddItems.push(`本場累積威力 +${batter.matchPowerBonus}`);
    if ((batter.nextAbBonus ?? 0) !== 0 && batter.passiveId !== 'revenge_k') offAddItems.push(`前打席加成 +${batter.nextAbBonus}`);
    if (match.nextBatterMultBonus !== 1) offMultItems.push(`前棒次倍率 ×${match.nextBatterMultBonus.toFixed(2)}`);
    if (match.enemyTeam.quirkId === 'boss_lefty_hell' && batter.bats === 'L') offAddItems.push('敵詞條：左打煉獄 -20');
    if (match.enemyTeam.quirkId === 'analytics_rival' && runners > 0) defMultItems.push('敵詞條：數據強權 ×1.25');
  } else {
    if (match.enemyNextDebuff !== 0) offAddItems.push(`我方干擾削弱 -${match.enemyNextDebuff}`);
    if (match.enemyTeam.quirkId === 'analytics_rival' && runners > 0) offMultItems.push('敵詞條：數據強權 ×1.25');
    if (match.enemyRetaliationActive) offMultItems.push('敵方反撲氣勢 ×1.35');
  }

  if (enemyModelIds.includes('EM_MONEY')) {
    if (isOff) defAddItems.push('敵・金元魔球 +18');
    else offAddItems.push('敵・金元魔球 +18');
  }
  if (eTactic && eTactic.powerAdd !== 0) {
    if (!isOff && eTactic.isOffense) offAddItems.push(`敵戰術：${eTactic.name} +${eTactic.powerAdd}`);
    else if (isOff && !eTactic.isOffense) defAddItems.push(`敵戰術：${eTactic.name} +${eTactic.powerAdd}`);
  }
  if (halfInningRuns >= 3) {
    defAddItems.push(`單半局失血止血防線 +${(halfInningRuns - 2) * 10}`);
  }

  for (const t of triggers) {
    if (t.type === 'rule') continue;
    if (t.sourceId === 'M02' || (batter.passiveId === 'empty_eye' && t.sourceId === batter.id)) continue;
    const isEnemySource = t.sourceId.startsWith('EM') || t.sourceName.startsWith('⚠️ 敵戰術');
    const targetSide: 'off' | 'def' = isOff ? (isEnemySource ? 'def' : 'off') : (isEnemySource ? 'off' : 'def');

    if (t.sourceId === 'M05') {
      offAddItems.push(`${t.sourceName} +35`);
      offMultItems.push(`${t.sourceName} ×1.20`);
      continue;
    }
    const text = `${t.sourceName} (${t.label})`;
    if (t.type === 'add') {
      if (targetSide === 'off') offAddItems.push(text);
      else defAddItems.push(text);
    } else {
      if (targetSide === 'off') offMultItems.push(text);
      else defMultItems.push(text);
    }
  }

  const offBreakdown = {
    baseFormula: `0.45×CON(${con}) + 0.30×PWR(${pwr}) + 0.25×EYE(${eye}) = ${offBase}`,
    baseValue: offBase,
    addTotal: offAdd,
    multTotal: Number(Math.max(0.3, offMult).toFixed(2)),
    guessMult: Number(guessMultOff.toFixed(2)),
    finalValue: offFinal,
    statItems: offStatItems,
    addItems: offAddItems,
    multItems: offMultItems,
  };

  const defBreakdown = {
    baseFormula: `(0.55×STF(${stf}) + 0.45×CTL(${ctl})) × ${staFactor.toFixed(2)} = ${defBase}`,
    baseValue: defBase,
    addTotal: defAdd,
    multTotal: Number(Math.max(0.3, defMult).toFixed(2)),
    guessMult: Number(guessMultDef.toFixed(2)),
    finalValue: defFinal,
    statItems: defStatItems,
    addItems: defAddItems,
    multItems: defMultItems,
  };

  return {
    offBase,
    defBase,
    offAdd,
    defAdd,
    offMult: Number(offMult.toFixed(2)),
    defMult: Number(defMult.toFixed(2)),
    offFinal,
    defFinal,
    delta,
    probs,
    triggers,
    isBuntMode,
    canSacFly,
    canBunt,
    offBreakdown,
    defBreakdown,
  };
}

/**
 * 嘗試盜壘（進攻端）
 */
function attemptSteal(
  bases: BaseRunners,
  bonusPct = 0,
  rand: () => number = Math.random
): { bases: BaseRunners; success: boolean; logText: string } {
  const b = { ...bases };
  if (b.second && !b.third) {
    const rate = Math.min(95, 45 + (b.second.spd - 50) * 0.7 + bonusPct);
    const ok = rand() * 100 < rate;
    if (ok) {
      b.third = b.second;
      b.second = null;
      return { bases: b, success: true, logText: `⚡ ${b.third.name} 成功盜上三壘！` };
    }
    const name = b.second.name;
    b.second = null;
    return { bases: b, success: false, logText: `❌ ${name} 盜三壘遭阻殺出局！` };
  }
  if (b.first && !b.second) {
    const rate = Math.min(95, 55 + (b.first.spd - 50) * 0.75 + bonusPct);
    const ok = rand() * 100 < rate;
    if (ok) {
      b.second = b.first;
      b.first = null;
      return { bases: b, success: true, logText: `⚡ ${b.second.name} 閃電盜上二壘！` };
    }
    const name = b.first.name;
    b.first = null;
    return { bases: b, success: false, logText: `❌ ${name} 盜二壘失敗遭觸殺！` };
  }
  return { bases: b, success: false, logText: '無可盜壘跑者' };
}

/**
 * 打出一張雙面戰術卡
 */
export function playTacticCard(run: RunState, cardUid: string): RunState {
  const match = run.match;
  if (!match || match.finished) return run;

  const rng = createSeededRng(run.seed, run.rngStep);
  const cardIdx = match.hand.findIndex((c) => c.uid === cardUid);
  if (cardIdx === -1) return run;
  const card = match.hand[cardIdx];
  const cost = getCardCost(card);

  if (card.defId !== 'T16' && match.energy < cost) return run;
  if (card.defId === 'T16' && match.energy < Math.min(cost, 1)) return run;

  const def = TACTIC_MAP[card.defId];
  const isOff = match.isPlayerOffense;

  const newHand = [...match.hand];
  newHand.splice(cardIdx, 1);
  let newDiscard = [...match.discardPile, card];
  let newDraw = [...match.drawPile];
  let newEnergy = card.defId === 'T16' ? 0 : match.energy - cost;
  let newBases = { ...match.bases };
  let newOuts = match.outs;
  const newLogs: PlayLogEntry[] = [...match.logs];
  let newPitchRevealed = match.pitchRevealed;
  let newHalfPower = match.halfInningPowerBonus;
  const newPitchers = match.playerPitchers.map((p) => ({ ...p }));
  let newHalfRefunds = match.halfInningEnergyRefunds;

  // M18 Walk-off Script 能量返還（每局限 2 次）
  const hasM18 = run.models.some((m) => m.id === 'M18');
  if (hasM18 && match.inning >= match.maxInnings && match.playerScore <= match.enemyScore && newHalfRefunds < 2) {
    newEnergy += 1;
    newHalfRefunds += 1;
  }

  const nextMods = applyCardEffectsToMods(match.abMods, card, isOff, match);

  // 即時效果處理
  if (isOff) {
    if (card.defId === 'T04') {
      newEnergy += 1;
    }
    if (card.defId === 'T05' && countRunners(newBases) > 0) {
      const doctrineStealBonus = run.doctrineId === 'small_ball' ? 15 : 0;
      const res = attemptSteal(newBases, (card.upgraded ? 20 : 0) + doctrineStealBonus, rng.next);
      newBases = res.bases;
      if (!res.success && res.logText.includes('失敗')) {
        newOuts += 1;
      }
      newLogs.unshift({
        id: `log_${Date.now()}_${Math.random()}`,
        inningText: `${match.inning}${getHalfInningLabel(match.playerIsHome, isOff)}`,
        text: res.logText,
        isHighlight: res.success,
      });
    }
    if (card.defId === 'T06') {
      newPitchRevealed = true;
      const d = drawCards(newDraw, newDiscard, card.upgraded ? 2 : 1, rng.next);
      newHand.push(...d.drawn);
      newDraw = d.drawPile;
      newDiscard = d.discardPile;
    }
    if (card.defId === 'T12') {
      const count = newHand.length;
      newDiscard = [...newDiscard, ...newHand];
      newHand.length = 0;
      const d = drawCards(newDraw, newDiscard, Math.max(2, count), rng.next);
      newHand.push(...d.drawn);
      newDraw = d.drawPile;
      newDiscard = d.discardPile;
      newHalfPower += 10;
      if (card.upgraded) newEnergy += 1;
    }
  } else {
    // 守備面即時效果
    const p = newPitchers[match.activePlayerPitcherIdx];
    if (card.defId === 'T06') {
      newPitchRevealed = true;
      const d = drawCards(newDraw, newDiscard, card.upgraded ? 2 : 1, rng.next);
      newHand.push(...d.drawn);
      newDraw = d.drawPile;
      newDiscard = d.discardPile;
    }
    if (card.defId === 'T10' && p) {
      p.currentStamina = Math.min(p.sta, (p.currentStamina ?? p.sta) + Math.round(p.sta * 0.1));
    }
    if (card.defId === 'T12' && p) {
      p.currentStamina = Math.min(p.sta, (p.currentStamina ?? p.sta) + Math.round(p.sta * 0.25));
      const d = drawCards(newDraw, newDiscard, 2, rng.next);
      newHand.push(...d.drawn);
      newDraw = d.drawPile;
      newDiscard = d.discardPile;
      if (card.upgraded) newEnergy += 1;
    }
  }

  const nextRevealedEnemyBatterIds = [...(match.revealedEnemyBatterIds ?? [])];
  if (!isOff && card.defId === 'T06') {
    const curEnemyBatter =
      match.enemyTeam.batters[match.enemyBatterIndex % match.enemyTeam.batters.length];
    if (curEnemyBatter && !nextRevealedEnemyBatterIds.includes(curEnemyBatter.id)) {
      nextRevealedEnemyBatterIds.push(curEnemyBatter.id);
    }
  }

  newLogs.unshift({
    id: `log_${Date.now()}_${Math.random()}`,
    inningText: `${match.inning}${getHalfInningLabel(match.playerIsHome, isOff)}`,
    text: `打出戰術卡【${isOff ? def.offName : def.defName}${card.upgraded ? '+' : ''}】`,
  });

  return {
    ...run,
    rngStep: rng.getStep(),
    match: {
      ...match,
      hand: newHand,
      drawPile: newDraw,
      discardPile: newDiscard,
      energy: newEnergy,
      bases: newBases,
      outs: newOuts,
      abMods: nextMods,
      pitchRevealed: newPitchRevealed,
      revealedEnemyBatterIds: nextRevealedEnemyBatterIds,
      halfInningPowerBonus: newHalfPower,
      playerPitchers: newPitchers,
      halfInningEnergyRefunds: newHalfRefunds,
      cardsPlayedThisAb: match.cardsPlayedThisAb + 1,
      stats: {
        ...match.stats,
        tacticsPlayed: (match.stats?.tacticsPlayed ?? 0) + 1,
      },
      logs: newLogs.slice(0, 80),
    },
  };
}

/**
 * 守備局牛棚換投（4 人投手陣容，單場上限 3 次）
 */
export function switchPlayerPitcher(run: RunState, pitcherIdx: number): RunState {
  const match = run.match;
  if (!match || match.isPlayerOffense || match.finished) return run;
  if ((match.pitcherSwitchesUsed ?? 0) >= 3) return run;
  if (pitcherIdx === match.activePlayerPitcherIdx) return run;
  const target = match.playerPitchers[pitcherIdx];
  if (!target || target.usedInMatch) return run;

  const newPitchers = match.playerPitchers.map((p, idx) =>
    idx === pitcherIdx ? { ...p, usedInMatch: true, battersFacedThisEntry: 0 } : p
  );

  let newEnergy = match.energy;
  let newHand = [...match.hand];
  let newDraw = [...match.drawPile];
  let newDiscard = [...match.discardPile];

  const hasM09 = run.models.some((m) => m.id === 'M09');
  if (hasM09) newEnergy += 1;

  if (target.passiveId === 'risp_reliever' && hasRISP(match.bases)) {
    const d = drawCards(newDraw, newDiscard, 1);
    newHand.push(...d.drawn);
    newDraw = d.drawPile;
    newDiscard = d.discardPile;
  }

  const newLogs: PlayLogEntry[] = [
    {
      id: `log_${Date.now()}`,
      inningText: `${match.inning}${getHalfInningLabel(match.playerIsHome, false)}`,
      text: `🔄 牛棚調度！換上【${target.name}】登板救援${hasM09 ? '（牛棚輪盤：+1 能量）' : ''}`,
      isHighlight: true,
    },
    ...match.logs,
  ].slice(0, 80);

  return {
    ...run,
    match: {
      ...match,
      playerPitchers: newPitchers,
      activePlayerPitcherIdx: pitcherIdx,
      pitcherSwitchesUsed: (match.pitcherSwitchesUsed ?? 0) + 1,
      energy: newEnergy,
      hand: newHand,
      drawPile: newDraw,
      discardPile: newDiscard,
      logs: newLogs,
    },
  };
}

export interface PinchHitAvailability {
  allowed: boolean;
  plan: SlotAssignmentPlan | null;
  isEmergencyCatcher: boolean;
  reason?: string;
}

/**
 * 檢查當前打席是否可執行板凳代打：
 * - 優先使用 positions.ts 合法補位方案
 * - 若無合法解：僅在被換下者原為捕手 C 時允許「緊急捕手防呆（守備壓制 -10）」，其餘守位一律禁止跨區硬站
 */
export function getPinchHitAvailability(run: RunState): PinchHitAvailability {
  const match = run.match;
  if (!match || !match.isPlayerOffense || match.finished) {
    return { allowed: false, plan: null, isEmergencyCatcher: false };
  }
  const activeLineup = getActiveMatchLineup(run, match);
  const activeBench = getActiveMatchBench(run, match);
  if (!activeBench || activeLineup.length === 0) {
    return { allowed: false, plan: null, isEmergencyCatcher: false };
  }
  const freeUnlocked = Boolean(match.abMods.freePinchHitUnlocked);
  const canUseDoctrineFreePinchHit =
    run.doctrineId === 'platoon_analytics' && !match.doctrineExtraPinchHitUsed;
  if (match.pinchHitUsed && !freeUnlocked && !canUseDoctrineFreePinchHit) {
    return { allowed: false, plan: null, isEmergencyCatcher: false, reason: '本場已用' };
  }

  const curIdx = match.playerBatterIndex % activeLineup.length;
  const oldRole = resolveLineupSlotRole(activeLineup[curIdx]);
  const plan = planBatterReplacement(activeLineup, curIdx, activeBench);
  if (plan) {
    return { allowed: true, plan, isEmergencyCatcher: false };
  }
  if (oldRole === 'C') {
    return {
      allowed: true,
      plan: null,
      isEmergencyCatcher: true,
      reason: '緊急捕手 -10',
    };
  }
  return {
    allowed: false,
    plan: null,
    isEmergencyCatcher: false,
    reason: `${activeBench.position} 無法補位 ${oldRole}`,
  };
}

/**
 * 進攻局關鍵代打（Pinch Hit）：
 * - 每場限 1 次（打出 T10 可不消耗次數或臨時解鎖 1 次）
 * - 將板凳打者與當前打席先發互換，單場持續有效，賽後自動還原
 * - 若原打者為 C 且代打者非 C，自動以 positions.ts 最小變動補位；全隊無合法 C 時啟用緊急捕手（守備壓制 -10）
 * - 若原打者為非 C 守位且無法合法補位，禁止代打（避免純 IF 硬站 OF 等非法站位）
 */
export function triggerPinchHit(run: RunState): RunState {
  const match = run.match;
  if (!match) return run;

  const avail = getPinchHitAvailability(run);
  if (!avail.allowed) return run;

  const activeLineup = getActiveMatchLineup(run, match);
  const activeBench = getActiveMatchBench(run, match);
  if (!activeBench) return run;

  const freeUnlocked = Boolean(match.abMods.freePinchHitUnlocked);
  const canUseDoctrineFreePinchHit =
    run.doctrineId === 'platoon_analytics' && !match.doctrineExtraPinchHitUsed;
  const rng = createSeededRng(run.seed, run.rngStep);
  const curIdx = match.playerBatterIndex % activeLineup.length;
  const oldBatter = activeLineup[curIdx];
  const oldRole = resolveLineupSlotRole(oldBatter);

  let nextLineup: Batter[];
  let emergencyCatcher = match.emergencyCatcher;
  let shiftNote = '';

  const plan = avail.plan;
  if (plan) {
    nextLineup = activeLineup.map((b, idx) =>
      idx === curIdx
        ? { ...activeBench, slotRole: plan.roles[idx], pinchHitEntered: true, pinchHitFirstAb: true }
        : { ...b, slotRole: plan.roles[idx] }
    );
    emergencyCatcher = false;
    if (plan.changes.length > 0) {
      shiftNote = `（守位調度：${plan.changes
        .map((c) => `${c.batterName} ${c.fromRole}→${c.toRole}`)
        .join('、')}）`;
    }
  } else {
    // 僅允許 oldRole === 'C' 走緊急捕手防呆
    nextLineup = activeLineup.map((b, idx) =>
      idx === curIdx
        ? { ...activeBench, slotRole: oldRole, pinchHitEntered: true, pinchHitFirstAb: true }
        : { ...b }
    );
    emergencyCatcher = true;
    shiftNote = '（⚠️ 啟動緊急捕手防呆：本場守備基礎壓制 -10）';
  }

  const nextBench: Batter = {
    ...oldBatter,
    slotRole: undefined,
    pinchHitEntered: undefined,
    pinchHitFirstAb: undefined,
  };
  const incoming = nextLineup[curIdx];

  let newEnergy = match.energy;
  let newHand = [...match.hand];
  let newDraw = [...match.drawPile];
  let newDiscard = [...match.discardPile];
  let newPitchRevealed =
    match.pitchRevealed ||
    incoming.passiveId === 'always_reveal_pitch' ||
    Boolean(match.bases.second?.stealSignTrained);

  // 新上場代打者的立即進場被動／徽章
  if (incoming.trainingBadge === 'tactic_commander') {
    const d = drawCards(newDraw, newDiscard, 1, rng.next);
    newHand.push(...d.drawn);
    newDraw = d.drawPile;
    newDiscard = d.discardPile;
  }
  if (incoming.passiveId === 'super_utility_swiss' && resolveLineupSlotRole(incoming) === 'DH') {
    newEnergy += 1;
    const d = drawCards(newDraw, newDiscard, 1, rng.next);
    newHand.push(...d.drawn);
    newDraw = d.drawPile;
    newDiscard = d.discardPile;
  }

  // 確保 Box Score 有代打者的統計列
  const nextBatterStats = [...(match.stats?.batterStats ?? [])];
  if (!nextBatterStats.some((s) => s.batterId === incoming.id)) {
    nextBatterStats.push({
      batterId: incoming.id,
      name: incoming.name,
      position: resolveLineupSlotRole(incoming),
      order: curIdx + 1,
      ab: 0,
      h: 0,
      hr: 0,
      rbi: 0,
      bb: 0,
      k: 0,
      sfSac: 0,
    });
  }

  const newLogs: PlayLogEntry[] = [
    {
      id: `log_ph_${Date.now()}_${rng.next()}`,
      inningText: `${match.inning}${getHalfInningLabel(match.playerIsHome, true)}`,
      text: `⚾ 關鍵代打！【${incoming.name}】接替第 ${curIdx + 1} 棒【${oldBatter.name}】上場打擊${
        freeUnlocked ? '（T10 免費解鎖）' : ''
      }${shiftNote}`,
      isHighlight: true,
    },
    ...match.logs,
  ].slice(0, 80);

  return {
    ...run,
    rngStep: rng.getStep(),
    match: {
      ...match,
      matchLineup: nextLineup,
      matchBench: nextBench,
      pinchHitUsed: freeUnlocked || canUseDoctrineFreePinchHit ? match.pinchHitUsed : true,
      doctrineExtraPinchHitUsed: canUseDoctrineFreePinchHit
        ? true
        : match.doctrineExtraPinchHitUsed,
      emergencyCatcher,
      energy: newEnergy,
      hand: newHand,
      drawPile: newDraw,
      discardPile: newDiscard,
      pitchRevealed: newPitchRevealed,
      abMods: {
        ...match.abMods,
        freePinchHitUnlocked: false,
      },
      stats: {
        ...match.stats,
        batterStats: nextBatterStats,
      },
      logs: newLogs,
    },
  };
}

function rollOutcomeFromProbs(probs: OutcomeProbabilities, rand: () => number = Math.random): AtBatOutcome {
  const order: (keyof OutcomeProbabilities)[] = ['K', 'OUT', 'SF', 'SAC', 'BB', '1B', '2B', '3B', 'HR'];
  const r = rand() * 100;
  let acc = 0;
  for (const key of order) {
    acc += probs[key];
    if (r <= acc) return key;
  }
  return 'OUT';
}

/**
 * 推進壘包與計算得分
 */
function advanceBases(
  bases: BaseRunners,
  batter: Batter,
  outcome: AtBatOutcome,
  outs: number,
  extraBaseOnHit: boolean,
  ninjaSqueeze = false,
  rand: () => number = Math.random
): { newBases: BaseRunners; runsScored: number; outsAdded: number } {
  const b: BaseRunners = { ...bases };
  let runs = 0;
  let outsAdded = 0;

  switch (outcome) {
    case 'K':
      outsAdded = 1;
      break;
    case 'OUT':
      outsAdded = 1;
      break;
    case 'DP':
      outsAdded = 2;
      b.first = null;
      break;
    case 'SF':
      outsAdded = 1;
      if (b.third) {
        runs += 1;
        b.third = null;
      }
      if (b.second && b.second.spd >= 75) {
        b.third = b.second;
        b.second = null;
      }
      break;
    case 'SAC':
      outsAdded = 1;
      if (b.third) {
        runs += 1;
        b.third = null;
      }
      if (b.second) {
        if (ninjaSqueeze && runs > 0) {
          runs += 1;
          b.second = null;
        } else {
          b.third = b.second;
          b.second = null;
        }
      }
      if (b.first) {
        b.second = b.first;
        b.first = null;
      }
      break;
    case 'BB':
      if (b.first && b.second && b.third) {
        runs += 1;
        b.third = b.second;
        b.second = b.first;
        b.first = batter;
      } else if (b.first && b.second) {
        b.third = b.second;
        b.second = b.first;
        b.first = batter;
      } else if (b.first) {
        b.second = b.first;
        b.first = batter;
      } else {
        b.first = batter;
      }
      break;
    case '1B': {
      const bonus = extraBaseOnHit ? 1 : 0;
      if (b.third) {
        runs += 1;
        b.third = null;
      }
      if (b.second) {
        runs += 1;
        b.second = null;
      }
      if (b.first) {
        if (bonus > 0) {
          runs += 1;
          b.first = null;
        } else if (b.first.spd >= 75 && rand() < 0.5) {
          b.third = b.first;
          b.first = null;
        } else {
          b.second = b.first;
          b.first = null;
        }
      }
      b.first = batter;
      break;
    }
    case '2B': {
      if (b.third) {
        runs += 1;
        b.third = null;
      }
      if (b.second) {
        runs += 1;
        b.second = null;
      }
      if (b.first) {
        if (extraBaseOnHit || b.first.spd >= 80) {
          runs += 1;
        } else {
          b.third = b.first;
        }
        b.first = null;
      }
      b.second = batter;
      break;
    }
    case '3B':
      runs += countRunners(b);
      b.first = null;
      b.second = null;
      b.third = batter;
      break;
    case 'HR':
      runs += countRunners(b) + 1;
      b.first = null;
      b.second = null;
      b.third = null;
      break;
  }

  // 若 3 出局則不計算該次出局得分（除高飛犧牲打前已滿足 <2 出局）
  if (outs + outsAdded >= 3 && outcome === 'DP') {
    runs = 0;
  }

  return { newBases: b, runsScored: runs, outsAdded };
}

/**
 * 檢查 Auto-Sim 關鍵暫停條件
 */
function checkClutchPause(match: MatchState): string | null {
  if (match.finished) return null;
  if (match.enemyActiveTactic) {
    return `敵方總教練發動關鍵戰術【${match.enemyActiveTactic.name}】！建議親自反制`;
  }
  if (hasRISP(match.bases)) return '得點圈有人！交回指揮權';
  if (match.isPlayerOffense) {
    const orderNum = (match.playerBatterIndex % 9) + 1;
    if (orderNum >= 3 && orderNum <= 5 && countRunners(match.bases) > 0) {
      return '中心打線登場且壘上有人！';
    }
  } else {
    const p = match.playerPitchers[match.activePlayerPitcherIdx];
    const pct = ((p.currentStamina ?? p.sta) / p.sta) * 100;
    const warnThreshold = p.ironArmTrained ? 25 : 35;
    if (pct < warnThreshold) return `投手【${p.name}】體力低於 ${warnThreshold}%，建議換投！`;
  }
  if (match.inning >= match.maxInnings && Math.abs(match.playerScore - match.enemyScore) <= 2) {
    return '決勝關鍵局（分差 ≤ 2 分）！';
  }
  return null;
}

/**
 * 執行單一打席結算（含球路猜拳、機率開獎、觸發模型、換局、突破僵局延長賽與完賽）
 */
export function resolveAtBat(
  run: RunState,
  approach: OffenseApproach | DefenseApproach
): RunState {
  const match = run.match;
  if (!match || match.finished) return run;

  const rng = createSeededRng(run.seed, run.rngStep);
  const isOff = match.isPlayerOffense;
  const lineups = getActiveMatchLineup(run, match).map((b) => ({ ...b }));
  const matchBench = getActiveMatchBench(run, match);
  const benchCopy = matchBench ? { ...matchBench } : null;
  const allTeamBatters = getTeamBattersWithBench(lineups, benchCopy);
  const batter = isOff
    ? lineups[match.playerBatterIndex % lineups.length]
    : match.enemyTeam.batters[match.enemyBatterIndex % match.enemyTeam.batters.length];

  const enemyPitchers = match.enemyPitchers.map((p) => ({ ...p }));
  const playerPitchers = match.playerPitchers.map((p) => ({ ...p }));
  let activeEnemyPIdx = match.activeEnemyPitcherIdx;
  const activePitcher = isOff ? enemyPitchers[activeEnemyPIdx] : playerPitchers[match.activePlayerPitcherIdx];

  // 先判定球路猜拳結果（強制揭露以計入最終威力）
  let guessResult: 'hit' | 'miss' | 'neutral' = 'neutral';
  let forcedRevealMatch: MatchState = { ...match };
  let newlyScoutedWeakness = false;
  const nextRevealedEnemyBatterIds = [...(match.revealedEnemyBatterIds ?? [])];

  if (isOff && (approach === 'fastball' || approach === 'breaking')) {
    const hit = match.abMods.forceGuessWin || approach === match.enemyActualPitch;
    guessResult = hit ? 'hit' : 'miss';
    forcedRevealMatch = { ...match, pitchRevealed: true };
  } else if (!isOff && (approach === 'fastball' || approach === 'breaking')) {
    const actualWeakness = getEnemyBatterWeakness(match, batter.id);
    const hit = approach === actualWeakness;
    guessResult = hit ? 'hit' : 'miss';
    forcedRevealMatch = { ...match, pitchRevealed: true };
    if (!nextRevealedEnemyBatterIds.includes(batter.id)) {
      nextRevealedEnemyBatterIds.push(batter.id);
      newlyScoutedWeakness = true;
    }
  }

  const calc = calculateClash(run, forcedRevealMatch, null, approach);
  let outcome = rollOutcomeFromProbs(calc.probs, rng.next);

  // 飛球革命 M02：1B 有 40% 升級為 2B
  const hasM02 = run.models.some((m) => m.id === 'M02');
  let bonusText = '';
  if (isOff && hasM02 && outcome === '1B' && rng.next() < 0.4) {
    outcome = '2B';
    bonusText = '（飛球革命升級 2B！）';
  }

  // 滾地雙殺判定（OUT 且一壘有人且 <2 出局）
  if (outcome === 'OUT' && match.bases.first && match.outs < 2) {
    let dpRate = 0.25;
    if (isOff && batter.passiveId === 'bunt_master' && approach === 'bunt') {
      dpRate = 0;
    } else if (isOff && match.enemyTeam.quirkId === 'iron_defense') {
      dpRate += 0.35;
    } else if (!isOff) {
      if (match.abMods.dpRateOverride !== null) dpRate = match.abMods.dpRateOverride;
      if (activePitcher.passiveId === 'sp_groundball') dpRate += 0.15;
      if (activePitcher.passiveId === 'dp_king') dpRate = Math.max(dpRate, 0.75);
      if (
        lineups.some(
          (b) => b.passiveId === 'super_utility_swiss' && resolveLineupSlotRole(b) === 'IF'
        )
      ) {
        dpRate += 0.15;
      }
      if (
        lineups.some(
          (b) => b.passiveId === 'utility_bench_spark' && resolveLineupSlotRole(b) === 'IF'
        )
      ) {
        dpRate += 0.08;
      }
      // 內野速度雙殺加成（先發 4 名 IF 平均速度）
      const { ifDpBonus } = getFieldZoneSpeedAuras(lineups);
      dpRate = Math.max(0.05, dpRate + ifDpBonus);
      if (run.models.some((m) => m.id === 'M11')) dpRate += 0.4;
    }
    if (rng.next() < Math.min(0.92, dpRate)) {
      outcome = 'DP';
    }
  }

  const ninjaSqueeze = isOff && batter.passiveId === 'ninja_bunt' && approach === 'bunt';
  const adv = advanceBases(
    match.bases,
    batter,
    outcome,
    match.outs,
    isOff && match.abMods.extraBaseOnHit,
    ninjaSqueeze,
    rng.next
  );

  let newBases = adv.newBases;
  let runsScored = adv.runsScored;
  let outsAdded = adv.outsAdded;

  // A12 清壘高飛之王：SF 不計出局！
  if (isOff && outcome === 'SF' && batter.passiveId === 'sac_fly_no_out') {
    outsAdded = 0;
    bonusText += '（免死高飛：0 出局！）';
  }

  let newOuts = match.outs + outsAdded;
  let newGold = run.gold;
  let newMatchGold = match.matchGoldEarned;
  let newEnergy = match.energy;
  let newHand = [...match.hand];
  let newDraw = [...match.drawPile];
  let newDiscard = [...match.discardPile];

  let newWalksMult = match.matchWalksMult;
  let newHalfWalks = match.halfInningWalks;
  let newHalfOnBase = match.halfInningOnBase;
  let newConsecOnBase = match.halfInningConsecutiveOnBase;
  let newTeamPowerAdd = match.matchTeamPowerAdd;
  let newNextPower = 0;
  let newNextMult = 1;
  let newEnemyNextDebuff = 0;
  let newDoctrineFirstWalkGoldUsed = Boolean(match.doctrineFirstWalkGoldUsed);
  let newHalfEnemyCtlAdd = match.halfInningEnemyCtlAdd ?? 0;
  let newHalfTeamDefAdd = match.halfInningTeamDefAdd ?? 0;
  let newEnemyRunsRetal = match.enemyRunsSinceRetaliation;
  let newEnemyRetalActive = match.enemyRetaliationActive;

  // 清除該打者暫時性 nextAbBonus / nextAbConBonus / pinchHitFirstAb
  if (isOff) {
    batter.nextAbBonus = 0;
    batter.nextAbConBonus = 0;
    batter.pinchHitFirstAb = undefined;
  }

  // === 結算後觸發被動與模型獎勵 ===
  const reachedBase = outcome === 'BB' || outcome === '1B' || outcome === '2B' || outcome === '3B' || outcome === 'HR';
  const isOutOutcome = outcome === 'K' || outcome === 'OUT' || outcome === 'DP';

  if (isOff) {
    if (reachedBase) {
      newHalfOnBase += 1;
      newConsecOnBase += 1;

      if (batter.passiveId === 'leadoff_energy' && match.outs === 0 && newHalfOnBase === 1) {
        newEnergy += 1;
        bonusText += ' +1能量';
      }
      if (
        batter.passiveId === 'utility_slot_adapt' &&
        resolveLineupSlotRole(batter) === 'DH'
      ) {
        newGold += 1;
        newMatchGold += 1;
        bonusText += ' +1G';
      }
      if (batter.passiveId === 'onbase_boost_next') {
        newNextMult *= 1.3;
      }
      if (run.models.some((m) => m.id === 'M13') && (match.playerBatterIndex % 9) + 1 >= 7) {
        newNextPower += 40;
      }
      const doctrineStealBonus = run.doctrineId === 'small_ball' ? 15 : 0;
      if (batter.passiveId === 'hit_draw_steal' && outcome !== 'BB') {
        const d = drawCards(newDraw, newDiscard, 1, rng.next);
        newHand.push(...d.drawn);
        newDraw = d.drawPile;
        newDiscard = d.discardPile;
        const st = attemptSteal(newBases, 10 + doctrineStealBonus, rng.next);
        if (st.success) {
          newBases = st.bases;
          bonusText += ' +盜壘成功';
        }
      }
      if (run.models.some((m) => m.id === 'M08') && (outcome === 'BB' || outcome === '1B')) {
        const st = attemptSteal(newBases, 10 + doctrineStealBonus, rng.next);
        if (st.success) {
          newBases = st.bases;
          bonusText += '（小球自動盜壘！）';
        }
      }
    } else {
      newConsecOnBase = 0;
    }

    if (outcome === 'BB') {
      newHalfWalks += 1;
      if (batter.passiveId === 'empty_eye') {
        newHalfEnemyCtlAdd -= 10;
        bonusText += '（敵投控球 -10）';
      }
      if (run.models.some((m) => m.id === 'M01')) {
        newWalksMult += 0.35;
      }
      if (run.doctrineId === 'obp_moneyball' && !newDoctrineFirstWalkGoldUsed) {
        newDoctrineFirstWalkGoldUsed = true;
        newGold += 2;
        newMatchGold += 2;
        bonusText += '（方針：上壘魔球 +2G）';
      }
      if (batter.passiveId === 'walk_gold') {
        newGold += 1;
        newMatchGold += 1;
      }
      if (batter.passiveId === 'walk_boost_energy') {
        newNextMult *= 1.45;
        newEnergy += 1;
      }
      if (match.abMods.drawOnBB || run.models.some((m) => m.id === 'M12')) {
        const d = drawCards(newDraw, newDiscard, 1, rng.next);
        newHand.push(...d.drawn);
        newDraw = d.drawPile;
        newDiscard = d.discardPile;
      }
      if (match.abMods.energyRefundOnBBOrK) newEnergy += 1;
      if (run.models.some((m) => m.id === 'M12') && newHalfWalks % 3 === 0) {
        runsScored += 1;
        bonusText += '（保送擠壘機 +1分！）';
      }
    }

    if (outcome === 'HR') {
      if (run.doctrineId === 'launch_angle') {
        newEnergy += 1;
        bonusText += '（方針：飛球仰角 +1能）';
      }
      if (run.models.some((m) => m.id === 'M07')) {
        newGold += 3;
        newMatchGold += 3;
        bonusText += ' +3G';
      }
      if (batter.passiveId === 'hr_team_buff') {
        newTeamPowerAdd += 15;
      }
    }

    if (outcome === 'SF') {
      if (batter.passiveId === 'sf_or_2b_gold') {
        newGold += 2;
        newMatchGold += 2;
      }
      if (run.models.some((m) => m.id === 'M19')) {
        newEnergy += 1;
        newNextPower += 30;
        const d = drawCards(newDraw, newDiscard, 1, rng.next);
        newHand.push(...d.drawn);
        newDraw = d.drawPile;
        newDiscard = d.discardPile;
        bonusText += '（高飛理論 +1能+1牌）';
      }
    }

    if (outcome === '2B' && batter.passiveId === 'sf_or_2b_gold') {
      newGold += 2;
      newMatchGold += 2;
    }

    if (outcome === 'SAC') {
      if (run.doctrineId === 'small_ball') {
        newNextPower += 20;
        bonusText += '（方針：小球閃電 下棒+20）';
      }
      if (batter.passiveId === 'bunt_master') {
        const d = drawCards(newDraw, newDiscard, 1, rng.next);
        newHand.push(...d.drawn);
        newDraw = d.drawPile;
        newDiscard = d.discardPile;
      }
      if (run.models.some((m) => m.id === 'M20')) {
        newGold += 2;
        newMatchGold += 2;
        newNextMult *= 1.35;
        bonusText += '（強迫取分魔學 +2G）';
      }
    }

    if ((outcome === 'OUT' || outcome === 'K') && batter.passiveId === 'revenge_k') {
      batter.nextAbConBonus = 12;
      batter.nextAbBonus = 25;
    }

    // 盜壘之王 A14：若在壘上則下個打席開始前自動嘗試盜壘
    const autoStealRunner = [newBases.second, newBases.first].find((r) => r?.passiveId === 'auto_steal_king');
    if (autoStealRunner && newOuts < 3 && rng.next() < 0.85) {
      if (newBases.first?.passiveId === 'auto_steal_king' && !newBases.second) {
        newBases.second = newBases.first;
        newBases.first = null;
        bonusText += ' ⚡盜壘之王直上二壘！';
      } else if (newBases.second?.passiveId === 'auto_steal_king' && !newBases.third) {
        newBases.third = newBases.second;
        newBases.second = null;
        bonusText += ' ⚡盜壘之王直上三壘！';
      }
    }

    // 消耗敵方投手體力
    const enemyP = enemyPitchers[activeEnemyPIdx];
    const drain = 9 + (batter.passiveId === 'drain_enemy_sta' ? 8 : 0);
    enemyP.currentStamina = Math.max(0, (enemyP.currentStamina ?? enemyP.sta) - drain);

    // 敵方自動換投（體力低於 22%、單局失分 >= 4 或 Boss 後半段換終結者）
    const curInningPlayerRuns = (match.inningScoresPlayer[match.inning - 1] ?? 0) + runsScored;
    if (
      (enemyP.currentStamina < enemyP.sta * 0.22 || curInningPlayerRuns >= 4) &&
      activeEnemyPIdx < enemyPitchers.length - 1
    ) {
      activeEnemyPIdx += 1;
    }
    if (
      match.enemyTeam.quirkId === 'boss_closer_empire' &&
      match.inning >= Math.max(2, match.maxInnings - 1) &&
      activeEnemyPIdx < 2
    ) {
      activeEnemyPIdx = 2;
    }
  } else {
    // 守備局結算後觸發
    const myP = playerPitchers[match.activePlayerPitcherIdx];
    const wasFirstBatterOfEntry = (myP.battersFacedThisEntry ?? 0) === 0;
    myP.battersFacedThisEntry = (myP.battersFacedThisEntry ?? 0) + 1;

    let staCost = approach === 'balanced' ? 7 : 9;
    if (myP.passiveId === 'sp_groundball') staCost *= 0.85;
    if (myP.passiveId === 'knuckleball_shield') staCost *= 0.5;
    if (run.models.some((m) => m.id === 'M16') && myP.role === 'SP') staCost *= 0.5;
    if (allTeamBatters.some((b) => b.passiveId === 'team_stamina_save')) staCost *= 0.88;
    if (allTeamBatters.some((b) => b.passiveId === 'two_way_legend')) staCost *= 0.9;
    const activeCatcher = !match.emergencyCatcher
      ? lineups.find((b) => resolveLineupSlotRole(b) === 'C')
      : undefined;
    if (activeCatcher) {
      if (activeCatcher.eye >= 78) staCost *= 0.78;
      else if (activeCatcher.eye >= 65) staCost *= 0.85;
    }
    myP.currentStamina = Math.max(0, (myP.currentStamina ?? myP.sta) - Math.round(staCost));

    if (outcome === 'K') {
      if (match.abMods.energyRefundOnBBOrK) newEnergy += 1;
      if (run.models.some((m) => m.id === 'M10')) {
        newGold += 2;
        newMatchGold += 2;
      }
      if (myP.passiveId === 'k_heal_gold') {
        myP.currentStamina = Math.min(myP.sta, myP.currentStamina + Math.round(myP.sta * 0.1));
        newGold += 1;
        newMatchGold += 1;
      }
      // 草根二刀流菜鳥 A11：我方三振時自身威力 +20（3 局制下改為 +30，含板凳）
      const a11Bonus = match.maxInnings <= 3 ? 30 : 20;
      allTeamBatters.forEach((b) => {
        if (b.passiveId === 'k_powers_batter') {
          b.matchPowerBonus = (b.matchPowerBonus ?? 0) + a11Bonus;
        }
      });
    }

    if (isOutOutcome) {
      if (myP.passiveId === 'cp_lefty_specialist' && wasFirstBatterOfEntry) {
        newHalfTeamDefAdd += 15;
        bonusText += '（暗影關門 本半局壓制 +15）';
      }
      if (match.abMods.healOnOut) {
        myP.currentStamina = Math.min(myP.sta, myP.currentStamina + Math.round(myP.sta * 0.15));
      }
      if (match.abMods.debuffEnemyNextOnOut) {
        newEnemyNextDebuff = 30;
      }
    }

    if (outcome === 'DP' && run.models.some((m) => m.id === 'M11')) {
      newEnergy += 1;
      bonusText += '（雙殺製造機 +1能量）';
    }

    // 閃電盜壘軍團詞條（敵方上壘自動盜壘）
    if (
      match.enemyTeam.quirkId === 'speed_demons' &&
      !match.abMods.blockEnemySteal &&
      newOuts < 3 &&
      newBases.first &&
      !newBases.second &&
      rng.next() < 0.5
    ) {
      newBases.second = newBases.first;
      newBases.first = null;
      bonusText += ' ⚠️敵方閃電盜上二壘！';
    }
  }

  // 更新比分與局數分表
  let playerScore = match.playerScore;
  let enemyScore = match.enemyScore;
  const inningScoresPlayer = [...match.inningScoresPlayer];
  const inningScoresEnemy = [...match.inningScoresEnemy];
  while (inningScoresPlayer.length < match.inning) inningScoresPlayer.push(0);
  while (inningScoresEnemy.length < match.inning) inningScoresEnemy.push(0);

  if (isOff) {
    playerScore += runsScored;
    inningScoresPlayer[match.inning - 1] += runsScored;
    if (match.enemyTeam.quirkId === 'boss_evil_empire' && runsScored > 0) {
      newEnemyRunsRetal += runsScored;
      if (newEnemyRunsRetal >= 2) {
        newEnemyRetalActive = true;
        newEnemyRunsRetal -= 2;
      }
    }
  } else {
    enemyScore += runsScored;
    inningScoresEnemy[match.inning - 1] += runsScored;
  }

  // 結果文案
  const outcomeNameMap: Record<AtBatOutcome, string> = {
    K: '三振出局 (K)',
    OUT: '場內出局 (OUT)',
    DP: '雙殺打 (DP)！',
    SF: '高飛犧牲打 (SF)！',
    SAC: runsScored > 0 ? '強迫取分成功 (SQUEEZE)！' : '犧牲觸擊推進 (SAC)！',
    BB: '四壞球保送 (BB)',
    '1B': approach === 'bunt' ? '突襲短打內安 (1B)！' : '一壘安打 (1B)',
    '2B': '二壘安打 (2B)！',
    '3B': '三壘安打 (3B)！！',
    HR: runsScored === 4 ? '滿貫全壘打 (GRAND SLAM)！！' : '全壘打 (HOME RUN)！！',
  };

  const logEntry: PlayLogEntry = {
    id: `log_${Date.now()}_${Math.random()}`,
    inningText: `${match.inning}${getHalfInningLabel(match.playerIsHome, isOff)}`,
    text: `${batter.name} → ${outcomeNameMap[outcome]}${runsScored > 0 ? `【+${runsScored} 分】` : ''}${bonusText}`,
    outcome,
    runsScored,
    isHighlight: runsScored > 0 || outcome === 'HR' || outcome === 'DP',
  };

  const newLogs = [logEntry, ...match.logs].slice(0, 80);

  // 更新賽事摘要統計（Box Score）
  const prevStats = match.stats ?? {
    playerTotals: { hits: 0, hr: 0, bb: 0, k: 0, sfSac: 0, dp: 0 },
    enemyTotals: { hits: 0, hr: 0, bb: 0, k: 0, sfSac: 0, dp: 0 },
    batterStats: lineups.map((b, idx) => ({
      batterId: b.id,
      name: b.name,
      position: resolveLineupSlotRole(b),
      order: idx + 1,
      ab: 0,
      h: 0,
      hr: 0,
      rbi: 0,
      bb: 0,
      k: 0,
      sfSac: 0,
    })),
    pitcherStats: playerPitchers.map((p) => ({
      pitcherId: p.id,
      name: p.name,
      role: p.role,
      bf: 0,
      outsRecorded: 0,
      h: 0,
      hr: 0,
      bb: 0,
      k: 0,
      er: 0,
    })),
    tacticsPlayed: 0,
    guessHits: 0,
    guessTotal: 0,
  };

  const nextStats = {
    playerTotals: { ...prevStats.playerTotals },
    enemyTotals: { ...prevStats.enemyTotals },
    batterStats: prevStats.batterStats.map((s) => ({ ...s })),
    pitcherStats: prevStats.pitcherStats.map((s) => ({ ...s })),
    tacticsPlayed: prevStats.tacticsPlayed,
    guessHits: prevStats.guessHits + (guessResult === 'hit' ? 1 : 0),
    guessTotal: prevStats.guessTotal + (guessResult !== 'neutral' ? 1 : 0),
  };

  const isHit = outcome === '1B' || outcome === '2B' || outcome === '3B' || outcome === 'HR';
  const isOfficialAb = outcome !== 'BB' && outcome !== 'SF' && outcome !== 'SAC';

  if (isOff) {
    if (isHit) nextStats.playerTotals.hits += 1;
    if (outcome === 'HR') nextStats.playerTotals.hr += 1;
    if (outcome === 'BB') nextStats.playerTotals.bb += 1;
    if (outcome === 'K') nextStats.playerTotals.k += 1;
    if (outcome === 'SF' || outcome === 'SAC') nextStats.playerTotals.sfSac += 1;
    if (outcome === 'DP') nextStats.playerTotals.dp += 1;

    const bStat =
      nextStats.batterStats.find((s) => s.batterId === batter.id) ??
      nextStats.batterStats[match.playerBatterIndex % lineups.length];
    if (bStat) {
      if (isOfficialAb) bStat.ab += 1;
      if (isHit) bStat.h += 1;
      if (outcome === 'HR') bStat.hr += 1;
      bStat.rbi += runsScored;
      if (outcome === 'BB') bStat.bb += 1;
      if (outcome === 'K') bStat.k += 1;
      if (outcome === 'SF' || outcome === 'SAC') bStat.sfSac += 1;
    }
  } else {
    if (isHit) nextStats.enemyTotals.hits += 1;
    if (outcome === 'HR') nextStats.enemyTotals.hr += 1;
    if (outcome === 'BB') nextStats.enemyTotals.bb += 1;
    if (outcome === 'K') nextStats.enemyTotals.k += 1;
    if (outcome === 'SF' || outcome === 'SAC') nextStats.enemyTotals.sfSac += 1;
    if (outcome === 'DP') nextStats.enemyTotals.dp += 1;

    const pStat = nextStats.pitcherStats[match.activePlayerPitcherIdx];
    if (pStat) {
      pStat.bf += 1;
      pStat.outsRecorded += outsAdded;
      if (isHit) pStat.h += 1;
      if (outcome === 'HR') pStat.hr += 1;
      if (outcome === 'BB') pStat.bb += 1;
      if (outcome === 'K') pStat.k += 1;
      pStat.er += runsScored;
    }
  }

  // 推進打序
  const nextPlayerBatterIdx = isOff ? (match.playerBatterIndex + 1) % lineups.length : match.playerBatterIndex;
  const nextEnemyBatterIdx = !isOff
    ? (match.enemyBatterIndex + 1) % match.enemyTeam.batters.length
    : match.enemyBatterIndex;

  // === 檢查半局切換／比賽結束（支援主客場隨機先後攻與正規再見規則） ===
  const playerIsHome = Boolean(match.playerIsHome);
  const isTopHalf = playerIsHome ? !isOff : isOff;
  let nextInning = match.inning;
  let nextIsOff = isOff;
  let finished = false;
  let playerWon = false;
  let nextAutoSimMode = match.autoSimMode;
  let nextAutoPause: string | null = null;

  // 若下半局（後攻／主隊進攻）於最後一局以上反超前，直接再見結束！
  if (!isTopHalf && match.inning >= match.maxInnings) {
    const homeScore = playerIsHome ? playerScore : enemyScore;
    const awayScore = playerIsHome ? enemyScore : playerScore;
    if (homeScore > awayScore) {
      finished = true;
      playerWon = playerIsHome;
      nextAutoSimMode = 'off';
      newLogs.unshift({
        id: `log_walkoff_${Date.now()}`,
        inningText: `${match.inning}下`,
        text: playerIsHome
          ? `🎉 再見勝利！我方於 ${match.inning}局下 搶下超前分，直接收下勝利！`
          : `💔 再見敗北！敵方於 ${match.inning}局下 超前比分，比賽結束。`,
        isHighlight: true,
      });
    }
  }

  if (!finished && newOuts >= 3) {
    // 半局結束！
    newOuts = 0;
    newBases = { first: null, second: null, third: null };
    newHalfWalks = 0;
    newHalfOnBase = 0;
    newConsecOnBase = 0;
    newNextPower = 0;
    newNextMult = 1;
    newEnemyNextDebuff = 0;

    // 檢查比賽是否於半局交換時結束
    if (isTopHalf) {
      // 上半局結束：若已達規定局數且後攻（主隊）已領先，免打下半局直接結束！
      const homeScore = playerIsHome ? playerScore : enemyScore;
      const awayScore = playerIsHome ? enemyScore : playerScore;
      if (match.inning >= match.maxInnings && homeScore > awayScore) {
        finished = true;
        playerWon = playerIsHome;
        nextAutoSimMode = 'off';
        newLogs.unshift({
          id: `log_home_skip_${Date.now()}`,
          inningText: `${match.inning}上`,
          text: playerIsHome
            ? `🏆 主場提前收官！我方已領先，免打 ${match.inning}局下 直接獲勝！`
            : `比賽結束！敵方主場已領先，免打 ${match.inning}局下。`,
          isHighlight: true,
        });
      } else {
        // 換同局下半（後攻隊伍進攻）
        nextIsOff = playerIsHome;
      }
    } else {
      // 下半局結束 → 檢查是否已打完規定局數且分出勝負
      if (match.inning >= match.maxInnings && playerScore !== enemyScore) {
        finished = true;
        playerWon = playerScore > enemyScore;
        nextAutoSimMode = 'off';
      } else {
        nextInning += 1;
        nextIsOff = !playerIsHome;
        newEnemyRetalActive = false;
        inningScoresPlayer.push(0);
        inningScoresEnemy.push(0);
      }
    }

    if (!finished) {
      // 延長賽突破僵局制：二壘開局有人！
      if (nextInning > match.maxInnings) {
        const ghostRunner = nextIsOff
          ? lineups[(nextPlayerBatterIdx + 8) % lineups.length]
          : match.enemyTeam.batters[(nextEnemyBatterIdx + 8) % match.enemyTeam.batters.length];
        newBases = { first: null, second: ghostRunner, third: null };
        newLogs.unshift({
          id: `log_extra_${Date.now()}`,
          inningText: `${nextInning}${getHalfInningLabel(playerIsHome, nextIsOff)}`,
          text: `🔥 突破僵局延長賽！二壘跑者【${ghostRunner.name}】就位！`,
          isHighlight: true,
        });
      }

      // 換局重抽手牌與補滿能量（含板凳休息室光環）
      const hasExtraDraw = allTeamBatters.some((b) => b.passiveId === 'team_extra_draw');
      const drawCount = hasExtraDraw ? 5 : 4;
      newDiscard = [...newDiscard, ...newHand];
      const drawnRes = drawCards(newDraw, newDiscard, drawCount, rng.next);
      newHand = drawnRes.drawn;
      newDraw = drawnRes.drawPile;
      newDiscard = drawnRes.discardPile;
      newEnergy = match.maxEnergy;
    }
  }

  const nextBatter = nextIsOff
    ? lineups[nextPlayerBatterIdx]
    : match.enemyTeam.batters[nextEnemyBatterIdx];
  const nextEnemyPitcher = enemyPitchers[activeEnemyPIdx];

  // A15 超級工具人「瑞士刀」站 DH 時：輪到他打席立即回復 +1 能量並抽 1 張戰術牌
  if (
    !finished &&
    nextIsOff &&
    nextBatter.passiveId === 'super_utility_swiss' &&
    resolveLineupSlotRole(nextBatter) === 'DH'
  ) {
    newEnergy += 1;
    const d = drawCards(newDraw, newDiscard, 1, rng.next);
    newHand.push(...d.drawn);
    newDraw = d.drawPile;
    newDiscard = d.discardPile;
    newLogs.unshift({
      id: `log_swiss_dh_${Date.now()}_${rng.next()}`,
      inningText: `${nextInning}${getHalfInningLabel(playerIsHome, nextIsOff)}`,
      text: `🔧【${nextBatter.name}】DH 戰術模式啟動：回復 +1 能量並抽 1 張牌！`,
      isHighlight: false,
    });
  }

  // 【徽章】戰術指揮官：輪到該打者上場時免費抽 1 張戰術牌
  if (!finished && nextIsOff && nextBatter.trainingBadge === 'tactic_commander') {
    const d = drawCards(newDraw, newDiscard, 1, rng.next);
    newHand.push(...d.drawn);
    newDraw = d.drawPile;
    newDiscard = d.discardPile;
    newLogs.unshift({
      id: `log_cmd_draw_${Date.now()}_${rng.next()}`,
      inningText: `${nextInning}${getHalfInningLabel(playerIsHome, nextIsOff)}`,
      text: `📣 戰術指揮官【${nextBatter.name}】上場：免費抽 1 張戰術牌！`,
      isHighlight: false,
    });
  }

  const nextEnemyTactic = finished
    ? null
    : rollEnemyTactic(
        run.difficulty ?? 'pro',
        run.stage,
        nextIsOff,
        newBases,
        nextInning,
        match.maxInnings,
        nextEnemyBatterIdx,
        rng.next
      );

  if (newlyScoutedWeakness) {
    const wLabel = getEnemyBatterWeakness(match, batter.id) === 'fastball' ? '怕速球' : '怕變化球';
    bonusText += `（🔍 探明弱點：${wLabel}）`;
  }

  const nextEnemyPitchHistory =
    activeEnemyPIdx !== match.activeEnemyPitcherIdx
      ? []
      : isOff
      ? [...(match.enemyPitchHistory ?? []), match.enemyActualPitch].slice(-6)
      : [...(match.enemyPitchHistory ?? [])];

  const nextEnemyBatterObj =
    match.enemyTeam.batters[nextEnemyBatterIdx % match.enemyTeam.batters.length];
  const nextEnemyPlateAppearances = (match.enemyPlateAppearances ?? 0) + (!isOff ? 1 : 0);

  let finalRevealedEnemyBatterIds = nextRevealedEnemyBatterIds;
  if (!finished && !nextIsOff) {
    const scoutRes = tryCatcherAutoScout(
      lineups,
      nextEnemyBatterObj,
      match.enemyBatterWeaknesses ?? {},
      match.enemyBatterWeakness,
      finalRevealedEnemyBatterIds,
      rng.next
    );
    finalRevealedEnemyBatterIds = scoutRes.revealedIds;
    if (scoutRes.scoutedCatcherName && nextEnemyBatterObj) {
      const wLabel = scoutRes.weakness === 'fastball' ? '怕內角速球' : '易追打變化球';
      newLogs.unshift({
        id: `log_catcher_scout_${Date.now()}_${rng.next()}`,
        inningText: `${nextInning}${getHalfInningLabel(playerIsHome, nextIsOff)}`,
        text: `🧢【捕手暗號識破】先發捕手 ${scoutRes.scoutedCatcherName}（EYE ${scoutRes.scoutedCatcherEye}）看穿 ${nextEnemyBatterObj.name} 弱點（${wLabel}）！`,
        isHighlight: true,
      });
    }
  }

  const nextCatcherEye = !match.emergencyCatcher
    ? lineups.find((b) => resolveLineupSlotRole(b) === 'C')?.eye ?? 0
    : 0;
  const nextEnemyBodyLanguageTell =
    !finished && nextIsOff
      ? rollEnemyBodyLanguageTell(
          nextEnemyPitcher,
          match.enemyTeam.quirkId,
          newBases,
          nextInning,
          match.maxInnings,
          playerScore,
          enemyScore,
          rng.next,
          nextCatcherEye
        )
      : null;

  const updatedMatch: MatchState = {
    ...match,
    inning: nextInning,
    isPlayerOffense: nextIsOff,
    outs: newOuts,
    playerScore,
    enemyScore,
    inningScoresPlayer,
    inningScoresEnemy,
    bases: newBases,
    playerBatterIndex: nextPlayerBatterIdx,
    enemyBatterIndex: nextEnemyBatterIdx,
    matchLineup: lineups,
    matchBench: benchCopy,
    playerPitchers,
    enemyPitchers,
    activeEnemyPitcherIdx: activeEnemyPIdx,
    energy: newEnergy,
    drawPile: newDraw,
    hand: newHand,
    discardPile: newDiscard,
    halfInningWalks: newHalfWalks,
    halfInningOnBase: newHalfOnBase,
    halfInningConsecutiveOnBase: newConsecOnBase,
    halfInningPowerBonus: newOuts === 0 && nextIsOff !== isOff ? 0 : match.halfInningPowerBonus,
    halfInningEnergyRefunds: newOuts === 0 && nextIsOff !== isOff ? 0 : match.halfInningEnergyRefunds,
    matchWalksMult: newWalksMult,
    matchTeamPowerAdd: newTeamPowerAdd,
    nextBatterPowerBonus: newNextPower,
    nextBatterMultBonus: newNextMult,
    enemyNextDebuff: newEnemyNextDebuff,
    halfInningEnemyCtlAdd: newOuts === 0 && nextIsOff !== isOff ? 0 : newHalfEnemyCtlAdd,
    halfInningTeamDefAdd: newOuts === 0 && nextIsOff !== isOff ? 0 : newHalfTeamDefAdd,
    enemyRunsSinceRetaliation: newEnemyRunsRetal,
    enemyRetaliationActive: newEnemyRetalActive,
    cardsPlayedThisAb: 0,
    enemyActualPitch: rollSmartEnemyPitch(
      nextEnemyPitcher,
      nextEnemyPitchHistory,
      newBases,
      rng.next
    ),
    enemyBatterWeakness: nextEnemyBatterObj
      ? getEnemyBatterWeakness(match, nextEnemyBatterObj.id)
      : 'fastball',
    enemyPitchHistory: nextEnemyPitchHistory,
    enemyBodyLanguageTell: nextEnemyBodyLanguageTell,
    doctrineFirstWalkGoldUsed: newDoctrineFirstWalkGoldUsed,
    enemyPlateAppearances: nextEnemyPlateAppearances,
    revealedEnemyBatterIds: finalRevealedEnemyBatterIds,
    pitchRevealed:
      nextIsOff &&
      (nextBatter.passiveId === 'always_reveal_pitch' ||
        Boolean(newBases.second?.stealSignTrained)),
    enemyActiveTactic: nextEnemyTactic,
    abMods: createEmptyAbMods(),
    autoSimMode: nextAutoSimMode,
    autoPauseReason: nextAutoPause,
    lastResultBanner: {
      title: outcomeNameMap[outcome],
      subtitle: `${batter.name}${runsScored > 0 ? ` 帶回 ${runsScored} 分！` : ''}${bonusText}`,
      outcome,
      guessResult,
      triggers: calc.triggers,
    },
    logs: newLogs,
    stats: nextStats,
    finished,
    playerWon,
    matchGoldEarned: newMatchGold,
  };

  // 只有在「關鍵暫停模式 (clutch)」才於關鍵時刻彈窗中斷；「一律自動模擬 (full)」會持續跑完！
  if (updatedMatch.autoSimMode === 'clutch' && !updatedMatch.finished) {
    const pauseReason = checkClutchPause(updatedMatch);
    if (pauseReason) {
      updatedMatch.autoSimMode = 'off';
      updatedMatch.autoPauseReason = pauseReason;
    }
  }

  return {
    ...run,
    rngStep: rng.getStep(),
    gold: newGold,
    match: updatedMatch,
  };
}

/**
 * 計算團隊總身價（先發 9 人全額 + 4 投手全額 + 板凳奇兵半價 Math.floor(cost * 0.5)）
 */
export function getTeamTotalCost(
  lineup: Batter[],
  pitchers: Pitcher[],
  bench: Batter | null = null
): number {
  return (
    lineup.reduce((s, b) => s + b.cost, 0) +
    pitchers.reduce((s, p) => s + p.cost, 0) +
    (bench ? Math.floor(bench.cost * 0.5) : 0)
  );
}

/**
 * 產生賽後商店（2 數據模型 + 4 球員【3 打者涵蓋不同守位 + 1 投手】+ 2 雙面戰術卡）
 */
export function generateShopItems(
  run: RunState,
  rerollCost = 2,
  rand: () => number = Math.random
): ShopState {
  const ownedModelIds = new Set(run.models.map((m) => m.id));
  const availableModels = shuffle(SABERMETRIC_MODELS.filter((m) => !ownedModelIds.has(m.id)), rand);
  const shopModels = availableModels.slice(0, 2).map((m) => ({ ...m }));

  const ownedBatterIds = new Set(run.lineup.map((b) => b.id));
  if (run.bench) ownedBatterIds.add(run.bench.id);
  const ownedPitcherIds = new Set(run.pitchers.map((p) => p.id));

  // 進階球員權重隨賽季提升
  const batterPool = [
    ...ADVANCED_BATTERS,
    ...ADVANCED_BATTERS, // 商店偏重多元進階球員
    ...BASIC_BATTERS,
  ].filter((b) => !ownedBatterIds.has(b.id));

  // 優先挑選 3 位涵蓋不同守備位置（C / IF / OF / UT / DH）的打者！
  // UT 可兼任 IF 與 OF；DH 依池中佔比給予自然出現機率，避免被固定三守位排擠
  const cPool = shuffle(batterPool.filter((b) => b.position === 'C'), rand);
  const ifPool = shuffle(batterPool.filter((b) => b.position === 'IF' || b.position === 'UT'), rand);
  const ofPool = shuffle(batterPool.filter((b) => b.position === 'OF' || b.position === 'UT'), rand);
  const dhPool = shuffle(batterPool.filter((b) => b.position === 'DH'), rand);

  const pickedBatters: Batter[] = [];
  const seenIds = new Set<string>();
  const tryPick = (pool: Batter[]) => {
    const found = pool.find((b) => !seenIds.has(b.id));
    if (found) {
      seenIds.add(found.id);
      pickedBatters.push({ ...found });
    }
  };
  const dhChance =
    dhPool.length > 0 ? Math.min(0.45, (dhPool.length * 3) / Math.max(1, batterPool.length)) : 0;
  if (dhPool.length > 0 && rand() < dhChance) {
    tryPick(dhPool);
    const otherPools = shuffle([cPool, ifPool, ofPool], rand);
    tryPick(otherPools[0]);
    tryPick(otherPools[1]);
  } else {
    tryPick(cPool);
    tryPick(ifPool);
    tryPick(ofPool);
  }
  // 若有缺額從剩餘池補滿 3 人
  const restPool = shuffle(batterPool, rand);
  while (pickedBatters.length < 3 && restPool.length > 0) {
    const next = restPool.pop()!;
    if (!seenIds.has(next.id)) {
      seenIds.add(next.id);
      pickedBatters.push({ ...next });
    }
  }

  const pitcherPool = shuffle(
    [...ADVANCED_PITCHERS, ...ADVANCED_PITCHERS, ...BASIC_PITCHERS].filter(
      (p) => !ownedPitcherIds.has(p.id)
    ),
    rand
  );
  const pickedPitcher = pitcherPool[0] ? { ...pitcherPool[0] } : null;

  const pickedTactics = shuffle(TACTIC_CARDS, rand).slice(0, 2);
  // 每次進店或刷新，從 8 張特訓改造券池中隨機刷出 1 張
  const trainingVoucher = rollTrainingVoucher(rand);

  return {
    models: shopModels,
    batters: pickedBatters,
    pitcher: pickedPitcher,
    tactics: pickedTactics,
    rerollCost,
    upgradeUsed: false,
    removeUsed: false,
    trainingVoucher,
    trainingVoucherUsed: false,
    lastRewardBreakdown: null,
  };
}

/**
 * 結算賽後獎金並進入商店（或晉級／結束判定）
 */
export function finishMatchAndProceed(run: RunState): RunState {
  const match = run.match;
  if (!match || !match.finished) return run;

  const won = match.playerWon;
  const newWins = run.wins + (won ? 1 : 0);
  const newLosses = run.losses + (won ? 0 : 1);

  // 清除球員單場暫存加成（單場代打僅影響 matchLineup，賽後自動還原 run.lineup 與 run.bench）
  const cleanLineup = run.lineup.map((b) => ({
    ...b,
    matchPowerBonus: 0,
    nextAbBonus: 0,
    nextAbConBonus: 0,
    pinchHitEntered: undefined,
    pinchHitFirstAb: undefined,
  }));
  const cleanBench = run.bench
    ? {
        ...run.bench,
        matchPowerBonus: 0,
        nextAbBonus: 0,
        nextAbConBonus: 0,
        pinchHitEntered: undefined,
        pinchHitFirstAb: undefined,
      }
    : null;

  // 魔球效率獎勵檢查（含板凳半價計薪）
  const myCost = getTeamTotalCost(cleanLineup, run.pitchers, cleanBench);
  const underBudget = myCost < match.enemyTeam.teamCostRating;

  // M17 WAR Compounder 永久疊層
  const updatedModels = run.models.map((m) =>
    m.id === 'M17' && won && underBudget ? { ...m, stacks: (m.stacks ?? 0) + 1 } : m
  );

  // 累積賽季歷史紀錄與球員跨場累計數據
  const matchRecord = {
    stage: run.stage,
    stageLabel: match.enemyTeam.stageLabel,
    enemyName: match.enemyTeam.name,
    playerScore: match.playerScore,
    enemyScore: match.enemyScore,
    won,
    playerHits: match.stats?.playerTotals.hits ?? 0,
    enemyHits: match.stats?.enemyTotals.hits ?? 0,
    playerHr: match.stats?.playerTotals.hr ?? 0,
  };
  const nextMatchHistory = [...(run.matchHistory ?? []), matchRecord];

  const nextSeasonBatters = { ...(run.seasonBatterStats ?? {}) };
  (match.stats?.batterStats ?? []).forEach((bs) => {
    const lineupBatter =
      run.lineup.find((b) => b.id === bs.batterId) ??
      (run.bench?.id === bs.batterId ? run.bench : undefined);
    const prev = nextSeasonBatters[bs.batterId];
    nextSeasonBatters[bs.batterId] = {
      batterId: bs.batterId,
      name: bs.name,
      position: lineupBatter?.position ?? bs.position,
      games: (prev?.games ?? 0) + 1,
      ab: (prev?.ab ?? 0) + bs.ab,
      h: (prev?.h ?? 0) + bs.h,
      hr: (prev?.hr ?? 0) + bs.hr,
      rbi: (prev?.rbi ?? 0) + bs.rbi,
      bb: (prev?.bb ?? 0) + bs.bb,
      k: (prev?.k ?? 0) + bs.k,
      sfSac: (prev?.sfSac ?? 0) + bs.sfSac,
    };
  });

  const nextSeasonPitchers = { ...(run.seasonPitcherStats ?? {}) };
  (match.stats?.pitcherStats ?? []).forEach((ps) => {
    if (ps.bf <= 0) return;
    const prev = nextSeasonPitchers[ps.pitcherId];
    nextSeasonPitchers[ps.pitcherId] = {
      pitcherId: ps.pitcherId,
      name: ps.name,
      role: ps.role,
      appearances: (prev?.appearances ?? 0) + 1,
      outsRecorded: (prev?.outsRecorded ?? 0) + ps.outsRecorded,
      h: (prev?.h ?? 0) + ps.h,
      hr: (prev?.hr ?? 0) + ps.hr,
      bb: (prev?.bb ?? 0) + ps.bb,
      k: (prev?.k ?? 0) + ps.k,
      er: (prev?.er ?? 0) + ps.er,
    };
  });

  // 檢查淘汰條件
  if (!match.enemyTeam.isPlayoff && newLosses >= 3) {
    return {
      ...run,
      wins: newWins,
      losses: newLosses,
      lineup: cleanLineup,
      models: updatedModels,
      matchHistory: nextMatchHistory,
      seasonBatterStats: nextSeasonBatters,
      seasonPitcherStats: nextSeasonPitchers,
      screen: 'gameover',
      warScore: run.warScore + (won ? 120 : 30),
    };
  }
  if (match.enemyTeam.isPlayoff && !won) {
    return {
      ...run,
      wins: newWins,
      losses: newLosses,
      lineup: cleanLineup,
      models: updatedModels,
      matchHistory: nextMatchHistory,
      seasonBatterStats: nextSeasonBatters,
      seasonPitcherStats: nextSeasonPitchers,
      screen: 'gameover',
      warScore: run.warScore + 50,
    };
  }
  // 贏下世界大賽（第 9 戰）！
  if (run.stage === 9 && won && !run.endlessMode) {
    return {
      ...run,
      wins: newWins,
      losses: newLosses,
      lineup: cleanLineup,
      models: updatedModels,
      matchHistory: nextMatchHistory,
      seasonBatterStats: nextSeasonBatters,
      seasonPitcherStats: nextSeasonPitchers,
      screen: 'victory',
      warScore: run.warScore + 500 + (underBudget ? 200 : 0),
    };
  }

  // 計算賽後資金收入（依難度調整基礎獎金）
  const diffCfg = DIFFICULTY_CONFIGS[run.difficulty ?? 'pro'] ?? DIFFICULTY_CONFIGS.pro;
  const base = won ? diffCfg.winBaseGold : diffCfg.lossBaseGold;
  const runDiff = won ? Math.min(4, Math.max(0, match.playerScore - match.enemyScore)) : 0;
  const warBonus = underBudget ? 3 : 0;
  const interest = Math.min(5, Math.floor(run.gold / 5));
  const extraGold =
    getTeamBattersWithBench(cleanLineup, cleanBench).filter((b) => b.passiveId === 'team_match_gold')
      .length * 2;
  const total = base + runDiff + warBonus + interest + extraGold;

  const nextRun: RunState = {
    ...run,
    wins: newWins,
    losses: newLosses,
    stage: run.stage + 1,
    gold: run.gold + total,
    warScore: run.warScore + (won ? 150 : 40) + runDiff * 15 + (underBudget ? 60 : 0),
    lineup: cleanLineup,
    bench: cleanBench,
    models: updatedModels,
    matchHistory: nextMatchHistory,
    seasonBatterStats: nextSeasonBatters,
    seasonPitcherStats: nextSeasonPitchers,
    match: null,
    screen: 'shop',
  };

  const shopRng = createSeededRng(nextRun.seed, nextRun.rngStep);
  const shop = generateShopItems(nextRun, 2, shopRng.next);
  shop.lastRewardBreakdown = { base, runDiff, warBonus, interest, extraGold, total };
  nextRun.shop = shop;
  nextRun.rngStep = shopRng.getStep();

  return nextRun;
}
