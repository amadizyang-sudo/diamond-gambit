import React, { useCallback, useEffect, useState } from 'react';
import {
  Batter,
  DefenseApproach,
  InningLength,
  OffenseApproach,
  Pitcher,
  RunState,
  SabermetricModel,
  TacticCardDef,
  ThemeId,
} from './types/game';
import { generateRandomStarterRoster } from './data/players';
import { createCardInstance, createStarterDeck } from './data/tactics';
import { SABERMETRIC_MODELS } from './data/models';
import { getEnemyForStage } from './data/enemies';
import {
  finishMatchAndProceed,
  generateShopItems,
  initMatch,
  playTacticCard,
  resolveAtBat,
  shuffle,
  switchPlayerPitcher,
} from './engine/gameEngine';
import { createSeededRng, generateRandomSeed, normalizeSeed } from './utils/rng';
import { soundEngine } from './audio/soundEngine';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { DraftView } from './components/DraftView';
import { MatchView } from './components/MatchView';
import { ShopView } from './components/ShopView';
import { RosterModal } from './components/RosterModal';
import { Trophy, RotateCcw, Infinity as InfinityIcon, Repeat } from 'lucide-react';

const SAVE_KEY = 'saber_deck_save_v1';

function createInitialTitleState(): RunState {
  const seed = generateRandomSeed(6);
  const rng = createSeededRng(seed, 0);
  const { lineup, pitchers } = generateRandomStarterRoster(rng.next);
  return {
    screen: 'title',
    theme: 'retro',
    inningLength: 3,
    soundEnabled: true,
    seed,
    rngStep: rng.getStep(),
    stage: 1,
    wins: 0,
    losses: 0,
    endlessMode: false,
    gold: 6,
    warScore: 0,
    redraftsLeft: 1,
    lineup,
    pitchers,
    models: [],
    deck: createStarterDeck(),
    match: null,
    shop: null,
  };
}

function loadSavedRun(): RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RunState;
    if (parsed && parsed.lineup && parsed.lineup.length === 9) {
      return {
        ...parsed,
        seed: parsed.seed || generateRandomSeed(6),
        rngStep: parsed.rngStep ?? 0,
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function App() {
  const [run, setRun] = useState<RunState>(() => createInitialTitleState());
  const [seedInput, setSeedInput] = useState<string>('');
  const [savedMeta, setSavedMeta] = useState<{ exists: boolean; seed?: string }>(() => {
    const saved = loadSavedRun();
    return { exists: Boolean(saved), seed: saved?.seed };
  });
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [triggeredModelIds, setTriggeredModelIds] = useState<string[]>([]);

  // Apply CSS theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', run.theme);
  }, [run.theme]);

  // Sync audio enabled flag
  useEffect(() => {
    soundEngine.enabled = run.soundEnabled;
  }, [run.soundEnabled]);

  // Auto-save whenever inside an active run
  useEffect(() => {
    if (run.screen !== 'title' && run.screen !== 'gameover') {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(run));
        setSavedMeta({ exists: true, seed: run.seed });
      } catch {
        // ignore quota errors
      }
    }
  }, [run]);

  const startRunWithSeed = (explicitSeed?: string) => {
    soundEngine.playCardFlip();
    const chosenSeed = normalizeSeed(explicitSeed !== undefined ? explicitSeed : seedInput);
    const rng = createSeededRng(chosenSeed, 0);
    const { lineup, pitchers } = generateRandomStarterRoster(rng.next);
    const commonModels = shuffle(
      SABERMETRIC_MODELS.filter((m) => m.rarity === 'common'),
      rng.next
    );
    const starterModel = commonModels[0] ? [{ ...commonModels[0] }] : [];

    setRun((prev) => ({
      ...createInitialTitleState(),
      theme: prev.theme,
      inningLength: prev.inningLength,
      soundEnabled: prev.soundEnabled,
      seed: chosenSeed,
      rngStep: rng.getStep(),
      screen: 'draft',
      lineup,
      pitchers,
      models: starterModel,
      deck: createStarterDeck(),
      gold: 6,
      redraftsLeft: 1,
    }));
  };

  const handleStartNewRun = () => {
    startRunWithSeed(seedInput);
  };

  const handleReplaySameSeed = () => {
    startRunWithSeed(run.seed);
  };

  const handleContinueRun = () => {
    const saved = loadSavedRun();
    if (saved) {
      soundEngine.playCardFlip();
      setRun(saved);
    }
  };

  const handleReturnToTitle = () => {
    soundEngine.playCardFlip();
    // 回到主畫面（進度已自動儲存在 localStorage，且預填目前種子方便參考或修改）
    setRun((prev) => {
      if (prev.screen !== 'gameover') {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(prev));
          setSavedMeta({ exists: true, seed: prev.seed });
        } catch {
          // ignore
        }
      }
      return { ...prev, screen: 'title' };
    });
  };

  const handleRedraft = () => {
    if (run.redraftsLeft <= 0) return;
    soundEngine.playCardFlip();
    setRun((prev) => {
      const rng = createSeededRng(prev.seed, prev.rngStep);
      const { lineup, pitchers } = generateRandomStarterRoster(rng.next);
      return {
        ...prev,
        lineup,
        pitchers,
        rngStep: rng.getStep(),
        redraftsLeft: prev.redraftsLeft - 1,
      };
    });
  };

  const handleReorderBatter = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= run.lineup.length ||
      toIndex >= run.lineup.length
    ) {
      return;
    }
    soundEngine.playCardFlip();
    setRun((prev) => {
      const nextLineup = [...prev.lineup];
      const [moved] = nextLineup.splice(fromIndex, 1);
      nextLineup.splice(toIndex, 0, moved);
      return { ...prev, lineup: nextLineup };
    });
  };

  const handleReorderModel = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= run.models.length) return;
    soundEngine.playCardFlip();
    setRun((prev) => {
      const next = [...prev.models];
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, models: next };
    });
  };

  const handleSellModel = (index: number) => {
    const m = run.models[index];
    if (!m) return;
    const refund = Math.max(2, Math.floor(m.price / 2));
    soundEngine.playGold();
    setRun((prev) => ({
      ...prev,
      gold: prev.gold + refund,
      models: prev.models.filter((_, i) => i !== index),
    }));
  };

  const handleStartMatch = () => {
    soundEngine.playBatCrack('normal');
    setRun((prev) => {
      const enemy = getEnemyForStage(prev.stage);
      const rng = createSeededRng(prev.seed, prev.rngStep);
      const match = initMatch(prev, enemy, rng.next);
      return {
        ...prev,
        rngStep: rng.getStep(),
        screen: 'match',
        shop: null,
        match,
      };
    });
  };

  const handlePlayCard = (cardUid: string) => {
    soundEngine.playCardFlip();
    setRun((prev) => playTacticCard(prev, cardUid));
  };

  const handleResolveAtBat = useCallback((approach: OffenseApproach | DefenseApproach) => {
    setRun((prev) => {
      const next = resolveAtBat(prev, approach);
      const banner = next.match?.lastResultBanner;
      if (banner) {
        if (banner.outcome === 'HR') {
          soundEngine.playHomeRun();
        } else if (banner.outcome === 'K') {
          soundEngine.playStrikeout();
        } else if (['1B', '2B', '3B', 'SF', 'SAC'].includes(banner.outcome)) {
          soundEngine.playBatCrack(banner.outcome === '2B' || banner.outcome === '3B' ? 'heavy' : 'normal');
        } else {
          soundEngine.playBatCrack('soft');
        }

        const modelIds = banner.triggers
          .map((t) => t.sourceId)
          .filter((id) => id.startsWith('M'));
        if (modelIds.length > 0) {
          setTriggeredModelIds(modelIds);
          modelIds.slice(0, 5).forEach((_, idx) => {
            window.setTimeout(() => soundEngine.playMultiplierChime(idx), idx * 90);
          });
          window.setTimeout(() => setTriggeredModelIds([]), 620);
        }
      }
      return next;
    });
  }, []);

  const handleSwitchPitcher = (pitcherIdx: number) => {
    soundEngine.playCardFlip();
    setRun((prev) => switchPlayerPitcher(prev, pitcherIdx));
  };

  const handleToggleAutoSim = () => {
    setRun((prev) => {
      if (!prev.match) return prev;
      return {
        ...prev,
        match: {
          ...prev.match,
          autoSim: !prev.match.autoSim,
          autoPauseReason: null,
        },
      };
    });
  };

  const handleDismissAutoPause = (resumeAutoSim: boolean) => {
    setRun((prev) => {
      if (!prev.match) return prev;
      return {
        ...prev,
        match: {
          ...prev.match,
          autoSim: resumeAutoSim,
          autoPauseReason: null,
        },
      };
    });
  };

  const handleFinishMatch = () => {
    soundEngine.playGold();
    setRun((prev) => finishMatchAndProceed(prev));
  };

  // === Shop Handlers ===
  const handleBuyModel = (model: SabermetricModel) => {
    if (run.gold < model.price || run.models.length >= 5 || !run.shop) return;
    soundEngine.playGold();
    setRun((prev) => ({
      ...prev,
      gold: prev.gold - model.price,
      models: [...prev.models, { ...model }],
      shop: prev.shop
        ? { ...prev.shop, models: prev.shop.models.filter((m) => m.id !== model.id) }
        : null,
    }));
  };

  const handleBuyBatter = (batter: Batter, replaceIdx: number) => {
    if (run.gold < batter.cost || !run.shop) return;
    soundEngine.playGold();
    setRun((prev) => {
      const nextLineup = [...prev.lineup];
      const slotRole = nextLineup[replaceIdx].slotRole ?? nextLineup[replaceIdx].position;
      nextLineup[replaceIdx] = { ...batter, slotRole };
      return {
        ...prev,
        gold: prev.gold - batter.cost + 1,
        lineup: nextLineup,
        shop: prev.shop
          ? { ...prev.shop, batters: prev.shop.batters.filter((b) => b.id !== batter.id) }
          : null,
      };
    });
  };

  const handleBuyPitcher = (pitcher: Pitcher, replaceIdx: number) => {
    if (run.gold < pitcher.cost || !run.shop) return;
    soundEngine.playGold();
    setRun((prev) => {
      const nextPitchers = [...prev.pitchers];
      nextPitchers[replaceIdx] = { ...pitcher };
      return {
        ...prev,
        gold: prev.gold - pitcher.cost + 1,
        pitchers: nextPitchers,
        shop: prev.shop ? { ...prev.shop, pitcher: null } : null,
      };
    });
  };

  const handleBuyTactic = (tactic: TacticCardDef) => {
    if (run.gold < tactic.shopPrice || !run.shop) return;
    soundEngine.playGold();
    setRun((prev) => ({
      ...prev,
      gold: prev.gold - tactic.shopPrice,
      deck: [...prev.deck, createCardInstance(tactic.id)],
      shop: prev.shop
        ? { ...prev.shop, tactics: prev.shop.tactics.filter((t) => t.id !== tactic.id) }
        : null,
    }));
  };

  const handleUpgradeCard = (cardUid: string) => {
    if (run.gold < 5 || !run.shop || run.shop.upgradeUsed) return;
    soundEngine.playMultiplierChime(3);
    setRun((prev) => ({
      ...prev,
      gold: prev.gold - 5,
      deck: prev.deck.map((c) => (c.uid === cardUid ? { ...c, upgraded: true } : c)),
      shop: prev.shop ? { ...prev.shop, upgradeUsed: true } : null,
    }));
  };

  const handleRemoveCard = (cardUid: string) => {
    if (run.gold < 4 || !run.shop || run.shop.removeUsed) return;
    soundEngine.playCardFlip();
    setRun((prev) => ({
      ...prev,
      gold: prev.gold - 4,
      deck: prev.deck.filter((c) => c.uid !== cardUid),
      shop: prev.shop ? { ...prev.shop, removeUsed: true } : null,
    }));
  };

  const handleRerollShop = () => {
    if (!run.shop || run.gold < run.shop.rerollCost) return;
    soundEngine.playCardFlip();
    setRun((prev) => {
      if (!prev.shop) return prev;
      const rng = createSeededRng(prev.seed, prev.rngStep);
      const nextShop = generateShopItems(prev, prev.shop.rerollCost + 1, rng.next);
      nextShop.upgradeUsed = prev.shop.upgradeUsed;
      nextShop.removeUsed = prev.shop.removeUsed;
      nextShop.lastRewardBreakdown = prev.shop.lastRewardBreakdown;
      return {
        ...prev,
        rngStep: rng.getStep(),
        gold: prev.gold - prev.shop.rerollCost,
        shop: nextShop,
      };
    });
  };

  const handleEnterEndless = () => {
    soundEngine.playHomeRun();
    setRun((prev) => {
      const rng = createSeededRng(prev.seed, prev.rngStep);
      const nextRun: RunState = {
        ...prev,
        endlessMode: true,
        stage: prev.stage + 1,
        gold: prev.gold + 15,
        screen: 'shop',
        match: null,
      };
      nextRun.shop = generateShopItems(nextRun, 2, rng.next);
      nextRun.rngStep = rng.getStep();
      return nextRun;
    });
  };

  if (run.screen === 'title') {
    return (
      <TitleScreen
        theme={run.theme}
        inningLength={run.inningLength}
        seedInput={seedInput}
        hasSavedRun={savedMeta.exists}
        savedSeed={savedMeta.seed}
        onChangeTheme={(theme: ThemeId) => setRun((p) => ({ ...p, theme }))}
        onChangeInningLength={(inningLength: InningLength) => setRun((p) => ({ ...p, inningLength }))}
        onChangeSeedInput={setSeedInput}
        onStartNewRun={handleStartNewRun}
        onContinueRun={handleContinueRun}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col p-2.5 gap-2.5 max-w-[1440px] mx-auto sd-scanlines">
      <TopBar
        run={run}
        triggeredModelIds={triggeredModelIds}
        canSellModels={run.screen === 'shop' || run.screen === 'draft'}
        onChangeTheme={(theme) => setRun((p) => ({ ...p, theme }))}
        onToggleSound={() => setRun((p) => ({ ...p, soundEnabled: !p.soundEnabled }))}
        onOpenRoster={() => setShowRosterModal(true)}
        onReturnToTitle={handleReturnToTitle}
        onReorderModel={handleReorderModel}
        onSellModel={handleSellModel}
      />

      {run.screen === 'draft' && (
        <DraftView
          run={run}
          onRedraft={handleRedraft}
          onReorderBatter={handleReorderBatter}
          onStartMatch={handleStartMatch}
        />
      )}

      {run.screen === 'match' && run.match && (
        <MatchView
          run={run}
          onPlayCard={handlePlayCard}
          onResolveAtBat={handleResolveAtBat}
          onSwitchPitcher={handleSwitchPitcher}
          onToggleAutoSim={handleToggleAutoSim}
          onDismissAutoPause={handleDismissAutoPause}
          onFinishMatch={handleFinishMatch}
        />
      )}

      {run.screen === 'shop' && run.shop && (
        <ShopView
          run={run}
          onBuyModel={handleBuyModel}
          onBuyBatter={handleBuyBatter}
          onBuyPitcher={handleBuyPitcher}
          onBuyTactic={handleBuyTactic}
          onUpgradeCard={handleUpgradeCard}
          onRemoveCard={handleRemoveCard}
          onReorderBatter={handleReorderBatter}
          onRerollShop={handleRerollShop}
          onNextMatch={handleStartMatch}
        />
      )}

      {(run.screen === 'victory' || run.screen === 'gameover') && (
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="sd-panel max-w-lg w-full p-8 text-center space-y-4 border-2 border-[var(--accent-primary)]">
            <Trophy
              className={`w-16 h-16 mx-auto ${
                run.screen === 'victory' ? 'text-amber-400' : 'text-slate-400'
              }`}
            />
            <h2 className="text-3xl font-black sd-font-display text-[var(--accent-primary)]">
              {run.screen === 'victory' ? '世界大賽總冠軍！' : '賽季遺憾止步'}
            </h2>
            <p className="text-sm text-[var(--text-muted)]">
              {run.screen === 'victory'
                ? '恭喜總管！你用小市場魔球數據打線擊敗了邪惡豪門星艦隊，締造數據王朝傳奇！'
                : '這輪賽季結束了，你可以用相同種子重新挑戰一次，或回主畫面開啟全新賽季！'}
            </p>
            <div className="grid grid-cols-4 gap-2 py-3 px-4 rounded bg-black/35 border border-white/10 font-mono">
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">賽季戰績</div>
                <div className="text-base font-black text-emerald-300">
                  {run.wins}W-{run.losses}L
                </div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">最終階段</div>
                <div className="text-base font-black text-amber-300">第 {run.stage} 戰</div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">魔球 WAR</div>
                <div className="text-base font-black text-sky-300">{run.warScore}</div>
              </div>
              <div>
                <div className="text-[10px] text-[var(--text-muted)]">遊戲種子</div>
                <div className="text-base font-black text-amber-200">{run.seed}</div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              {run.screen === 'victory' && (
                <button
                  onClick={handleEnterEndless}
                  className="sd-btn w-full py-3 bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black flex items-center justify-center gap-1.5"
                >
                  <InfinityIcon className="w-4 h-4" />
                  進入無盡魔球賽季 (+15G)
                </button>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  onClick={handleReplaySameSeed}
                  className="sd-btn flex-1 py-2.5 text-sm bg-emerald-600/90 hover:bg-emerald-500 text-white flex items-center justify-center gap-1.5"
                >
                  <Repeat className="w-4 h-4" />
                  同種子重玩 ({run.seed})
                </button>
                <button
                  onClick={() => {
                    setSeedInput('');
                    setRun((prev) => ({
                      ...createInitialTitleState(),
                      theme: prev.theme,
                      inningLength: prev.inningLength,
                    }));
                  }}
                  className="sd-btn flex-1 py-2.5 text-sm bg-[var(--bg-panel-alt)] text-[var(--text-main)] flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-4 h-4" />
                  回到主畫面
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showRosterModal && (
        <RosterModal
          run={run}
          canReorder={run.screen === 'draft' || run.screen === 'shop'}
          onReorderBatter={handleReorderBatter}
          onClose={() => setShowRosterModal(false)}
        />
      )}
    </div>
  );
}

export default App;
