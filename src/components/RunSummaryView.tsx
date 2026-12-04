import React, { useState } from 'react';
import { RunState } from '../types/game';
import { DIFFICULTY_CONFIGS, getEnemyForStage } from '../data/enemies';
import {
  Trophy,
  RotateCcw,
  Infinity as InfinityIcon,
  Repeat,
  Copy,
  Check,
  Award,
  History,
  BarChart3,
  ClipboardList,
} from 'lucide-react';

interface RunSummaryViewProps {
  run: RunState;
  onEnterEndless: () => void;
  onReplaySameSeed: () => void;
  onReturnToTitle: () => void;
}

function formatAvg(h: number, ab: number): string {
  if (ab <= 0) return '.000';
  return (h / ab).toFixed(3).replace(/^0/, '');
}

function formatIp(outs: number): string {
  return `${Math.floor(outs / 3)}.${outs % 3}`;
}

function formatEra(er: number, outs: number): string {
  if (outs <= 0) return er > 0 ? '∞' : '0.00';
  return ((er * 27) / outs).toFixed(2);
}

export const RunSummaryView: React.FC<RunSummaryViewProps> = ({
  run,
  onEnterEndless,
  onReplaySameSeed,
  onReturnToTitle,
}) => {
  const [tab, setTab] = useState<'matches' | 'players' | 'transactions'>('matches');
  const [copied, setCopied] = useState(false);

  const isVictory = run.screen === 'victory';
  const diffCfg = DIFFICULTY_CONFIGS[run.difficulty ?? 'pro'] ?? DIFFICULTY_CONFIGS.pro;
  const lastStageInfo = getEnemyForStage(run.stage, run.difficulty ?? 'pro');
  const finalStageLabel = isVictory
    ? `世界大賽總冠軍（${diffCfg.label}）`
    : `${lastStageInfo.stageLabel}（${diffCfg.label}）`;

  const batterList = Object.values(run.seasonBatterStats ?? {}).sort(
    (a, b) =>
      b.h * 2 + b.hr * 4 + b.rbi * 3 + b.bb -
      (a.h * 2 + a.hr * 4 + a.rbi * 3 + a.bb)
  );
  const pitcherList = Object.values(run.seasonPitcherStats ?? {}).sort(
    (a, b) => b.outsRecorded - a.outsRecorded
  );
  const seasonMvp = batterList[0] ?? null;

  const handleCopySeed = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(run.seed).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="flex-1 flex flex-col gap-3">
      {/* Hero Summary Header */}
      <div className="dg-panel p-5 border-2 border-[var(--accent-primary)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-xl bg-black/35 border border-white/15 flex items-center justify-center shrink-0">
              <Trophy
                className={`w-9 h-9 ${isVictory ? 'text-amber-400' : 'text-slate-400'}`}
              />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black dg-font-display text-[var(--accent-primary)]">
                {isVictory ? '世界大賽總冠軍！遊戲總結' : '賽季結束・遊戲總結報告'}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                {isVictory
                  ? '恭喜總管！你用小市場魔球數據打線擊敗邪惡豪門星艦隊，寫下傳奇王朝！'
                  : '本輪賽季已結算完成，檢視整季球員數據與球團補強軌跡，隨時可用同種子再戰一輪！'}
              </p>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {isVictory && (
              <button
                onClick={onEnterEndless}
                className="dg-btn px-4 py-2.5 text-xs sm:text-sm bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center gap-1.5"
              >
                <InfinityIcon className="w-4 h-4" />
                進入無盡魔球賽季 (+15G)
              </button>
            )}
            <button
              onClick={onReplaySameSeed}
              className="dg-btn px-4 py-2.5 text-xs sm:text-sm bg-emerald-600/90 hover:bg-emerald-500 text-white flex items-center gap-1.5"
            >
              <Repeat className="w-4 h-4" />
              同種子重玩 ({run.seed})
            </button>
            <button
              onClick={onReturnToTitle}
              className="dg-btn px-4 py-2.5 text-xs sm:text-sm bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              回到主畫面
            </button>
          </div>
        </div>

        {/* 4 Key KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono">
          <div className="p-3 rounded bg-black/35 border border-white/10">
            <div className="text-[11px] text-[var(--text-muted)] font-sans">最終賽場戰績</div>
            <div className="text-xl font-black text-emerald-300 mt-0.5">
              {run.wins} 勝 - {run.losses} 敗
            </div>
          </div>

          <div className="p-3 rounded bg-black/35 border border-white/10">
            <div className="text-[11px] text-[var(--text-muted)] font-sans">最後到達階段</div>
            <div className="text-sm sm:text-base font-black text-amber-300 mt-1 font-sans leading-snug">
              {finalStageLabel}
            </div>
          </div>

          <div className="p-3 rounded bg-black/35 border border-white/10">
            <div className="text-[11px] text-[var(--text-muted)] font-sans">魔球累計 WAR</div>
            <div className="text-xl font-black text-sky-300 mt-0.5">{run.warScore}</div>
          </div>

          <div className="p-3 rounded bg-black/35 border border-white/10 flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] text-[var(--text-muted)] font-sans">本輪遊戲種子碼</div>
              <div className="text-xl font-black text-amber-200 mt-0.5">{run.seed}</div>
            </div>
            <button
              onClick={handleCopySeed}
              className="dg-btn px-2 py-1.5 text-[11px] bg-[var(--bg-panel-alt)] text-amber-300 flex items-center gap-1 font-sans"
              title="複製種子碼"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已複製' : '複製'}</span>
            </button>
          </div>
        </div>

        {/* Season MVP + Final Models Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 text-xs">
          <div className="md:col-span-5 p-3 rounded bg-amber-500/15 border border-amber-400/40 flex items-center gap-3">
            <Award className="w-8 h-8 text-amber-300 shrink-0" />
            <div>
              <div className="text-[11px] font-bold text-amber-300">整季魔球 MVP</div>
              {seasonMvp ? (
                <>
                  <div className="text-sm font-black text-white">
                    {seasonMvp.name} ({seasonMvp.position})
                  </div>
                  <div className="font-mono text-[11px] text-amber-100 mt-0.5">
                    打擊率 {formatAvg(seasonMvp.h, seasonMvp.ab)} • {seasonMvp.h}安 • {seasonMvp.hr}轟 • {seasonMvp.rbi}打點 • {seasonMvp.bb}保送
                  </div>
                </>
              ) : (
                <div className="text-[var(--text-muted)]">尚無出賽打擊數據</div>
              )}
            </div>
          </div>

          <div className="md:col-span-7 p-3 rounded bg-black/25 border border-white/10">
            <div className="text-[11px] font-bold text-[var(--text-muted)] mb-1.5">
              最終裝備數據分析模型（{run.models.length}/5）
            </div>
            <div className="flex flex-wrap gap-1.5">
              {run.models.length === 0 ? (
                <span className="text-[var(--text-muted)]">無裝備數據模型</span>
              ) : (
                run.models.map((m) => (
                  <span
                    key={m.id}
                    className="px-2 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold text-[11px]"
                    title={m.desc}
                  >
                    {m.name}
                    {m.id === 'M17' && (m.stacks ?? 0) > 0 ? ` (+${Math.min(1.05, (m.stacks ?? 0) * 0.15).toFixed(2)}x)` : ''}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Tabs Section */}
      <div className="dg-panel p-4 flex-1 flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab('matches')}
            className={`dg-btn px-3.5 py-2 text-xs flex items-center gap-1.5 ${
              tab === 'matches'
                ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            賽場戰績紀錄 ({run.matchHistory?.length ?? 0} 場)
          </button>

          <button
            onClick={() => setTab('players')}
            className={`dg-btn px-3.5 py-2 text-xs flex items-center gap-1.5 ${
              tab === 'players'
                ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            球員累計數據（打者 {batterList.length} / 投手 {pitcherList.length}）
          </button>

          <button
            onClick={() => setTab('transactions')}
            className={`dg-btn px-3.5 py-2 text-xs flex items-center gap-1.5 ${
              tab === 'transactions'
                ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
            }`}
          >
            <History className="w-4 h-4" />
            球員與球團變更紀錄 ({run.rosterTransactions?.length ?? 0} 筆)
          </button>
        </div>

        {/* Tab 1: 賽場戰績紀錄 */}
        {tab === 'matches' && (
          <div className="overflow-x-auto">
            {(run.matchHistory?.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">尚無完賽紀錄</div>
            ) : (
              <table className="w-full text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/15 text-[var(--text-muted)] text-[11px]">
                    <th className="text-left py-2">賽程階段</th>
                    <th className="text-left py-2">對戰球團</th>
                    <th>比數（我方 : 敵方）</th>
                    <th>安打對比</th>
                    <th>我方全壘打</th>
                    <th>結果</th>
                  </tr>
                </thead>
                <tbody>
                  {run.matchHistory.map((m, i) => (
                    <tr key={`${m.stage}_${i}`} className="border-b border-white/5 hover:bg-white/5">
                      <td className="text-left py-2 font-sans text-amber-200 font-bold">{m.stageLabel}</td>
                      <td className="text-left py-2 font-sans text-white">{m.enemyName}</td>
                      <td className="font-black text-sm">
                        <span className="text-amber-300">{m.playerScore}</span>
                        <span className="mx-1.5 text-white/40">:</span>
                        <span className="text-rose-300">{m.enemyScore}</span>
                      </td>
                      <td>
                        {m.playerHits} - {m.enemyHits}
                      </td>
                      <td className="text-orange-300 font-bold">{m.playerHr}</td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-sans font-black ${
                            m.won
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
                          }`}
                        >
                          {m.won ? '勝' : '敗'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: 球員累計數據 */}
        {tab === 'players' && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <div className="text-xs font-black text-emerald-300 mb-2">整季打者累計打擊數據</div>
              <table className="w-full text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                    <th className="text-left py-1.5">球員</th>
                    <th>守位</th>
                    <th>場次 G</th>
                    <th>打數 AB</th>
                    <th>安打 H</th>
                    <th>打擊率 AVG</th>
                    <th>全壘打 HR</th>
                    <th>打點 RBI</th>
                    <th>保送 BB</th>
                    <th>三振 K</th>
                    <th>SF/SAC</th>
                  </tr>
                </thead>
                <tbody>
                  {batterList.map((b) => (
                    <tr key={b.batterId} className="border-b border-white/5 hover:bg-white/5">
                      <td className="text-left py-1.5 font-sans font-bold text-white">{b.name}</td>
                      <td className="text-[11px] text-slate-300">{b.position}</td>
                      <td>{b.games}</td>
                      <td>{b.ab}</td>
                      <td className="text-emerald-300 font-bold">{b.h}</td>
                      <td className="text-amber-300 font-black">{formatAvg(b.h, b.ab)}</td>
                      <td className={b.hr > 0 ? 'text-orange-300 font-black' : ''}>{b.hr}</td>
                      <td className={b.rbi > 0 ? 'text-amber-200 font-bold' : ''}>{b.rbi}</td>
                      <td className={b.bb > 0 ? 'text-sky-300 font-bold' : ''}>{b.bb}</td>
                      <td className={b.k > 0 ? 'text-rose-300' : ''}>{b.k}</td>
                      <td>{b.sfSac}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto pt-2 border-t border-white/10">
              <div className="text-xs font-black text-sky-300 mb-2">整季投手累計投球數據</div>
              <table className="w-full text-center font-mono text-xs">
                <thead>
                  <tr className="border-b border-white/15 text-[var(--text-muted)] text-[10px]">
                    <th className="text-left py-1.5">投手</th>
                    <th>登板 G</th>
                    <th>局數 IP</th>
                    <th>被安打 H</th>
                    <th>被全壘打 HR</th>
                    <th>保送 BB</th>
                    <th>三振 K</th>
                    <th>失分 ER</th>
                    <th>防禦率 ERA</th>
                  </tr>
                </thead>
                <tbody>
                  {pitcherList.map((p) => (
                    <tr key={p.pitcherId} className="border-b border-white/5 hover:bg-white/5">
                      <td className="text-left py-1.5 font-sans font-bold text-white">
                        [{p.role}] {p.name}
                      </td>
                      <td>{p.appearances}</td>
                      <td>{formatIp(p.outsRecorded)}</td>
                      <td>{p.h}</td>
                      <td>{p.hr}</td>
                      <td>{p.bb}</td>
                      <td className="text-emerald-300 font-bold">{p.k}</td>
                      <td className={p.er > 0 ? 'text-rose-300 font-bold' : ''}>{p.er}</td>
                      <td className="text-sky-300 font-black">{formatEra(p.er, p.outsRecorded)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: 球員與球團變更紀錄 */}
        {tab === 'transactions' && (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 text-xs">
            {(run.rosterTransactions?.length ?? 0) === 0 ? (
              <div className="py-8 text-center text-[var(--text-muted)]">尚無球員變更紀錄</div>
            ) : (
              run.rosterTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="px-3 py-2 rounded bg-black/30 border border-white/10 flex items-center gap-2"
                >
                  <span className="px-2 py-0.5 rounded bg-white/10 font-mono text-[10px] text-amber-300 shrink-0">
                    {tx.stageLabel}
                  </span>
                  <span className="text-slate-100">{tx.text}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
