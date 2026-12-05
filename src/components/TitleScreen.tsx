import React from 'react';
import { DifficultyId, InningLength, LayoutMode, ThemeId } from '../types/game';
import { DIFFICULTY_CONFIGS } from '../data/enemies';
import { Play, RotateCcw, Palette, Clock, Sparkles, Dices, Hash, Flame, Monitor, Smartphone } from 'lucide-react';
import { generateRandomSeed } from '../utils/rng';

interface TitleScreenProps {
  theme: ThemeId;
  layoutMode: LayoutMode;
  inningLength: InningLength;
  difficulty: DifficultyId;
  seedInput: string;
  hasSavedRun: boolean;
  savedSeed?: string;
  onChangeTheme: (t: ThemeId) => void;
  onChangeLayoutMode: (mode: LayoutMode) => void;
  onChangeInningLength: (len: InningLength) => void;
  onChangeDifficulty: (d: DifficultyId) => void;
  onChangeSeedInput: (val: string) => void;
  onStartNewRun: () => void;
  onContinueRun: () => void;
}

const THEMES: { id: ThemeId; label: string; tip: string }[] = [
  { id: 'retro', label: '復古魔球', tip: '2002 運動家深綠草皮 × 琥珀數據燈' },
  { id: 'statcast', label: 'Statcast', tip: '深海軍藍 × 霓虹高對比數據轉播室' },
  { id: 'pixel', label: '像素街機', tip: '16-bit 懷舊硬邊框 × 熱血街機魂' },
];

const INNING_OPTIONS: { len: InningLength; label: string; tip: string }[] = [
  { len: 3, label: '3 局快戰', tip: '單場 2～4 分鐘（推薦）' },
  { len: 5, label: '5 局標準', tip: '兼顧牛棚換投與兩輪打線' },
  { len: 9, label: '9 局完整', tip: '完整大聯盟賽制' },
];

const DIFF_ORDER: DifficultyId[] = ['rookie', 'pro', 'hof'];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  theme,
  layoutMode,
  inningLength,
  difficulty,
  seedInput,
  hasSavedRun,
  savedSeed,
  onChangeTheme,
  onChangeLayoutMode,
  onChangeInningLength,
  onChangeDifficulty,
  onChangeSeedInput,
  onStartNewRun,
  onContinueRun,
}) => {
  const activeDiff = DIFFICULTY_CONFIGS[difficulty] ?? DIFFICULTY_CONFIGS.pro;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 dg-scanlines">
      <div className={`dg-panel w-full p-5 sm:p-7 flex flex-col gap-4 ${layoutMode === 'desktop' ? 'max-w-3xl' : 'max-w-2xl'}`}>
        {/* Hero Title */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[11px] font-bold">
            <Sparkles className="w-3 h-3" />
            牌組構築 × 數據連乘 × 魔球總管棒球
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight dg-font-display text-[var(--accent-primary)]">
            DIAMOND GAMBIT
          </h1>
          <p className="text-sm sm:text-base font-bold text-[var(--text-main)]">
            《魔球牌局》— 用底薪怪才與進階數據稱霸世界大賽
          </p>
          <p className="text-xs text-[var(--text-muted)] max-w-lg mx-auto leading-relaxed">
            從 25 人基礎球員庫隨機組成 9 人打線與 3 人牛棚，透過攻守雙面戰術卡、球路猜拳、短打／高飛犧牲與數據模型連乘，把即時勝率推向極限！
          </p>
        </div>

        {/* Compact Settings Panel: Difficulty + Inning Length + Visual Theme */}
        <div className="p-3 rounded bg-black/25 border border-white/10 space-y-3">
          {/* Difficulty Row */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <span className="font-bold text-[var(--accent-primary)] flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                賽季難度分級
              </span>
              <span className="text-[var(--text-muted)]">{activeDiff.desc}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DIFF_ORDER.map((dId) => {
                const cfg = DIFFICULTY_CONFIGS[dId];
                const active = difficulty === dId;
                return (
                  <button
                    key={dId}
                    onClick={() => onChangeDifficulty(dId)}
                    title={cfg.desc}
                    className={`dg-btn flex-1 px-2.5 py-1.5 text-xs whitespace-nowrap ${
                      active
                        ? dId === 'hof'
                          ? 'bg-rose-500 text-white font-black border-rose-300'
                          : 'bg-[var(--accent-primary)] text-slate-950 font-black'
                        : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
            {/* Inning Length (Compact) */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--accent-primary)]">
                <Clock className="w-3.5 h-3.5" />
                <span>比賽局數模式</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INNING_OPTIONS.map((opt) => {
                  const active = inningLength === opt.len;
                  return (
                    <button
                      key={opt.len}
                      onClick={() => onChangeInningLength(opt.len)}
                      title={opt.tip}
                      className={`dg-btn flex-1 px-2 py-1.5 text-xs whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                          : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Theme (Compact) */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1 text-[11px] font-bold text-[var(--accent-primary)]">
                <Palette className="w-3.5 h-3.5" />
                <span>視覺主題風格</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {THEMES.map((t) => {
                  const active = theme === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onChangeTheme(t.id)}
                      title={t.tip}
                      className={`dg-btn flex-1 px-2 py-1.5 text-xs whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                          : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Layout Mode Toggle: Desktop (Large Font & Wide) vs Mobile (Compact) */}
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
              <span className="font-bold text-[var(--accent-primary)] flex items-center gap-1">
                {layoutMode === 'desktop' ? (
                  <Monitor className="w-3.5 h-3.5" />
                ) : (
                  <Smartphone className="w-3.5 h-3.5" />
                )}
                畫面顯示模式
              </span>
              <span className="text-[var(--text-muted)]">
                {layoutMode === 'desktop'
                  ? '已放大全站字體與微標籤，並放寬版面善用電腦寬螢幕'
                  : '標準緊湊比例，適合手機直向／小視窗瀏覽'}
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onChangeLayoutMode('desktop')}
                className={`dg-btn flex-1 px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  layoutMode === 'desktop'
                    ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                    : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                電腦版（大字寬螢幕）
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode('mobile')}
                className={`dg-btn flex-1 px-2.5 py-1.5 text-xs flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  layoutMode === 'mobile'
                    ? 'bg-[var(--accent-primary)] text-slate-950 font-black'
                    : 'bg-[var(--bg-panel-alt)] text-[var(--text-main)]'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                手機版（緊湊標準）
              </button>
            </div>
          </div>
        </div>

        {/* Seed System Input */}
        <div className="p-3 rounded bg-black/25 border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[var(--accent-primary)] flex items-center gap-1">
              <Hash className="w-3.5 h-3.5" />
              遊戲種子碼（Seed）
            </span>
            <span className="text-[var(--text-muted)]">輸入相同種子可完整重現抽籤、商店與賽局</span>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={seedInput}
              maxLength={16}
              onChange={(e) => onChangeSeedInput(e.target.value.toUpperCase())}
              placeholder="留空自動產生隨機種子（例如：A7K9P2）"
              className="flex-1 px-3 py-1.5 rounded bg-black/45 border border-white/20 text-xs font-mono font-bold tracking-wider text-amber-200 placeholder:text-white/35 placeholder:font-sans placeholder:font-normal focus:outline-none focus:border-[var(--accent-primary)]"
            />
            <button
              onClick={() => onChangeSeedInput(generateRandomSeed(6))}
              className="dg-btn px-2.5 py-1.5 text-xs bg-[var(--bg-panel-alt)] text-amber-300 flex items-center gap-1 shrink-0"
              title="產生一組新的隨機 6 碼種子"
            >
              <Dices className="w-3.5 h-3.5" />
              <span>隨機</span>
            </button>
            {seedInput && (
              <button
                onClick={() => onChangeSeedInput('')}
                className="dg-btn px-2 py-1.5 text-xs bg-black/40 text-slate-300 shrink-0"
                title="清空種子"
              >
                清除
              </button>
            )}
          </div>
        </div>

        {/* Launch Buttons */}
        <div className="flex flex-col sm:flex-row items-center gap-2.5">
          <button
            onClick={onStartNewRun}
            className="dg-btn flex-1 w-full py-3 text-sm sm:text-base bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            開始新賽季
          </button>

          {hasSavedRun && (
            <button
              onClick={onContinueRun}
              className="dg-btn sm:w-52 w-full py-3 text-xs sm:text-sm bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>繼續賽季{savedSeed ? ` (${savedSeed})` : ''}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
