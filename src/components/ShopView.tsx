import React, { useState } from 'react';
import { Batter, Pitcher, RunState, SabermetricModel, TacticCardDef } from '../types/game';
import { TACTIC_MAP, getCardCost } from '../data/tactics';
import { getEnemyForStage } from '../data/enemies';
import { getTeamTotalCost } from '../engine/gameEngine';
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
} from 'lucide-react';

interface ShopViewProps {
  run: RunState;
  onBuyModel: (model: SabermetricModel) => void;
  onBuyBatter: (batter: Batter, replaceLineupIdx: number) => void;
  onBuyPitcher: (pitcher: Pitcher, replacePitcherIdx: number) => void;
  onBuyTactic: (tactic: TacticCardDef) => void;
  onUpgradeCard: (cardUid: string) => void;
  onRemoveCard: (cardUid: string) => void;
  onRerollShop: () => void;
  onNextMatch: () => void;
}

const POS_BADGE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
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
  onRerollShop,
  onNextMatch,
}) => {
  const shop = run.shop!;
  const [pendingBatter, setPendingBatter] = useState<Batter | null>(null);
  const [pendingPitcher, setPendingPitcher] = useState<Pitcher | null>(null);
  const [facilityMode, setFacilityMode] = useState<'upgrade' | 'remove' | null>(null);

  const nextEnemy = getEnemyForStage(run.stage);
  const myTeamCost = getTeamTotalCost(run.lineup, run.pitchers);
  const reward = shop.lastRewardBreakdown;

  return (
    <div className="flex flex-col gap-3 flex-1">
      {/* Top Reward Banner & Next Match Preview */}
      <div className="sd-panel p-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg font-black text-[var(--accent-primary)]">
              球團辦公室與自由市場商店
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
            className="sd-btn px-3 py-2 text-xs bg-[var(--bg-panel-alt)] text-amber-300 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            重新球探刷新 ({shop.rerollCost}G)
          </button>

          <button
            onClick={onNextMatch}
            className="sd-btn px-5 py-2 text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            開打下一場比賽 →
          </button>
        </div>
      </div>

      {/* Main Shop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1">
        {/* Left 8 cols: Free Agent Players (3 Batters + 1 Pitcher) & Sabermetric Models */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          {/* Free Agent Players: 3 Batters + 1 Pitcher */}
          <div className="sd-panel p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-emerald-300 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" />
                自由市場球員區（3 打者 + 1 投手 • 替換舊球員退回 +1G）
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                打者可替換同守備位置 (C / IF / OF) 或 DH
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shop.batters.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded bg-black/30 border border-white/15 flex flex-col justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black ${POS_BADGE[b.position]}`}>
                          {b.position}
                        </span>
                        <span className="font-bold text-white">{b.name}</span>
                        <span className="text-[10px] text-slate-300">
                          ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左' : '右'})
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">
                        {b.cost}G
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] mt-1.5 text-slate-200">
                      <span>CON <b>{b.con}</b></span>
                      <span className="text-sky-300">EYE <b>{b.eye}</b></span>
                      <span className="text-orange-300">PWR <b>{b.pwr}</b></span>
                      <span className="text-emerald-300">SPD <b>{b.spd}</b></span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                      {b.passiveDesc}
                    </p>
                  </div>
                  <button
                    disabled={run.gold < b.cost}
                    onClick={() => setPendingBatter(b)}
                    className="sd-btn w-full py-1.5 text-xs bg-emerald-600/85 hover:bg-emerald-500 text-white"
                  >
                    簽下 {b.position}（{b.cost}G）→ 選擇替換位置
                  </button>
                </div>
              ))}

              {/* 1 Pitcher Slot */}
              {shop.pitcher ? (
                <div className="p-2.5 rounded bg-sky-950/40 border border-sky-400/40 flex flex-col justify-between gap-2 text-xs">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400 text-sky-200 text-[10px] font-black">
                          {shop.pitcher.role}
                        </span>
                        <span className="font-bold text-white">{shop.pitcher.name}</span>
                        <span className="text-[10px] text-slate-300">
                          ({shop.pitcher.throws === 'L' ? '左投' : '右投'})
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono font-bold">
                        {shop.pitcher.cost}G
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] mt-1.5 text-slate-200">
                      <span>STF <b>{shop.pitcher.stf}</b></span>
                      <span>CTL <b>{shop.pitcher.ctl}</b></span>
                      <span>STA <b>{shop.pitcher.sta}</b></span>
                      <span className="text-amber-200">速球 {shop.pitcher.fastballRate}%</span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                      {shop.pitcher.passiveDesc}
                    </p>
                  </div>
                  <button
                    disabled={run.gold < shop.pitcher.cost}
                    onClick={() => setPendingPitcher(shop.pitcher)}
                    className="sd-btn w-full py-1.5 text-xs bg-sky-600/85 hover:bg-sky-500 text-white"
                  >
                    簽下投手（{shop.pitcher.cost}G）→ 選擇替換輪值
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded border border-dashed border-white/15 flex items-center justify-center text-xs text-[var(--text-muted)]">
                  本期自由市場投手已簽約完畢
                </div>
              )}
            </div>
          </div>

          {/* Sabermetric Models (2 slots) */}
          <div className="sd-panel p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-amber-300 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" />
                數據分析模型（小丑牌槽位 {run.models.length}/5）
              </span>
              {run.models.length >= 5 && (
                <span className="text-[11px] text-rose-300 font-bold">
                  槽位已滿！請將滑鼠移到頂欄舊模型點「出售」騰出空間
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {shop.models.length === 0 ? (
                <div className="col-span-2 py-4 text-center text-xs text-[var(--text-muted)]">
                  本期數據模型已售罄（可按刷新）
                </div>
              ) : (
                shop.models.map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 rounded bg-amber-950/25 border border-amber-400/40 flex flex-col justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-black text-amber-200">{m.name}</span>
                        <span className="font-mono font-bold text-amber-300">{m.price}G</span>
                      </div>
                      <div className="text-[10px] text-amber-300/70 mb-1">{m.enName}</div>
                      <p className="text-[11px] text-slate-200 leading-snug">{m.desc}</p>
                    </div>
                    <button
                      disabled={run.gold < m.price || run.models.length >= 5}
                      onClick={() => onBuyModel(m)}
                      className="sd-btn w-full py-1.5 text-xs bg-amber-500 text-slate-950 font-black flex items-center justify-center gap-1"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      購買模型（{m.price}G）
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right 4 cols: Dual-Sided Tactic Cards + Training Facilities + Next Boss Intel */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {/* Dual-Sided Tactics */}
          <div className="sd-panel p-3 space-y-2">
            <span className="text-sm font-black text-orange-300 flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              雙面戰術卡補強
            </span>
            {shop.tactics.length === 0 ? (
              <div className="py-3 text-center text-xs text-[var(--text-muted)]">本期戰術卡已售罄</div>
            ) : (
              shop.tactics.map((t) => (
                <div
                  key={t.id}
                  className="p-2.5 rounded bg-black/30 border border-white/15 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-white">
                      {t.offName} / {t.defName}
                    </span>
                    <span className="font-mono text-amber-300">{t.shopPrice}G</span>
                  </div>
                  <div className="text-[11px] text-orange-200">攻：{t.offDesc}</div>
                  <div className="text-[11px] text-sky-200">守：{t.defDesc}</div>
                  <button
                    disabled={run.gold < t.shopPrice}
                    onClick={() => onBuyTactic(t)}
                    className="sd-btn w-full py-1.5 text-xs bg-orange-600/85 hover:bg-orange-500 text-white"
                  >
                    加入牌庫（{t.shopPrice}G）
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Training Facilities */}
          <div className="sd-panel p-3 space-y-2">
            <span className="text-sm font-black text-cyan-300 flex items-center gap-1.5">
              <Wrench className="w-4 h-4" />
              球團訓練設施
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={shop.upgradeUsed || run.gold < 5}
                onClick={() => setFacilityMode('upgrade')}
                className="sd-btn p-2.5 text-xs bg-cyan-900/50 border-cyan-400/50 text-cyan-100 flex flex-col items-center gap-1"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span className="font-bold">特訓升級卡</span>
                <span className="text-[10px] font-mono">
                  {shop.upgradeUsed ? '已使用' : '5G'}
                </span>
              </button>

              <button
                disabled={shop.removeUsed || run.gold < 4 || run.deck.length <= 6}
                onClick={() => setFacilityMode('remove')}
                className="sd-btn p-2.5 text-xs bg-rose-900/40 border-rose-400/50 text-rose-100 flex flex-col items-center gap-1"
              >
                <Trash2 className="w-4 h-4 text-rose-300" />
                <span className="font-bold">精簡移牌</span>
                <span className="text-[10px] font-mono">
                  {shop.removeUsed ? '已使用' : '4G'}
                </span>
              </button>
            </div>
          </div>

          {/* Next Enemy Scout Card */}
          <div className="sd-panel p-3 space-y-1.5 text-xs">
            <div className="font-black text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" />
              下戰敵情：{nextEnemy.name}
            </div>
            <div className="text-amber-300 font-bold">{nextEnemy.quirkTitle}</div>
            <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
              {nextEnemy.quirkDesc}
            </p>
          </div>
        </div>
      </div>

      {/* Modal: Replace Batter (Respecting C / IF / OF or DH!) */}
      {pendingBatter && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sd-panel max-w-xl w-full p-4 space-y-3">
            <h3 className="font-black text-base text-emerald-300">
              簽下【{pendingBatter.name} ({pendingBatter.position})】— 選擇要替換的先發格位
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              僅可替換同守備位置（<strong>{pendingBatter.position}</strong>）或 <strong>DH（指定打擊）</strong> 格位，被替換下來的舊球員會退回 +1G。
            </p>
            <div className="space-y-1.5 max-h-[55vh] overflow-y-auto">
              {run.lineup.map((existing, idx) => {
                const role = existing.slotRole ?? existing.position;
                const eligible = role === pendingBatter.position || role === 'DH';
                return (
                  <button
                    key={`${existing.id}_${idx}`}
                    disabled={!eligible}
                    onClick={() => {
                      onBuyBatter(pendingBatter, idx);
                      setPendingBatter(null);
                    }}
                    className={`sd-btn w-full p-2.5 text-left flex items-center justify-between text-xs ${
                      eligible
                        ? 'bg-emerald-950/60 border-emerald-400/60 hover:bg-emerald-900/70'
                        : 'bg-black/30 opacity-35'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-amber-300">#{idx + 1}</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${POS_BADGE[role]}`}>
                        {role}
                      </span>
                      <span className="font-bold text-white">{existing.name}</span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-300">
                      C{existing.con} E{existing.eye} P{existing.pwr} S{existing.spd}
                    </span>
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setPendingBatter(null)}
              className="sd-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Modal: Replace Pitcher */}
      {pendingPitcher && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sd-panel max-w-lg w-full p-4 space-y-3">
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
                  className="sd-btn w-full p-2.5 text-left flex items-center justify-between text-xs bg-sky-950/60 border-sky-400/50 hover:bg-sky-900/70"
                >
                  <div>
                    <span className="font-bold text-white">
                      [{idx === 0 ? '先發 SP' : `牛棚 #${idx}`}] {existing.name}
                    </span>
                    <div className="text-[10px] text-slate-300">{existing.passiveDesc}</div>
                  </div>
                  <span className="font-mono text-[11px]">
                    STF {existing.stf} / CTL {existing.ctl}
                  </span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setPendingPitcher(null)}
              className="sd-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* Modal: Facility Upgrade or Remove Card */}
      {facilityMode && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="sd-panel max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden p-4 space-y-3">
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
                      className="sd-btn p-2.5 text-left bg-black/35 border-white/20 hover:border-amber-400 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-white">
                          {def.offName} / {def.defName}
                          {c.upgraded && ' +'}
                        </span>
                        <span className="font-mono text-amber-300">{cost}費</span>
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
              className="sd-btn w-full py-2 text-xs bg-[var(--bg-panel-alt)]"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
