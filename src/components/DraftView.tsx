import React, { useState } from 'react';
import { LineupSlotRole, RunState } from '../types/game';
import { getEnemyForStage } from '../data/enemies';
import { getTeamTotalCost } from '../engine/gameEngine';
import { LineupStyle } from '../utils/autoLineup';
import { formatSlotBadge, resolveLineupSlotRole } from '../utils/positions';
import { PositionSwapModal } from './PositionSwapModal';
import { Shuffle, GripVertical, Play, ShieldAlert, Wand2, ArrowLeftRight } from 'lucide-react';

interface DraftViewProps {
  run: RunState;
  onRedraft: () => void;
  onReorderBatter: (fromIndex: number, toIndex: number) => void;
  onChangeSlotRole: (batterIndex: number, targetRole: LineupSlotRole) => void;
  onAutoArrangeLineup: (style: LineupStyle) => void;
  onStartMatch: () => void;
}

const POS_STYLE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  UT: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
};

export const DraftView: React.FC<DraftViewProps> = ({
  run,
  onRedraft,
  onReorderBatter,
  onChangeSlotRole,
  onAutoArrangeLineup,
  onStartMatch,
}) => {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const [swapBatterIdx, setSwapBatterIdx] = useState<number | null>(null);

  const firstEnemy = getEnemyForStage(run.stage, run.difficulty ?? 'pro');
  const myCost = getTeamTotalCost(run.lineup, run.pitchers);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    setDragIndex(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overIndex !== idx) {
      setOverIndex(idx);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, toIdx: number) => {
    e.preventDefault();
    const rawFrom = e.dataTransfer.getData('text/plain');
    const fromIdx = dragIndex !== null ? dragIndex : Number(rawFrom);
    if (!Number.isNaN(fromIdx) && fromIdx !== toIdx) {
      onReorderBatter(fromIdx, toIdx);
    }
    setDragIndex(null);
    setOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setOverIndex(null);
  };

  return (
    <div className="flex flex-col gap-3 flex-1">
      <div className="dg-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[var(--accent-primary)]">
            開局隨機選秀報到室（基礎球員庫）
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            系統已隨機分配 <strong className="text-white">1 捕手 (C) + 4 內野手 (IF) + 3 外野手 (OF) + 1 指定打擊 (DH)</strong> 與 3 名投手。<strong className="text-amber-300">拖曳列位</strong>調整 1～9 棒打序，<strong className="text-cyan-300">點擊守位標籤</strong>可自由調度守備位置！
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRedraft}
            disabled={run.redraftsLeft <= 0}
            className="dg-btn px-3 py-2 text-xs bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center gap-1.5"
          >
            <Shuffle className="w-4 h-4 text-amber-400" />
            <span>重新隨機抽陣容（剩 {run.redraftsLeft} 次）</span>
          </button>

          <button
            onClick={onStartMatch}
            className="dg-btn px-5 py-2 text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            開打第 1 戰！PLAY BALL
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1">
        {/* Left: 9-Man Drag-and-Drop Batting Order */}
        <div className="lg:col-span-8 dg-panel p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black text-[var(--accent-primary)] flex items-center gap-1.5">
              <GripVertical className="w-4 h-4" />
              先發 9 人打序（按住上下拖曳或快速排棒）
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() => onAutoArrangeLineup('MODERN')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-amber-500/20 border-amber-400/60 text-amber-200 flex items-center gap-1"
                title="現代數據流（2、4、1、3 優先＋左右交錯＋慢腳防塞車）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                快速排棒：現代數據
              </button>
              <button
                onClick={() => onAutoArrangeLineup('TRADITIONAL')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-emerald-500/20 border-emerald-400/60 text-emerald-200 flex items-center gap-1"
                title="傳統小球流（4、3、1、2 優先＋左右交錯＋慢腳防塞車）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                傳統小球
              </button>
              <span className="text-xs font-mono text-emerald-300 ml-1">
                身價 {myCost}G
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            {run.lineup.map((b, idx) => {
              const role = resolveLineupSlotRole(b);
              const isDragging = dragIndex === idx;
              const isDropTarget = overIndex === idx && dragIndex !== null && dragIndex !== idx;

              return (
                <div
                  key={`${b.id}_${idx}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragLeave={() => {
                    if (overIndex === idx) setOverIndex(null);
                  }}
                  onDrop={(e) => handleDrop(e, idx)}
                  onDragEnd={handleDragEnd}
                  className={`p-2 rounded border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs transition-all cursor-grab active:cursor-grabbing ${
                    isDragging
                      ? 'opacity-45 border-dashed border-amber-400 bg-amber-500/10'
                      : isDropTarget
                      ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/60 scale-[1.01]'
                      : 'bg-black/25 border-white/10 hover:border-amber-400/50 hover:bg-black/35'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                    <span className="w-6 h-6 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-mono font-black flex items-center justify-center shrink-0">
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
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-black shrink-0 inline-flex items-center gap-1 cursor-pointer transition hover:brightness-125 hover:ring-1 hover:ring-cyan-300 ${
                        POS_STYLE[role]
                      } ${b.convertedToUt ? 'ring-1 ring-cyan-400/70' : ''}`}
                    >
                      <span>{formatSlotBadge(b)}</span>
                      <ArrowLeftRight className="w-2.5 h-2.5 opacity-80" />
                    </button>
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                        <span>{b.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-slate-200">
                          {b.bats === 'S' ? '兩打' : b.bats === 'L' ? '左打' : '右打'}
                        </span>
                        <span className="text-[10px] text-amber-300 font-mono">{b.cost}G</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {b.passiveDesc}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 font-mono text-xs font-black shrink-0 ml-auto">
                    <span title="擊球" className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300">
                      CON <span className="text-sm">{b.con}</span>
                    </span>
                    <span title="選球" className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-sky-300">
                      EYE <span className="text-sm">{b.eye}</span>
                    </span>
                    <span title="長打" className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-400">
                      PWR <span className="text-sm">{b.pwr}</span>
                    </span>
                    <span title="速度" className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                      SPD <span className="text-sm">{b.spd}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Pitching Staff & Match 1 Scout Report */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="dg-panel p-3 flex flex-col gap-2">
            <span className="text-sm font-black text-sky-300">投手輪值與牛棚（1 先發 + 2 後援）</span>
            {run.pitchers.map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded bg-black/25 border border-white/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 text-[10px] mr-1.5">
                      {p.role}
                    </span>
                    {p.name} ({p.throws === 'L' ? '左投' : '右投'})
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
                  <span className="text-amber-200 text-[11px] font-bold">速球 {p.fastballRate}%</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{p.passiveDesc}</div>
              </div>
            ))}
          </div>

          <div className="dg-panel p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-sm font-black text-rose-300">
              <ShieldAlert className="w-4 h-4" />
              首戰對手情蒐：{firstEnemy.name}
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {firstEnemy.stageLabel} • 賽制：{run.inningLength} 局 • 對手評級：{firstEnemy.teamCostRating}G
            </div>
            <div className="p-2 rounded bg-black/30 border border-white/10 text-xs">
              <div className="font-bold text-amber-300">{firstEnemy.quirkTitle}</div>
              <p className="text-[var(--text-muted)] mt-0.5 leading-relaxed">{firstEnemy.quirkDesc}</p>
            </div>
            <div className="text-[11px] text-emerald-300 font-bold">
              💡 提示：開局已贈送 1 個起始數據模型，拖曳排好 1～9 棒就能開球！
            </div>
          </div>
        </div>
      </div>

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
