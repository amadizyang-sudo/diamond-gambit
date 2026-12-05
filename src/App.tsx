import React, { useCallback, useEffect, useState } from 'react';
import {
  AutoSimMode,
  Batter,
  DefenseApproach,
  DifficultyId,
  DoctrineId,
  InningLength,
  LayoutMode,
  LineupSlotRole,
  OffenseApproach,
  Pitcher,
  RosterTransaction,
  RunState,
  SabermetricModel,
  TacticCardDef,
  ThemeId,
  VoucherTarget,
} from './types/game';
import { generateRandomStarterRoster } from './data/players';
import { createCardInstance, createStarterDeck } from './data/tactics';
import { SABERMETRIC_MODELS } from './data/models';
import { DOCTRINES, DOCTRINE_MAP } from './data/doctrines';
import { getEnemyForStage } from './data/enemies';
import {
  applyVoucherToBatter,
  applyVoucherToPitcher,
  checkVoucherBatterEligibility,
  checkVoucherPitcherEligibility,
} from './data/vouchers';
import {
  finishMatchAndProceed,
  generateShopItems,
  initMatch,
  playTacticCard,
  resolveAtBat,
  shuffle,
  switchPlayerPitcher,
  triggerPinchHit,
} from './engine/gameEngine';
import { createSeededRng, generateRandomSeed, normalizeSeed } from './utils/rng';
import { generateAutoLineup, LineupStyle } from './utils/autoLineup';
import { planBatterReplacement, planSlotReassignment } from './utils/positions';
import { soundEngine } from './audio/soundEngine';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { DraftView } from './components/DraftView';
import { MatchView } from './components/MatchView';
import { ShopView } from './components/ShopView';
import { RosterModal } from './components/RosterModal';
import { RunSummaryView } from './components/RunSummaryView';
import { Copy, Check } from 'lucide-react';

const SAVE_KEY = 'diamond_gambit_save_v1';

function makeTx(
  stage: number,
  category: RosterTransaction['category'],
  text: string
): RosterTransaction {
  const stageLabel =
    stage <= 1
      ? '開局準備'
      : stage <= 6
      ? `第 ${stage - 1} 戰後`
      : stage <= 9
      ? `季後賽前`
      : `無盡 #${stage - 9}`;
  return {
    id: `tx_${Date.now()}_${Math.random()}`,
    stageLabel,
    category,
    text,
  };
}

function createInitialTitleState(): RunState {
  const seed = generateRandomSeed(6);
  const rng = createSeededRng(seed, 0);
  const { lineup, bench, pitchers } = generateRandomStarterRoster(rng.next);
  return {
    screen: 'title',
    theme: 'retro',
    inningLength: 3,
    difficulty: 'pro',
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
    bench,
    pitchers,
    models: [],
    deck: createStarterDeck(),
    match: null,
    shop: null,
    matchHistory: [],
    rosterTransactions: [],
    seasonBatterStats: {},
    seasonPitcherStats: {},
  };
}

function loadSavedRun(): RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RunState;
    if (parsed && parsed.lineup && parsed.lineup.length === 9) {
      const migratedBench = parsed.bench ?? null;
      const migratedMatch = parsed.match
        ? {
            ...parsed.match,
            matchLineup:
              parsed.match.matchLineup && parsed.match.matchLineup.length === 9
                ? parsed.match.matchLineup
                : parsed.lineup,
            matchBench:
              parsed.match.matchBench !== undefined ? parsed.match.matchBench : migratedBench,
            pinchHitUsed: parsed.match.pinchHitUsed ?? false,
            emergencyCatcher: parsed.match.emergencyCatcher ?? false,
            pitcherSwitchesUsed: parsed.match.pitcherSwitchesUsed ?? 0,
            autoSimMode: parsed.match.autoSimMode ?? ('off' as AutoSimMode),
          }
        : null;
      const migratedShop = parsed.shop
        ? {
            ...parsed.shop,
            trainingVoucher: parsed.shop.trainingVoucher ?? null,
            trainingVoucherUsed: parsed.shop.trainingVoucherUsed ?? false,
          }
        : null;
      return {
        ...parsed,
        bench: migratedBench,
        difficulty: parsed.difficulty ?? 'pro',
        seed: parsed.seed || generateRandomSeed(6),
        rngStep: parsed.rngStep ?? 0,
        match: migratedMatch,
        shop: migratedShop,
        matchHistory: parsed.matchHistory ?? [],
        rosterTransactions: parsed.rosterTransactions ?? [],
        seasonBatterStats: parsed.seasonBatterStats ?? {},
        seasonPitcherStats: parsed.seasonPitcherStats ?? {},
      };
    }
  } catch {
    return null;
  }
  return null;
}

const LAYOUT_MODE_KEY = 'diamond_gambit_layout_v1';

function loadInitialLayoutMode(): LayoutMode {
  try {
    const saved = localStorage.getItem(LAYOUT_MODE_KEY);
    if (saved === 'desktop' || saved === 'mobile') return saved;
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
    return 'desktop';
  }
  return 'mobile';
}

export function App() {
  const [run, setRun] = useState<RunState>(() => createInitialTitleState());
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => loadInitialLayoutMode());
  const [seedInput, setSeedInput] = useState<string>('');
  const [savedMeta, setSavedMeta] = useState<{ exists: boolean; seed?: string }>(() => {
    const saved = loadSavedRun();
    return { exists: Boolean(saved), seed: saved?.seed };
  });
  const [showRosterModal, setShowRosterModal] = useState(false);
  const [triggeredModelIds, setTriggeredModelIds] = useState<string[]>([]);
  const [copiedCornerSeed, setCopiedCornerSeed] = useState(false);

  // Apply CSS theme & layout mode to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', run.theme);
  }, [run.theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-layout', layoutMode);
    try {
      localStorage.setItem(LAYOUT_MODE_KEY, layoutMode);
    } catch {
      // ignore storage errors
    }
  }, [layoutMode]);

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
    const { lineup, bench, pitchers } = generateRandomStarterRoster(rng.next);
    const doctrineOptions = shuffle(DOCTRINES, rng.next)
      .slice(0, 3)
      .map((d) => d.id);
    const initialDoctrineId = doctrineOptions[0];
    const initialDoctrine = DOCTRINE_MAP[initialDoctrineId];
    const foundModel = SABERMETRIC_MODELS.find((m) => m.id === initialDoctrine.starterModelId);
    const starterModel = foundModel ? [{ ...foundModel }] : [];
    const starterCard = createCardInstance(initialDoctrine.starterCardId);

    const initialTxs: RosterTransaction[] = [
      makeTx(
        1,
        'draft',
        `開局隨機抽籤完成（種子 ${chosenSeed}）：先發投手【${pitchers[0].name}】、中心四棒【${lineup[3].name}】、板凳奇兵【${bench.name}】`
      ),
    ];

    setRun((prev) => ({
      ...createInitialTitleState(),
      theme: prev.theme,
      inningLength: prev.inningLength,
      difficulty: prev.difficulty,
      soundEnabled: prev.soundEnabled,
      seed: chosenSeed,
      rngStep: rng.getStep(),
      screen: 'draft',
      lineup,
      bench,
      pitchers,
      models: starterModel,
      deck: [...createStarterDeck(), starterCard],
      gold: 6,
      redraftsLeft: 1,
      doctrineOptions,
      doctrineId: initialDoctrineId,
      doctrineStarterCardUid: starterCard.uid,
      matchHistory: [],
      rosterTransactions: initialTxs,
      seasonBatterStats: {},
      seasonPitcherStats: {},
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
      const { lineup, bench, pitchers } = generateRandomStarterRoster(rng.next);
      return {
        ...prev,
        lineup,
        bench,
        pitchers,
        rngStep: rng.getStep(),
        redraftsLeft: prev.redraftsLeft - 1,
        rosterTransactions: [
          ...prev.rosterTransactions,
          makeTx(
            1,
            'draft',
            `使用開局重骰：新先發投手【${pitchers[0].name}】、新四棒【${lineup[3].name}】、板凳【${bench.name}】`
          ),
        ],
      };
    });
  };

  const handleSwapWithBench = (lineupIdx: number) => {
    if (!run.bench || lineupIdx < 0 || lineupIdx >= run.lineup.length) return;
    const plan = planBatterReplacement(run.lineup, lineupIdx, run.bench);
    if (!plan) return;
    soundEngine.playCardFlip();
    setRun((prev) => {
      if (!prev.bench) return prev;
      const livePlan = planBatterReplacement(prev.lineup, lineupIdx, prev.bench);
      if (!livePlan) return prev;
      const outgoing = prev.lineup[lineupIdx];
      const incoming = prev.bench;
      const nextLineup = prev.lineup.map((b, idx) =>
        idx === lineupIdx
          ? { ...incoming, slotRole: livePlan.roles[idx] }
          : { ...b, slotRole: livePlan.roles[idx] }
      );
      return {
        ...prev,
        lineup: nextLineup,
        bench: { ...outgoing, slotRole: undefined },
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

  const handleSelectDoctrine = (doctrineId: DoctrineId) => {
    soundEngine.playCardFlip();
    setRun((prev) => {
      if (prev.screen !== 'draft' || prev.doctrineId === doctrineId) return prev;
      const doc = DOCTRINE_MAP[doctrineId];
      const foundModel = SABERMETRIC_MODELS.find((m) => m.id === doc.starterModelId);
      const nextStarterCard = createCardInstance(doc.starterCardId);
      const filteredDeck = prev.doctrineStarterCardUid
        ? prev.deck.filter((c) => c.uid !== prev.doctrineStarterCardUid)
        : prev.deck;
      return {
        ...prev,
        doctrineId,
        doctrineStarterCardUid: nextStarterCard.uid,
        models: foundModel ? [{ ...foundModel }] : [],
        deck: [...filteredDeck, nextStarterCard],
      };
    });
  };

  const handleAutoArrangeLineup = (style: LineupStyle) => {
    soundEngine.playMultiplierChime(2);
    setRun((prev) => ({
      ...prev,
      lineup: generateAutoLineup(prev.lineup, style, true, prev.doctrineId),
    }));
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
      rosterTransactions: [
        ...prev.rosterTransactions,
        makeTx(prev.stage, 'model', `出售數據分析模型【${m.name}】（回收 +${refund}G）`),
      ],
    }));
  };

  const handleStartMatch = () => {
    soundEngine.playBatCrack('normal');
    setRun((prev) => {
      let prepared = prev;
      if (prev.screen === 'draft' && prev.stage === 1 && prev.doctrineId) {
        const doc = DOCTRINE_MAP[prev.doctrineId];
        const bonusGold = prev.doctrineId === 'small_market_gm' ? 4 : 0;
        prepared = {
          ...prev,
          gold: prev.gold + bonusGold,
          rosterTransactions: [
            ...prev.rosterTransactions,
            makeTx(
              1,
              'draft',
              `董事會任命方針【${doc.name}】：獲得模型【${prev.models[0]?.name ?? doc.starterModelId}】＋主題戰術卡${
                bonusGold > 0 ? `＋起始資金 +${bonusGold}G` : ''
              }`
            ),
          ],
        };
      }
      const enemy = getEnemyForStage(prepared.stage, prepared.difficulty ?? 'pro');
      const rng = createSeededRng(prepared.seed, prepared.rngStep);
      const match = initMatch(prepared, enemy, rng.next);
      return {
        ...prepared,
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

  const handlePinchHit = () => {
    soundEngine.playMultiplierChime(2);
    setRun((prev) => triggerPinchHit(prev));
  };

  const handleSetAutoSimMode = (mode: AutoSimMode) => {
    setRun((prev) => {
      if (!prev.match) return prev;
      return {
        ...prev,
        match: {
          ...prev.match,
          autoSimMode: mode,
          autoPauseReason: null,
        },
      };
    });
  };

  const handleDismissAutoPause = (nextMode: AutoSimMode) => {
    setRun((prev) => {
      if (!prev.match) return prev;
      return {
        ...prev,
        match: {
          ...prev.match,
          autoSimMode: nextMode,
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
      rosterTransactions: [
        ...prev.rosterTransactions,
        makeTx(prev.stage, 'model', `導入數據分析模型【${model.name}】（-${model.price}G）`),
      ],
      shop: prev.shop
        ? { ...prev.shop, models: prev.shop.models.filter((m) => m.id !== model.id) }
        : null,
    }));
  };

  const handleChangeSlotRole = (batterIdx: number, targetRole: LineupSlotRole) => {
    setRun((prev) => {
      const plan = planSlotReassignment(prev.lineup, batterIdx, targetRole);
      if (!plan) return prev;
      const nextLineup = prev.lineup.map((b, idx) => ({
        ...b,
        slotRole: plan.roles[idx],
      }));
      return {
        ...prev,
        lineup: nextLineup,
      };
    });
    soundEngine.playCardFlip();
  };

  const handleBuyBatter = (batter: Batter, replaceTarget: number | 'bench') => {
    if (run.gold < batter.cost || !run.shop) return;
    if (replaceTarget === 'bench') {
      soundEngine.playGold();
      setRun((prev) => {
        const oldBench = prev.bench;
        const badgeBonus = oldBench?.trainingBadge ? 2 : 0;
        const refund = oldBench ? 1 + badgeBonus : 0;
        const bonusNote = badgeBonus > 0 ? '（含徽章培訓補償 +2G）' : '';
        return {
          ...prev,
          gold: prev.gold - batter.cost + refund,
          bench: { ...batter, slotRole: undefined },
          rosterTransactions: [
            ...prev.rosterTransactions,
            makeTx(
              prev.stage,
              'batter',
              oldBench
                ? `簽下板凳打者 [${batter.position}]【${batter.name}】（${batter.cost}G），替換板凳【${oldBench.name}】（退回 +${refund}G${bonusNote}）`
                : `簽下板凳打者 [${batter.position}]【${batter.name}】（${batter.cost}G）`
            ),
          ],
          shop: prev.shop
            ? { ...prev.shop, batters: prev.shop.batters.filter((b) => b.id !== batter.id) }
            : null,
        };
      });
      return;
    }

    const plan = planBatterReplacement(run.lineup, replaceTarget, batter);
    if (!plan) return;
    soundEngine.playGold();
    setRun((prev) => {
      const livePlan = planBatterReplacement(prev.lineup, replaceTarget, batter);
      if (!livePlan) return prev;
      const oldBatter = prev.lineup[replaceTarget];
      const badgeBonus = oldBatter.trainingBadge ? 2 : 0;
      const refund = 1 + badgeBonus;
      const bonusNote = badgeBonus > 0 ? '，含徽章培訓補償 +2G' : '';
      const nextLineup = prev.lineup.map((b, idx) =>
        idx === replaceTarget
          ? { ...batter, slotRole: livePlan.roles[idx] }
          : { ...b, slotRole: livePlan.roles[idx] }
      );
      const shiftNote =
        livePlan.changes.length > 0
          ? `（自動補位：${livePlan.changes
              .map((c) => `${c.batterName} ${c.fromRole}→${c.toRole}`)
              .join('、')}）`
          : '';
      return {
        ...prev,
        gold: prev.gold - batter.cost + refund,
        lineup: nextLineup,
        rosterTransactions: [
          ...prev.rosterTransactions,
          makeTx(
            prev.stage,
            'batter',
            `簽下打者 [${batter.position}]【${batter.name}】（${batter.cost}G，站位 ${livePlan.targetRole}），替換第 ${replaceTarget + 1} 棒【${oldBatter.name}】（退回 +${refund}G${bonusNote}）${shiftNote}`
          ),
        ],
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
      const oldPitcher = nextPitchers[replaceIdx];
      const badgeBonus = oldPitcher?.trainingBadge ? 2 : 0;
      const refund = 1 + badgeBonus;
      const bonusNote = badgeBonus > 0 ? '，含徽章培訓補償 +2G' : '';
      nextPitchers[replaceIdx] = { ...pitcher };
      return {
        ...prev,
        gold: prev.gold - pitcher.cost + refund,
        pitchers: nextPitchers,
        rosterTransactions: [
          ...prev.rosterTransactions,
          makeTx(
            prev.stage,
            'pitcher',
            `簽下投手 [${pitcher.role}]【${pitcher.name}】（${pitcher.cost}G），替換【${oldPitcher.name}】（退回 +${refund}G${bonusNote}）`
          ),
        ],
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

  const handleApplyTrainingVoucher = (target: VoucherTarget) => {
    const voucher = run.shop?.trainingVoucher;
    if (!voucher || run.shop?.trainingVoucherUsed || run.gold < voucher.price) return;

    soundEngine.playMultiplierChime(4);
    setRun((prev) => {
      const liveVoucher = prev.shop?.trainingVoucher;
      if (!liveVoucher || prev.shop?.trainingVoucherUsed || prev.gold < liveVoucher.price) {
        return prev;
      }

      if (target.kind === 'lineup') {
        const curr = prev.lineup[target.index];
        if (!curr || !checkVoucherBatterEligibility(liveVoucher, curr).ok) return prev;
        const { updated, txSummary } = applyVoucherToBatter(liveVoucher, curr);
        const nextLineup = prev.lineup.map((b, idx) => (idx === target.index ? updated : b));
        return {
          ...prev,
          gold: prev.gold - liveVoucher.price,
          lineup: nextLineup,
          rosterTransactions: [
            ...prev.rosterTransactions,
            makeTx(prev.stage, 'batter', txSummary),
          ],
          shop: { ...prev.shop!, trainingVoucherUsed: true },
        };
      }

      if (target.kind === 'bench') {
        const curr = prev.bench;
        if (!curr || !checkVoucherBatterEligibility(liveVoucher, curr).ok) return prev;
        const { updated, txSummary } = applyVoucherToBatter(liveVoucher, curr);
        return {
          ...prev,
          gold: prev.gold - liveVoucher.price,
          bench: updated,
          rosterTransactions: [
            ...prev.rosterTransactions,
            makeTx(prev.stage, 'batter', `${txSummary}（板凳席）`),
          ],
          shop: { ...prev.shop!, trainingVoucherUsed: true },
        };
      }

      const currPitcher = prev.pitchers[target.index];
      if (!currPitcher || !checkVoucherPitcherEligibility(liveVoucher, currPitcher).ok) {
        return prev;
      }
      const { updated, txSummary } = applyVoucherToPitcher(liveVoucher, currPitcher);
      const nextPitchers = prev.pitchers.map((p, idx) => (idx === target.index ? updated : p));
      return {
        ...prev,
        gold: prev.gold - liveVoucher.price,
        pitchers: nextPitchers,
        rosterTransactions: [
          ...prev.rosterTransactions,
          makeTx(prev.stage, 'pitcher', txSummary),
        ],
        shop: { ...prev.shop!, trainingVoucherUsed: true },
      };
    });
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
      nextShop.trainingVoucherUsed = prev.shop.trainingVoucherUsed;
      if (prev.shop.trainingVoucherUsed) {
        nextShop.trainingVoucher = prev.shop.trainingVoucher;
      }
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

  const handleCopyCornerSeed = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(run.seed).catch(() => {});
    }
    setCopiedCornerSeed(true);
    window.setTimeout(() => setCopiedCornerSeed(false), 1400);
  };

  if (run.screen === 'title') {
    return (
      <TitleScreen
        theme={run.theme}
        layoutMode={layoutMode}
        inningLength={run.inningLength}
        difficulty={run.difficulty}
        seedInput={seedInput}
        hasSavedRun={savedMeta.exists}
        savedSeed={savedMeta.seed}
        onChangeTheme={(theme: ThemeId) => setRun((p) => ({ ...p, theme }))}
        onChangeLayoutMode={setLayoutMode}
        onChangeInningLength={(inningLength: InningLength) => setRun((p) => ({ ...p, inningLength }))}
        onChangeDifficulty={(difficulty: DifficultyId) => setRun((p) => ({ ...p, difficulty }))}
        onChangeSeedInput={setSeedInput}
        onStartNewRun={handleStartNewRun}
        onContinueRun={handleContinueRun}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex flex-col p-2.5 pb-12 gap-2.5 mx-auto dg-scanlines relative ${
        layoutMode === 'desktop' ? 'max-w-[1860px] w-full px-4 sm:px-6' : 'max-w-[1440px]'
      }`}
    >
      <TopBar
        run={run}
        triggeredModelIds={triggeredModelIds}
        canSellModels={run.screen === 'shop'}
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
          onSelectDoctrine={handleSelectDoctrine}
          onRedraft={handleRedraft}
          onReorderBatter={handleReorderBatter}
          onChangeSlotRole={handleChangeSlotRole}
          onSwapWithBench={handleSwapWithBench}
          onAutoArrangeLineup={handleAutoArrangeLineup}
          onStartMatch={handleStartMatch}
        />
      )}

      {run.screen === 'match' && run.match && (
        <MatchView
          run={run}
          onPlayCard={handlePlayCard}
          onResolveAtBat={handleResolveAtBat}
          onSwitchPitcher={handleSwitchPitcher}
          onPinchHit={handlePinchHit}
          onSetAutoSimMode={handleSetAutoSimMode}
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
          onApplyTrainingVoucher={handleApplyTrainingVoucher}
          onReorderBatter={handleReorderBatter}
          onChangeSlotRole={handleChangeSlotRole}
          onSwapWithBench={handleSwapWithBench}
          onAutoArrangeLineup={handleAutoArrangeLineup}
          onRerollShop={handleRerollShop}
          onNextMatch={handleStartMatch}
        />
      )}

      {(run.screen === 'victory' || run.screen === 'gameover') && (
        <RunSummaryView
          run={run}
          onEnterEndless={handleEnterEndless}
          onReplaySameSeed={handleReplaySameSeed}
          onReturnToTitle={() => {
            setSeedInput('');
            setRun((prev) => ({
              ...createInitialTitleState(),
              theme: prev.theme,
              inningLength: prev.inningLength,
              difficulty: prev.difficulty,
            }));
          }}
        />
      )}

      {/* 右下角常駐遊戲種子碼膠囊（可一鍵複製） */}
      <button
        onClick={handleCopyCornerSeed}
        className="fixed bottom-2.5 right-3 z-30 px-2.5 py-1 rounded-full bg-slate-950/85 hover:bg-slate-900 border border-amber-400/45 text-[11px] font-mono text-slate-200 shadow-lg backdrop-blur-sm flex items-center gap-1.5 cursor-pointer transition-all"
        title="點擊複製本輪遊戲種子碼"
      >
        <span className="text-[var(--text-muted)]">SEED</span>
        <span className="font-black text-amber-300 tracking-wider">{run.seed}</span>
        {copiedCornerSeed ? (
          <Check className="w-3.5 h-3.5 text-emerald-400" />
        ) : (
          <Copy className="w-3 h-3 opacity-75" />
        )}
      </button>

      {showRosterModal && (
        <RosterModal
          run={run}
          canReorder={run.screen === 'draft' || run.screen === 'shop'}
          onReorderBatter={handleReorderBatter}
          onChangeSlotRole={handleChangeSlotRole}
          onSwapWithBench={handleSwapWithBench}
          onAutoArrangeLineup={handleAutoArrangeLineup}
          onClose={() => setShowRosterModal(false)}
        />
      )}
    </div>
  );
}

export default App;
