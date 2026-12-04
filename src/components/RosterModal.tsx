import React, { useState } from 'react';
import { LineupSlotRole, RunState } from '../types/game';
import { TACTIC_MAP, getCardCost } from '../data/tactics';
import { LineupStyle } from '../utils/autoLineup';
import { formatSlotBadge, resolveLineupSlotRole } from '../utils/positions';
import { PositionSwapModal } from './PositionSwapModal';
import { X, GripVertical, Wand2, ArrowLeftRight } from 'lucide-react';

interface RosterModalProps {
  run: RunState;
  canReorder: boolean;
  onReorderBatter: (fromIndex: number, toIndex: number) => void;
  onChangeSlotRole: (batterIndex: number, targetRole: LineupSlotRole) => void;
  onAutoArrangeLineup: (style: LineupStyle) => void;
  onClose: () => void;
}

const POS_STYLE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  UT: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
};

export const RosterModal: React.FC<RosterModalProps> = ({
  run,
  canReorder,
  onReorderBatter,
  onChangeSlotRole,
  onAutoArrangeLineup,
  onClose,
}) => {
  const [tab, setTab] = useState<'lineup' | 'pitchers' | 'deck'>('lineup');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [swapBatterIdx, setSwapBatterIdx] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="dg-panel max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="font-black text-base text-[var(--accent-primary)]">球團陣容與牌庫檢視</h3>
            <div className="flex items-center gap-1 ml-2">
              {(['lineup', 'pitchers', 'deck'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`dg-btn px-2.5 py-1 text-xs ${
                    tab === t
                      ? 'bg-[var(--accent-primary)] text-slate-950'
                      : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                  }`}
                >
                  {t === 'lineup' ? '9 人打序' : t === 'pitchers' ? '投手牛棚' : `戰術牌庫 (${run.deck.length})`}
                </button>
              ))}
            </div>
          </div>
          <button onClick={onClose} className="dg-btn p-1.5 bg-[var(--bg-panel-alt)]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto flex-1 space-y-2">
          {tab === 'lineup' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)] mb-2">
                <span>
                  編制：1 捕手 (C) + 4 內野手 (IF) + 3 外野手 (OF) + 1 指定打擊 (DH)。
                  {canReorder ? '拖曳調整棒次，點擊守位標籤可調度守位。' : '比賽進行中僅供檢視。'}
                </span>
                {canReorder && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => onAutoArrangeLineup('MODERN')}
                      className="dg-btn px-2 py-1 text-[11px] bg-amber-500/20 border-amber-400/50 text-amber-200 flex items-center gap-1"
                    >
                      <Wand2 className="w-3 h-3" />
                      快速排棒：現代數據
                    </button>
                    <button
                      onClick={() => onAutoArrangeLineup('TRADITIONAL')}
                      className="dg-btn px-2 py-1 text-[11px] bg-emerald-500/20 border-emerald-400/50 text-emerald-200 flex items-center gap-1"
                    >
                      <Wand2 className="w-3 h-3" />
                      傳統小球
                    </button>
                  </div>
                )}
              </div>
              {run.lineup.map((b, idx) => {
                const role = resolveLineupSlotRole(b);
                const isDragging = dragIndex === idx;
                const isDropTarget = overIndex === idx && dragIndex !== null && dragIndex !== idx;
                return (
                  <div
                    key={`${b.id}_${idx}`}
                    draggable={canReorder}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      setDragIndex(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      if (overIndex !== idx) setOverIndex(idx);
                    }}
                    onDragLeave={() => {
                      if (overIndex === idx) setOverIndex(null);
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      const from = dragIndex !== null ? dragIndex : Number(raw);
                      if (!Number.isNaN(from) && from !== idx) {
                        onReorderBatter(from, idx);
                      }
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setOverIndex(null);
                    }}
                    className={`p-2 rounded border flex items-center justify-between gap-2 text-xs transition-all ${
                      canReorder ? 'cursor-grab active:cursor-grabbing' : ''
                    } ${
                      isDragging
                        ? 'opacity-45 border-dashed border-amber-400 bg-amber-500/10'
                        : isDropTarget
                        ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {canReorder && <GripVertical className="w-4 h-4 text-[var(--text-muted)] shrink-0" />}
                      <span className="font-mono font-black text-amber-300 w-5 text-center">
                        #{idx + 1}
                      </span>
                      {canReorder ? (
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
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 inline-flex items-center gap-1 cursor-pointer transition hover:brightness-125 hover:ring-1 hover:ring-cyan-300 ${
                            POS_STYLE[role]
                          } ${b.convertedToUt ? 'ring-1 ring-cyan-400/70' : ''}`}
                        >
                          <span>{formatSlotBadge(b, true)}</span>
                          <ArrowLeftRight className="w-2.5 h-2.5 opacity-80" />
                        </button>
                      ) : (
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${
                            POS_STYLE[role]
                          } ${b.convertedToUt ? 'ring-1 ring-cyan-400/70' : ''}`}
                        >
                          {formatSlotBadge(b, true)}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-white">
                          {b.name} ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左打' : '右打'}) • {b.cost}G
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">{b.passiveDesc}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-xs font-black shrink-0">
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300" title="擊球 CON">
                        CON <span className="text-sm">{b.con}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300" title="選球 EYE">
                        EYE <span className="text-sm">{b.eye}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400" title="長打 PWR">
                        PWR <span className="text-sm">{b.pwr}</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300" title="速度 SPD">
                        SPD <span className="text-sm">{b.spd}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'pitchers' &&
            run.pitchers.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded bg-black/30 border border-white/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-white">
                  <span>
                    [{p.role}] {p.name} ({p.throws === 'L' ? '左投' : '右投'})
                  </span>
                  <span className="font-mono text-amber-300">{p.cost}G</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-black">
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400">
                    STF <span className="text-sm">{p.stf}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300">
                    CTL <span className="text-sm">{p.ctl}</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                    STA <span className="text-sm">{p.sta}</span>
                  </span>
                  <span className="text-amber-200 text-xs font-bold ml-1">速球傾向 {p.fastballRate}%</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{p.passiveDesc}</div>
              </div>
            ))}

          {tab === 'deck' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {run.deck.map((c) => {
                const def = TACTIC_MAP[c.defId];
                const cost = getCardCost(c);
                return (
                  <div
                    key={c.uid}
                    className="p-2.5 rounded bg-black/30 border border-white/15 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-amber-300">
                        {def.offName} / {def.defName}
                        {c.upgraded && ' +'}
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-black">
                        {def.id === 'T16'
                          ? '耗全部能量'
                          : cost === 0
                          ? '免耗能量'
                          : `消耗 ${cost} 能量`}
                      </span>
                    </div>
                    <div className="text-[11px] text-orange-200">攻：{def.offDesc}</div>
                    <div className="text-[11px] text-sky-200">守：{def.defDesc}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {canReorder && swapBatterIdx !== null && (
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
