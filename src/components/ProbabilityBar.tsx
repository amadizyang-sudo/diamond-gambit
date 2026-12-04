import React, { useState } from 'react';
import { ClashCalculation, OutcomeProbabilities } from '../types/game';
import { Sparkles, LayoutGrid, SlidersHorizontal } from 'lucide-react';

interface ProbabilityBarProps {
  current: ClashCalculation;
  preview: ClashCalculation | null;
  isPlayerOffense: boolean;
}

/** 球棒自訂 SVG 圖示 */
const BaseballBatIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M18.6 3.4a2.4 2.4 0 0 1 2 4.1l-9.2 9.2-3.5 1.8-1.4-1.4 1.8-3.5 9.2-9.2a2.4 2.4 0 0 1 1.1-1z" fill="currentColor" fillOpacity="0.25" />
    <path d="M7.9 18.5 5 21.4" />
    <circle cx="4.3" cy="21.7" r="1.2" fill="currentColor" />
  </svg>
);

/** 棒球手套自訂 SVG 圖示 */
const BaseballGloveIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M7 18.5c-2.2-1.8-3-4.6-2.5-7.6.4-2.3 1.7-4.5 3.6-5.5 1-.5 2.2-.2 2.8.8.7-1.1 2.2-1.5 3.4-.9 1.1.5 1.7 1.6 1.7 2.8 1.2-.5 2.7.1 3.1 1.4.6 1.9.3 4.8-1.1 7-1.4 2.2-3.7 3.5-6.4 3.5-1.8 0-3.4-.5-4.6-1.5Z"
      fill="currentColor"
      fillOpacity="0.22"
    />
    <circle cx="11.5" cy="13" r="2.3" />
    <path d="M9 19.5h6" />
  </svg>
);

interface OutcomeMeta {
  key: keyof OutcomeProbabilities;
  short: string;
  label: string;
  group: 'out' | 'sac' | 'hit';
  barColor: string;
  tileBorder: string;
  textColor: string;
}

const OUTCOMES: OutcomeMeta[] = [
  {
    key: 'K',
    short: 'K',
    label: '三振',
    group: 'out',
    barColor: 'bg-rose-600',
    tileBorder: 'border-rose-500/45 bg-rose-950/35',
    textColor: 'text-rose-300',
  },
  {
    key: 'OUT',
    short: 'OUT',
    label: '出局',
    group: 'out',
    barColor: 'bg-slate-500',
    tileBorder: 'border-slate-500/45 bg-slate-900/45',
    textColor: 'text-slate-300',
  },
  {
    key: 'SF',
    short: 'SF',
    label: '高飛犧牲',
    group: 'sac',
    barColor: 'bg-teal-400',
    tileBorder: 'border-teal-400/60 bg-teal-950/45',
    textColor: 'text-teal-300',
  },
  {
    key: 'SAC',
    short: 'SAC',
    label: '犧牲觸擊',
    group: 'sac',
    barColor: 'bg-cyan-400',
    tileBorder: 'border-cyan-400/60 bg-cyan-950/45',
    textColor: 'text-cyan-300',
  },
  {
    key: 'BB',
    short: 'BB',
    label: '保送',
    group: 'hit',
    barColor: 'bg-sky-500',
    tileBorder: 'border-sky-400/50 bg-sky-950/40',
    textColor: 'text-sky-300',
  },
  {
    key: '1B',
    short: '1B',
    label: '一壘安',
    group: 'hit',
    barColor: 'bg-emerald-500',
    tileBorder: 'border-emerald-400/50 bg-emerald-950/40',
    textColor: 'text-emerald-300',
  },
  {
    key: '2B',
    short: '2B',
    label: '二壘安',
    group: 'hit',
    barColor: 'bg-lime-400',
    tileBorder: 'border-lime-400/50 bg-lime-950/35',
    textColor: 'text-lime-300',
  },
  {
    key: '3B',
    short: '3B',
    label: '三壘安',
    group: 'hit',
    barColor: 'bg-amber-400',
    tileBorder: 'border-amber-400/50 bg-amber-950/35',
    textColor: 'text-amber-300',
  },
  {
    key: 'HR',
    short: 'HR',
    label: '全壘打',
    group: 'hit',
    barColor: 'bg-gradient-to-r from-orange-500 to-yellow-400',
    tileBorder: 'border-orange-400/65 bg-orange-950/45',
    textColor: 'text-amber-300',
  },
];

export const ProbabilityBar: React.FC<ProbabilityBarProps> = ({
  current,
  preview,
  isPlayerOffense,
}) => {
  // 手機窄螢幕預設精簡 3 格，電腦預設詳細 9 格，隨時可一鍵切換
  const [compactMode, setCompactMode] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  const active = preview ?? current;
  const isPreviewing = Boolean(preview);

  // 宏觀陣營總計（一眼看懂上壘 vs 犧牲推進 vs 出局）
  const outTotal = active.probs.K + active.probs.OUT;
  const sacTotal = active.probs.SF + active.probs.SAC;
  const singleWalkTotal = active.probs.BB + active.probs['1B'] + sacTotal;
  const onBaseTotal = active.probs.BB + active.probs['1B'] + active.probs['2B'] + active.probs['3B'] + active.probs.HR;
  const xbhTotal = active.probs['2B'] + active.probs['3B'] + active.probs.HR;

  const baseOutTotal = current.probs.K + current.probs.OUT;
  const baseSingleWalkTotal = current.probs.BB + current.probs['1B'] + current.probs.SF + current.probs.SAC;
  const baseXbhTotal = current.probs['2B'] + current.probs['3B'] + current.probs.HR;

  // 我方視角淨優勢值（進攻局：進攻 - 防守；守備局：防守 - 進攻）
  const playerAdvantage = isPlayerOffense ? active.delta : -active.delta;
  const advantageLabel =
    playerAdvantage > 0
      ? `我方優勢 +${playerAdvantage}`
      : playerAdvantage < 0
      ? `我方劣勢 ${playerAdvantage}`
      : '攻守持平 0';

  const visibleOutcomes = OUTCOMES.filter(
    (meta) => active.probs[meta.key] >= 0.5 || current.probs[meta.key] >= 0.5
  );

  return (
    <div className="dg-panel px-3 py-2.5 flex flex-col gap-2">
      {/* Row 1: Power Clash Header (球棒圖示 vs 棒球手套圖示 + 中文優勢標籤) */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-orange-500/20 border border-orange-400/50">
            <BaseballBatIcon className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="text-orange-200 font-bold">
              {isPlayerOffense ? '我方進攻威力' : '敵方進攻威力'}
            </span>
            <span className="dg-font-display font-black text-sm text-amber-300">
              {active.offFinal}
            </span>
            <span className="text-[10px] text-orange-200/80 font-mono">
              ({active.offBase}
              {active.offAdd !== 0 ? (active.offAdd > 0 ? `+${active.offAdd}` : active.offAdd) : ''} ×
              {active.offMult})
            </span>
          </div>

          <span className="font-black text-[var(--text-muted)]">VS</span>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/50">
            <BaseballGloveIcon className="w-4 h-4 text-sky-300 shrink-0" />
            <span className="text-sky-200 font-bold">
              {isPlayerOffense ? '敵方壓制防線' : '我方投球壓制'}
            </span>
            <span className="dg-font-display font-black text-sm text-sky-300">
              {active.defFinal}
            </span>
            <span className="text-[10px] text-sky-200/80 font-mono">
              ({active.defBase}
              {active.defAdd !== 0 ? (active.defAdd > 0 ? `+${active.defAdd}` : active.defAdd) : ''} ×
              {active.defMult})
            </span>
          </div>

          {/* Clear Advantage Pill (replaces cryptic Δ triangle!) */}
          <div
            className={`px-2.5 py-1 rounded font-mono font-bold text-xs border ${
              playerAdvantage > 0
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                : playerAdvantage < 0
                ? 'bg-rose-500/20 text-rose-300 border-rose-400/50'
                : 'bg-white/10 text-slate-200 border-white/20'
            }`}
            title="我方攻守威力淨差值（正值代表我方佔優，負值代表敵方佔優）"
          >
            {advantageLabel}
          </div>
        </div>

        {/* Mode & Trigger Badges */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {active.isBuntMode && (
            <span className="px-2 py-0.5 rounded bg-cyan-400 text-slate-950 font-black text-[11px]">
              ⚡ 戰術短打模式
            </span>
          )}
          {!active.isBuntMode && active.canSacFly && (
            <span className="px-2 py-0.5 rounded bg-teal-500/25 border border-teal-400 text-teal-200 font-bold text-[11px]">
              SF 高飛犧牲啟用
            </span>
          )}
          {isPreviewing && (
            <span className="px-2 py-0.5 rounded bg-amber-400/25 border border-amber-400 text-amber-200 font-bold text-[11px] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 預覽變動中
            </span>
          )}
          <button
            type="button"
            onClick={() => setCompactMode((v) => !v)}
            className="dg-btn px-2 py-0.5 text-[10px] bg-black/35 border-white/20 text-slate-200 hover:border-cyan-400 flex items-center gap-1"
            title="切換精簡 3 格／詳細 9 格機率顯示"
          >
            {compactMode ? (
              <>
                <LayoutGrid className="w-3 h-3 text-cyan-300" />
                <span>展開細項</span>
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-3 h-3 text-amber-300" />
                <span>精簡顯示</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Row 2: Macro 3-Zone Summary Bar (出局壓制 vs 犧牲推進 vs 上壘攻擊) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-bold">
          <span className="text-rose-300">
            防守出局率 <b className="font-mono text-xs">{Math.round(outTotal)}%</b>
          </span>
          {sacTotal >= 1 && (
            <span className="text-teal-300">
              犧牲推進率 <b className="font-mono text-xs">{Math.round(sacTotal)}%</b>
            </span>
          )}
          <span className="text-emerald-300">
            上壘攻擊率 <b className="font-mono text-xs">{Math.round(onBaseTotal)}%</b>
            {xbhTotal >= 1 && (
              <span className="ml-1.5 text-amber-300 font-mono text-[10px]">
                (長打/HR {Math.round(xbhTotal)}%)
              </span>
            )}
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-black/50 border border-white/15">
          <div
            style={{ width: `${outTotal}%` }}
            className="h-full bg-gradient-to-r from-rose-600 to-slate-500 transition-all duration-300"
          />
          {sacTotal > 0 && (
            <div
              style={{ width: `${sacTotal}%` }}
              className="h-full bg-gradient-to-r from-teal-400 to-cyan-400 transition-all duration-300"
            />
          )}
          <div
            style={{ width: `${onBaseTotal}%` }}
            className="h-full bg-gradient-to-r from-sky-500 via-emerald-500 to-amber-400 transition-all duration-300"
          />
        </div>
      </div>

      {/* Row 3: Compact 3-Zone OR Detailed 9-Outcome Probability Tiles */}
      {compactMode ? (
        <div className="grid grid-cols-3 gap-1.5">
          {[
            {
              key: 'out',
              label: '出局壓制',
              sub: 'K + OUT',
              val: outTotal,
              diff: Math.round(outTotal) - Math.round(baseOutTotal),
              tileBorder: 'border-rose-500/45 bg-rose-950/35',
              textColor: 'text-rose-300',
              barColor: 'bg-gradient-to-r from-rose-600 to-slate-500',
            },
            {
              key: 'single',
              label: sacTotal >= 1 ? '上壘／推進' : '安打／保送',
              sub: sacTotal >= 1 ? 'BB·1B·SF/SAC' : 'BB + 1B',
              val: singleWalkTotal,
              diff: Math.round(singleWalkTotal) - Math.round(baseSingleWalkTotal),
              tileBorder: 'border-emerald-400/50 bg-emerald-950/40',
              textColor: 'text-emerald-300',
              barColor: 'bg-gradient-to-r from-sky-500 to-emerald-500',
            },
            {
              key: 'xbh',
              label: '長打砲火',
              sub: '2B + 3B + HR',
              val: xbhTotal,
              diff: Math.round(xbhTotal) - Math.round(baseXbhTotal),
              tileBorder: 'border-amber-400/55 bg-orange-950/40',
              textColor: 'text-amber-300',
              barColor: 'bg-gradient-to-r from-lime-400 via-amber-400 to-orange-500',
            },
          ].map((item) => (
            <div
              key={item.key}
              className={`px-2.5 py-1.5 rounded border flex flex-col gap-1 transition-all ${item.tileBorder} ${
                isPreviewing && item.diff !== 0 ? 'ring-1 ring-amber-300/70' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[11px] font-black leading-none ${item.textColor}`}>
                  {item.label}
                </span>
                <span className="text-[9px] text-[var(--text-muted)] hidden sm:inline">
                  {item.sub}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="font-mono font-black text-base leading-none text-white">
                  {Math.round(item.val)}%
                </span>
                {isPreviewing && item.diff !== 0 && (
                  <span
                    className={`font-mono text-[11px] font-black leading-none ${
                      item.diff > 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {item.diff > 0 ? `+${item.diff}` : item.diff}
                  </span>
                )}
              </div>
              <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                <div
                  style={{ width: `${Math.min(100, item.val)}%` }}
                  className={`h-full transition-all duration-300 ${item.barColor}`}
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-8 gap-1.5">
          {visibleOutcomes.map((meta) => {
            const val = active.probs[meta.key];
            const baseVal = current.probs[meta.key];
            const roundedVal = Math.round(val);
            const diff = roundedVal - Math.round(baseVal);

            return (
              <div
                key={meta.key}
                className={`px-2 py-1.5 rounded border flex flex-col justify-between gap-1 transition-all ${meta.tileBorder} ${
                  isPreviewing && diff !== 0 ? 'ring-1 ring-amber-300/70' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-[10px] font-black leading-none ${meta.textColor}`}>
                    {meta.short}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] leading-none truncate">
                    {meta.label}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-1">
                  <span className="font-mono font-black text-sm leading-none text-white">
                    {roundedVal}%
                  </span>
                  {isPreviewing && diff !== 0 && (
                    <span
                      className={`font-mono text-[10px] font-black leading-none ${
                        diff > 0 ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {diff > 0 ? `+${diff}` : diff}
                    </span>
                  )}
                </div>

                {/* Mini Fill Meter */}
                <div className="w-full h-1.5 rounded-full bg-black/50 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, val)}%` }}
                    className={`h-full transition-all duration-300 ${meta.barColor}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Row 4: Active Trigger Chips */}
      {active.triggers.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pt-0.5">
          <span className="text-[10px] text-[var(--text-muted)] mr-0.5">已觸發加成：</span>
          {active.triggers.slice(0, 6).map((tr, i) => (
            <span
              key={`${tr.sourceId}_${i}`}
              className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[10px] font-bold"
            >
              {tr.sourceName}: {tr.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
