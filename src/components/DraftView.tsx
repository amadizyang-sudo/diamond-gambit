import React, { useState } from 'react';
import { DoctrineId, LineupSlotRole, RunState } from '../types/game';
import { getEnemyForStage } from '../data/enemies';
import {
  DOCTRINE_MAP,
  getBatterTraitBadges,
  getPitcherTraitBadges,
  isBatterDoctrineSynergy,
  PlayerTraitBadge,
} from '../data/doctrines';
import { SABERMETRIC_MODELS } from '../data/models';
import { TACTIC_MAP } from '../data/tactics';
import { getTeamTotalCost } from '../engine/gameEngine';
import { findBestDoctrineBenchSwap, LineupStyle } from '../utils/autoLineup';
import { formatSlotBadge, planBatterReplacement, resolveLineupSlotRole } from '../utils/positions';
import { PositionSwapModal } from './PositionSwapModal';
import {
  Shuffle,
  GripVertical,
  Play,
  ShieldAlert,
  Wand2,
  ArrowLeftRight,
  Briefcase,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

interface DraftViewProps {
  run: RunState;
  onSelectDoctrine: (doctrineId: DoctrineId) => void;
  onRedraft: () => void;
  onReorderBatter: (fromIndex: number, toIndex: number) => void;
  onChangeSlotRole: (batterIndex: number, targetRole: LineupSlotRole) => void;
  onSwapWithBench: (lineupIdx: number) => void;
  onAutoArrangeLineup: (style: LineupStyle) => void;
  onStartMatch: () => void;
}

const TRAIT_TONE_CLASS: Record<PlayerTraitBadge['tone'], string> = {
  amber: 'bg-amber-500/20 text-amber-200 border-amber-400/40',
  cyan: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  emerald: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
  rose: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  violet: 'bg-violet-500/20 text-violet-200 border-violet-400/40',
};

const POS_STYLE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/50',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  UT: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/50',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/50',
};

export const DraftView: React.FC<DraftViewProps> = ({
  run,
  onSelectDoctrine,
  onRedraft,
  onReorderBatter,
  onChangeSlotRole,
  onSwapWithBench,
  onAutoArrangeLineup,
  onStartMatch,
}) => {
  const [dragSource, setDragSource] = useState<number | 'bench' | null>(null);
  const [overTarget, setOverTarget] = useState<number | 'bench' | null>(null);
  const [swapBatterIdx, setSwapBatterIdx] = useState<number | null>(null);
  const [benchSwapMode, setBenchSwapMode] = useState(false);

  const firstEnemy = getEnemyForStage(run.stage, run.difficulty ?? 'pro');
  const myCost = getTeamTotalCost(run.lineup, run.pitchers, run.bench);
  const doctrineOptions = run.doctrineOptions ?? [];
  const recommendedBenchSwap = findBestDoctrineBenchSwap(run.lineup, run.bench, run.doctrineId);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, source: number | 'bench') => {
    setDragSource(source);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(source));
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, target: number | 'bench') => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overTarget !== target) {
      setOverTarget(target);
    }
  };

  const handleDropOnStarter = (e: React.DragEvent<HTMLDivElement>, toIdx: number) => {
    e.preventDefault();
    const rawFrom = e.dataTransfer.getData('text/plain');
    const source = dragSource !== null ? dragSource : rawFrom === 'bench' ? 'bench' : Number(rawFrom);
    if (source === 'bench') {
      if (run.bench && planBatterReplacement(run.lineup, toIdx, run.bench)) {
        onSwapWithBench(toIdx);
        setBenchSwapMode(false);
      }
    } else if (typeof source === 'number' && !Number.isNaN(source) && source !== toIdx) {
      onReorderBatter(source, toIdx);
    }
    setDragSource(null);
    setOverTarget(null);
  };

  const handleDropOnBench = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rawFrom = e.dataTransfer.getData('text/plain');
    const source = dragSource !== null ? dragSource : rawFrom === 'bench' ? 'bench' : Number(rawFrom);
    if (typeof source === 'number' && !Number.isNaN(source) && run.bench) {
      if (planBatterReplacement(run.lineup, source, run.bench)) {
        onSwapWithBench(source);
        setBenchSwapMode(false);
      }
    }
    setDragSource(null);
    setOverTarget(null);
  };

  const handleDragEnd = () => {
    setDragSource(null);
    setOverTarget(null);
  };

  return (
    <div className="flex flex-col gap-3 flex-1">
      <div className="dg-panel p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-black text-[var(--accent-primary)]">
            開局隨機選秀報到室（基礎球員庫）
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            系統已隨機分配 <strong className="text-white">9 先發 (1C+4IF+3OF+1DH) + 1 板凳 + 4 投手 (1SP+2RP+1CP)</strong> 共 14 人名單。<strong className="text-amber-300">拖曳列位</strong>調整棒次，<strong className="text-cyan-300">點擊守位標籤</strong>調度守位，亦可與板凳奇兵互換！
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

      {/* Board Doctrine 3-pick-1 Panel */}
      {doctrineOptions.length > 0 && (
        <div className="dg-panel p-3 sm:p-4 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-sm font-black text-[var(--accent-primary)]">
                球團董事會任命：選擇本季建隊方針（3 選 1）
              </span>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              選秀室期間可自由點擊比較，開打第 1 戰時鎖定（附贈模型＋第 13 張主題戰術卡＋球團被動）
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {doctrineOptions.map((docId) => {
              const doc = DOCTRINE_MAP[docId];
              const isSelected = run.doctrineId === docId;
              const modelDef = SABERMETRIC_MODELS.find((m) => m.id === doc.starterModelId);
              const cardDef = TACTIC_MAP[doc.starterCardId];

              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelectDoctrine(doc.id)}
                  className={`text-left p-2.5 sm:p-3 rounded-lg border transition-all flex flex-col gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-400 ring-2 ring-amber-400/50 shadow-lg'
                      : 'bg-black/25 border-white/10 hover:border-amber-400/50 hover:bg-black/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-black text-sm text-white truncate">{doc.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold shrink-0">
                        {doc.tag}
                      </span>
                    </div>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-amber-300 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        已選取
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-200 space-y-0.5 leading-snug">
                    <div>
                      <span className="text-sky-300 font-bold">核心模型：</span>
                      {modelDef?.name ?? doc.starterModelId}
                    </div>
                    <div>
                      <span className="text-emerald-300 font-bold">第 13 張戰術卡：</span>
                      {cardDef ? `${cardDef.offName} / ${cardDef.defName}` : doc.starterCardId}
                    </div>
                    <div>
                      <span className="text-amber-300 font-bold">被動（{doc.passiveTitle}）：</span>
                      {doc.passiveDesc}
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">
                      ★ 契合：{doc.synergyDesc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1">
        {/* Left: 9-Man Drag-and-Drop Batting Order */}
        <div className="lg:col-span-8 dg-panel p-3 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-black text-[var(--accent-primary)] flex items-center gap-1.5">
              <GripVertical className="w-4 h-4" />
              先發 9 人打序（按住上下拖曳或快速排棒）
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {run.doctrineId && (
                <button
                  onClick={() => onAutoArrangeLineup('DOCTRINE')}
                  className="dg-btn px-2.5 py-1 text-[11px] bg-gradient-to-r from-amber-500/30 to-orange-500/25 border-amber-300 text-amber-100 font-black flex items-center gap-1"
                  title="依目前選定的建隊方針與打者契合度自動排棒"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  ★ 依方針自動排棒
                </button>
              )}
              <button
                onClick={() => onAutoArrangeLineup('MODERN')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-amber-500/20 border-amber-400/60 text-amber-200 flex items-center gap-1"
                title="現代數據流（2、4、1、3 優先＋左右交錯＋慢腳防塞車）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                現代數據
              </button>
              <button
                onClick={() => onAutoArrangeLineup('TRADITIONAL')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-emerald-500/20 border-emerald-400/60 text-emerald-200 flex items-center gap-1"
                title="傳統小球流（4、3、1、2 優先＋左右交錯＋慢腳防塞車）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                傳統小球
              </button>
              <button
                onClick={() => onAutoArrangeLineup('POWER')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-rose-500/20 border-rose-400/60 text-rose-200 flex items-center gap-1"
                title="長打砲瓦優先（集中 PWR 強打至前五棒）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                長打砲瓦
              </button>
              <button
                onClick={() => onAutoArrangeLineup('OBP_SPEED')}
                className="dg-btn px-2.5 py-1 text-[11px] bg-sky-500/20 border-sky-400/60 text-sky-200 flex items-center gap-1"
                title="上壘快腿優先（集中 EYE 與 SPD 至前段串聯）"
              >
                <Wand2 className="w-3.5 h-3.5" />
                上壘快腿
              </button>
              {recommendedBenchSwap && run.bench && (
                <button
                  onClick={() => onSwapWithBench(recommendedBenchSwap.starterIndex)}
                  className="dg-btn px-2.5 py-1 text-[11px] bg-indigo-500/30 border-indigo-300 text-indigo-100 font-bold flex items-center gap-1"
                  title={`板凳【${run.bench.name}】更契合目前方針，點擊直接替換第 ${recommendedBenchSwap.starterIndex + 1} 棒`}
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-300" />
                  一鍵換上板凳（替第 {recommendedBenchSwap.starterIndex + 1} 棒）
                </button>
              )}
              <span className="text-xs font-mono text-emerald-300 ml-1">
                身價 {myCost}G
              </span>
            </div>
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
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDragLeave={() => {
                    if (overTarget === idx) setOverTarget(null);
                  }}
                  onDrop={(e) => handleDropOnStarter(e, idx)}
                  onDragEnd={handleDragEnd}
                  onClick={() => {
                    if (benchSwapMode && benchSwapPlan) {
                      onSwapWithBench(idx);
                      setBenchSwapMode(false);
                    }
                  }}
                  className={`p-2 rounded border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs transition-all ${
                    isBenchSwapSelectable ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
                  } ${
                    isDragging
                      ? 'opacity-45 border-dashed border-amber-400 bg-amber-500/10'
                      : isBenchDragOver
                      ? benchSwapPlan
                        ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70 scale-[1.01]'
                        : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                      : isStarterDropTarget
                      ? 'border-amber-400 bg-amber-500/20 ring-2 ring-amber-400/60 scale-[1.01]'
                      : isBenchSwapSelectable
                      ? 'border-indigo-400/80 bg-indigo-500/15 ring-1 ring-indigo-400/60 hover:bg-indigo-500/25'
                      : benchSwapMode && !benchSwapPlan
                      ? 'bg-black/20 border-white/5 opacity-45'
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
                        {isBatterDoctrineSynergy(b, run.doctrineId) && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-300/70 text-amber-200 font-black">
                            ★ 契合方針
                          </span>
                        )}
                        {getBatterTraitBadges(b).map((badge) => (
                          <span
                            key={badge.label}
                            className={`text-[10px] px-1.5 py-0.2 rounded border font-bold ${TRAIT_TONE_CLASS[badge.tone]}`}
                          >
                            {badge.label}
                          </span>
                        ))}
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
                            : '守位編制不符，無法直接與板凳互換'
                        }
                        className="dg-btn px-1.5 py-0.5 text-[10px] font-sans bg-indigo-500/20 border-indigo-400/50 text-indigo-200 hover:bg-indigo-500/35"
                      >
                        ⇄板凳
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bench Batter Slot */}
          {run.bench && (() => {
            const benchDropValid =
              typeof dragSource === 'number' && Boolean(planBatterReplacement(run.lineup, dragSource, run.bench));
            const isBenchOver = overTarget === 'bench' && typeof dragSource === 'number';
            return (
              <div className="mt-1 pt-2 border-t border-white/15 space-y-1">
                <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                  <span className="font-black text-indigo-300">
                    板凳奇兵（1 Bench • 半價計薪 {Math.floor(run.bench.cost * 0.5)}G / 原價 {run.bench.cost}G）
                  </span>
                  <span className="text-[10px] text-indigo-200/80">
                    {benchSwapMode
                      ? '✨ 請點擊上方亮框的先發球員完成互換（再點板凳取消）'
                      : '可拖曳至先發棒次，或點擊此卡選擇先發互換'}
                  </span>
                </div>
                <div
                  draggable
                  onDragStart={(e) => handleDragStart(e, 'bench')}
                  onDragOver={(e) => handleDragOver(e, 'bench')}
                  onDragLeave={() => {
                    if (overTarget === 'bench') setOverTarget(null);
                  }}
                  onDrop={handleDropOnBench}
                  onDragEnd={handleDragEnd}
                  onClick={() => setBenchSwapMode((v) => !v)}
                  title="拖曳到上方先發列，或點擊後選擇欲互換的先發球員"
                  className={`p-2 rounded border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs transition-all cursor-grab active:cursor-grabbing ${
                    dragSource === 'bench'
                      ? 'opacity-45 border-dashed border-indigo-400 bg-indigo-500/15'
                      : isBenchOver
                      ? benchDropValid
                        ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/70 scale-[1.01]'
                        : 'border-rose-500/60 bg-rose-950/25 opacity-60'
                      : benchSwapMode
                      ? 'border-indigo-400 bg-indigo-500/25 ring-2 ring-indigo-400/60'
                      : 'border-indigo-400/40 bg-indigo-950/30 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <GripVertical className="w-4 h-4 text-indigo-300/70 shrink-0" />
                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/60 text-indigo-200 font-black text-[10px] shrink-0">
                      BENCH
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] font-black shrink-0 ${POS_STYLE[run.bench.position]}`}>
                      {run.bench.position}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                        <span>{run.bench.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/10 text-slate-200">
                          {run.bench.bats === 'S' ? '兩打' : run.bench.bats === 'L' ? '左打' : '右打'}
                        </span>
                        <span className="text-[10px] text-amber-300 font-mono">{run.bench.cost}G</span>
                        {isBatterDoctrineSynergy(run.bench, run.doctrineId) && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-300/70 text-amber-200 font-black">
                            ★ 契合方針
                          </span>
                        )}
                        {getBatterTraitBadges(run.bench).map((badge) => (
                          <span
                            key={badge.label}
                            className={`text-[10px] px-1.5 py-0.2 rounded border font-bold ${TRAIT_TONE_CLASS[badge.tone]}`}
                          >
                            {badge.label}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {run.bench.passiveDesc}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-black shrink-0 ml-auto">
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
                      {benchSwapMode ? '取消互換' : '⇄ 換上先發'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {/* Right: Pitching Staff & Match 1 Scout Report */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="dg-panel p-3 flex flex-col gap-2">
            <span className="text-sm font-black text-sky-300">投手輪值與牛棚（1 先發 + 2 中繼 + 1 守護神）</span>
            {run.pitchers.map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded bg-black/25 border border-white/10 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white flex items-center gap-1 flex-wrap">
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200 text-[10px] mr-0.5">
                      {p.role}
                    </span>
                    {p.name} ({p.throws === 'L' ? '左投' : '右投'})
                    {getPitcherTraitBadges(p).map((badge) => (
                      <span
                        key={badge.label}
                        className={`text-[10px] px-1.5 py-0.2 rounded border font-bold ${TRAIT_TONE_CLASS[badge.tone]}`}
                      >
                        {badge.label}
                      </span>
                    ))}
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
              💡 提示：先選定上方建隊方針，再點擊「★ 依方針自動排棒」即可快速組隊開球！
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
