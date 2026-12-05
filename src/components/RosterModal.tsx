import React, { useState } from 'react';
import { LineupSlotRole, RunState } from '../types/game';
import { TACTIC_MAP, getCardCost } from '../data/tactics';
import { TRAINING_BADGE_META } from '../data/vouchers';
import { LineupStyle } from '../utils/autoLineup';
import { formatSlotBadge, planBatterReplacement, resolveLineupSlotRole } from '../utils/positions';
import { PositionSwapModal } from './PositionSwapModal';
import { X, GripVertical, Wand2, ArrowLeftRight } from 'lucide-react';

interface RosterModalProps {
  run: RunState;
  canReorder: boolean;
  onReorderBatter: (fromIndex: number, toIndex: number) => void;
  onChangeSlotRole: (batterIndex: number, targetRole: LineupSlotRole) => void;
  onSwapWithBench: (lineupIdx: number) => void;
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
  onSwapWithBench,
  onAutoArrangeLineup,
  onClose,
}) => {
  const [tab, setTab] = useState<'lineup' | 'pitchers' | 'deck'>('lineup');
  const [dragSource, setDragSource] = useState<number | 'bench' | null>(null);
  const [overTarget, setOverTarget] = useState<number | 'bench' | null>(null);
  const [swapBatterIdx, setSwapBatterIdx] = useState<number | null>(null);
  const [benchSwapMode, setBenchSwapMode] = useState(false);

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
                  {t === 'lineup'
                    ? '9 先發 + 板凳'
                    : t === 'pitchers'
                    ? `投手牛棚 (${run.pitchers.length})`
                    : `戰術牌庫 (${run.deck.length})`}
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
                  {canReorder
                    ? '拖曳調整棒次或與板凳互換，點擊守位標籤可調度守位。'
                    : '比賽進行中僅供檢視（換人請使用賽場「代打」功能）。'}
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
                const isDragging = dragSource === idx;
                const isStarterDropTarget =
                  overTarget === idx && typeof dragSource === 'number' && dragSource !== idx;
                const benchSwapPlan =
                  canReorder && run.bench ? planBatterReplacement(run.lineup, idx, run.bench) : null;
                const isBenchDragOver = canReorder && dragSource === 'bench' && overTarget === idx;
                const isBenchSwapSelectable = canReorder && benchSwapMode && Boolean(benchSwapPlan);
                return (
                  <div
                    key={`${b.id}_${idx}`}
                    draggable={canReorder}
                    onDragStart={(e) => {
                      if (!canReorder) return;
                      setDragSource(idx);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(idx));
                    }}
                    onDragOver={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      if (overTarget !== idx) setOverTarget(idx);
                    }}
                    onDragLeave={() => {
                      if (overTarget === idx) setOverTarget(null);
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return;
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      const source =
                        dragSource !== null ? dragSource : raw === 'bench' ? 'bench' : Number(raw);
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
                      if (isBenchSwapSelectable) {
                        onSwapWithBench(idx);
                        setBenchSwapMode(false);
                      }
                    }}
                    className={`p-2 rounded border flex items-center justify-between gap-2 text-xs transition-all ${
                      isBenchSwapSelectable
                        ? 'cursor-pointer'
                        : canReorder
                        ? 'cursor-grab active:cursor-grabbing'
                        : ''
                    } ${
                      isDragging
                        ? 'opacity-45 border-dashed border-amber-400 bg-amber-500/10'
                        : isBenchDragOver
                        ? benchSwapPlan
                          ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70'
                          : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                        : isStarterDropTarget
                        ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/50'
                        : isBenchSwapSelectable
                        ? 'border-indigo-400/80 bg-indigo-500/15 ring-1 ring-indigo-400/60 hover:bg-indigo-500/25'
                        : canReorder && benchSwapMode && !benchSwapPlan
                        ? 'bg-black/20 border-white/5 opacity-45'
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
                        <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                          <span>
                            {b.name} ({b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左打' : '右打'}) • {b.cost}G
                          </span>
                          {b.stealSignTrained && (
                            <span
                              title="球探暗號特訓：站上二壘時全隊免費揭露敵投球路"
                              className="text-[10px] px-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200"
                            >
                              🔍二壘暗號
                            </span>
                          )}
                          {b.trainingBadge && (
                            <span
                              title={TRAINING_BADGE_META[b.trainingBadge].desc}
                              className={`text-[10px] px-1 rounded border font-bold ${TRAINING_BADGE_META[b.trainingBadge].badgeClass}`}
                            >
                              {TRAINING_BADGE_META[b.trainingBadge].short}
                            </span>
                          )}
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
                      {canReorder && run.bench && (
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
                              : '守位編制不符，無法直接與板凳互換'
                          }
                          className="dg-btn px-1.5 py-0.5 text-[10px] font-sans bg-indigo-500/20 border-indigo-400/50 text-indigo-200"
                        >
                          ⇄板凳
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {run.bench && (() => {
                const benchDropValid =
                  canReorder &&
                  typeof dragSource === 'number' &&
                  Boolean(planBatterReplacement(run.lineup, dragSource, run.bench));
                const isBenchOver = canReorder && overTarget === 'bench' && typeof dragSource === 'number';
                return (
                  <div className="mt-2 pt-2 border-t border-white/15">
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                      <div className="text-xs font-black text-indigo-300">
                        板凳奇兵（半價計薪 {Math.floor(run.bench.cost * 0.5)}G • 團隊光環坐板凳依然生效）
                      </div>
                      {canReorder && (
                        <div className="text-[10px] text-indigo-200/80">
                          {benchSwapMode
                            ? '✨ 請點擊上方亮框的先發球員完成互換（再點板凳取消）'
                            : '可拖曳至先發棒次，或點擊此卡選擇先發互換'}
                        </div>
                      )}
                    </div>
                    <div
                      draggable={canReorder}
                      onDragStart={(e) => {
                        if (!canReorder) return;
                        setDragSource('bench');
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', 'bench');
                      }}
                      onDragOver={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        if (overTarget !== 'bench') setOverTarget('bench');
                      }}
                      onDragLeave={() => {
                        if (overTarget === 'bench') setOverTarget(null);
                      }}
                      onDrop={(e) => {
                        if (!canReorder) return;
                        e.preventDefault();
                        const raw = e.dataTransfer.getData('text/plain');
                        const source =
                          dragSource !== null ? dragSource : raw === 'bench' ? 'bench' : Number(raw);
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
                      onClick={() => {
                        if (canReorder) setBenchSwapMode((v) => !v);
                      }}
                      className={`p-2 rounded border flex items-center justify-between gap-2 text-xs transition-all ${
                        canReorder ? 'cursor-grab active:cursor-grabbing' : ''
                      } ${
                        dragSource === 'bench'
                          ? 'opacity-45 border-dashed border-indigo-400 bg-indigo-500/15'
                          : isBenchOver
                          ? benchDropValid
                            ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70'
                            : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                          : canReorder && benchSwapMode
                          ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/60'
                          : 'border-indigo-400/40 bg-indigo-950/30'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {canReorder && <GripVertical className="w-4 h-4 text-indigo-300/70 shrink-0" />}
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 font-black text-[10px] shrink-0">
                          BENCH
                        </span>
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${POS_STYLE[run.bench.position]}`}>
                          {run.bench.convertedToUt ? 'UT★' : run.bench.position}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>
                              {run.bench.name} ({run.bench.bats === 'S' ? '兩打' : run.bench.bats === 'L' ? '左打' : '右打'}) • {run.bench.cost}G
                            </span>
                            {run.bench.stealSignTrained && (
                              <span className="text-[10px] px-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200">
                                🔍二壘暗號
                              </span>
                            )}
                            {run.bench.trainingBadge && (
                              <span
                                title={TRAINING_BADGE_META[run.bench.trainingBadge].desc}
                                className={`text-[10px] px-1 rounded border font-bold ${TRAINING_BADGE_META[run.bench.trainingBadge].badgeClass}`}
                              >
                                {TRAINING_BADGE_META[run.bench.trainingBadge].short}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">{run.bench.passiveDesc}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-xs font-black shrink-0">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300">
                          CON <span className="text-sm">{run.bench.con}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300">
                          EYE <span className="text-sm">{run.bench.eye}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400">
                          PWR <span className="text-sm">{run.bench.pwr}</span>
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                          SPD <span className="text-sm">{run.bench.spd}</span>
                        </span>
                        {canReorder && (
                          <button
                            type="button"
                            draggable={false}
                            onMouseDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setBenchSwapMode((v) => !v);
                            }}
                            className={`dg-btn px-2 py-0.5 text-[10px] font-sans ${
                              benchSwapMode
                                ? 'bg-indigo-500 text-white border-indigo-300'
                                : 'bg-indigo-500/25 border-indigo-400/60 text-indigo-100'
                            }`}
                          >
                            {benchSwapMode ? '取消' : '⇄ 換先發'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {tab === 'pitchers' &&
            run.pitchers.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded bg-black/30 border border-white/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-white gap-2">
                  <span className="flex items-center gap-1.5 flex-wrap">
                    <span>
                      [{p.role}] {p.name} ({p.throws === 'L' ? '左投' : '右投'})
                    </span>
                    {p.ironArmTrained && (
                      <span className="text-[10px] px-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200">
                        💪鋼鐵手臂
                      </span>
                    )}
                    {p.trainingBadge && (
                      <span
                        title={TRAINING_BADGE_META[p.trainingBadge].desc}
                        className={`text-[10px] px-1 rounded border font-bold ${TRAINING_BADGE_META[p.trainingBadge].badgeClass}`}
                      >
                        {TRAINING_BADGE_META[p.trainingBadge].short}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-amber-300 shrink-0">{p.cost}G</span>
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
