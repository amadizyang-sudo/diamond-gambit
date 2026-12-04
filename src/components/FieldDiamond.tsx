import React from 'react';
import { BaseRunners, Batter, MatchState, Pitcher } from '../types/game';

interface FieldDiamondProps {
  match: MatchState;
  activeBatter: Batter;
  activePitcher: Pitcher;
}

const BaseTag: React.FC<{ runner: Batter | null; label: string; className: string }> = ({
  runner,
  label,
  className,
}) => (
  <div className={`absolute flex flex-col items-center pointer-events-none ${className}`}>
    <div
      className={`w-6 h-6 rotate-45 border-2 transition-all duration-300 flex items-center justify-center ${
        runner
          ? 'bg-amber-400 border-white shadow-[0_0_16px_rgba(251,191,36,0.9)] scale-110'
          : 'bg-white/25 border-white/60'
      }`}
    >
      <span className="-rotate-45 text-[9px] font-black text-slate-900">{label}</span>
    </div>
    {runner && (
      <div className="mt-1 px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/70 text-[10px] font-bold text-amber-200 whitespace-nowrap shadow">
        {runner.name.slice(0, 5)} <span className="text-emerald-300">S{runner.spd}</span>
      </div>
    )}
  </div>
);

export const FieldDiamond: React.FC<FieldDiamondProps> = ({ match, activeBatter, activePitcher }) => {
  const bases: BaseRunners = match.bases;
  const banner = match.lastResultBanner;
  const isHR = banner?.outcome === 'HR';
  const isGoodForPlayer = match.isPlayerOffense
    ? banner && ['BB', '1B', '2B', '3B', 'HR', 'SF', 'SAC'].includes(banner.outcome)
    : banner && ['K', 'OUT', 'DP'].includes(banner.outcome);

  return (
    <div className="dg-panel relative overflow-hidden flex flex-col items-center justify-center min-h-[215px] p-2">
      {/* Grass / Outfield SVG Backdrop */}
      <svg
        viewBox="0 0 320 220"
        className="w-full h-full max-w-[330px] max-h-[215px] select-none"
        aria-label="棒球場壘包狀態圖"
      >
        {/* Outfield wedge */}
        <path
          d="M 160 198 L 18 76 Q 160 -20 302 76 Z"
          fill="var(--field-grass)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2"
        />
        {/* Mowed grass stripes */}
        <path
          d="M 160 198 L 58 60 Q 160 12 262 60 Z"
          fill="var(--field-grass-light)"
          opacity="0.65"
        />
        {/* Infield Dirt Diamond */}
        <polygon
          points="160,56 238,128 160,196 82,128"
          fill="var(--field-dirt)"
          opacity="0.88"
        />
        {/* Inner Infield Grass */}
        <polygon
          points="160,72 220,128 160,180 100,128"
          fill="var(--field-grass)"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth="1.5"
        />
        {/* Pitcher Mound */}
        <circle cx="160" cy="128" r="11" fill="var(--field-dirt)" stroke="rgba(255,255,255,0.35)" strokeWidth="1" />
        <rect x="155" y="126.5" width="10" height="3" fill="#ffffff" rx="1" />

        {/* Foul lines */}
        <line x1="160" y1="196" x2="22" y2="78" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />
        <line x1="160" y1="196" x2="298" y2="78" stroke="rgba(255,255,255,0.5)" strokeWidth="1.5" />

        {/* Home Plate */}
        <polygon points="160,199 154,193 156,188 164,188 166,193" fill="#ffffff" />

        {/* HR Arc visual */}
        {isHR && (
          <path
            d="M 160 190 Q 160 10 265 18"
            fill="none"
            stroke="#facc15"
            strokeWidth="3.5"
            strokeDasharray="6 4"
          />
        )}
      </svg>

      {/* Base Runner Overlays */}
      <BaseTag runner={bases.second} label="2B" className="top-[18%] left-1/2 -translate-x-1/2" />
      <BaseTag runner={bases.third} label="3B" className="top-[49%] left-[19%] -translate-x-1/2" />
      <BaseTag runner={bases.first} label="1B" className="top-[49%] right-[19%] translate-x-1/2" />

      {/* Half-Inning Badge */}
      <div
        className={`absolute top-2 left-2 px-2 py-0.5 rounded text-[11px] font-black tracking-wider border ${
          match.isPlayerOffense
            ? 'bg-orange-600/90 border-orange-300 text-white'
            : 'bg-sky-600/90 border-sky-300 text-white'
        }`}
      >
        {match.inning}局{(match.playerIsHome ? !match.isPlayerOffense : match.isPlayerOffense) ? '上' : '下'} •{' '}
        {match.isPlayerOffense ? '我方進攻' : '我方守備'}
      </div>

      {/* Mound & Plate quick label */}
      <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[10px] pointer-events-none">
        <span className="px-1.5 py-0.5 rounded bg-black/60 text-amber-200 border border-white/10">
          打者：{activeBatter.name} ({activeBatter.bats === 'S' ? '兩打' : activeBatter.bats === 'L' ? '左打' : '右打'})
        </span>
        <span className="px-1.5 py-0.5 rounded bg-black/60 text-sky-200 border border-white/10">
          投手：{activePitcher.name} ({activePitcher.throws === 'L' ? '左投' : '右投'})
        </span>
      </div>

      {/* Floating Result Banner */}
      {banner && (
        <div
          key={`${banner.title}_${banner.subtitle}_${match.logs.length}`}
          className={`animate-result-pop absolute top-2 right-2 max-w-[210px] px-2.5 py-1.5 rounded-lg border shadow-xl text-right ${
            isHR
              ? 'bg-gradient-to-r from-amber-500 to-orange-600 border-yellow-200 text-white'
              : isGoodForPlayer
              ? 'bg-emerald-900/95 border-emerald-400 text-emerald-100'
              : 'bg-slate-900/95 border-rose-400/70 text-rose-100'
          }`}
        >
          <div className="text-xs font-black tracking-wide leading-tight">{banner.title}</div>
          <div className="text-[10px] opacity-90 leading-snug mt-0.5">{banner.subtitle}</div>
          {banner.guessResult && banner.guessResult !== 'neutral' && (
            <div
              className={`text-[9px] font-bold mt-0.5 ${
                banner.guessResult === 'hit' ? 'text-yellow-300' : 'text-rose-300'
              }`}
            >
              {banner.guessResult === 'hit' ? '🎯 球路預測命中！暴擊加乘' : '💨 球路猜錯（威力減損）'}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
