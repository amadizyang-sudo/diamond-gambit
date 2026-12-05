import React, { useState } from 'react';
import {
  Batter,
  LineupSlotRole,
  Pitcher,
  RunState,
  SabermetricModel,
  TacticCardDef,
  VoucherTarget,
} from '../types/game';
import { TACTIC_MAP, getCardCost } from '../data/tactics';
import { ENEMY_MODELS, getEnemyForStage } from '../data/enemies';
import {
  TRAINING_BADGE_META,
  checkVoucherBatterEligibility,
  checkVoucherPitcherEligibility,
} from '../data/vouchers';
import { getTeamTotalCost } from '../engine/gameEngine';
import { LineupStyle } from '../utils/autoLineup';
import {
  formatSlotBadge,
  planBatterReplacement,
  resolveLineupSlotRole,
} from '../utils/positions';
import { PositionSwapModal } from './PositionSwapModal';
import {
  RefreshCw,
  Play,
  Coins,
  Sparkles,
  Wrench,
  Trash2,
  UserPlus,
  Cpu,
  Layers,
  ShieldAlert,
  Users,
  GripVertical,
  Wand2,
  ArrowLeftRight,
  Award,
} from 'lucide-react';

interface ShopViewProps {
  run: RunState;
  onBuyModel: (model: SabermetricModel) => void;
  onBuyBatter: (batter: Batter, replaceTarget: number | 'bench') => void;
  onBuyPitcher: (pitcher: Pitcher, replacePitcherIdx: number) => void;
  onBuyTactic: (tactic: TacticCardDef) => void;
  onUpgradeCard: (cardUid: string) => void;
  onRemoveCard: (cardUid: string) => void;
  onApplyTrainingVoucher: (target: VoucherTarget) => void;
  onReorderBatter: (fromIndex: number, toIndex: number) => void;
  onChangeSlotRole: (batterIndex: number, targetRole: LineupSlotRole) => void;
  onSwapWithBench: (lineupIdx: number) => void;
  onAutoArrangeLineup: (style: LineupStyle) => void;
  onRerollShop: () => void;
  onNextMatch: () => void;
}

type ShopTab = 'freeAgents' | 'models' | 'tactics' | 'facility';

const POS_BADGE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  UT: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
};

export const ShopView: React.FC<ShopViewProps> = ({
  run,
  onBuyModel,
  onBuyBatter,
  onBuyPitcher,
  onBuyTactic,
  onUpgradeCard,
  onRemoveCard,
  onApplyTrainingVoucher,
  onReorderBatter,
  onChangeSlotRole,
  onSwapWithBench,
  onAutoArrangeLineup,
  onRerollShop,
  onNextMatch,
}) => {
  const shop = run.shop!;
  const [activeTab, setActiveTab] = useState<ShopTab>('freeAgents');
  const [pendingBatter, setPendingBatter] = useState<Batter | null>(null);
  const [pendingPitcher, setPendingPitcher] = useState<Pitcher | null>(null);
  const [facilityMode, setFacilityMode] = useState<'upgrade' | 'remove' | 'voucher' | null>(null);
  const [swapBatterIdx, setSwapBatterIdx] = useState<number | null>(null);
  const [dragSource, setDragSource] = useState<number | 'bench' | null>(null);
  const [overTarget, setOverTarget] = useState<number | 'bench' | null>(null);
  const [benchSwapMode, setBenchSwapMode] = useState(false);

  const nextEnemy = getEnemyForStage(run.stage, run.difficulty ?? 'pro');
  const myTeamCost = getTeamTotalCost(run.lineup, run.pitchers, run.bench);
  const reward = shop.lastRewardBreakdown;
  const voucher = shop.trainingVoucher ?? null;
  const hasVoucherReady = Boolean(voucher && !shop.trainingVoucherUsed);
  const hasEligibleVoucherTarget = Boolean(
    voucher &&
      ((voucher.targets.includes('batter') &&
        (run.lineup.some((b) => checkVoucherBatterEligibility(voucher, b).ok) ||
          (run.bench ? checkVoucherBatterEligibility(voucher, run.bench).ok : false))) ||
        (voucher.targets.includes('pitcher') &&
          run.pitchers.some((p) => checkVoucherPitcherEligibility(voucher, p).ok)))
  );

  const tabs: {
    id: ShopTab;
    label: string;
    badge: string;
    icon: React.ReactNode;
    highlight?: boolean;
  }[] = [
    {
      id: 'freeAgents',
      label: '自由球員市場',
      badge: `${shop.batters.length + (shop.pitcher ? 1 : 0)}`,
      icon: <UserPlus className="w-4 h-4" />,
    },
    {
      id: 'models',
      label: '數據分析模型',
      badge: `${shop.models.length}`,
      icon: <Cpu className="w-4 h-4" />,
    },
    {
      id: 'tactics',
      label: '雙面戰術卡',
      badge: `${shop.tactics.length}`,
      icon: <Layers className="w-4 h-4" />,
    },
    {
      id: 'facility',
      label: hasVoucherReady ? '球團訓練設施 ★' : '球團訓練設施',
      badge: `${(shop.upgradeUsed ? 0 : 1) + (shop.removeUsed ? 0 : 1) + (hasVoucherReady ? 1 : 0)}`,
      icon: <Wrench className="w-4 h-4" />,
      highlight: hasVoucherReady,
    },
  ];

  return (
    <div className="flex flex-col gap-3 flex-1">
      {/* Top Header: 球團辦公室 + Reward Breakdown + Actions */}
      <div className="dg-panel p-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-black text-[var(--accent-primary)]">
              球團辦公室
            </h2>
            {reward && (
              <span className="text-xs px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-mono">
                上戰入帳 +{reward.total}G（基礎{reward.base} + 分差{reward.runDiff} + 魔球WAR {reward.warBonus} + 利息{reward.interest}
                {reward.extraGold > 0 ? ` + 票房${reward.extraGold}` : ''}）
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            下一戰：<strong className="text-rose-300">{nextEnemy.stageLabel} • {nextEnemy.name}</strong>（{nextEnemy.quirkTitle}）• 我方身價 {myTeamCost}G vs 敵方 {nextEnemy.teamCostRating}G
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRerollShop}
            disabled={run.gold < shop.rerollCost}
            className="dg-btn px-3 py-2 text-xs bg-[var(--bg-panel-alt)] text-amber-300 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重新球探刷新 ({shop.rerollCost}G)
          </button>

          <button
            onClick={onNextMatch}
            className="dg-btn px-5 py-2 text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            開打下一場比賽 →
          </button>
        </div>
      </div>

      {/* Main 2-Column Layout: Left = Tabbed Office Store | Right = Live Lineup & Pitchers */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 items-start">
        {/* Left 7 Cols: Tab Selector + Active Store Page */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Tab Navigation Bar */}
          <div className="dg-panel p-2 flex flex-wrap gap-1.5">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`dg-btn flex-1 min-w-[130px] px-3 py-2 text-xs flex items-center justify-center gap-1.5 ${
                    isActive
                      ? 'bg-[var(--accent-primary)] text-slate-950 font-black shadow'
                      : tab.highlight
                      ? 'bg-cyan-950/60 border-cyan-400/70 text-cyan-200 ring-1 ring-cyan-400/50'
                      : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-black ${
                      isActive ? 'bg-black/25 text-slate-950' : 'bg-black/35 text-amber-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tab Page 1: 自由球員市場 */}
          {activeTab === 'freeAgents' && (
            <div className="dg-panel p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-emerald-300 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" />
                  自由球員市場（3 打者 + 1 投手 • 替換舊球員退回 +1G）
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  打者可替換同守備位置或 DH（UT 可任選 IF / OF / DH；DH 僅可替換 DH）
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {shop.batters.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded bg-black/30 border border-white/15 flex flex-col justify-between gap-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black ${POS_BADGE[b.position]}`}>
                            {b.position}
                          </span>
                          <span className="font-bold text-sm text-white">{b.name}</span>
                          <span className="text-[11px] text-slate-300">
                            ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左' : '右'})
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-black text-xs">
                          {b.cost}G
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs mt-2">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300 font-bold">
                          CON <b className="text-sm">{b.con}</b>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300 font-bold">
                          EYE <b className="text-sm">{b.eye}</b>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400 font-bold">
                          PWR <b className="text-sm">{b.pwr}</b>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold">
                          SPD <b className="text-sm">{b.spd}</b>
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                        {b.passiveDesc}
                      </p>
                    </div>
                    <button
                      disabled={run.gold < b.cost}
                      onClick={() => setPendingBatter(b)}
                      className="dg-btn w-full py-2 text-xs bg-emerald-600/85 hover:bg-emerald-500 text-white"
                    >
                      簽下 {b.position}（{b.cost}G）→ 選擇替換位置
                    </button>
                  </div>
                ))}

                {/* 1 Pitcher Slot */}
                {shop.pitcher ? (
                  <div className="p-3 rounded bg-sky-950/40 border border-sky-400/40 flex flex-col justify-between gap-2.5 text-xs">
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400 text-sky-200 text-[10px] font-black">
                            {shop.pitcher.role}
                          </span>
                          <span className="font-bold text-sm text-white">{shop.pitcher.name}</span>
                          <span className="text-[11px] text-slate-300">
                            ({shop.pitcher.throws === 'L' ? '左投' : '右投'})
                          </span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-black text-xs">
                          {shop.pitcher.cost}G
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs mt-2">
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400 font-bold">
                          STF <b className="text-sm">{shop.pitcher.stf}</b>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300 font-bold">
                          CTL <b className="text-sm">{shop.pitcher.ctl}</b>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-bold">
                          STA <b className="text-sm">{shop.pitcher.sta}</b>
                        </span>
                        <span className="text-amber-200 text-[11px] font-bold">
                          速球 {shop.pitcher.fastballRate}%
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                        {shop.pitcher.passiveDesc}
                      </p>
                    </div>
                    <button
                      disabled={run.gold < shop.pitcher.cost}
                      onClick={() => setPendingPitcher(shop.pitcher)}
                      className="dg-btn w-full py-2 text-xs bg-sky-600/85 hover:bg-sky-500 text-white"
                    >
                      簽下投手（{shop.pitcher.cost}G）→ 選擇替換輪值
                    </button>
                  </div>
                ) : (
                  <div className="p-4 rounded border border-dashed border-white/15 flex items-center justify-center text-xs text-[var(--text-muted)]">
                    本期自由球員市場投手已簽約完畢
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab Page 2: 數據分析模型 */}
          {activeTab === 'models' && (
            <div className="dg-panel p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                  <Cpu className="w-4 h-4" />
                  數據分析模型（小丑牌槽位 {run.models.length}/5）
                </span>
                {run.models.length >= 5 && (
                  <span className="text-xs text-rose-300 font-bold">
                    槽位已滿！請將滑鼠移到頂欄舊模型點「出售」騰出空間
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shop.models.length === 0 ? (
                  <div className="col-span-2 py-8 text-center text-xs text-[var(--text-muted)]">
                    本期數據分析模型已售罄（可點擊上方「重新球探刷新」）
                  </div>
                ) : (
                  shop.models.map((m) => (
                    <div
                      key={m.id}
                      className="p-3.5 rounded bg-amber-950/25 border border-amber-400/40 flex flex-col justify-between gap-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-black text-sm text-amber-200">{m.name}</span>
                          <span className="font-mono font-black text-sm text-amber-300">{m.price}G</span>
                        </div>
                        <div className="text-[11px] text-amber-300/70 mb-1.5">{m.enName}</div>
                        <p className="text-xs text-slate-200 leading-relaxed">{m.desc}</p>
                      </div>
                      <button
                        disabled={run.gold < m.price || run.models.length >= 5}
                        onClick={() => onBuyModel(m)}
                        className="dg-btn w-full py-2 text-xs bg-amber-500 text-slate-950 font-black flex items-center justify-center gap-1"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        購買模型（{m.price}G）
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab Page 3: 雙面戰術卡 */}
          {activeTab === 'tactics' && (
            <div className="dg-panel p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-orange-300 flex items-center gap-1.5">
                  <Layers className="w-4 h-4" />
                  雙面戰術卡補強（目前牌庫 {run.deck.length} 張）
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {shop.tactics.length === 0 ? (
                  <div className="col-span-2 py-8 text-center text-xs text-[var(--text-muted)]">
                    本期雙面戰術卡已售罄（可按刷新）
                  </div>
                ) : (
                  shop.tactics.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 rounded bg-black/30 border border-white/15 flex flex-col justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between font-bold">
                          <span className="text-sm text-white">
                            {t.offName} / {t.defName}
                          </span>
                          <span className="font-mono text-sm text-amber-300">{t.shopPrice}G</span>
                        </div>
                        <div className="p-2 rounded bg-orange-950/40 border border-orange-400/30 text-orange-200 leading-snug">
                          <strong>
                            進攻面（{t.id === 'T16' ? '消耗全部能量' : t.cost === 0 ? '免耗能量' : `消耗 ${t.cost} 能量`}）：
                          </strong>
                          {t.offDesc}
                        </div>
                        <div className="p-2 rounded bg-sky-950/40 border border-sky-400/30 text-sky-200 leading-snug">
                          <strong>
                            守備面（{t.id === 'T16' ? '消耗全部能量' : t.cost === 0 ? '免耗能量' : `消耗 ${t.cost} 能量`}）：
                          </strong>
                          {t.defDesc}
                        </div>
                      </div>
                      <button
                        disabled={run.gold < t.shopPrice}
                        onClick={() => onBuyTactic(t)}
                        className="dg-btn w-full py-2 text-xs bg-orange-600/85 hover:bg-orange-500 text-white"
                      >
                        加入牌庫（{t.shopPrice}G）
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab Page 4: 球團訓練設施 */}
          {activeTab === 'facility' && (
            <div className="dg-panel p-3.5 space-y-3">
              <span className="text-sm font-black text-cyan-300 flex items-center gap-1.5">
                <Wrench className="w-4 h-4" />
                球團訓練設施（每輪商店各限使用一次）
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  disabled={shop.upgradeUsed || run.gold < 5}
                  onClick={() => setFacilityMode('upgrade')}
                  className="dg-btn p-4 text-left bg-cyan-950/50 border-cyan-400/50 text-cyan-100 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-black text-sm flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      特訓升級戰術卡
                    </span>
                    <span className="font-mono font-black text-amber-300">
                      {shop.upgradeUsed ? '已使用' : '5G'}
                    </span>
                  </div>
                  <p className="text-xs text-cyan-200/80 font-normal">
                    挑選牌庫中 1 張雙面戰術卡進行特訓，升級為強力 `+` 強化版（降費或強化數值）。
                  </p>
                </button>

                <button
                  disabled={shop.removeUsed || run.gold < 4 || run.deck.length <= 6}
                  onClick={() => setFacilityMode('remove')}
                  className="dg-btn p-4 text-left bg-rose-950/40 border-rose-400/50 text-rose-100 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-black text-sm flex items-center gap-1.5">
                      <Trash2 className="w-4 h-4 text-rose-300" />
                      精簡移除戰術卡
                    </span>
                    <span className="font-mono font-black text-amber-300">
                      {shop.removeUsed ? '已使用' : '4G'}
                    </span>
                  </div>
                  <p className="text-xs text-rose-200/80 font-normal">
                    永久移除 1 張不需要的戰術牌，提高核心關鍵牌的抽牌穩定度（牌庫至少保留 6 張）。
                  </p>
                </button>
              </div>

              {/* 本輪隨機刷出之球團特訓改造券（8 選 1，球探刷新若未購買會重抽） */}
              {voucher ? (
                <button
                  disabled={
                    Boolean(shop.trainingVoucherUsed) ||
                    run.gold < voucher.price ||
                    !hasEligibleVoucherTarget
                  }
                  onClick={() => setFacilityMode('voucher')}
                  className="dg-btn w-full p-4 text-left bg-gradient-to-r from-cyan-950/75 via-teal-950/60 to-amber-950/45 border-cyan-400/70 text-cyan-100 flex flex-col gap-1.5 ring-1 ring-cyan-400/40"
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="font-black text-sm flex items-center gap-1.5 flex-wrap">
                      <Award className="w-4 h-4 text-cyan-300" />
                      <span>{voucher.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border font-black ${
                          voucher.isBadge
                            ? 'bg-amber-500/25 border-amber-300/60 text-amber-200'
                            : 'bg-cyan-500/25 border-cyan-300/60 text-cyan-200'
                        }`}
                      >
                        {voucher.isBadge ? '特訓徽章（每人限 1）' : '永久特訓券'}
                      </span>
                    </span>
                    <span className="font-mono font-black text-amber-300 shrink-0">
                      {shop.trainingVoucherUsed
                        ? '已購買'
                        : !hasEligibleVoucherTarget
                        ? '無適用對象'
                        : `${voucher.price}G`}
                    </span>
                  </div>
                  <p className="text-xs text-cyan-100/85 font-normal leading-relaxed">
                    {voucher.desc}
                    {voucher.isBadge && (
                      <span className="text-amber-200/90 ml-1">
                        （覆蓋舊徽章有效；日後賣出帶徽章球員額外退還 +2G 培訓補償）
                      </span>
                    )}
                  </p>
                </button>
              ) : (
                <div className="p-2.5 rounded bg-black/25 border border-white/10 text-[11px] text-[var(--text-muted)] flex items-center gap-2">
                  <Award className="w-3.5 h-3.5 text-cyan-400/70 shrink-0" />
                  <span>本輪無特訓改造券，可點擊上方「重新球探刷新」抽取。</span>
                </div>
              )}
            </div>
          )}

          {/* Next Enemy Scout Card (always handy below tabs) */}
          <div className="dg-panel p-3 flex flex-col gap-1.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-black text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                下戰情蒐：{nextEnemy.stageLabel} • {nextEnemy.name}
              </div>
              {nextEnemy.baseMult > 1 && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 font-mono text-[11px] font-black">
                  敵方強度倍率 ×{nextEnemy.baseMult}
                </span>
              )}
            </div>
            <p className="text-[var(--text-muted)]">
              <strong className="text-amber-300">{nextEnemy.quirkTitle}：</strong>
              {nextEnemy.quirkDesc}
            </p>
            {(nextEnemy.enemyModels?.length ?? 0) > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                <span className="text-[11px] text-rose-300 font-bold">敵方裝備模型：</span>
                {nextEnemy.enemyModels.map((emId) => {
                  const em = ENEMY_MODELS[emId];
                  if (!em) return null;
                  return (
                    <span
                      key={emId}
                      title={em.desc}
                      className="px-2 py-0.5 rounded bg-rose-950/60 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-help"
                    >
                      {em.name}：{em.desc}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Always-Visible Live Lineup (Drag-and-Drop!) & Pitching Staff */}
        <div className="lg:col-span-5 dg-panel p-3 flex flex-col gap-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
              <span className="text-sm font-black text-[var(--accent-primary)] flex items-center gap-1.5">
                <Users className="w-4 h-4" />
                目前打序陣容
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onAutoArrangeLineup('MODERN')}
                  className="dg-btn px-2 py-0.5 text-[10px] bg-amber-500/20 border-amber-400/50 text-amber-200 flex items-center gap-1"
                  title="一鍵套用現代數據流排棒（含左右交錯＋慢腳防塞車）"
                >
                  <Wand2 className="w-3 h-3" />
                  現代排棒
                </button>
                <button
                  onClick={() => onAutoArrangeLineup('TRADITIONAL')}
                  className="dg-btn px-2 py-0.5 text-[10px] bg-emerald-500/20 border-emerald-400/50 text-emerald-200 flex items-center gap-1"
                  title="一鍵套用傳統小球流排棒（含左右交錯＋慢腳防塞車）"
                >
                  <Wand2 className="w-3 h-3" />
                  傳統排棒
                </button>
                <span className="text-[11px] font-mono text-emerald-300 ml-1">
                  {myTeamCost}G
                </span>
              </div>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] mb-2">
              拖曳列位排棒次・<span className="text-cyan-300 font-bold">點擊守位標籤</span>可自由調度守備位置
            </div>

            <div className="space-y-1.5">
              {run.lineup.map((b, idx) => {
                const role = resolveLineupSlotRole(b);
                const isDragging = dragSource === idx;
                const isStarterDropTarget =
                  overTarget === idx && typeof dragSource === 'number' && dragSource !== idx;
                const benchSwapPlan = run.bench ? planBatterReplacement(run.lineup, idx, run.bench) : null;
                const isBenchDragOver = dragSource === 'bench' && overTarget === idx;
                const isBenchSwapSelectable = benchSwapMode && Boolean(benchSwapPlan);
                return (
                  <div
                    key={`${b.id}_${idx}`}
                    draggable
                    onDragStart={(e) => {
                      setDragSource(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (overTarget !== idx) setOverTarget(idx);
                    }}
                    onDragLeave={() => {
                      if (overTarget === idx) setOverTarget(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      const source = dragSource !== null ? dragSource : raw === 'bench' ? 'bench' : Number(raw);
                      if (source === 'bench') {
                        if (run.bench && planBatterReplacement(run.lineup, idx, run.bench)) {
                          onSwapWithBench(idx);
                          setBenchSwapMode(false);
                        }
                      } else if (typeof source === 'number' && !Number.isNaN(source) && source !== idx) {
                        onReorderBatter(source, idx);
                      }
                      setDragSource(null);
                      setOverTarget(null);
                    }}
                    onDragEnd={() => {
                      setDragSource(null);
                      setOverTarget(null);
                    }}
                    onClick={() => {
                      if (benchSwapMode && benchSwapPlan) {
                        onSwapWithBench(idx);
                        setBenchSwapMode(false);
                      }
                    }}
                    title={`${b.name}：${b.passiveDesc}`}
                    className={`px-2 py-1.5 rounded border flex flex-wrap items-center justify-between gap-1.5 transition-all ${
                      isBenchSwapSelectable ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                    } ${
                      isDragging
                        ? 'opacity-45 border-dashed border-amber-400 bg-amber-500/10'
                        : isBenchDragOver
                        ? benchSwapPlan
                          ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70'
                          : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                        : isStarterDropTarget
                        ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/60'
                        : isBenchSwapSelectable
                        ? 'border-indigo-400/80 bg-indigo-500/15 ring-1 ring-indigo-400/60 hover:bg-indigo-500/25'
                        : benchSwapMode && !benchSwapPlan
                        ? 'bg-black/20 border-white/5 opacity-45'
                        : 'bg-black/30 border-white/10 hover:border-amber-400/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                      <span className="font-mono font-black text-xs text-amber-300 w-4 text-center shrink-0">
                        {idx + 1}
                      </span>
                      <button
                        type="button"
                        draggable={false}
                        onMouseDown={(e) => e.stopPropagation()}
                        onDragStart={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSwapBatterIdx(idx);
                        }}
                        title="點擊調整守備位置"
                        className={`px-1.5 py-0.2 rounded border text-[10px] font-black shrink-0 inline-flex items-center gap-0.5 cursor-pointer transition hover:brightness-125 hover:ring-1 hover:ring-cyan-300 ${
                          POS_BADGE[role]
                        } ${b.convertedToUt ? 'ring-1 ring-cyan-400/75' : ''}`}
                      >
                        <span>{formatSlotBadge(b, true)}</span>
                        <ArrowLeftRight className="w-2.5 h-2.5 opacity-80" />
                      </button>
                      <span className="font-bold text-xs text-white truncate max-w-[115px]">
                        {b.name}
                      </span>
                      <span className="text-[10px] text-slate-300 shrink-0">
                        ({b.bats === 'S' ? '兩' : b.bats === 'L' ? '左' : '右'})
                      </span>
                      {b.trainingBadge && (
                        <span
                          title={TRAINING_BADGE_META[b.trainingBadge].desc}
                          className={`text-[9px] px-1 rounded border font-bold shrink-0 ${TRAINING_BADGE_META[b.trainingBadge].badgeClass}`}
                        >
                          {TRAINING_BADGE_META[b.trainingBadge].short}
                        </span>
                      )}
                    </div>

                    {/* Enlarged Color-Coded Batter Stats */}
                    <div className="flex items-center gap-1 font-mono text-xs font-black shrink-0 ml-auto">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300" title="擊球 CON">
                        C<span className="text-[13px] ml-0.5">{b.con}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300" title="選球 EYE">
                        E<span className="text-[13px] ml-0.5">{b.eye}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400" title="長打 PWR">
                        P<span className="text-[13px] ml-0.5">{b.pwr}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300" title="速度 SPD">
                        S<span className="text-[13px] ml-0.5">{b.spd}</span>
                      </span>
                      {run.bench && (
                        <button
                          type="button"
                          draggable={false}
                          disabled={!benchSwapPlan}
                          onMouseDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSwapWithBench(idx);
                            setBenchSwapMode(false);
                          }}
                          title={
                            benchSwapPlan
                              ? `與板凳【${run.bench.name}】互換先發`
                              : '守位編制不符，無法直接互換'
                          }
                          className="dg-btn px-1 py-0.5 text-[9px] font-sans bg-indigo-500/20 border-indigo-400/50 text-indigo-200"
                        >
                          ⇄凳
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bench Batter Slot */}
          {run.bench && (() => {
            const benchDropValid =
              typeof dragSource === 'number' && Boolean(planBatterReplacement(run.lineup, dragSource, run.bench));
            const isBenchOver = overTarget === 'bench' && typeof dragSource === 'number';
            return (
              <div className="pt-2 border-t border-white/15 space-y-1">
                <div className="flex items-center justify-between text-xs gap-1 flex-wrap">
                  <span className="font-black text-indigo-300">板凳奇兵（1 Bench）</span>
                  <span className="text-[10px] font-mono text-indigo-200">
                    半價計薪 {Math.floor(run.bench.cost * 0.5)}G
                  </span>
                </div>
                <div
                  draggable
                  onDragStart={(e) => {
                    setDragSource('bench');
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', 'bench');
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (overTarget !== 'bench') setOverTarget('bench');
                  }}
                  onDragLeave={() => {
                    if (overTarget === 'bench') setOverTarget(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const raw = e.dataTransfer.getData('text/plain');
                    const source = dragSource !== null ? dragSource : raw === 'bench' ? 'bench' : Number(raw);
                    if (typeof source === 'number' && !Number.isNaN(source) && run.bench) {
                      if (planBatterReplacement(run.lineup, source, run.bench)) {
                        onSwapWithBench(source);
                        setBenchSwapMode(false);
                      }
                    }
                    setDragSource(null);
                    setOverTarget(null);
                  }}
                  onDragEnd={() => {
                    setDragSource(null);
                    setOverTarget(null);
                  }}
                  onClick={() => setBenchSwapMode((v) => !v)}
                  title={`${run.bench.passiveDesc}｜可拖曳到先發棒次，或點擊切換「選先發互換」`}
                  className={`px-2 py-1.5 rounded border flex flex-wrap items-center justify-between gap-1.5 transition-all cursor-grab active:cursor-grabbing ${
                    dragSource === 'bench'
                      ? 'opacity-45 border-dashed border-indigo-400 bg-indigo-500/15'
                      : isBenchOver
                      ? benchDropValid
                        ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70'
                        : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                      : benchSwapMode
                      ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/60'
                      : 'bg-indigo-950/35 border-indigo-400/35 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-indigo-300/70 shrink-0" />
                    <span className="px-1.5 py-0.2 rounded bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 text-[9px] font-black shrink-0">
                      BENCH
                    </span>
                    <span className={`px-1 py-0.2 rounded border text-[9px] font-black shrink-0 ${POS_BADGE[run.bench.position]}`}>
                      {run.bench.convertedToUt ? 'UT★' : run.bench.position}
                    </span>
                    <span className="font-bold text-xs text-white truncate max-w-[115px]">
                      {run.bench.name}
                    </span>
                    {run.bench.trainingBadge && (
                      <span
                        title={TRAINING_BADGE_META[run.bench.trainingBadge].desc}
                        className={`text-[9px] px-1 rounded border font-bold shrink-0 ${TRAINING_BADGE_META[run.bench.trainingBadge].badgeClass}`}
                      >
                        {TRAINING_BADGE_META[run.bench.trainingBadge].short}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 font-mono text-xs font-black shrink-0 ml-auto">
                    <span className="px-1 py-0.5 rounded bg-amber-500/15 text-amber-300">C{run.bench.con}</span>
                    <span className="px-1 py-0.5 rounded bg-sky-500/15 text-sky-300">E{run.bench.eye}</span>
                    <span className="px-1 py-0.5 rounded bg-rose-500/15 text-rose-400">P{run.bench.pwr}</span>
                    <span className="px-1 py-0.5 rounded bg-emerald-500/15 text-emerald-300">S{run.bench.spd}</span>
                    <button
                      type="button"
                      draggable={false}
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        setBenchSwapMode((v) => !v);
                      }}
                      className={`dg-btn px-1.5 py-0.5 text-[9px] font-sans ${
                        benchSwapMode
                          ? 'bg-indigo-500 text-white border-indigo-300'
                          : 'bg-indigo-500/25 border-indigo-400/60 text-indigo-100'
                      }`}
                    >
                      {benchSwapMode ? '取消' : '⇄換先發'}
                    </button>
                  </div>
                </div>
                {benchSwapMode && (
                  <div className="text-[10px] text-indigo-200 font-bold">
                    ✨ 請點擊上方亮框的先發球員完成互換（再點板凳或「取消」退出）
                  </div>
                )}
              </div>
            );
          })()}

          {/* Pitching Staff Right Below Lineup */}
          <div className="pt-2 border-t border-white/15 space-y-1.5">
            <div className="text-xs font-black text-sky-300">目前投手輪值與牛棚（{run.pitchers.length} 人）</div>
            {run.pitchers.map((p, idx) => (
              <div
                key={`${p.id}_${idx}`}
                className="px-2.5 py-2 rounded bg-sky-950/30 border border-sky-400/25 flex flex-wrap items-center justify-between gap-1.5"
                title={p.passiveDesc}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 text-[10px] font-black shrink-0">
                    {idx === 0 ? 'SP' : p.role}
                  </span>
                  <span className="font-bold text-xs text-white truncate">{p.name}</span>
                  <span className="text-[10px] text-slate-300">
                    ({p.throws === 'L' ? '左投' : '右投'})
                  </span>
                  {p.ironArmTrained && (
                    <span className="text-[9px] px-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 shrink-0">
                      💪鐵臂
                    </span>
                  )}
                  {p.trainingBadge && (
                    <span
                      title={TRAINING_BADGE_META[p.trainingBadge].desc}
                      className={`text-[9px] px-1 rounded border font-bold shrink-0 ${TRAINING_BADGE_META[p.trainingBadge].badgeClass}`}
                    >
                      {TRAINING_BADGE_META[p.trainingBadge].short}
                    </span>
                  )}
                </div>

                {/* Enlarged Color-Coded Pitcher Stats */}
                <div className="flex items-center gap-1 font-mono text-xs font-black shrink-0 ml-auto">
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-400" title="球威 STF">
                    威<span className="text-[13px] ml-0.5">{p.stf}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300" title="控球 CTL">
                    控<span className="text-[13px] ml-0.5">{p.ctl}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300" title="體力 STA">
                    體<span className="text-[13px] ml-0.5">{p.sta}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Modal: Replace Batter (Respecting C / IF / OF / UT / DH + Smart UT Auto-Shift!) */}
      {pendingBatter && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="dg-panel max-w-xl w-full p-4 space-y-3">
            <h3 className="font-black text-base text-emerald-300">
              簽下【{pendingBatter.name} ({pendingBatter.position})】— 選擇要替換的先發格位
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {pendingBatter.position === 'UT' ? (
                <>
                  工具人（<strong>UT</strong>）可替換 <strong>IF</strong>、<strong>OF</strong> 或 <strong>DH</strong> 格位（並支援隊內自動補位），被替換的舊球員退回 +1G。
                </>
              ) : pendingBatter.position === 'DH' ? (
                <>
                  指定打擊（<strong>DH</strong>）須站 <strong>DH</strong> 格位；若陣中有隊友可自動補位其他防區亦會解鎖替換，被替換的舊球員退回 +1G。
                </>
              ) : (
                <>
                  可替換同守位（<strong>{pendingBatter.position}</strong>）、<strong>DH</strong>，或能透過陣中 <strong>UT／DH 自動補位</strong> 的格位，被替換的舊球員退回 +1G。
                </>
              )}
            </p>
            <div className="space-y-1.5 max-h-[55vh] overflow-y-auto">
              {/* 直接簽入／替換板凳席（不限守位） */}
              <button
                onClick={() => {
                  onBuyBatter(pendingBatter, 'bench');
                  setPendingBatter(null);
                }}
                className="dg-btn w-full p-2.5 text-left flex items-center justify-between gap-2 text-xs bg-indigo-950/65 border-indigo-400/70 hover:bg-indigo-900/75"
              >
                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/35 border border-indigo-300/60 text-indigo-100 text-[10px] font-black shrink-0">
                    BENCH 板凳席
                  </span>
                  <span className="font-bold text-white truncate">
                    {run.bench ? `替換板凳【${run.bench.name}】` : '放入空板凳席'}
                  </span>
                  {run.bench?.trainingBadge && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-bold">
                      含徽章補償 → 退回 +3G
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-indigo-200 shrink-0 font-mono">
                  半價計薪 {Math.floor(pendingBatter.cost * 0.5)}G
                </span>
              </button>

              {run.lineup.map((existing, idx) => {
                const role = resolveLineupSlotRole(existing);
                const plan = planBatterReplacement(run.lineup, idx, pendingBatter);
                const eligible = plan !== null;
                const hasAutoShift = Boolean(plan && plan.changes.length > 0);
                return (
                  <button
                    key={`${existing.id}_${idx}`}
                    disabled={!eligible}
                    onClick={() => {
                      onBuyBatter(pendingBatter, idx);
                      setPendingBatter(null);
                    }}
                    className={`dg-btn w-full p-2.5 text-left flex flex-col gap-1 text-xs ${
                      eligible
                        ? hasAutoShift
                          ? 'bg-cyan-950/55 border-cyan-400/60 hover:bg-cyan-900/65'
                          : 'bg-emerald-950/60 border-emerald-400/60 hover:bg-emerald-900/70'
                        : 'bg-black/30 opacity-35'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-wrap">
                        <span className="font-mono font-bold text-amber-300">#{idx + 1}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                            POS_BADGE[role]
                          } ${existing.convertedToUt ? 'ring-1 ring-cyan-400/70' : ''}`}
                        >
                          {formatSlotBadge(existing)}
                        </span>
                        <span className="font-bold text-white truncate">{existing.name}</span>
                        {existing.trainingBadge && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-bold">
                            含徽章補償 → 退回 +3G
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-black shrink-0">
                        <span className="text-amber-300">C{existing.con}</span>
                        <span className="text-sky-300">E{existing.eye}</span>
                        <span className="text-rose-400">P{existing.pwr}</span>
                        <span className="text-emerald-300">S{existing.spd}</span>
                      </div>
                    </div>
                    {hasAutoShift && plan && (
                      <div className="text-[11px] text-cyan-200 flex items-center gap-1 flex-wrap pl-6">
                        <ArrowLeftRight className="w-3 h-3 shrink-0" />
                        <span>
                          自動補位：
                          {plan.changes
                            .map((c) => `【${c.batterName}】${c.fromRole}→${c.toRole}`)
                            .join('、')}
                          （新打者站 <strong>{plan.targetRole}</strong>）
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPendingBatter(null)}
              className="dg-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Modal: Replace Pitcher */}
      {pendingPitcher && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="dg-panel max-w-lg w-full p-4 space-y-3">
            <h3 className="font-black text-base text-sky-300">
              簽下投手【{pendingPitcher.name} ({pendingPitcher.role})】— 選擇替換位置
            </h3>
            <div className="space-y-2">
              {run.pitchers.map((existing, idx) => (
                <button
                  key={existing.id}
                  onClick={() => {
                    onBuyPitcher(pendingPitcher, idx);
                    setPendingPitcher(null);
                  }}
                  className="dg-btn w-full p-2.5 text-left flex items-center justify-between text-xs bg-sky-950/60 border-sky-400/50 hover:bg-sky-900/70"
                >
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-white">
                        [{idx === 0 ? '先發 SP' : `牛棚 #${idx}`}] {existing.name}
                      </span>
                      {existing.trainingBadge && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-amber-200 font-bold">
                          含徽章補償 → 退回 +3G
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-300">{existing.passiveDesc}</div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-black">
                    <span className="text-rose-400">威{existing.stf}</span>
                    <span className="text-sky-300">控{existing.ctl}</span>
                    <span className="text-emerald-300">體{existing.sta}</span>
                  </div>
                </button>
              ))}
            </div>
            <button
              onClick={() => setPendingPitcher(null)}
              className="dg-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Modal: Facility Upgrade or Remove Card */}
      {(facilityMode === 'upgrade' || facilityMode === 'remove') && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="dg-panel max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden p-4 space-y-3">
            <h3 className="font-black text-base text-amber-300">
              {facilityMode === 'upgrade'
                ? '特訓升級（5G）— 選擇一張尚未強化的雙面戰術卡'
                : '精簡牌庫（4G）— 選擇一張永久移除的雙面戰術卡'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 overflow-y-auto flex-1 pr-1">
              {run.deck
                .filter((c) => (facilityMode === 'upgrade' ? !c.upgraded : true))
                .map((c) => {
                  const def = TACTIC_MAP[c.defId];
                  const cost = getCardCost(c);
                  return (
                    <button
                      key={c.uid}
                      onClick={() => {
                        if (facilityMode === 'upgrade') onUpgradeCard(c.uid);
                        else onRemoveCard(c.uid);
                        setFacilityMode(null);
                      }}
                      className="dg-btn p-2.5 text-left bg-black/35 border-white/20 hover:border-amber-400 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-white">
                          {def.offName} / {def.defName}
                          {c.upgraded && ' +'}
                        </span>
                        <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          {def.id === 'T16'
                            ? '消耗全部能量'
                            : cost === 0
                            ? '免耗能量 (0)'
                            : `消耗 ${cost} 能量`}
                        </span>
                      </div>
                      <div className="text-[11px] text-orange-200">攻：{def.offDesc}</div>
                      <div className="text-[11px] text-sky-200">守：{def.defDesc}</div>
                      {facilityMode === 'upgrade' && (
                        <div className="text-[10px] text-emerald-300 font-bold">
                          ★ 升級效果：{def.upgradeDesc}
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
            <button
              onClick={() => setFacilityMode(null)}
              className="dg-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Modal: Facility Apply Training Voucher */}
      {facilityMode === 'voucher' && voucher && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="dg-panel max-w-xl w-full max-h-[82vh] flex flex-col overflow-hidden p-4 space-y-3">
            <div>
              <h3 className="font-black text-base text-cyan-300 flex items-center gap-1.5">
                <Award className="w-4 h-4" />
                {voucher.name}（{voucher.price}G）— 選擇套用對象
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                {voucher.desc}
                {voucher.isBadge && (
                  <span className="text-amber-300 block mt-0.5">
                    ※ 每名球員最多持有 1 個徽章；覆蓋舊徽章時若原為「模範生合約」將自動還原身價。
                  </span>
                )}
              </p>
            </div>
            <div className="space-y-1.5 overflow-y-auto flex-1 pr-1">
              {voucher.targets.includes('batter') && (
                <>
                  {run.lineup.map((b, idx) => {
                    const role = resolveLineupSlotRole(b);
                    const check = checkVoucherBatterEligibility(voucher, b);
                    return (
                      <button
                        key={`${b.id}_${idx}`}
                        disabled={!check.ok}
                        onClick={() => {
                          onApplyTrainingVoucher({ kind: 'lineup', index: idx });
                          setFacilityMode(null);
                        }}
                        className={`dg-btn w-full p-2.5 text-left flex items-center justify-between gap-2 text-xs ${
                          check.ok
                            ? 'bg-cyan-950/55 border-cyan-400/60 hover:bg-cyan-900/65'
                            : 'bg-black/30 opacity-40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-amber-300">#{idx + 1}</span>
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${POS_BADGE[role]}`}>
                              {formatSlotBadge(b)}
                            </span>
                            <span className="font-bold text-white">{b.name}</span>
                            <span className="text-[10px] text-slate-300">
                              ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左打' : '右打'} • {b.cost}G)
                            </span>
                            {!check.ok && check.reason && (
                              <span className="text-[10px] text-rose-300">{check.reason}</span>
                            )}
                            {check.ok && check.overwriteBadge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold">
                                ⚠️ 將覆蓋【{TRAINING_BADGE_META[check.overwriteBadge].name}】
                                {check.overwriteBadge === 'model_contract' ? '（還原身價）' : ''}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                            {b.passiveDesc}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {run.bench && (() => {
                    const b = run.bench;
                    const check = checkVoucherBatterEligibility(voucher, b);
                    return (
                      <button
                        key={`bench_${b.id}`}
                        disabled={!check.ok}
                        onClick={() => {
                          onApplyTrainingVoucher({ kind: 'bench' });
                          setFacilityMode(null);
                        }}
                        className={`dg-btn w-full p-2.5 text-left flex items-center justify-between gap-2 text-xs ${
                          check.ok
                            ? 'bg-indigo-950/60 border-indigo-400/60 hover:bg-indigo-900/70'
                            : 'bg-black/30 opacity-40'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 text-[10px] font-black">
                              BENCH
                            </span>
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${POS_BADGE[b.position]}`}>
                              {b.convertedToUt ? 'UT★' : b.position}
                            </span>
                            <span className="font-bold text-white">{b.name}</span>
                            <span className="text-[10px] text-slate-300">
                              ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左打' : '右打'} • {b.cost}G)
                            </span>
                            {!check.ok && check.reason && (
                              <span className="text-[10px] text-rose-300">{check.reason}</span>
                            )}
                            {check.ok && check.overwriteBadge && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold">
                                ⚠️ 將覆蓋【{TRAINING_BADGE_META[check.overwriteBadge].name}】
                                {check.overwriteBadge === 'model_contract' ? '（還原身價）' : ''}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                            {b.passiveDesc}
                          </div>
                        </div>
                      </button>
                    );
                  })()}
                </>
              )}

              {voucher.targets.includes('pitcher') &&
                run.pitchers.map((p, idx) => {
                  const check = checkVoucherPitcherEligibility(voucher, p);
                  return (
                    <button
                      key={`${p.id}_${idx}`}
                      disabled={!check.ok}
                      onClick={() => {
                        onApplyTrainingVoucher({ kind: 'pitcher', index: idx });
                        setFacilityMode(null);
                      }}
                      className={`dg-btn w-full p-2.5 text-left flex items-center justify-between gap-2 text-xs ${
                        check.ok
                          ? 'bg-sky-950/60 border-sky-400/60 hover:bg-sky-900/70'
                          : 'bg-black/30 opacity-40'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 text-[10px] font-black">
                            {idx === 0 ? 'SP' : p.role}
                          </span>
                          <span className="font-bold text-white">{p.name}</span>
                          <span className="text-[10px] text-slate-300">
                            (STA {p.sta} • {p.cost}G)
                          </span>
                          {!check.ok && check.reason && (
                            <span className="text-[10px] text-rose-300">{check.reason}</span>
                          )}
                          {check.ok && check.overwriteBadge && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-amber-200 font-bold">
                              ⚠️ 將覆蓋【{TRAINING_BADGE_META[check.overwriteBadge].name}】
                              {check.overwriteBadge === 'model_contract' ? '（還原身價）' : ''}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                          {p.passiveDesc}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
            <button
              onClick={() => setFacilityMode(null)}
              className="dg-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {swapBatterIdx !== null && (
        <PositionSwapModal
          lineup={run.lineup}
          batterIndex={swapBatterIdx}
          onSelectRole={(targetRole) => onChangeSlotRole(swapBatterIdx, targetRole)}
          onClose={() => setSwapBatterIdx(null)}
        />
      )}
    </div>
  );
};
