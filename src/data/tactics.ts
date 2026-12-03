import { TacticCardDef, TacticCardInstance } from '../types/game';

export const TACTIC_CARDS: TacticCardDef[] = [
  {
    id: 'T01',
    offName: '精準揮擊',
    defName: '穩定控球',
    cost: 1,
    rarity: 'common',
    offDesc: '本打席進攻威力 +20，擊球 CON +15',
    defDesc: '本打席壓制力 +20，控球 CTL +15',
    upgradeDesc: '威力／壓制力加成提升至 +35',
    shopPrice: 3,
  },
  {
    id: 'T02',
    offName: '耐心等球',
    defName: '邊角引誘',
    cost: 1,
    rarity: 'common',
    offDesc: '選球 EYE +30（拉高保送率）；若獲得保送抽 1 張牌',
    defDesc: '球威 STF +15，三振權重額外 +12',
    upgradeDesc: '觸發保送／三振時額外回復 1 點能量',
    shopPrice: 3,
  },
  {
    id: 'T03',
    offName: '全力拉打',
    defName: '內角火球',
    cost: 1,
    rarity: 'common',
    offDesc: '長打 PWR +35、倍率 ×1.25，但三振權重 +15',
    defDesc: '球威 STF +35、壓制倍率 ×1.25，但保送權重 +12',
    upgradeDesc: '負面機率懲罰減半',
    shopPrice: 3,
  },
  {
    id: 'T04',
    offName: '強迫觸擊',
    defName: '雙殺布陣',
    cost: 1,
    upgradedCost: 0,
    rarity: 'common',
    offDesc: '短打 SAC 與內安權重 +35、失敗歸零，並回復 1 點能量',
    defDesc: '一壘有人時，滾地出局雙殺率直接拉升至 85%',
    upgradeDesc: '費用降為 0，且突襲內安權重再 +15',
    shopPrice: 3,
  },
  {
    id: 'T05',
    offName: '積極盜壘',
    defName: '牽制壓迫',
    cost: 1,
    rarity: 'common',
    offDesc: '立即嘗試盜壘，成功後本打席進攻倍率 ×1.3',
    defDesc: '扣除敵方本打席進攻威力 -25，並封鎖敵方盜壘',
    upgradeDesc: '進攻盜壘成功率 +20%；守備壓制增至 -40',
    shopPrice: 3,
  },
  {
    id: 'T06',
    offName: '球探情蒐',
    defName: '暗號識破',
    cost: 0,
    rarity: 'common',
    offDesc: '立即揭露敵方 100% 確定球路，並抽 1 張牌',
    defDesc: '立即揭露敵方打者弱點球路，並抽 1 張牌',
    upgradeDesc: '額外多抽 1 張牌（共抽 2 張）',
    shopPrice: 4,
  },
  {
    id: 'T07',
    offName: '打帶跑戰術',
    defName: '外野趨前',
    cost: 1,
    rarity: 'uncommon',
    offDesc: '壘上有人時，所有安打額外多推進 1 壘，威力 +15',
    defDesc: '本打席敵方一壘／二壘安打權重減半並轉移至出局',
    upgradeDesc: '進攻威力升至 +30；守備壓制額外 +20',
    shopPrice: 4,
  },
  {
    id: 'T08',
    offName: '兩好球纏鬥',
    defName: '滑球吊打',
    cost: 1,
    rarity: 'uncommon',
    offDesc: '本打席絕不被三振（K 機率全數轉至 BB 與 1B）',
    defDesc: '若本打席使對手出局，我方投手回復 15% 體力',
    upgradeDesc: '同時獲得 ×1.2 攻守倍率',
    shopPrice: 4,
  },
  {
    id: 'T09',
    offName: '仰角革命',
    defName: '伸卡滾地',
    cost: 2,
    upgradedCost: 1,
    rarity: 'uncommon',
    offDesc: '將本打席所有 1B 權重合併至 2B 與 HR，倍率 ×1.5',
    defDesc: '敵方 HR 與 2B 權重減半，強制轉為滾地出局',
    upgradeDesc: '費用降為 1',
    shopPrice: 5,
  },
  {
    id: 'T10',
    offName: '代打奇兵',
    defName: '緊急換投',
    cost: 1,
    rarity: 'uncommon',
    offDesc: '本打席打者臨時套用全隊最高 PWR 與 CON 數值',
    defDesc: '本打席我方投手壓制倍率 ×1.4 並回復 10% 體力',
    upgradeDesc: '額外獲得 ×1.3 倍率',
    shopPrice: 5,
  },
  {
    id: 'T11',
    offName: '滿壘大爆發',
    defName: '危機拆彈',
    cost: 2,
    upgradedCost: 1,
    rarity: 'rare',
    offDesc: '壘上每有 1 位跑者，進攻倍率額外 +0.4x（滿壘 +1.2x）',
    defDesc: '壘上每有 1 位跑者，壓制倍率額外 +0.4x（滿壘 +1.2x）',
    upgradeDesc: '費用降為 1',
    shopPrice: 5,
  },
  {
    id: 'T12',
    offName: '總教練抗議',
    defName: '喊暫停穩軍心',
    cost: 0,
    rarity: 'rare',
    offDesc: '棄掉所有手牌重抽等量張數，本半局剩下打席威力 +10',
    defDesc: '立即回復目前投手 25% 體力並抽 2 張牌',
    upgradeDesc: '額外獲得 +1 指揮能量',
    shopPrice: 5,
  },
  {
    id: 'T13',
    offName: '連打氣勢',
    defName: '連續威壓',
    cost: 1,
    rarity: 'rare',
    offDesc: '本半局每已上壘 1 人，威力 +25 且倍率 ×1.15',
    defDesc: '本半局每已抓下 1 出局，壓制力 +25 且倍率 ×1.15',
    upgradeDesc: '每層倍率強化為 ×1.25',
    shopPrice: 5,
  },
  {
    id: 'T14',
    offName: '魔球精算',
    defName: '數據配球',
    cost: 2,
    upgradedCost: 1,
    rarity: 'rare',
    offDesc: '本打席最右側 2 個數據分析模型額外再觸發一次',
    defDesc: '本打席套用所有防禦／通用模型效果雙倍倍率',
    upgradeDesc: '費用降為 1',
    shopPrice: 6,
  },
  {
    id: 'T15',
    offName: '假點真打',
    defName: '暴投陷阱',
    cost: 1,
    rarity: 'uncommon',
    offDesc: '強制將球路預測視為「猜中 (×1.5)」，但本打席無法 HR',
    defDesc: '若本打席敵方出局，敵方下個打席進攻威力 -30',
    upgradeDesc: '移除進攻端無法全壘打的限制',
    shopPrice: 4,
  },
  {
    id: 'T16',
    offName: '孤注一擲',
    defName: '九局關門',
    cost: 2,
    rarity: 'legendary',
    offDesc: '消耗全部剩餘能量，每點提供 ×1.6 進攻倍率',
    defDesc: '消耗全部剩餘能量，每點提供 ×1.6 壓制倍率',
    upgradeDesc: '每點能量改提供 ×1.85 倍率',
    shopPrice: 6,
  },
];

export const TACTIC_MAP: Record<string, TacticCardDef> = Object.fromEntries(
  TACTIC_CARDS.map((c) => [c.id, c])
);

let cardUidCounter = 1;
export function createCardInstance(defId: string, upgraded = false): TacticCardInstance {
  return {
    uid: `card_${Date.now()}_${cardUidCounter++}`,
    defId,
    upgraded,
  };
}

export function createStarterDeck(): TacticCardInstance[] {
  const starterIds = [
    'T01', 'T01', 'T01',
    'T02', 'T02', 'T02',
    'T03', 'T03',
    'T04', 'T04',
    'T05',
    'T06',
  ];
  return starterIds.map((id) => createCardInstance(id));
}

export function getCardCost(card: TacticCardInstance): number {
  const def = TACTIC_MAP[card.defId];
  if (!def) return 1;
  if (card.upgraded && def.upgradedCost !== undefined) return def.upgradedCost;
  return def.cost;
}
