import React from 'react';
import { InningLength, ThemeId } from '../types/game';
import { Play, RotateCcw, Palette, Clock, Sparkles } from 'lucide-react';

interface TitleScreenProps {
  theme: ThemeId;
  inningLength: InningLength;
  hasSavedRun: boolean;
  onChangeTheme: (t: ThemeId) => void;
  onChangeInningLength: (len: InningLength) => void;
  onStartNewRun: () => void;
  onContinueRun: () => void;
}

const THEMES: { id: ThemeId; label: string; desc: string }[] = [
  { id: 'retro', label: '復古魔球計分板', desc: '2002 運動家深綠草皮 × 琥珀數據燈' },
  { id: 'statcast', label: '現代 Statcast 轉播', desc: '深海軍藍 × 霓虹高對比數據視覺' },
  { id: 'pixel', label: '像素街機棒球風', desc: '16-bit 懷舊硬邊框 × 熱血街機魂' },
];

const INNING_OPTIONS: { len: InningLength; label: string; desc: string }[] = [
  { len: 3, label: '3 局快戰', desc: '節奏緊湊，單場 2～4 分鐘（推薦）' },
  { len: 5, label: '5 局標準', desc: '兼顧牛棚換投與打線兩輪對決' },
  { len: 9, label: '9 局完整', desc: '完整大聯盟賽制，搭配 AUTO 快轉超爽' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  theme,
  inningLength,
  hasSavedRun,
  onChangeTheme,
  onChangeInningLength,
  onStartNewRun,
  onContinueRun,
}) => {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 sd-scanlines">
      <div className="sd-panel max-w-3xl w-full p-6 sm:p-8 flex flex-col gap-6">
        {/* Hero Title */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            牌組構築 × 數據連乘 × 魔球總管棒球
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight sd-font-display text-[var(--accent-primary)]">
            SABER DECK
          </h1>
          <p className="text-base sm:text-lg font-bold text-[var(--text-main)]">
            《魔球牌局》— 用底薪怪才與進階數據稱霸世界大賽
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] max-w-xl mx-auto leading-relaxed">
            從 25 人基礎球員庫隨機組成 9 人打線（1C・4IF・3OF・1DH）與 3 人牛棚，透過攻守雙面戰術卡、球路心理猜拳、戰術短打／高飛犧牲打與數據分析模型連乘，把即時機率條推向極限！
          </p>
        </div>

        {/* Setting 1: Inning Length */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
            <Clock className="w-4 h-4" />
            <span>選擇每場比賽局數長度</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {INNING_OPTIONS.map((opt) => {
              const active = inningLength === opt.len;
              return (
                <button
                  key={opt.len}
                  onClick={() => onChangeInningLength(opt.len)}
                  className={`sd-btn p-3 text-left ${
                    active
                      ? 'bg-[var(--accent-primary)]/20 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40'
                      : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                  }`}
                >
                  <div className="font-black text-sm text-[var(--text-main)]">{opt.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Setting 2: Visual Theme */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent-primary)]">
            <Palette className="w-4 h-4" />
            <span>選擇視覺主題風格（遊戲中也可隨時一鍵切換）</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {THEMES.map((t) => {
              const active = theme === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onChangeTheme(t.id)}
                  className={`sd-btn p-3 text-left ${
                    active
                      ? 'bg-[var(--accent-primary)]/20 border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40'
                      : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                  }`}
                >
                  <div className="font-black text-sm text-[var(--text-main)]">{t.label}</div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{t.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Launch Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
          <button
            onClick={onStartNewRun}
            className="sd-btn flex-1 w-full py-3.5 text-base bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            開始新賽季（隨機分配 25 人庫陣容）
          </button>

          {hasSavedRun && (
            <button
              onClick={onContinueRun}
              className="sd-btn sm:w-52 w-full py-3.5 text-sm bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              繼續上次賽季
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
