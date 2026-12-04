import React from 'react';
import {
  Volume2,
  VolumeX,
  Users,
  Coins,
  Trophy,
  Palette,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Home,
  Cpu,
} from 'lucide-react';
import { RunState, ThemeId } from '../types/game';
import { DIFFICULTY_CONFIGS } from '../data/enemies';

interface TopBarProps {
  run: RunState;
  triggeredModelIds?: string[];
  canSellModels?: boolean;
  onChangeTheme: (theme: ThemeId) => void;
  onToggleSound: () => void;
  onOpenRoster: () => void;
  onReturnToTitle: () => void;
  onReorderModel: (index: number, direction: -1 | 1) => void;
  onSellModel?: (index: number) => void;
}

const THEME_LABELS: Record<ThemeId, string> = {
  retro: '復古魔球',
  statcast: 'Statcast',
  pixel: '像素街機',
};

const CATEGORY_COLORS: Record<string, string> = {
  mult: 'border-amber-400/70 bg-amber-500/15 text-amber-200',
  rule: 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200',
  economy: 'border-yellow-300/70 bg-yellow-500/15 text-yellow-200',
  pitching: 'border-sky-400/70 bg-sky-500/15 text-sky-200',
};

export const TopBar: React.FC<TopBarProps> = ({
  run,
  triggeredModelIds = [],
  canSellModels = false,
  onChangeTheme,
  onToggleSound,
  onOpenRoster,
  onReturnToTitle,
  onReorderModel,
  onSellModel,
}) => {
  const stageText =
    run.stage <= 6
      ? `例行賽 ${run.stage}/6`
      : run.stage === 7
      ? '季後賽 ALDS'
      : run.stage === 8
      ? '季後賽 ALCS'
      : run.stage === 9
      ? '世界大賽'
      : `無盡賽季 #${run.stage - 9}`;

  const cycleTheme = () => {
    const order: ThemeId[] = ['retro', 'statcast', 'pixel'];
    const next = order[(order.indexOf(run.theme) + 1) % order.length];
    onChangeTheme(next);
  };

  return (
    <header className="dg-panel px-3 py-2 flex flex-col gap-2 relative z-20">
      {/* Row 1: Compact Status (Left) + Action Toolbar (Right) — 永不重疊 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Season status, Gold & WAR */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-black/30 border border-white/10">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-xs sm:text-sm tracking-wide">{stageText}</span>
            <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono">
              {run.wins}勝-{run.losses}敗
            </span>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                run.difficulty === 'hof'
                  ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                  : run.difficulty === 'rookie'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'bg-amber-500/20 text-amber-200'
              }`}
            >
              {(DIFFICULTY_CONFIGS[run.difficulty ?? 'pro'] ?? DIFFICULTY_CONFIGS.pro).shortLabel}
            </span>
            {run.stage <= 6 && (
              <span className="text-[10px] text-[var(--text-muted)] hidden sm:inline">
                (最多容錯2敗)
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 font-bold text-sm dg-font-display">
            <Coins className="w-4 h-4" />
            <span>{run.gold}G</span>
          </div>

          <div className="hidden md:flex items-center gap-1 px-2 py-1 rounded bg-black/25 text-xs text-[var(--text-muted)]">
            <span>WAR</span>
            <span className="font-mono font-bold text-[var(--accent-primary)]">{run.warScore}</span>
          </div>
        </div>

        {/* Right: Roster, Theme Switcher, Sound & Return to Home */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onOpenRoster}
            className="dg-btn px-2.5 py-1.5 text-xs bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center gap-1"
            title="檢視／調整 9 人打序與牛棚"
          >
            <Users className="w-3.5 h-3.5" />
            <span>打序陣容</span>
          </button>

          <button
            onClick={cycleTheme}
            className="dg-btn px-2.5 py-1.5 text-xs bg-[var(--bg-panel-alt)] text-[var(--accent-primary)] flex items-center gap-1"
            title="切換視覺主題風格"
          >
            <Palette className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{THEME_LABELS[run.theme]}</span>
          </button>

          <button
            onClick={onToggleSound}
            className="dg-btn p-1.5 bg-[var(--bg-panel-alt)] text-[var(--text-main)]"
            title={run.soundEnabled ? '關閉音效' : '開啟音效'}
          >
            {run.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-rose-400" />
            )}
          </button>

          <button
            onClick={onReturnToTitle}
            className="dg-btn px-2.5 py-1.5 text-xs bg-[var(--bg-panel-alt)] text-slate-200 hover:text-amber-300 flex items-center gap-1"
            title="回到主畫面（目前進度已自動保存）"
          >
            <Home className="w-3.5 h-3.5" />
            <span>主畫面</span>
          </button>
        </div>
      </div>

      {/* Row 2: Dedicated 5-Column Sabermetric Model Rack (選滿 5 個也絕對不重疊) */}
      <div className="flex items-center gap-2 pt-1.5 border-t border-white/10">
        <div className="hidden sm:flex items-center gap-1 text-[11px] font-bold text-[var(--text-muted)] shrink-0">
          <Cpu className="w-3.5 h-3.5 text-amber-400" />
          <span>數據模型 ({run.models.length}/5)</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 flex-1 min-w-0">
          {[0, 1, 2, 3, 4].map((slotIdx) => {
            const model = run.models[slotIdx];
            if (!model) {
              return (
                <div
                  key={`empty_${slotIdx}`}
                  className="h-10 rounded border border-dashed border-white/20 bg-black/20 flex items-center justify-center text-[10px] text-white/30"
                >
                  空槽位 #{slotIdx + 1}
                </div>
              );
            }

            const isPopping = triggeredModelIds.includes(model.id);
            const colorCls = CATEGORY_COLORS[model.category] ?? CATEGORY_COLORS.mult;

            return (
              <div
                key={model.id}
                className={`group relative h-10 px-2 py-1 rounded border flex flex-col justify-center min-w-0 transition-all cursor-default ${colorCls} ${
                  isPopping ? 'animate-model-pop ring-2 ring-[var(--accent-primary)]' : ''
                }`}
              >
                <div className="text-[11px] font-bold truncate leading-tight text-center">
                  {model.name}
                </div>
                <div className="text-[9px] opacity-80 truncate text-center leading-tight">
                  {model.id === 'M17' && (model.stacks ?? 0) > 0
                    ? `累計 +${Math.min(1.05, (model.stacks ?? 0) * 0.15).toFixed(2)}x`
                    : model.enName}
                </div>

                {/* Hover Tooltip + Reorder Controls */}
                <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 top-full mt-1.5 w-60 p-2.5 rounded-lg bg-slate-950/95 border border-white/20 text-white shadow-2xl z-50 pointer-events-auto">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-xs text-amber-300">{model.name}</span>
                    <span className="text-[10px] opacity-70">{model.enName}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-200 mb-2">{model.desc}</p>
                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-white/10">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onReorderModel(slotIdx, -1)}
                        disabled={slotIdx === 0}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                        title="往左移（先結算）"
                      >
                        <ArrowLeft className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onReorderModel(slotIdx, 1)}
                        disabled={slotIdx === run.models.length - 1}
                        className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 cursor-pointer"
                        title="往右移（後結算）"
                      >
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                    {canSellModels && onSellModel && (
                      <button
                        onClick={() => onSellModel(slotIdx)}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600/80 hover:bg-rose-500 text-[10px] font-bold cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        出售 +{Math.max(2, Math.floor(model.price / 2))}G
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </header>
  );
};
