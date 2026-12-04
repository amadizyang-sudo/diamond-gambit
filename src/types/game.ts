export type ThemeId = 'retro' | 'statcast' | 'pixel';
export type InningLength = 3 | 5 | 9;
export type DifficultyId = 'rookie' | 'pro' | 'hof';

export interface EnemyModelDef {
  id: string;
  name: string;
  desc: string;
}

export interface EnemyActiveTactic {
  id: string;
  name: string;
  desc: string;
  isOffense: boolean; // true = enemy batting tactic, false = enemy pitching tactic
  powerAdd: number;
  mult: number;
  kWeightAdd?: number;
  hrWeightMult?: number;
}

export type Handedness = 'L' | 'R' | 'S'; // L=左, R=右, S=左右開弓
export type FieldPosition = 'C' | 'IF' | 'OF' | 'UT' | 'DH';
export type LineupSlotRole = 'C' | 'IF' | 'OF' | 'DH';
export type PitcherRole = 'SP' | 'RP' | 'CP';
export type PitchType = 'fastball' | 'breaking';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'legendary';

export interface Batter {
  id: string;
  name: string;
  nickname: string;
  position: FieldPosition;
  bats: Handedness;
  tag: string;
  cost: number;
  con: number; // Contact 擊球
  eye: number; // Plate Discipline 選球
  pwr: number; // Power 長打
  spd: number; // Speed 速度
  passiveId: string;
  passiveDesc: string;
  isAdvanced?: boolean;
  /** Whether this batter was converted to UT via the special training card */
  convertedToUt?: boolean;
  /** Runtime slot role in lineup (C, IF, OF, or DH) */
  slotRole?: LineupSlotRole;
  /** Temporary bonus stats for current match */
  matchPowerBonus?: number;
  nextAbBonus?: number;
}

export interface Pitcher {
  id: string;
  name: string;
  role: PitcherRole;
  throws: 'L' | 'R';
  tag: string;
  cost: number;
  stf: number; // Stuff 球威
  ctl: number; // Control 控球
  sta: number; // Max Stamina 體力上限
  fastballRate: number; // 0..100
  passiveId: string;
  passiveDesc: string;
  isAdvanced?: boolean;
  /** Runtime match state */
  currentStamina?: number;
  battersFacedThisEntry?: number;
  usedInMatch?: boolean;
}

export interface TacticCardDef {
  id: string;
  offName: string;
  defName: string;
  /** 精簡短標主視覺（一眼掃讀用） */
  offShort: string;
  defShort: string;
  cost: number;
  upgradedCost?: number;
  rarity: Rarity;
  offDesc: string;
  defDesc: string;
  upgradeDesc: string;
  shopPrice: number;
}

export interface TacticCardInstance {
  uid: string;
  defId: string;
  upgraded: boolean;
}

export type ModelCategory = 'mult' | 'rule' | 'economy' | 'pitching';

export interface SabermetricModel {
  id: string;
  name: string;
  enName: string;
  category: ModelCategory;
  rarity: Rarity;
  price: number;
  desc: string;
  /** Persistent cross-match stacking value (e.g., M17 WAR Compounder) */
  stacks?: number;
}

export interface EnemyTeam {
  id: string;
  stage: number; // 1..6 regular, 7..9 playoffs, 10+ endless
  stageLabel: string;
  isPlayoff: boolean;
  name: string;
  teamCostRating: number;
  quirkTitle: string;
  quirkDesc: string;
  quirkId: string;
  batters: Batter[];
  pitchers: Pitcher[];
  baseMult: number; // Enemy team power multiplier scaling by stage
  enemyModels: string[]; // Visible enemy sabermetric model IDs
}

export type AtBatOutcome =
  | 'K'
  | 'OUT'
  | 'DP'
  | 'SF'
  | 'SAC'
  | 'BB'
  | '1B'
  | '2B'
  | '3B'
  | 'HR';

export interface OutcomeProbabilities {
  K: number;
  OUT: number;
  SF: number;
  SAC: number;
  BB: number;
  '1B': number;
  '2B': number;
  '3B': number;
  HR: number;
}

export type OffenseApproach = 'fastball' | 'breaking' | 'balanced' | 'bunt';
export type DefenseApproach = 'fastball' | 'breaking' | 'balanced';

export interface TriggerStep {
  sourceId: string;
  sourceName: string;
  type: 'add' | 'mult' | 'rule';
  label: string;
}

export interface ClashCalculation {
  offBase: number;
  defBase: number;
  offAdd: number;
  defAdd: number;
  offMult: number;
  defMult: number;
  offFinal: number;
  defFinal: number;
  delta: number;
  probs: OutcomeProbabilities;
  triggers: TriggerStep[];
  isBuntMode: boolean;
  canSacFly: boolean;
  canBunt: boolean;
  pitchGuessLabel?: string;
}

export interface BaseRunners {
  first: Batter | null;
  second: Batter | null;
  third: Batter | null;
}

export interface ActiveAtBatModifiers {
  playedCardIds: string[];
  offPowerAdd: number;
  defPowerAdd: number;
  offMult: number;
  defMult: number;
  conBonus: number;
  eyeBonus: number;
  pwrBonus: number;
  stfBonus: number;
  ctlBonus: number;
  kWeightAdd: number;
  bbWeightAdd: number;
  noStrikeout: boolean;
  forceBuntSuccess: boolean;
  buntBonus: number;
  bunt1BBonus: number;
  dpRateOverride: number | null;
  extraBaseOnHit: boolean;
  halveEnemy1B2B: boolean;
  halveEnemyHR2B: boolean;
  launchAngleCard: boolean;
  revealPitch: boolean;
  forceGuessWin: boolean;
  noHR: boolean;
  pinchMaxStats: boolean;
  stealBonus: number;
  blockEnemySteal: boolean;
  retriggerRightModels: boolean;
  doubleDefenseModels: boolean;
  healOnOut: boolean;
  debuffEnemyNextOnOut: boolean;
  energyRefundOnBBOrK: boolean;
  drawOnBB: boolean;
  energyAllInUsed: number;
}

export interface PlayLogEntry {
  id: string;
  inningText: string;
  text: string;
  outcome?: AtBatOutcome;
  runsScored?: number;
  isHighlight?: boolean;
}

export interface BatterMatchStat {
  batterId: string;
  name: string;
  position: LineupSlotRole;
  order: number;
  ab: number;
  h: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
  sfSac: number;
}

export interface PitcherMatchStat {
  pitcherId: string;
  name: string;
  role: PitcherRole;
  bf: number;
  outsRecorded: number;
  h: number;
  hr: number;
  bb: number;
  k: number;
  er: number;
}

export interface TeamBoxTotals {
  hits: number;
  hr: number;
  bb: number;
  k: number;
  sfSac: number;
  dp: number;
}

export interface MatchSummaryStats {
  playerTotals: TeamBoxTotals;
  enemyTotals: TeamBoxTotals;
  batterStats: BatterMatchStat[];
  pitcherStats: PitcherMatchStat[];
  tacticsPlayed: number;
  guessHits: number;
  guessTotal: number;
}

export type AutoSimMode = 'off' | 'clutch' | 'full';

export interface MatchRecord {
  stage: number;
  stageLabel: string;
  enemyName: string;
  playerScore: number;
  enemyScore: number;
  won: boolean;
  playerHits: number;
  enemyHits: number;
  playerHr: number;
}

export interface RosterTransaction {
  id: string;
  stageLabel: string;
  category: 'draft' | 'batter' | 'pitcher' | 'model';
  text: string;
}

export interface SeasonBatterStat {
  batterId: string;
  name: string;
  position: FieldPosition;
  games: number;
  ab: number;
  h: number;
  hr: number;
  rbi: number;
  bb: number;
  k: number;
  sfSac: number;
}

export interface SeasonPitcherStat {
  pitcherId: string;
  name: string;
  role: PitcherRole;
  appearances: number;
  outsRecorded: number;
  h: number;
  hr: number;
  bb: number;
  k: number;
  er: number;
}

export interface MatchState {
  enemyTeam: EnemyTeam;
  maxInnings: InningLength;
  inning: number;
  /** true = 我方後攻（主隊，打下半局）；false = 我方先攻（客隊，打上半局） */
  playerIsHome: boolean;
  isPlayerOffense: boolean;
  outs: number;
  playerScore: number;
  enemyScore: number;
  inningScoresPlayer: number[];
  inningScoresEnemy: number[];
  bases: BaseRunners;

  playerBatterIndex: number;
  enemyBatterIndex: number;

  playerPitchers: Pitcher[];
  activePlayerPitcherIdx: number;
  enemyPitchers: Pitcher[];
  activeEnemyPitcherIdx: number;

  energy: number;
  maxEnergy: number;
  drawPile: TacticCardInstance[];
  hand: TacticCardInstance[];
  discardPile: TacticCardInstance[];

  /** Per-half-inning & per-match dynamic counters */
  halfInningWalks: number;
  halfInningOnBase: number;
  halfInningConsecutiveOnBase: number;
  halfInningOutsByK: number;
  halfInningEnergyRefunds: number;
  matchWalksMult: number;
  matchTeamPowerAdd: number;
  nextBatterPowerBonus: number;
  nextBatterMultBonus: number;
  enemyNextDebuff: number;
  enemyRunsSinceRetaliation: number;
  enemyRetaliationActive: boolean;
  bossCloserTriggered: boolean;
  halfInningPowerBonus: number;
  playerPitcherOutStreak: number;
  cardsPlayedThisAb: number;

  /** Current at-bat hidden intent & read-mind scouting memory */
  enemyActualPitch: PitchType;
  enemyBatterWeakness: PitchType;
  /** 敵方目前投手近幾球配球紀錄（換投時重置） */
  enemyPitchHistory?: PitchType[];
  /** 敵方各打者整場固定弱點對照表 */
  enemyBatterWeaknesses?: Record<string, PitchType>;
  /** 本場已試探或暗號識破揭露弱點的敵方打者 ID 清單 */
  revealedEnemyBatterIds?: string[];
  pitchRevealed: boolean;
  enemyActiveTactic: EnemyActiveTactic | null;

  abMods: ActiveAtBatModifiers;
  autoSimMode: AutoSimMode;
  autoPauseReason: string | null;
  lastResultBanner: {
    title: string;
    subtitle: string;
    outcome: AtBatOutcome;
    guessResult?: 'hit' | 'miss' | 'neutral';
    triggers: TriggerStep[];
  } | null;
  logs: PlayLogEntry[];
  stats: MatchSummaryStats;
  finished: boolean;
  playerWon: boolean;
  matchGoldEarned: number;
}

export interface ShopState {
  models: SabermetricModel[];
  batters: Batter[]; // 3 batters!
  pitcher: Pitcher | null; // 1 pitcher!
  tactics: TacticCardDef[];
  rerollCost: number;
  upgradeUsed: boolean;
  removeUsed: boolean;
  /** 25% 機率刷出的高稀有「工具人轉型特訓（UT 資格證）」是否出現於本輪商店 */
  utTrainingAvailable?: boolean;
  utTrainingUsed?: boolean;
  lastRewardBreakdown: {
    base: number;
    runDiff: number;
    warBonus: number;
    interest: number;
    extraGold: number;
    total: number;
  } | null;
}

export type GameScreen = 'title' | 'draft' | 'match' | 'shop' | 'victory' | 'gameover';

export interface RunState {
  screen: GameScreen;
  theme: ThemeId;
  inningLength: InningLength;
  difficulty: DifficultyId;
  soundEnabled: boolean;

  seed: string;
  rngStep: number;

  stage: number; // 1..6 Regular, 7..9 Playoffs, 10+ Endless
  wins: number;
  losses: number;
  endlessMode: boolean;

  gold: number;
  warScore: number;
  redraftsLeft: number;

  lineup: Batter[]; // 9 batters (1C, 4IF, 3OF, 1DH) in batting order 1..9
  pitchers: Pitcher[]; // 3 pitchers (1 SP, 2 RP/CP)
  models: SabermetricModel[]; // max 5
  deck: TacticCardInstance[];

  match: MatchState | null;
  shop: ShopState | null;

  /** Season-long summary tracking */
  matchHistory: MatchRecord[];
  rosterTransactions: RosterTransaction[];
  seasonBatterStats: Record<string, SeasonBatterStat>;
  seasonPitcherStats: Record<string, SeasonPitcherStat>;
}
