import { Batter, DifficultyId, EnemyModelDef, EnemyTeam, FieldPosition, Pitcher } from '../types/game';

export const ENEMY_MODELS: Record<string, EnemyModelDef> = {
  EM_RISP: {
    id: 'EM_RISP',
    name: '季後賽大心臟',
    desc: '得點圈有人時，敵方攻守倍率額外 ×1.25',
  },
  EM_SCOUT: {
    id: 'EM_SCOUT',
    name: '頂級情蒐部門',
    desc: '我方選全面應對／穩健配球（或自動模擬）時，敵方威力 ×1.22',
  },
  EM_MONEY: {
    id: 'EM_MONEY',
    name: '豪門金錢攻勢',
    desc: '敵方全隊攻守基礎威力永久 +18',
  },
  EM_CLUTCH_BP: {
    id: 'EM_CLUTCH_BP',
    name: '鐵壁後半段',
    desc: '最後一局（含延長賽）敵方攻守倍率 ×1.30',
  },
  EM_HEART: {
    id: 'EM_HEART',
    name: '中心核彈連線',
    desc: '敵方第 3～5 棒上場打擊倍率 ×1.35',
  },
  EM_LOCKDOWN: {
    id: 'EM_LOCKDOWN',
    name: '王牌配球室',
    desc: '若我方本打席未打出戰術卡，敵方投手壓制力額外 +20',
  },
};

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  shortLabel: string;
  desc: string;
  enemyMultFactor: number;
  tacticChance: number;
  tacticOffMult: number;
  tacticDefMult: number;
  winBaseGold: number;
  lossBaseGold: number;
  extraModelOffset: number; // rookie: fewer enemy models, hof: +1 earlier
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  rookie: {
    id: 'rookie',
    label: '新秀級',
    shortLabel: '新秀',
    desc: '敵方倍率溫和、戰術頻率低，適合輕鬆體驗構築',
    enemyMultFactor: 0.88,
    tacticChance: 0.16,
    tacticOffMult: 1.25,
    tacticDefMult: 1.2,
    winBaseGold: 8,
    lossBaseGold: 4,
    extraModelOffset: -1,
  },
  pro: {
    id: 'pro',
    label: '大聯盟級',
    shortLabel: '大聯盟',
    desc: '推薦標準！敵方具備數據模型與關鍵戰術，需靠經營與手動操作破局',
    enemyMultFactor: 1.0,
    tacticChance: 0.48,
    tacticOffMult: 1.55,
    tacticDefMult: 1.45,
    winBaseGold: 8,
    lossBaseGold: 4,
    extraModelOffset: 0,
  },
  hof: {
    id: 'hof',
    label: '魔球煉獄',
    shortLabel: '煉獄',
    desc: '硬核挑戰！敵方高倍率＋提前裝備模型＋高頻關鍵戰術＋緊縮獎金',
    enemyMultFactor: 1.18,
    tacticChance: 0.68,
    tacticOffMult: 1.72,
    tacticDefMult: 1.6,
    winBaseGold: 7,
    lossBaseGold: 3,
    extraModelOffset: 1,
  },
};

function makeEnemyLineup(
  prefix: string,
  baseStat: number,
  style: 'balanced' | 'defense' | 'speed' | 'power' | 'lefty' | 'empire'
): Batter[] {
  const positions: FieldPosition[] = ['OF', 'IF', 'OF', 'IF', 'C', 'IF', 'OF', 'IF', 'OF'];
  const names = [
    '一棒先鋒', '二棒推進手', '三棒強打', '四棒主砲', '五棒重擊',
    '六棒中堅', '七棒伏兵', '八棒守備', '九棒伏筆',
  ];

  return names.map((n, idx) => {
    const isHeart = idx >= 2 && idx <= 4;
    const heartBoost = isHeart ? 11 : idx < 2 ? 5 : -3;
    const pwrMod = style === 'power' || style === 'empire' ? (isHeart ? 18 : 8) : style === 'speed' ? -8 : 0;
    const spdMod = style === 'speed' ? 22 : style === 'power' ? -8 : 0;
    const conMod = style === 'empire' ? 12 : style === 'defense' ? 7 : 0;

    return {
      id: `${prefix}_B${idx + 1}`,
      name: `${prefix}${n}`,
      nickname: style === 'empire' ? '全明星' : '主力',
      position: positions[idx],
      bats: idx % 3 === 0 ? 'L' : 'R',
      tag: isHeart ? '中心打線' : '先發打者',
      cost: Math.round(baseStat / 12),
      con: Math.min(98, Math.max(38, baseStat + heartBoost + conMod)),
      eye: Math.min(96, Math.max(38, baseStat + (idx < 2 ? 12 : 0))),
      pwr: Math.min(99, Math.max(35, baseStat + heartBoost + pwrMod)),
      spd: Math.min(98, Math.max(32, baseStat + spdMod)),
      passiveId: 'enemy_none',
      passiveDesc: isHeart ? '敵方中心打線主力' : '敵方先發打線',
    };
  });
}

function makeEnemyPitchers(
  prefix: string,
  baseStf: number,
  baseCtl: number,
  allLefty = false,
  knuckle = false,
  superCloser = false
): Pitcher[] {
  return [
    {
      id: `${prefix}_SP`,
      name: `${prefix}王牌先發`,
      role: 'SP',
      throws: allLefty ? 'L' : 'R',
      tag: knuckle ? '蝴蝶球王牌' : allLefty ? '頂級左投' : '先發王牌',
      cost: 7,
      stf: baseStf,
      ctl: baseCtl,
      sta: 105,
      fastballRate: knuckle ? 25 : 62,
      passiveId: 'enemy_sp',
      passiveDesc: '敵方先發王牌',
    },
    {
      id: `${prefix}_RP`,
      name: `${prefix}佈局中繼`,
      role: 'RP',
      throws: allLefty ? 'L' : 'R',
      tag: '中繼投手',
      cost: 6,
      stf: baseStf + 6,
      ctl: baseCtl + 2,
      sta: 55,
      fastballRate: 45,
      passiveId: 'enemy_rp',
      passiveDesc: '敵方牛棚中繼',
    },
    {
      id: `${prefix}_CP`,
      name: superCloser ? '火球終結者・鐵幕' : `${prefix}守護神`,
      role: 'CP',
      throws: allLefty ? 'L' : 'R',
      tag: superCloser ? '終極 Boss 守護神' : '終結者',
      cost: 9,
      stf: superCloser ? 124 : baseStf + 12,
      ctl: superCloser ? 98 : baseCtl + 6,
      sta: 50,
      fastballRate: superCloser ? 82 : 68,
      passiveId: 'enemy_cp',
      passiveDesc: superCloser ? '壓制力破百的火球終結者' : '敵方守護神',
    },
  ];
}

export const ENEMY_TEAMS: EnemyTeam[] = [
  {
    id: 'E1',
    stage: 1,
    stageLabel: '例行賽 第 1 戰',
    isPlayoff: false,
    name: '港口新秀隊',
    teamCostRating: 43,
    quirkTitle: '新秀熱身賽',
    quirkDesc: '均衡型年輕球隊，無負面場地詞條，適合熟悉攻守機率條與猜拳。',
    quirkId: 'rookie_warm',
    baseMult: 1.0,
    enemyModels: [],
    batters: makeEnemyLineup('港口', 55, 'balanced'),
    pitchers: makeEnemyPitchers('港口', 58, 58),
  },
  {
    id: 'E2',
    stage: 2,
    stageLabel: '例行賽 第 2 戰',
    isPlayoff: false,
    name: '紅土鐵壁守備隊',
    teamCostRating: 49,
    quirkTitle: '內野銅牆鐵壁',
    quirkDesc: '我方場內出局雙殺率 +35%，且一壘安打權重略降（鼓勵長打或保送）。',
    quirkId: 'iron_defense',
    baseMult: 1.08,
    enemyModels: ['EM_LOCKDOWN'],
    batters: makeEnemyLineup('鐵壁', 60, 'defense'),
    pitchers: makeEnemyPitchers('鐵壁', 62, 68),
  },
  {
    id: 'E3',
    stage: 3,
    stageLabel: '例行賽 第 3 戰',
    isPlayoff: false,
    name: '閃電盜壘軍團',
    teamCostRating: 53,
    quirkTitle: '閃電推進戰術',
    quirkDesc: '敵方跑者只要上壘，下個打席前有 50% 機率自動盜二壘（可用牽制卡封鎖）。',
    quirkId: 'speed_demons',
    baseMult: 1.16,
    enemyModels: ['EM_RISP'],
    batters: makeEnemyLineup('閃電', 64, 'speed'),
    pitchers: makeEnemyPitchers('閃電', 66, 64),
  },
  {
    id: 'E4',
    stage: 4,
    stageLabel: '例行賽 第 4 戰',
    isPlayoff: false,
    name: '老派重砲工會',
    teamCostRating: 59,
    quirkTitle: '中心核彈打線',
    quirkDesc: '敵方第 3～5 棒全壘打權重大幅提升，考驗我方配球壓制與危機換投。',
    quirkId: 'slugger_guild',
    baseMult: 1.24,
    enemyModels: ['EM_HEART', 'EM_SCOUT'],
    batters: makeEnemyLineup('重砲', 68, 'power'),
    pitchers: makeEnemyPitchers('重砲', 70, 66),
  },
  {
    id: 'E5',
    stage: 5,
    stageLabel: '例行賽 第 5 戰',
    isPlayoff: false,
    name: '蝴蝶球馬戲團',
    teamCostRating: 63,
    quirkTitle: '迷霧魔球',
    quirkDesc: '敵方王牌球路傾向完全隱藏（顯示 ??%），需靠球探情蒐或戰術卡破解。',
    quirkId: 'knuckle_fog',
    baseMult: 1.32,
    enemyModels: ['EM_LOCKDOWN', 'EM_CLUTCH_BP'],
    batters: makeEnemyLineup('馬戲', 70, 'balanced'),
    pitchers: makeEnemyPitchers('馬戲', 73, 76, false, true),
  },
  {
    id: 'E6',
    stage: 6,
    stageLabel: '例行賽 最終戰',
    isPlayoff: false,
    name: '魔球宿敵・數據分析院',
    teamCostRating: 69,
    quirkTitle: '雙重進階模型',
    quirkDesc: '敵方自帶進階數據光環：壘上有人時攻守威力額外 ×1.25，全面檢驗陣容！',
    quirkId: 'analytics_rival',
    baseMult: 1.4,
    enemyModels: ['EM_SCOUT', 'EM_RISP'],
    batters: makeEnemyLineup('數據', 73, 'balanced'),
    pitchers: makeEnemyPitchers('數據', 76, 78),
  },
  {
    id: 'E7',
    stage: 7,
    stageLabel: '季後賽・分區系列賽 (ALDS)',
    isPlayoff: true,
    name: '左投地獄軍團',
    teamCostRating: 77,
    quirkTitle: 'BOSS：全左投封鎖',
    quirkDesc: '敵方先發與牛棚全為頂級左投，且我方左打者基礎威力 -20！',
    quirkId: 'boss_lefty_hell',
    baseMult: 1.54,
    enemyModels: ['EM_LOCKDOWN', 'EM_SCOUT', 'EM_CLUTCH_BP'],
    batters: makeEnemyLineup('左獄', 77, 'lefty'),
    pitchers: makeEnemyPitchers('左獄', 82, 80, true),
  },
  {
    id: 'E8',
    stage: 8,
    stageLabel: '季後賽・聯盟冠軍賽 (ALCS)',
    isPlayoff: true,
    name: '火球終結者帝國',
    teamCostRating: 85,
    quirkTitle: 'BOSS：鐵幕關門',
    quirkDesc: '比賽後半段強制換上壓制力破百的火球終結者，且我方每半局指揮能量上限 -1（降為 2）。',
    quirkId: 'boss_closer_empire',
    baseMult: 1.68,
    enemyModels: ['EM_CLUTCH_BP', 'EM_HEART', 'EM_LOCKDOWN'],
    batters: makeEnemyLineup('帝國', 81, 'power'),
    pitchers: makeEnemyPitchers('帝國', 85, 82, false, false, true),
  },
  {
    id: 'E9',
    stage: 9,
    stageLabel: '世界大賽 (WORLD SERIES)',
    isPlayoff: true,
    name: '邪惡豪門星艦隊',
    teamCostRating: 100,
    quirkTitle: 'FINAL BOSS：豪門反擊',
    quirkDesc: '全明星高薪打線！每失掉 2 分即觸發「豪門反擊」，下個守備局敵方全隊進攻倍率 ×1.35！',
    quirkId: 'boss_evil_empire',
    baseMult: 1.84,
    enemyModels: ['EM_MONEY', 'EM_SCOUT', 'EM_HEART', 'EM_RISP'],
    batters: makeEnemyLineup('星艦', 86, 'empire'),
    pitchers: makeEnemyPitchers('星艦', 90, 88),
  },
];

const FALLBACK_MODELS_POOL = ['EM_SCOUT', 'EM_LOCKDOWN', 'EM_RISP', 'EM_HEART', 'EM_MONEY', 'EM_CLUTCH_BP'];

export function getEnemyForStage(stage: number, difficulty: DifficultyId = 'pro'): EnemyTeam {
  const diff = DIFFICULTY_CONFIGS[difficulty] ?? DIFFICULTY_CONFIGS.pro;

  let base: EnemyTeam;
  if (stage <= ENEMY_TEAMS.length) {
    base = ENEMY_TEAMS[stage - 1];
  } else {
    const extra = stage - 9;
    const scale = 86 + extra * 5;
    base = {
      id: `ENDLESS_${stage}`,
      stage,
      stageLabel: `無盡魔球賽季 第 ${extra} 戰`,
      isPlayoff: true,
      name: `全明星傳奇聯隊 Lv.${extra}`,
      teamCostRating: 105 + extra * 10,
      quirkTitle: '無盡超載：全屬性增幅',
      quirkDesc: `敵方全明星持續進化（第 ${extra} 階），每失 2 分觸發豪門反擊 ×1.35！`,
      quirkId: 'boss_evil_empire',
      baseMult: 1.9 + extra * 0.16,
      enemyModels: ['EM_MONEY', 'EM_SCOUT', 'EM_HEART', 'EM_CLUTCH_BP'],
      batters: makeEnemyLineup(`傳奇${extra}`, Math.min(98, scale), 'empire'),
      pitchers: makeEnemyPitchers(`傳奇${extra}`, Math.min(120, scale + 8), Math.min(110, scale + 4)),
    };
  }

  // 依難度調整敵方模型數量與基礎倍率
  let models = [...base.enemyModels];
  if (diff.extraModelOffset < 0) {
    models = models.slice(0, Math.max(0, models.length - 1));
  } else if (diff.extraModelOffset > 0 && stage >= 2) {
    const extraModel = FALLBACK_MODELS_POOL.find((id) => !models.includes(id));
    if (extraModel) models.push(extraModel);
  }

  const adjustedMult = Number(Math.max(0.92, base.baseMult * diff.enemyMultFactor).toFixed(2));

  return {
    ...base,
    baseMult: adjustedMult,
    enemyModels: models,
    batters: base.batters.map((b) => ({ ...b })),
    pitchers: base.pitchers.map((p) => ({ ...p, currentStamina: p.sta })),
  };
}
