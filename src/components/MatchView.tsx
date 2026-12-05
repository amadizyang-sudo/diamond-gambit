import React, { useEffect, useState } from 'react';
import {
  AutoSimMode,
  DefenseApproach,
  OffenseApproach,
  RunState,
  TacticCardInstance,
} from '../types/game';
import { TACTIC_MAP, getCardCost } from '../data/tactics';
import { ENEMY_MODELS } from '../data/enemies';
import {
  calculateClash,
  getActiveMatchBench,
  getActiveMatchLineup,
  getEnemyBatterScoutClue,
  getEnemyBatterWeakness,
  getEnemyPitchScoutNote,
  getPitchGuessMultipliers,
  getPinchHitAvailability,
  getTeamTotalCost,
  isEnemyBatterWeaknessKnown,
} from '../engine/gameEngine';
import { TRAINING_BADGE_META } from '../data/vouchers';
import { resolveLineupSlotRole } from '../utils/positions';
import { FieldDiamond } from './FieldDiamond';
import { ProbabilityBar } from './ProbabilityBar';
import {
  Zap,
  FastForward,
  Square,
  RefreshCw,
  AlertTriangle,
  Crosshair,
  ShieldAlert,
  Play,
  Layers,
  BarChart3,
  ChevronLeft,
  Award,
  SkipForward,
  ListOrdered,
  ScrollText,
  Info,
} from 'lucide-react';

interface MatchViewProps {
  run: RunState;
  onPlayCard: (cardUid: string) => void;
  onResolveAtBat: (approach: OffenseApproach | DefenseApproach) => void;
  onSwitchPitcher: (pitcherIdx: number) => void;
  onPinchHit: () => void;
  onSetAutoSimMode: (mode: AutoSimMode) => void;
  onDismissAutoPause: (nextMode: AutoSimMode) => void;
  onFinishMatch: () => void;
}

const POS_BADGE: Record<string, string> = {
  C: 'bg-purple-500/25 text-purple-200 border-purple-400/40',
  IF: 'bg-amber-500/25 text-amber-200 border-amber-400/40',
  OF: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/40',
  UT: 'bg-cyan-500/25 text-cyan-200 border-cyan-400/40',
  DH: 'bg-rose-500/25 text-rose-200 border-rose-400/40',
};

function formatInningsPitched(outs: number): string {
  const full = Math.floor(outs / 3);
  const rem = outs % 3;
  return `${full}.${rem}`;
}

export const MatchView: React.FC<MatchViewProps> = ({
  run,
  onPlayCard,
  onResolveAtBat,
  onSwitchPitcher,
  onPinchHit,
  onSetAutoSimMode,
  onDismissAutoPause,
  onFinishMatch,
}) => {
  const match = run.match!;
  const [hoveredCard, setHoveredCard] = useState<TacticCardInstance | null>(null);
  const [hoveredApproach, setHoveredApproach] = useState<OffenseApproach | DefenseApproach | undefined>(
    undefined
  );
  const [showBullpen, setShowBullpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'lineup' | 'log'>('none');
  const [showCardProseOnMobile, setShowCardProseOnMobile] = useState(false);

  // 新比賽重置摘要開關
  useEffect(() => {
    if (!match.finished) {
      setShowSummary(false);
    }
  }, [match.finished, match.enemyTeam.id]);

  // Auto-Sim 步進計時器（clutch 關鍵暫停 450ms / full 一律自動模擬 260ms）
  useEffect(() => {
    if (match.autoSimMode === 'off' || match.finished || match.autoPauseReason) return;
    const delay = match.autoSimMode === 'full' ? 260 : 450;
    const timer = window.setTimeout(() => {
      onResolveAtBat('balanced');
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    match.autoSimMode,
    match.finished,
    match.autoPauseReason,
    match.inning,
    match.isPlayerOffense,
    match.outs,
    match.playerBatterIndex,
    match.enemyBatterIndex,
    onResolveAtBat,
  ]);

  const isOff = match.isPlayerOffense;
  const playerIsHome = Boolean(match.playerIsHome);
  const isTopHalf = playerIsHome ? !isOff : isOff;
  const activeLineup = getActiveMatchLineup(run, match);
  const activeBench = getActiveMatchBench(run, match);
  const currentBatter = isOff
    ? activeLineup[match.playerBatterIndex % activeLineup.length]
    : match.enemyTeam.batters[match.enemyBatterIndex % match.enemyTeam.batters.length];

  const currentPitcher = isOff
    ? match.enemyPitchers[match.activeEnemyPitcherIdx]
    : match.playerPitchers[match.activePlayerPitcherIdx];

  const myActivePitcher = match.playerPitchers[match.activePlayerPitcherIdx];
  const myPitcherStaPct = Math.round(
    ((myActivePitcher.currentStamina ?? myActivePitcher.sta) / Math.max(1, myActivePitcher.sta)) * 100
  );
  const myPitcherWarnThreshold = myActivePitcher.ironArmTrained ? 25 : 35;
  const enemyPitcher = match.enemyPitchers[match.activeEnemyPitcherIdx];
  const enemyPitcherStaPct = Math.round(
    ((enemyPitcher.currentStamina ?? enemyPitcher.sta) / Math.max(1, enemyPitcher.sta)) * 100
  );

  const currentClash = calculateClash(run, match, null, undefined);
  const previewClash =
    hoveredCard || hoveredApproach
      ? calculateClash(run, match, hoveredCard, hoveredApproach)
      : null;

  const isFogQuirk = match.enemyTeam.quirkId === 'knuckle_fog' && !match.pitchRevealed;
  const secondBaseSignSteal = isOff && Boolean(match.bases.second?.stealSignTrained);
  const fullEnemyPitchHistory = match.enemyPitchHistory ?? [];
  const recentEnemyPitches = fullEnemyPitchHistory.slice(-3);
  const consecutiveTwoFastballs =
    !isFogQuirk &&
    fullEnemyPitchHistory.length >= 2 &&
    fullEnemyPitchHistory[fullEnemyPitchHistory.length - 1] === 'fastball' &&
    fullEnemyPitchHistory[fullEnemyPitchHistory.length - 2] === 'fastball';
  const consecutiveTwoBreaking =
    !isFogQuirk &&
    fullEnemyPitchHistory.length >= 2 &&
    fullEnemyPitchHistory[fullEnemyPitchHistory.length - 1] === 'breaking' &&
    fullEnemyPitchHistory[fullEnemyPitchHistory.length - 2] === 'breaking';
  const enemyPitchScoutNote = getEnemyPitchScoutNote(enemyPitcher, fullEnemyPitchHistory, match.bases);
  const { winMult: offGuessWinMult } = getPitchGuessMultipliers(
    isOff && currentBatter.passiveId === 'gambler_guess',
    run.models.some((m) => m.id === 'M15')
  );
  const enemyWeaknessKnown = !isOff
    ? isEnemyBatterWeaknessKnown(match, currentBatter.id) || match.pitchRevealed
    : false;
  const enemyActualWeakness = !isOff ? getEnemyBatterWeakness(match, currentBatter.id) : 'fastball';
  const enemyBatterClue = !isOff ? getEnemyBatterScoutClue(currentBatter) : '';
  const myTeamCost = getTeamTotalCost(run.lineup, run.pitchers, run.bench);
  const inningsToShow = Math.max(match.maxInnings, match.inning);
  const pinchHitAvail = getPinchHitAvailability(run);
  const canPinchHit = pinchHitAvail.allowed;
  const remainingBullpenSwitches = Math.max(0, 3 - (match.pitcherSwitchesUsed ?? 0));

  // 壘包文字摘要（供 AUTO 暫停視窗使用）
  const baseNames: string[] = [];
  if (match.bases.first) baseNames.push('一壘');
  if (match.bases.second) baseNames.push('二壘');
  if (match.bases.third) baseNames.push('三壘');
  const basesLabel =
    baseNames.length === 3
      ? '滿壘！'
      : baseNames.length > 0
      ? `${baseNames.join('、')}有人`
      : '壘上無人';

  // 計算單場 MVP（供賽事摘要使用）
  const stats = match.stats;
  const mvpBatter = stats?.batterStats
    ? [...stats.batterStats].sort(
        (a, b) =>
          b.h * 2 + b.hr * 4 + b.rbi * 3 + b.bb + b.sfSac * 1.5 -
          (a.h * 2 + a.hr * 4 + a.rbi * 3 + a.bb + a.sfSac * 1.5)
      )[0]
    : null;
  const highlightLogs = [...match.logs]
    .reverse()
    .filter((l) => l.isHighlight && l.id !== 'log_start');

  return (
    <div className="flex flex-col gap-2.5 flex-1">
      {/* Row 1: Scoreboard | FieldDiamond | Enemy & Match Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        {/* Left: Scoreboard & Outs */}
        <div className="lg:col-span-4 dg-panel p-2.5 flex flex-col justify-between gap-2">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-[var(--accent-primary)]">
                {match.enemyTeam.stageLabel}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                身價 {myTeamCost}G vs {match.enemyTeam.teamCostRating}G
                {myTeamCost < match.enemyTeam.teamCostRating && (
                  <span className="ml-1 text-emerald-400 font-bold">魔球優勢!</span>
                )}
              </span>
            </div>

            {/* Inning Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-center font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                    <th className="text-left py-1 pr-2">隊伍</th>
                    {Array.from({ length: inningsToShow }).map((_, i) => (
                      <th
                        key={i}
                        className={`py-1 px-1 ${
                          match.inning === i + 1 ? 'text-[var(--accent-primary)] font-black' : ''
                        }`}
                      >
                        {i + 1}
                      </th>
                    ))}
                    <th className="py-1 pl-2 text-amber-300 font-black">R</th>
                  </tr>
                </thead>
                <tbody>
                  {(playerIsHome ? ['enemy', 'player'] : ['player', 'enemy']).map((side, rowIdx) => {
                    const isPlayerRow = side === 'player';
                    const isBattingRow = isPlayerRow ? isOff : !isOff;
                    const scores = isPlayerRow ? match.inningScoresPlayer : match.inningScoresEnemy;
                    const total = isPlayerRow ? match.playerScore : match.enemyScore;
                    return (
                      <tr
                        key={side}
                        className={`${rowIdx === 0 ? 'border-b border-white/10' : ''} ${
                          isBattingRow ? (isPlayerRow ? 'bg-orange-500/15' : 'bg-sky-500/15') : ''
                        }`}
                      >
                        <td
                          className={`text-left py-1.5 pr-2 font-bold whitespace-nowrap ${
                            isPlayerRow ? 'text-amber-200' : 'text-slate-200 truncate max-w-[130px]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span
                              className={`text-[9px] px-1 rounded font-black ${
                                rowIdx === 0
                                  ? 'bg-white/10 text-slate-300'
                                  : 'bg-emerald-500/20 text-emerald-300'
                              }`}
                            >
                              {rowIdx === 0 ? '先攻' : '後攻'}
                            </span>
                            <span className="truncate max-w-[95px]">
                              {isPlayerRow ? '我方魔球隊' : match.enemyTeam.name}
                            </span>
                          </span>
                        </td>
                        {Array.from({ length: inningsToShow }).map((_, i) => (
                          <td key={i} className="py-1.5 px-1">
                            {scores[i] ?? '-'}
                          </td>
                        ))}
                        <td
                          className={`py-1.5 pl-2 font-black text-base ${
                            isPlayerRow ? 'text-amber-300' : 'text-rose-300'
                          }`}
                        >
                          {total}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Outs LED + Enemy Quirk */}
          <div className="flex flex-col gap-1.5 pt-1.5 border-t border-white/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[var(--text-muted)]">OUTS</span>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((o) => (
                    <span
                      key={o}
                      className={`w-3.5 h-3.5 rounded-full border transition-all ${
                        match.outs > o
                          ? 'bg-rose-500 border-rose-200 shadow-[0_0_8px_rgba(244,63,94,0.9)]'
                          : 'bg-black/40 border-white/25'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {match.autoSimMode === 'off' ? (
                  <>
                    <button
                      onClick={() => onSetAutoSimMode('clutch')}
                      disabled={match.finished}
                      className="dg-btn px-2 py-1 text-[11px] bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center gap-1"
                      title="自動快轉，遇到得點圈或投手危機時暫停通知"
                    >
                      <FastForward className="w-3.5 h-3.5 text-amber-300" />
                      <span>AUTO 關鍵暫停</span>
                    </button>
                    <button
                      onClick={() => onSetAutoSimMode('full')}
                      disabled={match.finished}
                      className="dg-btn px-2 py-1 text-[11px] bg-amber-500/20 border-amber-400/60 text-amber-200 flex items-center gap-1"
                      title="全程高速自動模擬至比賽結束，不跳關鍵暫停視窗"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>一律自動模擬</span>
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => onSetAutoSimMode('off')}
                    className="dg-btn px-3 py-1 text-xs bg-rose-600 hover:bg-rose-500 border-rose-300 text-white font-black flex items-center gap-1.5 animate-pulse"
                  >
                    <Square className="w-3 h-3 fill-white" />
                    <span>
                      中斷模擬（{match.autoSimMode === 'full' ? '一律模擬中' : '關鍵快轉中'}）
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="px-2 py-1.5 rounded bg-black/30 border border-white/10 text-[11px] space-y-1">
              <div className="flex items-center justify-between gap-1">
                <div className="font-bold text-rose-300 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {match.enemyTeam.quirkTitle}
                </div>
                {match.enemyTeam.baseMult > 1 && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-500/25 border border-rose-400/50 text-rose-200 font-mono text-[10px] font-black">
                    敵方強度 ×{match.enemyTeam.baseMult}
                  </span>
                )}
              </div>
              <p className="text-[var(--text-muted)] leading-snug">
                {match.enemyTeam.quirkDesc}
              </p>
              {(match.enemyTeam.enemyModels?.length ?? 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/10">
                  <span className="text-[10px] text-rose-300/90 font-bold">敵方模型：</span>
                  {match.enemyTeam.enemyModels.map((emId) => {
                    const em = ENEMY_MODELS[emId];
                    if (!em) return null;
                    return (
                      <span
                        key={emId}
                        title={em.desc}
                        className="px-1.5 py-0.5 rounded bg-rose-950/70 border border-rose-400/40 text-rose-200 text-[10px] font-bold cursor-help"
                      >
                        {em.name}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center: Dynamic Diamond */}
        <div className="lg:col-span-4">
          <FieldDiamond
            match={match}
            activeBatter={currentBatter}
            activePitcher={currentPitcher}
          />
        </div>

        {/* Right: Current Matchup Intel & Live Play Log */}
        <div className="lg:col-span-4 dg-panel p-2.5 flex flex-col gap-2">
          {/* Active Matchup Card */}
          <div className="p-2 rounded bg-black/30 border border-white/10 text-xs">
            {isOff ? (
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-300">
                    敵方投手：{enemyPitcher.name} ({enemyPitcher.throws === 'L' ? '左投' : '右投'})
                  </span>
                  <span className="font-mono text-[11px]">
                    STF {enemyPitcher.stf} / CTL {enemyPitcher.ctl}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[10px] text-[var(--text-muted)]">體力</span>
                  <div className="flex-1 h-2 rounded bg-black/50 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        enemyPitcherStaPct >= 35 ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${enemyPitcherStaPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono">{enemyPitcherStaPct}%</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] flex-wrap">
                  <span className="text-[var(--text-muted)]">配球情報：</span>
                  {match.pitchRevealed || match.abMods.revealPitch || secondBaseSignSteal ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-400 text-emerald-200 font-black">
                      🔍 100% 鎖定{secondBaseSignSteal ? '(二壘暗號)' : ''}：{match.enemyActualPitch === 'fastball' ? '速球 (Fastball)' : '變化球 (Breaking)'}
                    </span>
                  ) : isFogQuirk ? (
                    <span className="text-purple-300 font-bold">🌫️ 蝴蝶球迷霧 (??% / ??%)</span>
                  ) : (
                    <span className="font-mono font-bold text-amber-200">
                      速球 {enemyPitcher.fastballRate}% / 變化 {100 - enemyPitcher.fastballRate}%
                    </span>
                  )}
                </div>

                {/* 近 3 球序列、肢體語言氣泡與動態球探筆記 */}
                {!isFogQuirk && (
                  <div className="mt-1.5 pt-1.5 border-t border-white/10 space-y-1 text-[10px]">
                    <div
                      className="flex items-center justify-between gap-1 flex-wrap"
                      title={
                        consecutiveTwoFastballs
                          ? '已連投 2 顆速球，下一球變化球機率大幅提升'
                          : consecutiveTwoBreaking
                          ? '已連投 2 顆變化球，下一球速球機率大幅提升'
                          : undefined
                      }
                    >
                      <span className="text-[var(--text-muted)]">近 3 球序列：</span>
                      {recentEnemyPitches.length === 0 ? (
                        <div className="flex items-center gap-1">
                          <span className="px-1.5 py-0.2 rounded font-bold border border-sky-400/50 bg-sky-500/15 text-sky-200">
                            🆕 初登板
                          </span>
                          <span className="text-slate-500">→</span>
                          <span className="px-1.5 py-0.2 rounded font-black border border-amber-400/60 bg-amber-500/20 text-amber-200">
                            ❓
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 flex-wrap">
                          {recentEnemyPitches.map((pt, i) => (
                            <React.Fragment key={i}>
                              <span
                                className={`px-1.5 py-0.2 rounded font-bold border ${
                                  pt === 'fastball'
                                    ? 'bg-orange-500/20 border-orange-400/50 text-orange-200'
                                    : 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                                }`}
                              >
                                {pt === 'fastball' ? '🔥速' : '🌀變'}
                              </span>
                              <span className="text-slate-500">→</span>
                            </React.Fragment>
                          ))}
                          <span
                            title="下一球待猜測"
                            className="px-1.5 py-0.2 rounded font-black border border-amber-400/60 bg-amber-500/20 text-amber-200 animate-pulse"
                          >
                            ❓
                          </span>
                        </div>
                      )}
                    </div>
                    {match.enemyBodyLanguageTell && (
                      <div className="px-2 py-1 rounded-md bg-amber-500/15 border border-amber-400/55 text-amber-100 font-bold leading-snug flex items-start gap-1.5">
                        <span className="shrink-0">💬</span>
                        <span>「{match.enemyBodyLanguageTell}」</span>
                      </div>
                    )}
                    <div className="text-cyan-200/90 leading-snug">
                      📋 {enemyPitchScoutNote}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-300">
                    敵方打者：{currentBatter.name} ({currentBatter.bats === 'L' ? '左打' : '右打'})
                  </span>
                  <span className="font-mono text-[11px]">
                    CON {currentBatter.con} / PWR {currentBatter.pwr}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] flex-wrap">
                  <span className="text-[var(--text-muted)]">打者弱點：</span>
                  {enemyWeaknessKnown ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 font-black">
                      🔍 已探明：{enemyActualWeakness === 'fastball' ? '怕內角速球' : '易追打變化球'}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-slate-800/80 border border-white/20 text-amber-200 font-bold">
                      ❓ 尚未探明（猜球或暗號識破可記住）
                    </span>
                  )}
                </div>
                {!enemyWeaknessKnown && (
                  <div className="mt-1 text-[10px] text-cyan-200/90 leading-snug">
                    📋 球探線索：{enemyBatterClue}
                  </div>
                )}
                <div className="mt-1.5 flex items-center gap-2">
                  <span className="text-[10px] text-emerald-300 font-bold">
                    我方 {myActivePitcher.name} 體力
                  </span>
                  <div className="flex-1 h-2 rounded bg-black/50 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        myPitcherStaPct >= myPitcherWarnThreshold ? 'bg-sky-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${myPitcherStaPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono">{myPitcherStaPct}%</span>
                </div>
                {match.emergencyCatcher && (
                  <div className="mt-1.5 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[10px] font-bold">
                    ⚠️ 緊急捕手代守中：本場守備基礎壓制力 -10
                  </div>
                )}

                {/* 敵方 1～9 棒打線情蒐預覽列 */}
                <div className="mt-2 pt-1.5 border-t border-white/10">
                  <div className="flex items-center justify-between text-[10px] mb-1">
                    <span className="text-[var(--text-muted)] font-bold">敵方 1～9 棒打線情蒐</span>
                    {(match.enemyPlateAppearances ?? 0) >= match.enemyTeam.batters.length ? (
                      <span className="text-emerald-300 font-bold">第 2 輪・全線已識破</span>
                    ) : (
                      <span className="text-slate-400">第 2 輪自動識破</span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {match.enemyTeam.batters.map((eb, idx) => {
                      const isCurrentEnemy = idx === match.enemyBatterIndex % match.enemyTeam.batters.length;
                      const known = isEnemyBatterWeaknessKnown(match, eb.id) || match.pitchRevealed;
                      const weak = getEnemyBatterWeakness(match, eb.id);
                      return (
                        <div
                          key={eb.id}
                          title={`${idx + 1}棒 ${eb.name}（CON ${eb.con} / PWR ${eb.pwr}）`}
                          className={`px-1.5 py-0.5 rounded border text-[9px] flex items-center justify-between gap-1 truncate ${
                            isCurrentEnemy
                              ? 'border-rose-400 bg-rose-500/20 text-white font-black'
                              : 'border-white/10 bg-black/25 text-slate-300'
                          }`}
                        >
                          <span className="truncate">
                            {isCurrentEnemy ? '▶' : `${idx + 1}.`}
                            {eb.name}
                          </span>
                          <span className="shrink-0 font-bold">
                            {known ? (
                              weak === 'fastball' ? (
                                <span className="text-orange-300" title="怕內角速球">
                                  🔥速
                                </span>
                              ) : (
                                <span className="text-purple-300" title="怕邊角變化">
                                  🌀變
                                </span>
                              )
                            ) : (
                              <span className="text-amber-300/80">❓</span>
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Active Enemy Manager Tactic Alert */}
          {match.enemyActiveTactic && (
            <div className="px-2.5 py-1.5 rounded bg-rose-600/25 border border-rose-400 text-rose-100 text-[11px] flex items-start gap-1.5 shadow">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5 animate-pulse" />
              <div>
                <div className="font-black text-amber-200">
                  敵方總教練戰術：【{match.enemyActiveTactic.name}】
                </div>
                <div className="text-[10px] leading-snug opacity-95">
                  {match.enemyActiveTactic.desc}
                </div>
              </div>
            </div>
          )}

          {/* Live Play-by-Play Feed (Desktop permanent; Mobile moves to collapsible drawer) */}
          <div className="hidden lg:block flex-1 overflow-y-auto max-h-[118px] space-y-1 pr-1 text-[11px]">
            {match.logs.map((entry) => (
              <div
                key={entry.id}
                className={`px-2 py-1 rounded leading-snug ${
                  entry.isHighlight
                    ? 'bg-amber-500/15 border-l-2 border-amber-400 text-amber-100 font-bold'
                    : 'bg-black/20 text-[var(--text-muted)]'
                }`}
              >
                <span className="font-mono text-[10px] opacity-70 mr-1.5">[{entry.inningText}]</span>
                <span>{entry.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Live Sabermetric Probability Bar */}
      <ProbabilityBar
        current={currentClash}
        preview={previewClash}
        isPlayerOffense={isOff}
      />

      {/* Row 3: Action Controls (or Interrupt Auto-Sim Banner when simulating) */}
      <div className="dg-panel p-2.5 flex flex-wrap items-center justify-between gap-2">
        {match.autoSimMode !== 'off' && !match.finished ? (
          <div className="w-full flex flex-wrap items-center justify-between gap-2 px-2 py-1">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-amber-300">
              <SkipForward className="w-4 h-4 animate-bounce" />
              <span>
                {match.autoSimMode === 'full'
                  ? '正在進行【一律自動模擬】— 高速推演至比賽結束...'
                  : '正在進行【AUTO 關鍵暫停快轉】— 遇關鍵時刻將自動暫停...'}
              </span>
            </div>
            <button
              onClick={() => onSetAutoSimMode('off')}
              className="dg-btn px-4 py-2 text-xs sm:text-sm bg-rose-600 hover:bg-rose-500 border-rose-300 text-white font-black flex items-center gap-1.5"
            >
              <Square className="w-3.5 h-3.5 fill-white" />
              中斷模擬・立即接手
            </button>
          </div>
        ) : isOff ? (
          <>
            <div className="flex items-center gap-1.5 text-xs font-bold text-orange-300">
              <Crosshair className="w-4 h-4" />
              <span>選擇打擊策略與球路預測（點擊即開球）：</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('fastball');
                }}
                onMouseEnter={() => setHoveredApproach('fastball')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                title={
                  consecutiveTwoFastballs ? '已連投 2 顆速球，下一球速球機率大幅下降' : undefined
                }
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-orange-500 to-orange-700 text-white inline-flex items-center gap-1"
              >
                <span>🔥 鎖定速球</span>
                <span className="text-[10px] opacity-90">(猜中×{offGuessWinMult})</span>
                {consecutiveTwoFastballs && (
                  <span className="text-[10px] text-amber-200 font-black" title="連投 2 速球，機率下降">
                    ▼
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('breaking');
                }}
                onMouseEnter={() => setHoveredApproach('breaking')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                title={
                  consecutiveTwoBreaking ? '已連投 2 顆變化球，下一球變化球機率大幅下降' : undefined
                }
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-purple-500 to-purple-700 text-white inline-flex items-center gap-1"
              >
                <span>🌀 鎖定變化球</span>
                <span className="text-[10px] opacity-90">(猜中×{offGuessWinMult})</span>
                {consecutiveTwoBreaking && (
                  <span className="text-[10px] text-amber-200 font-black" title="連投 2 變化球，機率下降">
                    ▼
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('balanced');
                }}
                onMouseEnter={() => setHoveredApproach('balanced')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-emerald-500 to-emerald-700 text-slate-950 flex items-center gap-1"
              >
                <Play className="w-3.5 h-3.5" /> 全面應對 <span className="text-[10px]">(穩打×1.0)</span>
              </button>
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('bunt');
                }}
                onMouseEnter={() => setHoveredApproach('bunt')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-cyan-400 to-teal-600 text-slate-950"
                title="免費執行戰術短打：大幅提升推進與強迫取分機率，快腿可點出突襲內安！"
              >
                🏏 戰術短打 <span className="text-[10px]">{match.bases.third && match.outs < 2 ? '(強迫取分!)' : '(SAC/內安)'}</span>
              </button>
              {activeBench && (
                <button
                  onClick={() => {
                    setHoveredApproach(undefined);
                    onPinchHit();
                  }}
                  disabled={!canPinchHit}
                  className={`dg-btn px-3 py-2 text-xs flex items-center gap-1 ${
                    match.abMods.freePinchHitUnlocked
                      ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-slate-950 font-black ring-2 ring-amber-300'
                      : 'bg-gradient-to-b from-indigo-500 to-indigo-700 text-white'
                  }`}
                  title={
                    !canPinchHit && pinchHitAvail.reason
                      ? `目前無法代打：${pinchHitAvail.reason}`
                      : `換上板凳奇兵【${activeBench.name}】(CON ${activeBench.con}/EYE ${activeBench.eye}/PWR ${activeBench.pwr}/SPD ${activeBench.spd}) 代打！每場限 1 次（T10 可免費解鎖）${
                          pinchHitAvail.isEmergencyCatcher ? '｜⚠️ 將啟動緊急捕手（守備壓制 -10）' : ''
                        }`
                  }
                >
                  ⚾ {match.abMods.freePinchHitUnlocked ? '免費代打' : '關鍵代打'}：{activeBench.name}{' '}
                  <span className="text-[10px] opacity-90">
                    {!canPinchHit && pinchHitAvail.reason
                      ? `(${pinchHitAvail.reason})`
                      : pinchHitAvail.isEmergencyCatcher
                      ? '(緊急捕手 -10)'
                      : match.abMods.freePinchHitUnlocked
                      ? '(T10!)'
                      : match.pinchHitUsed
                      ? '(已用)'
                      : '(1/1)'}
                  </span>
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
              <ShieldAlert className="w-4 h-4" />
              <span>守備配球指令與牛棚調度：</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('fastball');
                }}
                onMouseEnter={() => setHoveredApproach('fastball')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-rose-500 to-rose-700 text-white"
              >
                🔥 內角火球強攻 <span className="text-[10px]">(抓弱點×1.45)</span>
              </button>
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('breaking');
                }}
                onMouseEnter={() => setHoveredApproach('breaking')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-sky-500 to-blue-700 text-white"
              >
                🌀 邊角變化引誘 <span className="text-[10px]">(抓弱點+12%K)</span>
              </button>
              <button
                onClick={() => {
                  setHoveredApproach(undefined);
                  onResolveAtBat('balanced');
                }}
                onMouseEnter={() => setHoveredApproach('balanced')}
                onMouseLeave={() => setHoveredApproach(undefined)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-gradient-to-b from-teal-500 to-emerald-700 text-slate-950"
              >
                🛡️ 穩健配球 <span className="text-[10px]">(省體力)</span>
              </button>
              <button
                onClick={() => setShowBullpen((v) => !v)}
                disabled={match.finished}
                className="dg-btn px-3 py-2 text-xs bg-amber-500 text-slate-950 flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>牛棚換投 ({remainingBullpenSwitches}/3)</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Bullpen Switch Drawer (Defense only) */}
      {!isOff && showBullpen && (
        <div className="dg-panel-alt p-2.5 flex flex-wrap items-center gap-2 border-amber-400/50">
          <span className="text-xs font-bold text-amber-300 mr-1">
            選擇登板投手（免消耗能量・本場剩餘換投 {remainingBullpenSwitches}/3 次）：
          </span>
          {match.playerPitchers.map((p, idx) => {
            const isActive = idx === match.activePlayerPitcherIdx;
            const staPct = Math.round(((p.currentStamina ?? p.sta) / p.sta) * 100);
            return (
              <button
                key={p.id}
                disabled={isActive || p.usedInMatch || remainingBullpenSwitches <= 0}
                onClick={() => {
                  onSwitchPitcher(idx);
                  setShowBullpen(false);
                }}
                className={`dg-btn px-2.5 py-1.5 text-left text-xs ${
                  isActive
                    ? 'bg-sky-600/40 border-sky-400 text-white'
                    : p.usedInMatch
                    ? 'bg-black/40 text-white/40'
                    : 'bg-emerald-700/80 hover:bg-emerald-600 text-white'
                }`}
              >
                <div className="font-bold">
                  [{p.role}] {p.name} ({p.throws === 'L' ? '左' : '右'})
                  {isActive && ' • 場上'}
                  {!isActive && p.usedInMatch && ' • 已退場'}
                </div>
                <div className="text-[10px] opacity-85">
                  STF {p.stf} / CTL {p.ctl} / 體力 {staPct}% • {p.passiveDesc}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Row 4: Full 9-Man Lineup | Dual-Sided Tactic Hand | Energy & Deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 flex-1 items-stretch">
        {/* Mobile Compact Status Strip + Collapsible Drawer Controls (< lg only) */}
        <div className="lg:hidden dg-panel p-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-mono">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 font-black flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 fill-amber-400" />
              {match.energy}/{match.maxEnergy}
            </span>
            <span className="text-[11px] text-slate-300">
              牌庫 <b>{match.drawPile.length}</b> / 棄 <b>{match.discardPile.length}</b>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMobileDrawer((d) => (d === 'lineup' ? 'none' : 'lineup'))}
              className={`dg-btn px-2 py-1 text-[11px] flex items-center gap-1 ${
                mobileDrawer === 'lineup'
                  ? 'bg-amber-500 text-slate-950 font-black'
                  : 'bg-[var(--bg-panel-alt)] text-slate-200'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>9人打序</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileDrawer((d) => (d === 'log' ? 'none' : 'log'))}
              className={`dg-btn px-2 py-1 text-[11px] flex items-center gap-1 ${
                mobileDrawer === 'log'
                  ? 'bg-cyan-500 text-slate-950 font-black'
                  : 'bg-[var(--bg-panel-alt)] text-slate-200'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>賽事日誌</span>
            </button>
          </div>
          {mobileDrawer === 'log' && (
            <div className="w-full max-h-44 overflow-y-auto space-y-1 pt-2 border-t border-white/10 text-[11px]">
              {match.logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-2 py-1 rounded leading-snug ${
                    entry.isHighlight
                      ? 'bg-amber-500/15 border-l-2 border-amber-400 text-amber-100 font-bold'
                      : 'bg-black/20 text-[var(--text-muted)]'
                  }`}
                >
                  <span className="font-mono text-[10px] opacity-70 mr-1.5">[{entry.inningText}]</span>
                  <span>{entry.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Left: Complete 9-Man Batting Order (Always visible on lg; Collapsible on mobile) */}
        <div
          className={`${
            mobileDrawer === 'lineup' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 dg-panel p-2.5 flex-col gap-1.5 order-2 lg:order-1`}
        >
          <div className="flex items-center justify-between text-xs font-bold text-[var(--accent-primary)]">
            <span>完整打序輪轉 ({(match.playerBatterIndex % 9) + 1} 棒)</span>
            <span className="text-[10px] text-[var(--text-muted)]">1C·4IF·3OF·1DH</span>
          </div>
          <div className="space-y-1">
            {activeLineup.map((b, idx) => {
              const curIdx = match.playerBatterIndex % 9;
              const isCurrent = isOff && idx === curIdx;
              const isOnDeck = isOff && idx === (curIdx + 1) % 9;
              const role = resolveLineupSlotRole(b);
              return (
                <div
                  key={`${b.id}_${idx}`}
                  className={`px-2 py-1 rounded text-[11px] flex items-center justify-between gap-1 border transition-all ${
                    isCurrent
                      ? 'bg-amber-500/25 border-amber-400 text-white shadow'
                      : isOnDeck
                      ? 'bg-white/10 border-white/20 text-slate-100'
                      : 'bg-black/20 border-white/5 text-[var(--text-muted)]'
                  }`}
                  title={`${b.name}：${b.passiveDesc}`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold w-3.5 text-center text-amber-300">
                      {idx + 1}
                    </span>
                    <span
                      className={`text-[9px] px-1 rounded border font-bold shrink-0 ${POS_BADGE[role]} ${
                        b.convertedToUt ? 'ring-1 ring-cyan-400/70' : ''
                      }`}
                    >
                      {b.convertedToUt ? `${role}★` : role}
                    </span>
                    <span className={`truncate ${isCurrent ? 'font-black text-amber-200' : ''}`}>
                      {b.name}
                    </span>
                    {b.trainingBadge && (
                      <span
                        title={TRAINING_BADGE_META[b.trainingBadge].desc}
                        className={`text-[8px] px-1 rounded border font-bold shrink-0 ${TRAINING_BADGE_META[b.trainingBadge].badgeClass}`}
                      >
                        {TRAINING_BADGE_META[b.trainingBadge].short}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="text-[9px] px-1 rounded bg-amber-400 text-slate-950 font-black shrink-0">
                        打擊中
                      </span>
                    )}
                    {isOnDeck && (
                      <span className="text-[9px] px-1 rounded bg-white/15 text-slate-200 font-bold shrink-0">
                        待打
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[11px] font-black shrink-0">
                    <span className="text-amber-300" title="擊球 CON">C{b.con}</span>
                    <span className="text-sky-300" title="選球 EYE">E{b.eye}</span>
                    <span className="text-rose-400" title="長打 PWR">P{b.pwr}</span>
                    <span className="text-emerald-300" title="速度 SPD">S{b.spd}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {activeBench && (
            <div className="pt-1.5 mt-1 border-t border-white/10">
              <div
                className="px-2 py-1 rounded text-[11px] flex items-center justify-between gap-1 border bg-indigo-950/35 border-indigo-400/35 text-indigo-100"
                title={`板凳奇兵：${activeBench.name} — ${activeBench.passiveDesc}`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-[9px] px-1 rounded bg-indigo-500/35 border border-indigo-400/60 text-indigo-200 font-black shrink-0">
                    板凳
                  </span>
                  <span className="truncate font-bold">{activeBench.name}</span>
                  {activeBench.trainingBadge && (
                    <span
                      title={TRAINING_BADGE_META[activeBench.trainingBadge].desc}
                      className={`text-[8px] px-1 rounded border font-bold shrink-0 ${TRAINING_BADGE_META[activeBench.trainingBadge].badgeClass}`}
                    >
                      {TRAINING_BADGE_META[activeBench.trainingBadge].short}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px] font-black shrink-0">
                  <span className="text-amber-300">C{activeBench.con}</span>
                  <span className="text-rose-400">P{activeBench.pwr}</span>
                  <span className="text-emerald-300">S{activeBench.spd}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Center: Dual-Sided Tactic Hand */}
        <div className="lg:col-span-7 dg-panel p-2.5 flex flex-col order-1 lg:order-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
            <div className="flex items-center gap-2 text-xs font-bold">
              <span
                className={`px-2 py-0.5 rounded ${
                  isOff ? 'bg-orange-500/25 text-orange-200' : 'bg-sky-500/25 text-sky-200'
                }`}
              >
                {isOff ? '雙面戰術手牌 • 進攻面' : '雙面戰術手牌 • 守備面'}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] hidden sm:inline">
                滑鼠移上預覽機率條，點擊消耗能量打出
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCardProseOnMobile((v) => !v)}
                className="sm:hidden dg-btn px-2 py-0.5 text-[10px] bg-black/35 border-white/20 text-slate-200 flex items-center gap-1"
              >
                <Info className="w-3 h-3 text-cyan-300" />
                <span>{showCardProseOnMobile ? '隱藏詳述' : '卡片詳述'}</span>
              </button>
              {match.abMods.playedCardIds.length > 0 && (
                <span className="text-[11px] font-bold text-emerald-300">
                  本打席已出 {match.abMods.playedCardIds.length} 張
                </span>
              )}
            </div>
          </div>

          <div
            key={`${match.inning}_${isOff ? 'off' : 'def'}`}
            className="animate-card-flip flex flex-wrap sm:flex-nowrap items-stretch gap-2 flex-1 overflow-x-auto pb-1"
          >
            {match.hand.length === 0 ? (
              <div className="w-full flex items-center justify-center text-xs text-[var(--text-muted)] border border-dashed border-white/15 rounded min-h-[140px]">
                本半局手牌已用盡，請直接選擇球路開球或等換局補牌
              </div>
            ) : (
              match.hand.map((card) => {
                const def = TACTIC_MAP[card.defId];
                const cost = getCardCost(card);
                const affordable =
                  card.defId === 'T16' ? match.energy >= 1 : match.energy >= cost;

                return (
                  <button
                    key={card.uid}
                    onClick={() => {
                      setHoveredCard(null);
                      onPlayCard(card.uid);
                    }}
                    onMouseEnter={() => affordable && setHoveredCard(card)}
                    onMouseLeave={() => setHoveredCard(null)}
                    disabled={!affordable || match.finished}
                    title={isOff ? def.offDesc : def.defDesc}
                    className={`dg-btn flex-1 min-w-[136px] max-w-[195px] p-2.5 text-left flex flex-col justify-between relative transition-all ${
                      isOff
                        ? 'bg-gradient-to-b from-orange-950/90 to-slate-950 border-orange-400/70 hover:border-amber-300'
                        : 'bg-gradient-to-b from-sky-950/90 to-slate-950 border-sky-400/70 hover:border-cyan-300'
                    } ${!affordable ? 'opacity-40 grayscale-[40%]' : 'hover:-translate-y-1.5'}`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1 mb-1.5">
                        <span className="font-black text-xs leading-tight text-white">
                          {isOff ? def.offName : def.defName}
                          {card.upgraded && <span className="text-amber-300 ml-0.5">+</span>}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                            affordable
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {card.defId === 'T16' ? 'X' : cost}
                        </span>
                      </div>

                      {/* 大字短標主視覺 */}
                      <div
                        className={`px-1.5 py-1 rounded text-[11px] font-black leading-tight mb-1.5 border ${
                          isOff
                            ? 'bg-orange-500/20 border-orange-400/45 text-amber-200'
                            : 'bg-sky-500/20 border-sky-400/45 text-cyan-200'
                        }`}
                      >
                        {isOff ? def.offShort : def.defShort}
                      </div>

                      {/* 完整細節說明（手機預設收合降噪，桌機淡色輔助顯示） */}
                      <p
                        className={`text-[10px] leading-snug text-slate-300/80 ${
                          showCardProseOnMobile ? 'block' : 'hidden sm:block'
                        }`}
                      >
                        {isOff ? def.offDesc : def.defDesc}
                      </p>
                      {card.upgraded && (
                        <p className="text-[10px] text-amber-300 mt-1 font-bold">
                          ★ 強化：{def.upgradeDesc}
                        </p>
                      )}
                    </div>

                    <div className="mt-2 pt-1.5 border-t border-white/10 text-[9px] text-slate-400 flex items-center justify-between">
                      <span>背面：{isOff ? def.defName : def.offName}</span>
                      <span className="uppercase">{def.id}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Command Energy & Deck Status (Desktop full panel; Mobile already shown in compact strip) */}
        <div className="hidden lg:flex lg:col-span-2 dg-panel p-2.5 flex-col justify-between gap-2 order-3">
          <div className="flex flex-col items-center justify-center py-3 rounded bg-black/30 border border-white/10">
            <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase">
              指揮能量
            </span>
            <div className="flex items-center gap-1 mt-1 text-amber-300 dg-font-display text-2xl font-black">
              <Zap className="w-5 h-5 fill-amber-400" />
              <span>
                {match.energy}/{match.maxEnergy}
              </span>
            </div>
            <span className="text-[10px] text-[var(--text-muted)] mt-0.5">每半局補滿</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-center text-[11px]">
            <div className="p-2 rounded bg-black/25 border border-white/10">
              <div className="text-[10px] text-[var(--text-muted)] flex items-center justify-center gap-1">
                <Layers className="w-3 h-3" /> 牌庫
              </div>
              <div className="font-mono font-black text-base">{match.drawPile.length}</div>
            </div>
            <div className="p-2 rounded bg-black/25 border border-white/10">
              <div className="text-[10px] text-[var(--text-muted)]">棄牌堆</div>
              <div className="font-mono font-black text-base">{match.discardPile.length}</div>
            </div>
          </div>

          <div className="p-2 rounded bg-black/25 border border-white/10 text-[11px] leading-snug text-[var(--text-muted)]">
            <div className="text-[10px] font-bold text-amber-300 mb-0.5">
              {isOff ? `目前打者：${currentBatter.name}` : `目前投手：${myActivePitcher.name}`}
            </div>
            <div>{isOff ? currentBatter.passiveDesc : myActivePitcher.passiveDesc}</div>
          </div>
        </div>
      </div>

      {/* Centered Modal: AUTO Fast-Forward Clutch Pause Alert */}
      {match.autoPauseReason && !match.finished && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="dg-panel max-w-md w-full p-6 text-center border-2 border-amber-400 shadow-2xl space-y-4 animate-result-pop">
            <div className="w-12 h-12 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7 text-amber-400" />
            </div>

            <div>
              <div className="text-xs font-bold tracking-wider text-amber-300 uppercase">
                AUTO 自動快轉已中止
              </div>
              <h3 className="text-xl font-black text-white mt-1">
                ⚡ 關鍵時刻通知
              </h3>
            </div>

            <div className="p-3 rounded bg-amber-500/15 border border-amber-400/50 text-amber-100 text-sm font-bold">
              {match.autoPauseReason}
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-black/30 p-2.5 rounded border border-white/10">
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">局數 / 出局</div>
                <div className="font-bold text-white">
                  {match.inning}{isTopHalf ? '上' : '下'} • {match.outs}出局
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">目前比數</div>
                <div className="font-bold text-amber-300">
                  {match.playerScore} : {match.enemyScore}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">壘包狀態</div>
                <div className="font-bold text-emerald-300">{basesLabel}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => onDismissAutoPause('off')}
                className="dg-btn w-full py-2.5 text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black"
              >
                親自接手指揮
              </button>
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={() => onDismissAutoPause('clutch')}
                  className="dg-btn flex-1 py-2 text-xs bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center justify-center gap-1"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  忽略並繼續快轉
                </button>
                <button
                  onClick={() => onDismissAutoPause('full')}
                  className="dg-btn flex-1 py-2 text-xs bg-amber-500/20 border-amber-400/50 text-amber-200 flex items-center justify-center gap-1"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  改為一律自動模擬
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Match Finished Modal Overlay (with Match Summary Button & Box Score) */}
      {match.finished && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          {!showSummary ? (
            <div className="dg-panel max-w-md w-full p-6 text-center border-2 border-[var(--accent-primary)] space-y-4">
              <div>
                <div className="text-3xl font-black mb-1 dg-font-display text-[var(--accent-primary)]">
                  {match.playerWon ? '🏆 比賽勝利！' : '💔 惜敗收場'}
                </div>
                <div className="text-sm text-[var(--text-muted)]">
                  {match.enemyTeam.stageLabel} • vs {match.enemyTeam.name}
                </div>
              </div>

              <div className="flex items-center justify-center gap-6 py-3 px-4 rounded bg-black/35 border border-white/10">
                <div>
                  <div className="text-xs text-amber-200">我方魔球隊</div>
                  <div className="text-4xl font-black dg-font-display text-amber-300">
                    {match.playerScore}
                  </div>
                </div>
                <span className="text-xl font-black text-white/40">:</span>
                <div>
                  <div className="text-xs text-slate-300">{match.enemyTeam.name}</div>
                  <div className="text-4xl font-black dg-font-display text-rose-300">
                    {match.enemyScore}
                  </div>
                </div>
              </div>

              {stats && (
                <div className="grid grid-cols-3 gap-2 text-xs font-mono bg-black/25 p-2.5 rounded border border-white/10">
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">安打 H</div>
                    <div className="font-bold text-emerald-300">
                      {stats.playerTotals.hits} vs {stats.enemyTotals.hits}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">全壘打 HR</div>
                    <div className="font-bold text-amber-300">
                      {stats.playerTotals.hr} vs {stats.enemyTotals.hr}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[var(--text-muted)]">保送 BB</div>
                    <div className="font-bold text-sky-300">
                      {stats.playerTotals.bb} vs {stats.enemyTotals.bb}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <button
                  onClick={() => setShowSummary(true)}
                  className="dg-btn w-full py-2.5 text-sm bg-[var(--bg-panel-alt)] text-[var(--accent-primary)] flex items-center justify-center gap-1.5"
                >
                  <BarChart3 className="w-4 h-4" />
                  查看完整賽事摘要（Box Score）
                </button>

                <button
                  onClick={onFinishMatch}
                  className="dg-btn w-full py-3 text-base bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black"
                >
                  {match.playerWon
                    ? run.stage === 9 && !run.endlessMode
                      ? '領取世界大賽冠軍獎盃！'
                      : '領取獎金並進入球團辦公室 →'
                    : '結算戰績 →'}
                </button>
              </div>
            </div>
          ) : (
            /* Expanded Match Summary / Box Score View */
            <div className="dg-panel max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden border-2 border-[var(--accent-primary)]">
              <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[var(--accent-primary)]" />
                  <h3 className="font-black text-base text-[var(--accent-primary)]">
                    賽事摘要報告 — 我方 {match.playerScore} : {match.enemyScore} {match.enemyTeam.name}
                  </h3>
                </div>
                <button
                  onClick={() => setShowSummary(false)}
                  className="dg-btn px-3 py-1.5 text-xs bg-[var(--bg-panel-alt)] flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  返回比數畫面
                </button>
              </div>

              <div className="p-4 overflow-y-auto flex-1 space-y-4 text-xs">
                {/* 1. Team Box Totals & MVP */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-8 p-3 rounded bg-black/30 border border-white/10">
                    <div className="font-bold text-amber-300 mb-2">團隊攻守數據對照</div>
                    <table className="w-full text-center font-mono text-xs">
                      <thead>
                        <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                          <th className="text-left py-1">隊伍</th>
                          <th>得分 R</th>
                          <th>安打 H</th>
                          <th>全壘打 HR</th>
                          <th>保送 BB</th>
                          <th>三振 K</th>
                          <th>犧牲 SF/SAC</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-white/10 text-amber-200 font-bold">
                          <td className="text-left py-1.5">我方魔球隊</td>
                          <td className="text-amber-300">{match.playerScore}</td>
                          <td>{stats?.playerTotals.hits ?? 0}</td>
                          <td>{stats?.playerTotals.hr ?? 0}</td>
                          <td>{stats?.playerTotals.bb ?? 0}</td>
                          <td>{stats?.playerTotals.k ?? 0}</td>
                          <td>{stats?.playerTotals.sfSac ?? 0}</td>
                        </tr>
                        <tr className="text-slate-300">
                          <td className="text-left py-1.5">{match.enemyTeam.name}</td>
                          <td className="text-rose-300 font-bold">{match.enemyScore}</td>
                          <td>{stats?.enemyTotals.hits ?? 0}</td>
                          <td>{stats?.enemyTotals.hr ?? 0}</td>
                          <td>{stats?.enemyTotals.bb ?? 0}</td>
                          <td>{stats?.enemyTotals.k ?? 0}</td>
                          <td>{stats?.enemyTotals.sfSac ?? 0}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="md:col-span-4 p-3 rounded bg-amber-500/15 border border-amber-400/40 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-1 font-black text-amber-300 mb-1">
                        <Award className="w-4 h-4" />
                        單場我方 MVP
                      </div>
                      {mvpBatter ? (
                        <>
                          <div className="text-sm font-black text-white">{mvpBatter.name}</div>
                          <div className="font-mono text-[11px] text-amber-200 mt-0.5">
                            {mvpBatter.ab}打數 {mvpBatter.h}安打 • {mvpBatter.hr}轟 • {mvpBatter.rbi}打點 • {mvpBatter.bb}保送
                          </div>
                        </>
                      ) : (
                        <div className="text-[var(--text-muted)]">無紀錄</div>
                      )}
                    </div>
                    <div className="pt-2 mt-2 border-t border-white/15 font-mono text-[11px] text-slate-200 flex justify-between">
                      <span>打出戰術卡：{stats?.tacticsPlayed ?? 0} 張</span>
                      <span>
                        猜球命中：{stats?.guessHits ?? 0}/{stats?.guessTotal ?? 0}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Batter Box Score */}
                <div className="p-3 rounded bg-black/30 border border-white/10">
                  <div className="font-bold text-emerald-300 mb-2">我方打線成績表（Batting Box Score）</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-center font-mono text-xs">
                      <thead>
                        <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                          <th className="text-left py-1">棒次 / 打者</th>
                          <th>守位</th>
                          <th>AB</th>
                          <th>H</th>
                          <th>HR</th>
                          <th>RBI</th>
                          <th>BB</th>
                          <th>K</th>
                          <th>SF/SAC</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(stats?.batterStats ?? []).map((bs) => (
                          <tr key={bs.batterId} className="border-b border-white/5 hover:bg-white/5">
                            <td className="text-left py-1 font-sans font-bold text-white">
                              <span className="font-mono text-amber-300 mr-1.5">#{bs.order}</span>
                              {bs.name}
                            </td>
                            <td className="text-[10px] text-slate-300">{bs.position}</td>
                            <td>{bs.ab}</td>
                            <td className={bs.h > 0 ? 'text-emerald-300 font-bold' : ''}>{bs.h}</td>
                            <td className={bs.hr > 0 ? 'text-amber-300 font-black' : ''}>{bs.hr}</td>
                            <td className={bs.rbi > 0 ? 'text-orange-300 font-bold' : ''}>{bs.rbi}</td>
                            <td className={bs.bb > 0 ? 'text-sky-300 font-bold' : ''}>{bs.bb}</td>
                            <td className={bs.k > 0 ? 'text-rose-300' : ''}>{bs.k}</td>
                            <td>{bs.sfSac}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 3. Pitcher Box Score & Highlights */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-black/30 border border-white/10">
                    <div className="font-bold text-sky-300 mb-2">我方投手登板紀錄（Pitching）</div>
                    <table className="w-full text-center font-mono text-xs">
                      <thead>
                        <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                          <th className="text-left py-1">投手</th>
                          <th>IP</th>
                          <th>H</th>
                          <th>BB</th>
                          <th>K</th>
                          <th>ER</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(stats?.pitcherStats ?? [])
                          .filter((ps) => ps.bf > 0)
                          .map((ps) => (
                            <tr key={ps.pitcherId} className="border-b border-white/5">
                              <td className="text-left py-1 font-sans font-bold text-white">
                                [{ps.role}] {ps.name}
                              </td>
                              <td>{formatInningsPitched(ps.outsRecorded)}</td>
                              <td>{ps.h}</td>
                              <td>{ps.bb}</td>
                              <td className="text-emerald-300 font-bold">{ps.k}</td>
                              <td className={ps.er > 0 ? 'text-rose-300 font-bold' : ''}>{ps.er}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="p-3 rounded bg-black/30 border border-white/10 flex flex-col">
                    <div className="font-bold text-amber-300 mb-2">本場精彩戰報精選</div>
                    <div className="space-y-1 max-h-[145px] overflow-y-auto pr-1 text-[11px]">
                      {highlightLogs.length === 0 ? (
                        <div className="text-[var(--text-muted)]">本場為緊湊投手戰，無特殊大局紀錄。</div>
                      ) : (
                        highlightLogs.map((entry) => (
                          <div key={entry.id} className="px-2 py-1 rounded bg-white/5 text-slate-200">
                            <span className="font-mono text-amber-300 mr-1.5">[{entry.inningText}]</span>
                            {entry.text}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-white/15 flex items-center justify-end gap-2">
                <button
                  onClick={() => setShowSummary(false)}
                  className="dg-btn px-4 py-2 text-xs bg-[var(--bg-panel-alt)]"
                >
                  返回比數畫面
                </button>
                <button
                  onClick={onFinishMatch}
                  className="dg-btn px-5 py-2 text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black"
                >
                  {match.playerWon
                    ? run.stage === 9 && !run.endlessMode
                      ? '領取世界大賽冠軍獎盃！'
                      : '領取獎金並進入球團辦公室 →'
                    : '結算戰績 →'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
