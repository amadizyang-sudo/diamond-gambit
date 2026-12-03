import { Batter, EnemyTeam, FieldPosition, Pitcher } from '../types/game';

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
    const heartBoost = isHeart ? 10 : idx < 2 ? 4 : -4;
    const pwrMod = style === 'power' || style === 'empire' ? (isHeart ? 18 : 8) : style === 'speed' ? -10 : 0;
    const spdMod = style === 'speed' ? 22 : style === 'power' ? -10 : 0;
    const conMod = style === 'empire' ? 12 : style === 'defense' ? 6 : 0;

    return {
      id: `${prefix}_B${idx + 1}`,
      name: `${prefix}${n}`,
      nickname: style === 'empire' ? '全明星' : '主力',
      position: positions[idx],
      bats: idx % 3 === 0 ? 'L' : 'R',
      tag: isHeart ? '中心打線' : '先發打者',
      cost: Math.round(baseStat / 12),
      con: Math.min(98, Math.max(35, baseStat + heartBoost + conMod)),
      eye: Math.min(95, Math.max(35, baseStat - 2 + (idx < 2 ? 10 : 0))),
      pwr: Math.min(99, Math.max(30, baseStat + heartBoost + pwrMod)),
      spd: Math.min(98, Math.max(30, baseStat + spdMod)),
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
      stf: baseStf + 4,
      ctl: baseCtl - 2,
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
      stf: superCloser ? 122 : baseStf + 10,
      ctl: superCloser ? 95 : baseCtl + 4,
      sta: 50,
      fastballRate: superCloser ? 82 : 68,
      passiveId: 'enemy_cp',
      passiveDesc: superCloser ? '壓制力 125 的火球終結者' : '敵方守護神',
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
    teamCostRating: 38,
    quirkTitle: '新秀熱身賽',
    quirkDesc: '均衡型年輕球隊，無負面場地詞條，適合熟悉攻守機率條與猜拳。',
    quirkId: 'rookie_warm',
    batters: makeEnemyLineup('港口', 52, 'balanced'),
    pitchers: makeEnemyPitchers('港口', 55, 56),
  },
  {
    id: 'E2',
    stage: 2,
    stageLabel: '例行賽 第 2 戰',
    isPlayoff: false,
    name: '紅土鐵壁守備隊',
    teamCostRating: 44,
    quirkTitle: '內野銅牆鐵壁',
    quirkDesc: '我方場內出局雙殺率 +35%，且一壘安打權重略降（鼓勵長打或保送）。',
    quirkId: 'iron_defense',
    batters: makeEnemyLineup('鐵壁', 57, 'defense'),
    pitchers: makeEnemyPitchers('鐵壁', 58, 66),
  },
  {
    id: 'E3',
    stage: 3,
    stageLabel: '例行賽 第 3 戰',
    isPlayoff: false,
    name: '閃電盜壘軍團',
    teamCostRating: 48,
    quirkTitle: '閃電推進戰術',
    quirkDesc: '敵方跑者只要上壘，下個打席前有 50% 機率自動盜二壘（可用牽制卡封鎖）。',
    quirkId: 'speed_demons',
    batters: makeEnemyLineup('閃電', 60, 'speed'),
    pitchers: makeEnemyPitchers('閃電', 63, 60),
  },
  {
    id: 'E4',
    stage: 4,
    stageLabel: '例行賽 第 4 戰',
    isPlayoff: false,
    name: '老派重砲工會',
    teamCostRating: 54,
    quirkTitle: '中心核彈打線',
    quirkDesc: '敵方第 3～5 棒全壘打權重翻倍，考驗我方配球壓制與危機換投。',
    quirkId: 'slugger_guild',
    batters: makeEnemyLineup('重砲', 64, 'power'),
    pitchers: makeEnemyPitchers('重砲', 66, 62),
  },
  {
    id: 'E5',
    stage: 5,
    stageLabel: '例行賽 第 5 戰',
    isPlayoff: false,
    name: '蝴蝶球馬戲團',
    teamCostRating: 58,
    quirkTitle: '迷霧魔球',
    quirkDesc: '敵方王牌球路傾向完全隱藏（顯示 ??%），需靠球探情蒐或全面應對破解。',
    quirkId: 'knuckle_fog',
    batters: makeEnemyLineup('馬戲', 66, 'balanced'),
    pitchers: makeEnemyPitchers('馬戲', 68, 72, false, true),
  },
  {
    id: 'E6',
    stage: 6,
    stageLabel: '例行賽 最終戰',
    isPlayoff: false,
    name: '魔球宿敵・數據分析院',
    teamCostRating: 62,
    quirkTitle: '雙重進階模型',
    quirkDesc: '敵方自帶進階數據光環：壘上有人時攻守威力額外 ×1.25。',
    quirkId: 'analytics_rival',
    batters: makeEnemyLineup('數據', 69, 'balanced'),
    pitchers: makeEnemyPitchers('數據', 72, 74),
  },
  {
    id: 'E7',
    stage: 7,
    stageLabel: '季後賽・分區系列賽 (ALDS)',
    isPlayoff: true,
    name: '左投地獄軍團',
    teamCostRating: 72,
    quirkTitle: 'BOSS：全左投封鎖',
    quirkDesc: '敵方先發與牛棚全為頂級左投，且我方左打者基礎威力 -20！',
    quirkId: 'boss_lefty_hell',
    batters: makeEnemyLineup('左獄', 73, 'lefty'),
    pitchers: makeEnemyPitchers('左獄', 78, 76, true),
  },
  {
    id: 'E8',
    stage: 8,
    stageLabel: '季後賽・聯盟冠軍賽 (ALCS)',
    isPlayoff: true,
    name: '火球終結者帝國',
    teamCostRating: 80,
    quirkTitle: 'BOSS：鐵幕關門',
    quirkDesc: '比賽後半段強制換上壓制力破百的火球終結者，且我方每半局指揮能量上限 -1（降為 2）。',
    quirkId: 'boss_closer_empire',
    batters: makeEnemyLineup('帝國', 77, 'power'),
    pitchers: makeEnemyPitchers('帝國', 80, 78, false, false, true),
  },
  {
    id: 'E9',
    stage: 9,
    stageLabel: '世界大賽 (WORLD SERIES)',
    isPlayoff: true,
    name: '邪惡豪門星艦隊',
    teamCostRating: 95,
    quirkTitle: 'FINAL BOSS：豪門反擊',
    quirkDesc: '全明星高薪打線！每失掉 2 分即觸發「豪門反擊」，下個守備局敵方全隊進攻倍率 ×1.35！',
    quirkId: 'boss_evil_empire',
    batters: makeEnemyLineup('星艦', 82, 'empire'),
    pitchers: makeEnemyPitchers('星艦', 86, 84),
  },
];

export function getEnemyForStage(stage: number): EnemyTeam {
  if (stage <= ENEMY_TEAMS.length) {
    const base = ENEMY_TEAMS[stage - 1];
    return {
      ...base,
      batters: base.batters.map((b) => ({ ...b })),
      pitchers: base.pitchers.map((p) => ({ ...p, currentStamina: p.sta })),
    };
  }
  // 無盡模式動態縮放
  const extra = stage - 9;
  const scale = 84 + extra * 5;
  return {
    id: `ENDLESS_${stage}`,
    stage,
    stageLabel: `無盡魔球賽季 第 ${extra} 戰`,
    isPlayoff: true,
    name: `全明星傳奇聯隊 Lv.${extra}`,
    teamCostRating: 100 + extra * 10,
    quirkTitle: '無盡超載：全屬性增幅',
    quirkDesc: `敵方全明星持續進化（第 ${extra} 階），每失 2 分觸發豪門反擊 ×1.35！`,
    quirkId: 'boss_evil_empire',
    batters: makeEnemyLineup(`傳奇${extra}`, Math.min(96, scale), 'empire'),
    pitchers: makeEnemyPitchers(`傳奇${extra}`, Math.min(115, scale + 6), Math.min(105, scale + 2)),
  };
}
