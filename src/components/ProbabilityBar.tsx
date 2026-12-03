import React from 'react';
import { ClashCalculation, OutcomeProbabilities } from '../types/game';
import { Sparkles, Flame, Shield } from 'lucide-react';

interface ProbabilityBarProps {
  current: ClashCalculation;
  preview: ClashCalculation | null;
  isPlayerOffense: boolean;
}

interface SegmentMeta {
  key: keyof OutcomeProbabilities;
  label: string;
  color: string;
}

const SEGMENTS: SegmentMeta[] = [
  { key: 'K', label: 'K 三振', color: 'bg-rose-700 text-white' },
  { key: 'OUT', label: 'OUT 出局', color: 'bg-slate-600 text-slate-100' },
  { key: 'SF', label: 'SF 高飛犧牲', color: 'bg-teal-500 text-slate-950' },
  { key: 'SAC', label: 'SAC 犧牲觸擊', color: 'bg-cyan-400 text-slate-950' },
  { key: 'BB', label: 'BB 保送', color: 'bg-sky-500 text-white' },
  { key: '1B', label: '1B 一安', color: 'bg-emerald-500 text-slate-950' },
  { key: '2B', label: '2B 二安', color: 'bg-lime-400 text-slate-950' },
  { key: '3B', label: '3B 三安', color: 'bg-amber-400 text-slate-950' },
  { key: 'HR', label: 'HR 全壘打', color: 'bg-gradient-to-r from-orange-500 to-yellow-400 text-slate-950' },
];

export const ProbabilityBar: React.FC<ProbabilityBarProps> = ({
  current,
  preview,
  isPlayerOffense,
}) => {
  const active = preview ?? current;
  const isPreviewing = Boolean(preview);

  return (
    <div className="sd-panel px-3 py-2.5 flex flex-col gap-2">
      {/* Power Clash Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-orange-500/20 border border-orange-400/50">
            <Flame className="w-3.5 h-3.5 text-orange-400" />
            <span className="text-orange-200 font-bold">
              {isPlayerOffense ? '我方進攻威力' : '敵方進攻威力'}
            </span>
            <span className="sd-font-display font-black text-sm text-amber-300">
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
            <Shield className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-sky-200 font-bold">
              {isPlayerOffense ? '敵方壓制防線' : '我方投球壓制'}
            </span>
            <span className="sd-font-display font-black text-sm text-sky-300">
              {active.defFinal}
            </span>
            <span className="text-[10px] text-sky-200/80 font-mono">
              ({active.defBase}
              {active.defAdd !== 0 ? (active.defAdd > 0 ? `+${active.defAdd}` : active.defAdd) : ''} ×
              {active.defMult})
            </span>
          </div>

          <div
            className={`px-2 py-0.5 rounded font-mono font-bold text-xs ${
              (isPlayerOffense ? active.delta >= 0 : active.delta <= 0)
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
            }`}
          >
            Δ {active.delta >= 0 ? `+${active.delta}` : active.delta}
          </div>
        </div>

        {/* Mode & Preview Badge */}
        <div className="flex items-center gap-1.5">
          {active.isBuntMode && (
            <span className="px-2 py-0.5 rounded bg-cyan-400 text-slate-950 font-black text-[11px]">
              ⚡ 戰術短打機率模式
            </span>
          )}
          {!active.isBuntMode && active.canSacFly && (
            <span className="px-2 py-0.5 rounded bg-teal-500/25 border border-teal-400 text-teal-200 font-bold text-[11px]">
              高飛犧牲打 (SF) 啟用中
            </span>
          )}
          {isPreviewing && (
            <span className="px-2 py-0.5 rounded bg-amber-400/25 border border-amber-400 text-amber-200 font-bold text-[11px] flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> 預覽變動中
            </span>
          )}
        </div>
      </div>

      {/* Stacked Live Probability Bar */}
      <div className="w-full h-8 rounded overflow-hidden flex border border-white/25 bg-black/40 shadow-inner">
        {SEGMENTS.map((seg) => {
          const pct = active.probs[seg.key];
          if (pct < 0.5) return null;
          return (
            <div
              key={seg.key}
              style={{ width: `${pct}%` }}
              className={`${seg.color} h-full flex items-center justify-center overflow-hidden transition-all duration-300 border-r border-black/25 last:border-r-0`}
              title={`${seg.label}: ${pct.toFixed(1)}%`}
            >
              {pct >= 7 && (
                <span className="text-[10px] sm:text-[11px] font-black whitespace-nowrap px-1 leading-none">
                  {seg.key} {Math.round(pct)}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Numeric Legend + Preview Delta Arrows */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {SEGMENTS.map((seg) => {
            const val = active.probs[seg.key];
            const baseVal = current.probs[seg.key];
            if (val < 0.5 && baseVal < 0.5) return null;
            const diff = Math.round(val) - Math.round(baseVal);
            return (
              <span key={seg.key} className="inline-flex items-center gap-1 font-mono">
                <span className={`w-2 h-2 rounded-sm ${seg.color.split(' ')[0]}`} />
                <span className="text-[var(--text-muted)]">{seg.label}</span>
                <strong className="text-[var(--text-main)]">{Math.round(val)}%</strong>
                {isPreviewing && diff !== 0 && (
                  <span
                    className={`text-[10px] font-bold ${
                      diff > 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    ({diff > 0 ? `+${diff}` : diff}%)
                  </span>
                )}
              </span>
            );
          })}
        </div>

        {/* Active Trigger Chips */}
        {active.triggers.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {active.triggers.slice(0, 5).map((tr, i) => (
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
    </div>
  );
};
