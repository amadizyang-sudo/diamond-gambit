export type ThemeId = 'retro' | 'statcast' | 'pixel';
export type LayoutMode = 'desktop' | 'mobile';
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

/** 球團特訓徽章（每名球員最多 1 個） */
export type TrainingBadge = 'model_contract' | 'tactic_commander' | 'clutch_master' | 'two_way_aura';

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
  /** 左右開弓特訓（單手打者轉為 S 且 CON +8） */
  switchHitterTrained?: boolean;
  /** 球探暗號特訓（站上二壘時全隊免費揭露 100% 敵投球路） */
  stealSignTrained?: boolean;
  /** 特訓徽章（最多 1 個） */
  trainingBadge?: TrainingBadge;
  /** 模範生合約減免金額（被其他徽章覆蓋時用以還原身價） */
  modelContractDiscount?: number;
  /** Runtime slot role in lineup (C, IF, OF, or DH) */
  slotRole?: LineupSlotRole;
  /** Temporary bonus stats for current match */
  matchPowerBonus?: number;
  nextAbBonus?: number;
  nextAbConBonus?: number;
  /** Whether this batter entered the current match via pinch-hit */
  pinchHitEntered?: boolean;
  /** True only for the first at-bat immediately after entering via pinch-hit */
  pinchHitFirstAb?: boolean;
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
  /** 鋼鐵手臂肌力訓練（STA +25 且體力衰減閾值降至 25%） */
  ironArmTrained?: boolean;
  /** 特訓徽章（最多 1 個） */
  trainingBadge?: TrainingBadge;
  /** 模範生合約減免金額（被其他徽章覆蓋時用以還原身價） */
  modelContractDiscount?: number;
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

/** 球團特訓改造券（共 8 張） */
export type TrainingVoucherId =
  | 'V_UT_CONVERT'
  | 'V_SWITCH_HITTER'
  | 'V_STEAL_SIGN'
  | 'V_IRON_ARM'
  | 'V_BADGE_MODEL_CONTRACT'
  | 'V_BADGE_TACTIC_COMMANDER'
  | 'V_BADGE_CLUTCH_MASTER'
  | 'V_BADGE_TWO_WAY_AURA';

/** 特訓券可指定的對象類型 */
export type VoucherTargetKind = 'batter' | 'pitcher';

export interface TrainingVoucherDef {
  id: TrainingVoucherId;
  name: string;
  price: number;
  desc: string;
  isBadge: boolean;
  badgeType?: TrainingBadge;
  /** 可指定的對象類型 */
  targets: VoucherTargetKind[];
}

/** 特訓券指定目標（先發打者 / 板凳打者 / 投手） */
export type VoucherTarget =
  | { kind: 'lineup'; index: number }
  | { kind: 'bench' }
  | { kind: 'pitcher'; index: number };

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
  side?: 'off' | 'def';
}

export interface ClashSideBreakdown {
  baseFormula: string;
  baseValue: number;
  addTotal: number;
  multTotal: number;
  guessMult: number;
  finalValue: number;
  statItems: string[];
  addItems: string[];
  multItems: string[];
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
  offBreakdown: ClashSideBreakdown;
  defBreakdown: ClashSideBreakdown;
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
  /** T10 代打奇兵：本打席解鎖／不消耗本場代打次數 */
  freePinchHitUnlocked: boolean;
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

  /** 單場比賽用先發打線與板凳（代打僅影響本場，賽後自動還原原先發與板凳） */
  matchLineup: Batter[];
  matchBench: Batter | null;
  /** 本場是否已消耗過關鍵代打（每場限 1 次，T10 可解鎖／免費化） */
  pinchHitUsed: boolean;
  /** 左右病精算師方針：是否已使用本場額外免費代打 */
  doctrineExtraPinchHitUsed?: boolean;
  /** 上壘魔球主義方針：是否已觸發本場首次保送 +2G */
  doctrineFirstWalkGoldUsed?: boolean;
  /** 緊急捕手防呆標記（代打換下 C 且全隊無其他合法 C 補位時，守備基礎壓制力 -10） */
  emergencyCatcher: boolean;

  playerPitchers: Pitcher[];
  activePlayerPitcherIdx: number;
  /** 本場已更換牛棚次數（上限 3 次） */
  pitcherSwitchesUsed: number;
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
  halfInningEnemyCtlAdd?: number;
  halfInningTeamDefAdd?: number;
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
  /** 敵投體力 < 40% 時觸發的肢體語言氣泡提示（70% 機率顯示，Stage 5 迷霧除外） */
  enemyBodyLanguageTell?: string | null;
  /** 敵方本場已完成的打席數（用於判斷第 2 輪打線循環自動情蒐） */
  enemyPlateAppearances?: number;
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
  /** 本輪商店隨機刷出的球團特訓改造券（1 張，刷新時若未購買會重抽） */
  trainingVoucher: TrainingVoucherDef | null;
  trainingVoucherUsed: boolean;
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

export type DoctrineId =
  | 'obp_moneyball'
  | 'small_market_gm'
  | 'launch_angle'
  | 'small_ball'
  | 'platoon_analytics';

export interface DoctrineDef {
  id: DoctrineId;
  name: string;
  tag: string;
  starterModelId: string;
  starterCardId: string;
  passiveTitle: string;
  passiveDesc: string;
  synergyDesc: string;
  recommendedLineupStyle: 'OBP_SPEED' | 'POWER' | 'MODERN' | 'TRADITIONAL';
}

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

  /** 球團董事會任命：本局抽出的 3 個候選建隊方針與目前選定方針 */
  doctrineOptions?: DoctrineId[];
  doctrineId?: DoctrineId;
  /** 選秀室動態替換用的第 13 張主題戰術卡 UID */
  doctrineStarterCardUid?: string;

  lineup: Batter[]; // 9 batters (1C, 4IF, 3OF, 1DH) in batting order 1..9
  bench: Batter | null; // 1 bench batter (half-cost, team_* aura active, 1 pinch hit/match)
  pitchers: Pitcher[]; // 4 pitchers (1 SP, 2 RP, 1 CP)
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
