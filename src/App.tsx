import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Award,
  Check,
  Flame,
  Globe,
  Heart,
  Lock,
  LogIn,
  Magnet,
  Medal,
  Palette,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Share2,
  Shield,
  SkipForward,
  Sparkles,
  Target,
  Trash2,
  Trophy,
  Users,
  Vibrate,
  VibrateOff,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { GlobalLeaderboardModal } from './components/GlobalLeaderboardModal';
import {
  CrownItemIcon,
  GemItemIcon,
  HazardItemIcon,
  StarItemIcon,
  WasifPowerIcon,
  WasifSuperPowerIcon,
} from './components/ItemIcons';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  ShareCardModal,
  ShareCardPayload,
} from './components/ShareCardModal';
import { SplashScreen } from './components/SplashScreen';
import { auth, signInWithGoogle, signOutAccount } from './firebase';
import {
  ensureUserProfiles,
  GlobalLeaderboardEntry,
  submitGlobalRun,
} from './game/globalLeaderboard';
import {
  loadHapticsEnabled,
  saveHapticsEnabled,
  triggerHaptic,
} from './game/haptics';
import {
  DailyStateSummary,
  loadDailyState,
  recordRunDailyProgress,
} from './game/missions';
import {
  isPaddleSkinUnlocked,
  loadSelectedPaddleSkin,
  PADDLE_SKINS,
  PaddleSkinId,
  saveSelectedPaddleSkin,
} from './game/paddleSkins';
import {
  isSkyThemeUnlocked,
  loadHighestStage,
  loadSelectedSkyTheme,
  saveHighestStage,
  saveSelectedSkyTheme,
  SKY_THEMES,
  SkyThemeId,
} from './game/themes';
import {
  BONUS_RAIN_DURATION,
  createWorld,
  getHudSnapshot,
  resizeWorld,
  stepWorld,
  WASIF_POWER_DURATION,
  WASIF_SUPER_POWER_DURATION,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './game/engine';
import {
  DEFAULT_PLAYERS,
  isLockedPlayer,
  loadActivePlayerIndex,
  loadPlayers,
  LOCKED_PLAYERS,
  normalizePlayerName,
  saveActivePlayerIndex,
  savePlayers,
} from './game/players';
import {
  addScoreRecord,
  clearAllRecords,
  formatPlayedAt,
  getPlayerBestScores,
  getTopThreeRankMap,
  getTopThreeRecords,
  loadRecords,
  ScoreRecord,
} from './game/records';
import { renderWorld } from './game/renderer';
import { soundEngine } from './game/sound';
import {
  Difficulty,
  GameState,
  GameWorld,
  HudSnapshot,
  InputState,
} from './game/types';

const BEST_SCORE_STORAGE_KEY = 'sky_drop_best_score_v1';

function loadBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}


const GAME_OVER_CHEERS: ReadonlyArray<{
  display: string;
  speech: string;
}> = [
  { display: 'شاباش', speech: 'Shabash' },
  { display: 'بہت اچھے', speech: 'Bohot achay' },
  { display: 'بہترین کھیل', speech: 'Behtareen' },
  { display: 'زبردست', speech: 'Zabardast' },
  { display: 'Fantastic effort', speech: 'Fantastic effort' },
  { display: 'Superstar run', speech: 'Superstar run' },
  { display: 'Well played', speech: 'Well played' },
  { display: 'Champion effort', speech: 'Champion effort' },
];

const DIFFICULTIES: Array<{
  id: Difficulty;
  label: string;
  detail: string;
}> = [
  { id: 'RELAXED', label: 'Easy', detail: 'Wide paddle, gentle pace' },
  { id: 'STANDARD', label: 'Medium', detail: 'Balanced arcade speed' },
  { id: 'SWIFT', label: 'Hard', detail: 'Faster drops, tighter timing' },
];

export default function App() {
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('STANDARD');
  const [muted, setMuted] = useState<boolean>(false);
  const [showRecords, setShowRecords] = useState<boolean>(false);
  const [showGlobalLeaderboard, setShowGlobalLeaderboard] =
    useState<boolean>(false);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [globalProfile, setGlobalProfile] =
    useState<GlobalLeaderboardEntry | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [globalSyncNotice, setGlobalSyncNotice] = useState<string | null>(null);
  const [dailyState, setDailyState] = useState<DailyStateSummary>(() =>
    loadDailyState()
  );
  const [newlyCompletedMissions, setNewlyCompletedMissions] = useState<
    string[]
  >([]);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(
    null
  );
  const [skyTheme, setSkyTheme] = useState<SkyThemeId>(() =>
    loadSelectedSkyTheme()
  );
  const [paddleSkin, setPaddleSkin] = useState<PaddleSkinId>(() =>
    loadSelectedPaddleSkin()
  );
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() =>
    loadHapticsEnabled()
  );
  const [highestStage, setHighestStage] = useState<number>(() =>
    loadHighestStage()
  );
  const [players, setPlayers] = useState<string[]>(() => loadPlayers());
  const [playerIndex, setPlayerIndex] = useState<number>(() => {
    const initialList = loadPlayers();
    return loadActivePlayerIndex(initialList.length);
  });
  const [newPlayerName, setNewPlayerName] = useState<string>('');
  const [isEditingPlayers, setIsEditingPlayers] = useState<boolean>(false);
  const [lastFinishedPlayer, setLastFinishedPlayer] = useState<string>('Wasif');
  const [lastFinishedRank, setLastFinishedRank] = useState<1 | 2 | 3 | null>(
    null
  );
  const [cheerMessage, setCheerMessage] = useState<string>('Fantastic effort!');
  const [records, setRecords] = useState<ScoreRecord[]>(() => loadRecords());
  const [playerScores, setPlayerScores] = useState<Record<string, number>>(() =>
    getPlayerBestScores(loadRecords())
  );
  const [hud, setHud] = useState<HudSnapshot>(() => {
    const initialList = loadPlayers();
    const initialIdx = loadActivePlayerIndex(initialList.length);
    const initialPlayer = initialList[initialIdx] ?? DEFAULT_PLAYERS[0];
    const initialWorld = createWorld(
      'STANDARD',
      loadBestScore(),
      initialPlayer,
      WORLD_HEIGHT,
      loadSelectedSkyTheme(),
      loadSelectedPaddleSkin()
    );
    return getHudSnapshot(initialWorld);
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaContainerRef = useRef<HTMLDivElement | null>(null);
  const logicalHeightRef = useRef<number>(WORLD_HEIGHT);
  const worldRef = useRef<GameWorld>(
    createWorld(
      'STANDARD',
      loadBestScore(),
      loadPlayers()[loadActivePlayerIndex(loadPlayers().length)] ??
        DEFAULT_PLAYERS[0],
      WORLD_HEIGHT,
      loadSelectedSkyTheme(),
      loadSelectedPaddleSkin()
    )
  );
  const gameStateRef = useRef<GameState>('TITLE_MENU');
  const showRecordsRef = useRef<boolean>(false);
  const showGlobalRef = useRef<boolean>(false);
  const hapticsEnabledRef = useRef<boolean>(hapticsEnabled);
  const firebaseUserRef = useRef<User | null>(null);
  const playersRef = useRef<string[]>(players);
  const playerIndexRef = useRef<number>(playerIndex);
  const inputRef = useRef<InputState>({
    left: false,
    right: false,
    pointerX: null,
  });

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    showRecordsRef.current = showRecords;
  }, [showRecords]);

  useEffect(() => {
    showGlobalRef.current = showGlobalLeaderboard;
  }, [showGlobalLeaderboard]);

  useEffect(() => {
    hapticsEnabledRef.current = hapticsEnabled;
  }, [hapticsEnabled]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    playerIndexRef.current = playerIndex;
    saveActivePlayerIndex(playerIndex);
  }, [playerIndex]);

  // Firebase Auth readiness gate & lightweight profile sync
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      firebaseUserRef.current = user;
      setFirebaseUser(user);
      setAuthReady(true);
      if (user && user.emailVerified) {
        void ensureUserProfiles(user)
          .then((profile) => {
            setGlobalProfile(profile);
          })
          .catch(() => {
            // Keep game playable offline even if profile sync fails
          });
      } else {
        setGlobalProfile(null);
      }
    });
    return unsubscribe;
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    setAuthBusy(true);
    try {
      const signedInUser = await signInWithGoogle();
      if (signedInUser.emailVerified) {
        const profile = await ensureUserProfiles(signedInUser);
        setGlobalProfile(profile);
      }
    } catch {
      // Popup closed or blocked; ignore cleanly without crashing gameplay
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleGoogleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      await signOutAccount();
      setGlobalProfile(null);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const syncHudFromWorld = useCallback((world: GameWorld) => {
    setHud(getHudSnapshot(world));
  }, []);

  const currentPlayer = players[playerIndex] ?? players[0] ?? 'Player';
  const topThreeRecords = getTopThreeRecords(records);
  const topThreeRankMap = getTopThreeRankMap(records);

  const startNewGame = useCallback(
    (
      selectedDifficulty: Difficulty = difficulty,
      overridePlayerIndex?: number
    ) => {
      const currentList = playersRef.current;
      if (currentList.length === 0) return;

      soundEngine.unlock();
      const rawIdx =
        overridePlayerIndex !== undefined
          ? overridePlayerIndex
          : playerIndexRef.current;
      const activeIdx = Math.min(Math.max(0, rawIdx), currentList.length - 1);
      const activePlayer = currentList[activeIdx];
      const best = Math.max(loadBestScore(), worldRef.current.bestScore);
      const freshWorld = createWorld(
        selectedDifficulty,
        best,
        activePlayer,
        logicalHeightRef.current,
        skyTheme,
        paddleSkin
      );
      worldRef.current = freshWorld;
      inputRef.current = { left: false, right: false, pointerX: null };
      soundEngine.clearSpeech();
      setIsEditingPlayers(false);
      setShowRecords(false);
      setShowGlobalLeaderboard(false);
      setSharePayload(null);
      setNewlyCompletedMissions([]);
      setGlobalSyncNotice(null);
      syncHudFromWorld(freshWorld);
      setGameState('PLAYING');
    },
    [difficulty, paddleSkin, skyTheme, syncHudFromWorld]
  );

  const selectSkyTheme = useCallback((nextTheme: SkyThemeId) => {
    setSkyTheme(nextTheme);
    saveSelectedSkyTheme(nextTheme);
    worldRef.current.skyTheme = nextTheme;
  }, []);

  const selectPaddleSkin = useCallback((nextSkin: PaddleSkinId) => {
    setPaddleSkin(nextSkin);
    saveSelectedPaddleSkin(nextSkin);
    worldRef.current.paddleSkin = nextSkin;
  }, []);

  const selectPlayer = useCallback((index: number) => {
    soundEngine.unlock();
    playerIndexRef.current = index;
    setPlayerIndex(index);
  }, []);

  const skipToNextPlayer = useCallback(() => {
    const currentList = playersRef.current;
    if (currentList.length <= 1) return;
    soundEngine.unlock();
    const prevIdx = playerIndexRef.current;
    const nextIdx = (prevIdx + 1) % currentList.length;
    const nextPlayer = currentList[nextIdx];
    playerIndexRef.current = nextIdx;
    setPlayerIndex(nextIdx);
    soundEngine.clearSpeech();
    soundEngine.speakPhrase(`Next turn, ${nextPlayer}!`, { priority: 'high' });
  }, []);

  const handleAddPlayer = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      const cleaned = normalizePlayerName(newPlayerName);
      if (!cleaned) return;

      soundEngine.unlock();
      const currentList = playersRef.current;
      const existingIdx = currentList.findIndex(
        (p) => p.toLowerCase() === cleaned.toLowerCase()
      );

      if (existingIdx !== -1) {
        const existingName = currentList[existingIdx];
        playerIndexRef.current = existingIdx;
        setPlayerIndex(existingIdx);
        setNewPlayerName('');
        soundEngine.clearSpeech();
        soundEngine.speakPhrase(`Welcome, ${existingName}!`, {
          priority: 'high',
        });
        return;
      }

      const updated = [...currentList, cleaned];
      const nextIdx = updated.length - 1;
      playersRef.current = updated;
      playerIndexRef.current = nextIdx;
      savePlayers(updated);
      setPlayers(updated);
      setPlayerIndex(nextIdx);
      setNewPlayerName('');

      soundEngine.clearSpeech();
      soundEngine.speakPhrase(`Welcome, ${cleaned}!`, { priority: 'high' });
    },
    [newPlayerName]
  );

  const handleRemovePlayer = useCallback((indexToRemove: number) => {
    const currentList = playersRef.current;
    const targetName = currentList[indexToRemove];
    if (!targetName || isLockedPlayer(targetName)) return;

    const updated = currentList.filter((_, idx) => idx !== indexToRemove);
    playersRef.current = updated;
    savePlayers(updated);
    setPlayers(updated);

    const prevIdx = playerIndexRef.current;
    let nextIdx = prevIdx;
    if (updated.length === 0) {
      nextIdx = 0;
    } else if (indexToRemove < prevIdx) {
      nextIdx = prevIdx - 1;
    } else if (prevIdx >= updated.length) {
      nextIdx = updated.length - 1;
    }
    playerIndexRef.current = nextIdx;
    setPlayerIndex(nextIdx);
  }, []);

  const handleClearPlayers = useCallback(() => {
    const lockedOnly = [...LOCKED_PLAYERS];
    playersRef.current = lockedOnly;
    playerIndexRef.current = 0;
    savePlayers(lockedOnly);
    setPlayers(lockedOnly);
    setPlayerIndex(0);
  }, []);

  const handleResetDefaultPlayers = useCallback(() => {
    const restored = [...DEFAULT_PLAYERS];
    playersRef.current = restored;
    playerIndexRef.current = 0;
    savePlayers(restored);
    setPlayers(restored);
    setPlayerIndex(0);
    setIsEditingPlayers(false);
  }, []);

  const togglePause = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const toggleHaptics = useCallback(() => {
    setHapticsEnabled((prev) => {
      const next = !prev;
      saveHapticsEnabled(next);
      if (next) {
        triggerHaptic(true, 18);
      }
      return next;
    });
  }, []);

  // Battery-efficient canvas loop: runs continuously ONLY while actively PLAYING & visible
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;
    let disposed = false;

    const shouldKeepRunning = () =>
      gameStateRef.current === 'PLAYING' &&
      !document.hidden &&
      !showRecordsRef.current &&
      !showGlobalRef.current;

    const renderSingleFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const world = worldRef.current;
      const currentState = gameStateRef.current;

      if (currentState === 'PLAYING') {
        const events = stepWorld(world, inputRef.current, dt);

        if (events.caughtKind === 'star') {
          soundEngine.playCatch(events.comboCount, false);
        } else if (events.caughtKind === 'gem') {
          soundEngine.playCatch(events.comboCount, true);
        } else if (events.caughtKind === 'crown') {
          soundEngine.playCrown();
          triggerHaptic(hapticsEnabledRef.current, 18);
        } else if (events.caughtKind === 'hazard' && !events.blockedHazard) {
          soundEngine.playHazard();
          triggerHaptic(hapticsEnabledRef.current, [45, 30, 60]);
        }

        if (events.blockedHazard) {
          soundEngine.playShieldBlock();
          triggerHaptic(hapticsEnabledRef.current, 16);
        }

        if (events.activatedPower) {
          soundEngine.playPowerUp(
            events.activatedPower === 'wasif_super_power'
          );
          triggerHaptic(hapticsEnabledRef.current, [24, 35, 36]);
        }

        if (events.leveledUp) {
          soundEngine.playLevelUp();
          setHighestStage(saveHighestStage(world.level));
          triggerHaptic(
            hapticsEnabledRef.current,
            events.startedBonusRain ? [26, 35, 30, 35, 45] : [22, 32, 48]
          );
        }

        if (events.gameOver) {
          saveBestScore(world.bestScore);
          setHighestStage(saveHighestStage(world.level));
          soundEngine.playGameOver();

          const finishedPlayer = world.playerName;
          const activeList = playersRef.current;
          const nextIdx =
            activeList.length > 0
              ? (playerIndexRef.current + 1) % activeList.length
              : 0;
          const nextPlayer =
            activeList.length > 0 ? activeList[nextIdx] : finishedPlayer;
          const cheer =
            GAME_OVER_CHEERS[
              Math.floor(Math.random() * GAME_OVER_CHEERS.length)
            ];

          setLastFinishedPlayer(finishedPlayer);
          setCheerMessage(`${cheer.display} ${finishedPlayer}!`);

          const goodDrops =
            world.stats.starsCaught +
            world.stats.gemsCaught +
            world.stats.crownsCaught;
          setRecords((prev) => {
            const { updated, created } = addScoreRecord(prev, {
              playerName: finishedPlayer,
              score: world.score,
              stage: world.level,
              goodDrops,
              bestCombo: world.stats.bestCombo,
              difficulty: world.difficulty,
            });
            const rankMap = getTopThreeRankMap(updated);
            setLastFinishedRank(rankMap[created.id] ?? null);
            setPlayerScores(getPlayerBestScores(updated));
            return updated;
          });

          const signedInUser = firebaseUserRef.current;
          if (signedInUser && signedInUser.emailVerified) {
            setGlobalSyncNotice('Syncing score to Global Top 1000...');
            void submitGlobalRun(signedInUser, world.score, world.level)
              .then((updatedProfile) => {
                setGlobalProfile(updatedProfile);
                setGlobalSyncNotice(
                  `Saved to Global Top 1000 (Best ${updatedProfile.bestScore} · Lv ${updatedProfile.bestLevel})`
                );
              })
              .catch(() => {
                setGlobalSyncNotice(
                  'Saved locally (Global sync paused offline or quota limit)'
                );
              });
          } else {
            setGlobalSyncNotice(null);
          }

          const dailyResult = recordRunDailyProgress(
            world.stats,
            world.score,
            world.level
          );
          setDailyState(dailyResult.summary);
          setNewlyCompletedMissions(
            dailyResult.newlyCompleted.map((m) => m.title)
          );

          playerIndexRef.current = nextIdx;
          setPlayerIndex(nextIdx);

          syncHudFromWorld(world);
          setGameState('GAME_OVER');

          const nextTurnSpeech =
            activeList.length > 1 ? ` Next turn, ${nextPlayer}!` : '';
          soundEngine.speakPhrase(
            `${cheer.speech} ${finishedPlayer}!${nextTurnSpeech}`,
            { priority: 'high', delayMs: 420 }
          );
        } else {
          if (events.powerVoiceLine) {
            soundEngine.speakPhrase(events.powerVoiceLine, {
              priority: 'high',
              interruptNormal: true,
            });
          }
          if (events.voiceLine) {
            soundEngine.speakPhrase(
              events.voiceLine,
              events.leveledUp
                ? { priority: 'high', delayMs: 480 }
                : { priority: 'normal' }
            );
          }
          hudAccumulator += dt;
          if (
            events.caughtKind !== null ||
            events.leveledUp ||
            hudAccumulator >= 0.1
          ) {
            hudAccumulator = 0;
            if (world.score >= world.bestScore && world.score > 0) {
              saveBestScore(world.bestScore);
            }
            syncHudFromWorld(world);
          }
        }
      }

      const container = arenaContainerRef.current;
      const canvas = canvasRef.current;
      if (container && canvas) {
        const rect = container.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const dynamicHeight = Math.max(
            480,
            Math.round(WORLD_WIDTH * (rect.height / rect.width))
          );
          if (dynamicHeight !== logicalHeightRef.current) {
            logicalHeightRef.current = dynamicHeight;
            resizeWorld(world, dynamicHeight);
          }
        }
        // Cap DPR at 1.5 to cut GPU fill battery usage ~44% on dense screens
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const targetW = Math.round(WORLD_WIDTH * dpr);
        const targetH = Math.round(world.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);
          renderWorld(ctx, world);
          ctx.restore();
        }
      }
    };

    const tick = (now: number) => {
      if (disposed) return;
      rafId = 0;
      renderSingleFrame(now);
      if (shouldKeepRunning()) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const startOrPaintOnce = () => {
      if (disposed) return;
      lastTime = performance.now();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!document.hidden) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        if (gameStateRef.current === 'PLAYING') {
          setGameState('PAUSED');
        }
      } else {
        startOrPaintOnce();
      }
    };

    const onResize = () => {
      if (!shouldKeepRunning()) {
        startOrPaintOnce();
      }
    };

    startOrPaintOnce();
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
    };
  }, [
    syncHudFromWorld,
    gameState,
    showRecords,
    showGlobalLeaderboard,
    skyTheme,
    paddleSkin,
  ]);

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        inputRef.current.left = true;
        inputRef.current.pointerX = null;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        inputRef.current.right = true;
        inputRef.current.pointerX = null;
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (sharePayload) {
          e.preventDefault();
          setSharePayload(null);
          return;
        }
        if (showGlobalLeaderboard) {
          e.preventDefault();
          setShowGlobalLeaderboard(false);
          return;
        }
        if (showRecords) {
          e.preventDefault();
          setShowRecords(false);
          return;
        }
        if (
          gameStateRef.current === 'PLAYING' ||
          gameStateRef.current === 'PAUSED'
        ) {
          e.preventDefault();
          togglePause();
        }
      } else if (e.key === ' ' && gameStateRef.current === 'PLAYING') {
        e.preventDefault();
        togglePause();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        inputRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        inputRef.current.right = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [showRecords, showGlobalLeaderboard, sharePayload, togglePause]);

  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const normalizedX = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
    inputRef.current.pointerX = normalizedX;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    soundEngine.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointerX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (e.pointerType === 'mouse' || e.buttons > 0) {
      updatePointerX(e.clientX);
    }
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'mouse') {
      inputRef.current.pointerX = null;
    }
  };

  const activeDisplayPlayer =
    gameState === 'PLAYING' || gameState === 'PAUSED'
      ? hud.playerName
      : currentPlayer;

  return (
    <div className="h-[100dvh] w-full overflow-hidden bg-[#091024] text-slate-100 flex flex-col items-center px-0 sm:px-5 pt-2 sm:pt-3 pb-[max(18px,env(safe-area-inset-bottom))] sm:pb-4 select-none">
      {/* Top Bar / Clean Responsive HUD */}
      <header className="w-full max-w-[1060px] shrink-0 flex flex-col gap-1.5 px-3 sm:px-0 pb-2 sm:pb-2.5 border-b border-slate-800/80">
        <div className="w-full flex items-center justify-between gap-2 sm:gap-4">
          <div className="font-display text-base sm:text-xl font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0">
            Wasif Game
          </div>

          <div
            aria-live="polite"
            className="hidden sm:flex items-center gap-3 md:gap-4 text-sm text-slate-300 font-mono-tabular min-w-0"
          >
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-slate-400 font-sans">Player:</span>
              <span className="text-amber-300 font-sans font-semibold">
                {activeDisplayPlayer}
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>

            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-slate-400 font-sans">Score</span>
              <span className="text-slate-50 font-bold text-base">
                {hud.score}
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>

            <div className="hidden md:flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-slate-400 font-sans">Best</span>
              <span className="text-amber-400 font-bold text-base">
                {hud.bestScore}
              </span>
            </div>

            <span className="hidden md:inline text-slate-600" aria-hidden="true">
              ·
            </span>

            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-slate-400 font-sans">Stg</span>
              <span className="text-slate-100 font-bold">{hud.level}</span>
              <span className="text-xs text-slate-400">
                ({hud.stageCatches}/{hud.stageTarget})
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>

            <div
              className="flex items-center gap-1 whitespace-nowrap"
              aria-label={`Lives: ${hud.lives} of ${hud.maxLives}`}
            >
              {Array.from({ length: hud.maxLives }).map((_, idx) => {
                const active = idx < hud.lives;
                return (
                  <Heart
                    key={idx}
                    className={`w-4 h-4 transition-colors duration-150 ${
                      active
                        ? 'text-red-500 fill-red-500'
                        : 'text-slate-700 fill-slate-800'
                    }`}
                    aria-hidden="true"
                  />
                );
              })}
              <span className="text-xs text-slate-200 ml-0.5">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => {
                if (gameState === 'PLAYING') {
                  setGameState('PAUSED');
                }
                setShowGlobalLeaderboard(true);
              }}
              aria-label="Global Top 1000 Leaderboard"
              className={`h-8 sm:h-10 px-2 sm:px-3 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                showGlobalLeaderboard
                  ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                  : 'bg-[#17213E] border-slate-700/70 text-slate-200 hover:bg-slate-700/70 hover:text-white'
              }`}
            >
              {firebaseUser?.photoURL ? (
                <img
                  src={firebaseUser.photoURL}
                  alt={firebaseUser.displayName ?? 'Profile'}
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover border border-amber-400/60"
                />
              ) : (
                <Globe className="w-4 h-4 text-sky-300" />
              )}
              <span className="hidden sm:inline">Global</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (gameState === 'PLAYING') {
                  setGameState('PAUSED');
                }
                setShowRecords((prev) => !prev);
              }}
              aria-label="Score Records and Top 3"
              className={`h-8 sm:h-10 px-2.5 sm:px-3 flex items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                showRecords
                  ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                  : 'bg-[#17213E] border-slate-700/70 text-slate-200 hover:bg-slate-700/70 hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span className="hidden sm:inline">Records</span>
            </button>

            <button
              type="button"
              onClick={toggleHaptics}
              aria-label={
                hapticsEnabled
                  ? 'Disable haptic vibration'
                  : 'Enable haptic vibration'
              }
              title={hapticsEnabled ? 'Vibration On' : 'Vibration Off'}
              className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                hapticsEnabled
                  ? 'bg-[#17213E] border-slate-700/70 text-emerald-300 hover:bg-slate-700/70 hover:text-white'
                  : 'bg-[#17213E] border-slate-700/70 text-slate-500 hover:bg-slate-700/70 hover:text-slate-200'
              }`}
            >
              {hapticsEnabled ? (
                <Vibrate className="w-4 h-4" />
              ) : (
                <VibrateOff className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#17213E] border border-slate-700/70 text-slate-200 hover:bg-slate-700/70 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {muted ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>

            {(gameState === 'PLAYING' || gameState === 'PAUSED') && (
              <button
                type="button"
                onClick={togglePause}
                aria-label={gameState === 'PAUSED' ? 'Resume game' : 'Pause game'}
                className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-lg bg-[#17213E] border border-slate-700/70 text-slate-200 hover:bg-slate-700/70 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                {gameState === 'PAUSED' ? (
                  <Play className="w-4 h-4" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Compact Top HUD Row */}
        <div
          aria-live="polite"
          className="flex sm:hidden items-center justify-between gap-2 text-xs text-slate-300 font-mono-tabular"
        >
          <div className="flex items-baseline gap-1 min-w-0">
            <span className="text-slate-400 font-sans shrink-0">Player:</span>
            <span className="text-amber-300 font-sans font-semibold truncate">
              {activeDisplayPlayer}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="text-slate-400 font-sans">Score</span>
              <span className="text-slate-50 font-bold text-sm">
                {hud.score}
              </span>
            </div>

            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>

            <div
              className="flex items-center gap-1 whitespace-nowrap"
              aria-label={`Lives: ${hud.lives} of ${hud.maxLives}`}
            >
              <Heart
                className="w-3.5 h-3.5 text-red-500 fill-red-500"
                aria-hidden="true"
              />
              <span className="text-slate-200 font-bold">
                {hud.lives}/{hud.maxLives}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Playfield + Desktop Companion Sidebar */}
      <main className="w-full max-w-[1060px] flex-1 min-h-0 flex flex-col pt-0 sm:pt-3">
        <div className="w-full flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[minmax(0,680px)_340px] lg:items-stretch lg:justify-center lg:gap-6">
          {/* Primary Arena Canvas — fills 100% of available height on mobile & desktop */}
          <div className="w-full flex-1 min-h-0 flex flex-col">
            <div
              ref={arenaContainerRef}
              className="relative w-full h-full flex-1 min-h-0 rounded-none sm:rounded-2xl overflow-hidden border-0 sm:border sm:border-slate-700/80 bg-[#091024] shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                className="w-full h-full block touch-none cursor-crosshair"
                aria-label="Wasif Game arena"
              />

              {/* Top Active Power Name & Live Countdown Timer */}
              {(gameState === 'PLAYING' || gameState === 'PAUSED') &&
                (hud.wasifPowerTimer > 0 ||
                  hud.wasifSuperPowerTimer > 0 ||
                  hud.bonusRainTimer > 0) && (
                  <div
                    aria-live="polite"
                    className="pointer-events-none absolute top-10 inset-x-3 flex flex-wrap items-center justify-center gap-2"
                  >
                    {hud.bonusRainTimer > 0 && (
                      <div className="bg-[#091024]/90 border border-amber-400/70 rounded-lg px-2.5 py-1 shadow-lg min-w-[158px]">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1 text-amber-300 whitespace-nowrap">
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Bonus Star Rain</span>
                          </span>
                          <span className="font-mono-tabular text-emerald-300">
                            {hud.bonusRainTimer.toFixed(1)}s
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-[width] duration-100"
                            style={{
                              width: `${Math.min(
                                100,
                                (hud.bonusRainTimer / BONUS_RAIN_DURATION) * 100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {hud.wasifPowerTimer > 0 && (
                      <div className="bg-[#091024]/88 border border-sky-400/60 rounded-lg px-2.5 py-1 shadow-lg min-w-[148px]">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1 text-sky-300 whitespace-nowrap">
                            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Wasif Power</span>
                          </span>
                          <span className="font-mono-tabular text-amber-300">
                            {hud.wasifPowerTimer.toFixed(1)}s
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-sky-400 transition-[width] duration-100"
                            style={{
                              width: `${Math.min(
                                100,
                                (hud.wasifPowerTimer / WASIF_POWER_DURATION) *
                                  100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}

                    {hud.wasifSuperPowerTimer > 0 && (
                      <div className="bg-[#091024]/88 border border-fuchsia-400/60 rounded-lg px-2.5 py-1 shadow-lg min-w-[168px]">
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1 text-fuchsia-300 whitespace-nowrap">
                            <Magnet className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Wasif Super Power</span>
                          </span>
                          <span className="font-mono-tabular text-amber-300">
                            {hud.wasifSuperPowerTimer.toFixed(1)}s
                          </span>
                        </div>
                        <div className="mt-1 h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-fuchsia-400 to-amber-400 transition-[width] duration-100"
                            style={{
                              width: `${Math.min(
                                100,
                                (hud.wasifSuperPowerTimer /
                                  WASIF_SUPER_POWER_DURATION) *
                                  100
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

              {/* Subtle Top-Left Active Combo Readout */}
              {gameState === 'PLAYING' && hud.combo >= 2 && (
                <div
                  className={`pointer-events-none absolute left-4 flex items-baseline gap-2 text-xs font-mono-tabular text-amber-300 ${
                    hud.wasifPowerTimer > 0 ||
                    hud.wasifSuperPowerTimer > 0 ||
                    hud.bonusRainTimer > 0
                      ? 'top-[76px]'
                      : 'top-10'
                  }`}
                >
                  <span>Combo {hud.combo}</span>
                  {hud.multiplier > 1 && (
                    <>
                      <span className="text-slate-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-bold text-emerald-400">
                        {hud.multiplier}x Multiplier
                      </span>
                    </>
                  )}
                </div>
              )}


              {/* TITLE_MENU Overlay */}
              {gameState === 'TITLE_MENU' && !showRecords && (
                <div className="absolute inset-0 bg-[#091024]/88 backdrop-blur-sm overflow-y-auto flex flex-col items-center p-3.5 sm:p-6 text-center">
                  <div className="my-auto w-full flex flex-col items-center py-1">
                    <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-slate-50 mb-1">
                      Wasif Game
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-3 sm:mb-4 leading-relaxed">
                      Catch falling stars and gems to clear each stage, and dodge the red spiked mines.
                    </p>

                    {/* Player Turn Selector & Custom Name Manager */}
                    <div className="w-full max-w-sm bg-[#17213E] border border-slate-700/70 rounded-xl p-3 sm:p-3.5 mb-3 sm:mb-4">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-300 mb-2.5">
                        <span className="min-w-0 truncate text-left">
                          Current Turn:{' '}
                          <strong className="text-amber-400 font-semibold">
                            {players.length > 0 ? currentPlayer : 'None'}
                          </strong>{' '}
                          {players.length > 0 && (
                            <span className="text-slate-400 font-mono-tabular">
                              ({playerIndex + 1}/{players.length})
                            </span>
                          )}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setIsEditingPlayers((prev) => !prev)}
                            className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-1.5 py-0.5 ${
                              isEditingPlayers
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'text-slate-300 hover:text-amber-300'
                            }`}
                          >
                            {isEditingPlayers ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Done</span>
                              </>
                            ) : (
                              <>
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </>
                            )}
                          </button>
                          {players.length > 1 && (
                            <button
                              type="button"
                              onClick={skipToNextPlayer}
                              className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded px-1.5 py-0.5"
                            >
                              <SkipForward className="w-3.5 h-3.5" />
                              <span>Not Here</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {players.length === 0 ? (
                        <div className="py-2.5 text-xs text-slate-400">
                          Add a player name below to begin playing.
                        </div>
                      ) : (
                        <div className="max-h-40 overflow-y-auto pr-0.5 flex flex-wrap justify-center gap-1.5">
                          {players.map((name, idx) => {
                            const isActive = idx === playerIndex;
                            const bestForPlayer = playerScores[name];
                            return (
                              <div
                                key={name}
                                className={`inline-flex items-center rounded-md border transition-colors ${
                                  isActive
                                    ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                                    : 'bg-[#091024]/70 border-slate-700/60 text-slate-300'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => selectPlayer(idx)}
                                  className={`px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md ${
                                    isActive
                                      ? 'text-slate-950 font-semibold'
                                      : 'hover:text-white'
                                  }`}
                                >
                                  {idx + 1}. {name}
                                  {bestForPlayer !== undefined
                                    ? ` (${bestForPlayer})`
                                    : ''}
                                </button>
                                {isEditingPlayers &&
                                  (isLockedPlayer(name) ? (
                                    <span
                                      title="Protected player"
                                      aria-label={`${name} is locked`}
                                      className={`pr-2 pl-0.5 py-1.5 ${
                                        isActive
                                          ? 'text-slate-900/80'
                                          : 'text-slate-500'
                                      }`}
                                    >
                                      <Lock className="w-3 h-3" />
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePlayer(idx)}
                                      aria-label={`Remove ${name}`}
                                      className={`pr-2 pl-0.5 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-r-md ${
                                        isActive
                                          ? 'text-slate-900 hover:text-red-900'
                                          : 'text-slate-400 hover:text-red-400'
                                      }`}
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  ))}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Add New Player Form */}
                      <form
                        onSubmit={handleAddPlayer}
                        className="mt-2.5 pt-2.5 border-t border-slate-700/60 flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          value={newPlayerName}
                          onChange={(e) => setNewPlayerName(e.target.value)}
                          placeholder="Add your name..."
                          maxLength={24}
                          aria-label="Add player name"
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#091024] border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          disabled={!normalizePlayerName(newPlayerName)}
                          className="h-8 px-3 inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </form>

                      {isEditingPlayers && (
                        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                          {players.some((p) => !isLockedPlayer(p)) ? (
                            <button
                              type="button"
                              onClick={handleClearPlayers}
                              className="text-red-400 hover:text-red-300 transition-colors"
                            >
                              Clear Other Names
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={handleResetDefaultPlayers}
                            className="text-slate-300 hover:text-amber-300 transition-colors"
                          >
                            Reset Default List
                          </button>
                        </div>
                      )}
                    </div>

                  {/* Custom SVG Item Legend */}
                  <div className="w-full max-w-sm grid grid-cols-2 gap-2.5 text-left text-xs bg-[#17213E] border border-slate-700/70 rounded-xl p-3.5 mb-4">
                    <div className="flex items-center gap-2.5">
                      <StarItemIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-100">Star</div>
                        <div className="text-slate-400 font-mono-tabular">
                          +10 pts
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <GemItemIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-100">
                          Emerald Gem
                        </div>
                        <div className="text-slate-400 font-mono-tabular">
                          +25 pts
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <CrownItemIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-100">
                          Solar Crown
                        </div>
                        <div className="text-slate-400 font-mono-tabular">
                          +50 &amp; +1 Life
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <HazardItemIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-slate-100">
                          Spiked Mine
                        </div>
                        <div className="text-red-400 font-mono-tabular">
                          -1 Life
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <WasifPowerIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-sky-300">
                          Wasif Power
                        </div>
                        <div className="text-slate-400">Shield vs Red</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <WasifSuperPowerIcon className="w-5 h-5 shrink-0" />
                      <div>
                        <div className="font-medium text-fuchsia-300 leading-tight">
                          Wasif Super Power
                        </div>
                        <div className="text-slate-400">Magnet &amp; Good</div>
                      </div>
                    </div>
                  </div>

                  {/* Mobile / Menu Daily Missions & Streak Compact Card */}
                  <div className="lg:hidden w-full max-w-sm bg-[#17213E] border border-slate-700/70 rounded-xl p-3 mb-4 text-left">
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-700/60">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <Target className="w-3.5 h-3.5 text-emerald-400" />
                        <span>
                          Daily Missions ({dailyState.completedCount}/3)
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[10px] font-semibold text-amber-300">
                        <Flame className="w-3 h-3 text-amber-400" />
                        <span>
                          {dailyState.streakCount}d ·{' '}
                          {dailyState.streakBadge.label}
                        </span>
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dailyState.missions.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span
                            className={`truncate ${
                              m.completed
                                ? 'text-emerald-300 font-medium line-through decoration-emerald-500/60'
                                : 'text-slate-300'
                            }`}
                          >
                            {m.title}
                          </span>
                          <span
                            className={`font-mono-tabular shrink-0 ${
                              m.completed
                                ? 'text-emerald-400 font-semibold'
                                : 'text-slate-400'
                            }`}
                          >
                            {m.completed ? 'Done' : `${m.current}/${m.target}`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Sky Theme Selector (Menu) */}
                  <div className="w-full max-w-sm bg-[#17213E] border border-slate-700/70 rounded-xl p-3 mb-4 text-left">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <Palette className="w-3.5 h-3.5 text-sky-300" />
                        <span>Sky Theme</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Unlock via Stage or Score
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {SKY_THEMES.map((t) => {
                        const unlocked = isSkyThemeUnlocked(
                          t,
                          Math.max(highestStage, globalProfile?.bestLevel ?? 1),
                          Math.max(hud.bestScore, globalProfile?.bestScore ?? 0)
                        );
                        const active = skyTheme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => selectSkyTheme(t.id)}
                            title={
                              unlocked
                                ? t.name
                                : `Reach Stage ${t.unlockStage} or ${t.unlockScore} pts to unlock`
                            }
                            className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium transition-all ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : unlocked
                                  ? 'bg-[#091024]/70 border-slate-700/60 text-slate-300 hover:border-slate-500'
                                  : 'bg-[#091024]/40 border-slate-800/70 text-slate-500 opacity-70 cursor-not-allowed'
                            }`}
                          >
                            <span
                              className="w-full h-5 rounded flex items-center justify-center border border-white/15"
                              style={{ background: t.previewGradient }}
                            >
                              {!unlocked && (
                                <Lock
                                  className="w-2.5 h-2.5 text-white/80"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            <span className="truncate w-full text-center">
                              {t.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Paddle Skin Selector (Menu) */}
                  <div className="w-full max-w-sm bg-[#17213E] border border-slate-700/70 rounded-xl p-3 mb-4 text-left">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Paddle Skin</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        5s Star Rain every 5th Stage
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {PADDLE_SKINS.map((s) => {
                        const unlocked = isPaddleSkinUnlocked(
                          s,
                          Math.max(highestStage, globalProfile?.bestLevel ?? 1),
                          Math.max(hud.bestScore, globalProfile?.bestScore ?? 0)
                        );
                        const active = paddleSkin === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => selectPaddleSkin(s.id)}
                            title={
                              unlocked
                                ? s.name
                                : `Reach Stage ${s.unlockStage} or ${s.unlockScore} pts to unlock`
                            }
                            className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium transition-all ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : unlocked
                                  ? 'bg-[#091024]/70 border-slate-700/60 text-slate-300 hover:border-slate-500'
                                  : 'bg-[#091024]/40 border-slate-800/70 text-slate-500 opacity-70 cursor-not-allowed'
                            }`}
                          >
                            <span
                              className="w-full h-3.5 rounded-full flex items-center justify-center border"
                              style={{
                                background: s.previewGradient,
                                borderColor: s.borderColor,
                              }}
                            >
                              {!unlocked && (
                                <Lock
                                  className="w-2.5 h-2.5 text-white/90"
                                  aria-hidden="true"
                                />
                              )}
                            </span>
                            <span className="truncate w-full text-center">
                              {s.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Difficulty Segmented Selector */}
                  <div className="w-full max-w-sm mb-4">
                    <div className="grid grid-cols-3 gap-1 p-1 bg-[#17213E] border border-slate-700/70 rounded-lg">
                      {DIFFICULTIES.map((d) => {
                        const active = difficulty === d.id;
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setDifficulty(d.id)}
                            className={`py-2 px-3 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {d.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={players.length === 0}
                    onClick={() => startNewGame(difficulty)}
                    className="px-8 py-2.5 sm:py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.98] text-slate-950 font-display font-semibold text-base transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    {players.length > 0
                      ? `Start Game (${currentPlayer})`
                      : 'Add a Player to Start'}
                  </button>
                  </div>
                </div>
              )}

              {/* PAUSED Overlay */}
              {gameState === 'PAUSED' && !showRecords && (
                <div className="absolute inset-0 bg-[#091024]/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mb-1.5">
                    Game Paused
                  </h2>
                  <p className="text-sm text-slate-300 mb-6 font-mono-tabular">
                    {hud.playerName} · Score {hud.score} · Stage {hud.level}
                  </p>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={togglePause}
                      className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewGame(difficulty)}
                      className="px-5 py-2.5 rounded-lg bg-[#17213E] border border-slate-700 hover:bg-slate-700/70 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Restart
                    </button>
                  </div>
                </div>
              )}

              {/* GAME_OVER Overlay */}
              {gameState === 'GAME_OVER' && !showRecords && (
                <div className="absolute inset-0 bg-[#091024]/90 backdrop-blur-sm flex flex-col items-center justify-center p-5 sm:p-6 text-center">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mb-1">
                    {cheerMessage}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 mb-3">
                    {lastFinishedPlayer} finished with{' '}
                    <span className="font-mono-tabular font-semibold text-amber-400">
                      {hud.score}
                    </span>{' '}
                    points
                    {lastFinishedRank && (
                      <span className="ml-2 font-semibold text-amber-300">
                        · Top #{lastFinishedRank} Record!
                      </span>
                    )}
                  </p>

                  <div className="w-full max-w-xs bg-[#17213E] border border-slate-700/70 rounded-xl p-4 mb-4">
                    <div className="flex items-baseline justify-between pb-2.5 mb-2.5 border-b border-slate-700/60">
                      <span className="text-xs sm:text-sm text-slate-300">
                        Next Player
                      </span>
                      <span className="font-display text-lg font-bold text-emerald-400">
                        {currentPlayer}{' '}
                        {players.length > 0 && (
                          <span className="text-xs font-mono-tabular text-slate-400 font-normal">
                            ({playerIndex + 1}/{players.length})
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-y-1.5 text-xs text-slate-300 font-mono-tabular">
                      <div className="text-left text-slate-400 font-sans">
                        Best Overall
                      </div>
                      <div className="text-right font-semibold text-slate-100">
                        {hud.bestScore}
                      </div>
                      <div className="text-left text-slate-400 font-sans">
                        Stage Reached
                      </div>
                      <div className="text-right">Stage {hud.level}</div>
                      <div className="text-left text-slate-400 font-sans">
                        Good Drops
                      </div>
                      <div className="text-right">
                        {hud.stats.starsCaught +
                          hud.stats.gemsCaught +
                          hud.stats.crownsCaught}
                      </div>
                      <div className="text-left text-slate-400 font-sans">
                        Best Combo
                      </div>
                      <div className="text-right">{hud.stats.bestCombo}x</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => startNewGame(difficulty)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-semibold text-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Play ({currentPlayer})</span>
                    </button>
                    {players.length > 1 && (
                      <button
                        type="button"
                        onClick={skipToNextPlayer}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#17213E] border border-slate-700 hover:bg-slate-700/70 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <SkipForward className="w-4 h-4" />
                        <span>Not Here</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setGameState('TITLE_MENU')}
                      className="px-4 py-2.5 rounded-lg bg-[#17213E] border border-slate-700 hover:bg-slate-700/70 text-slate-300 font-medium text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      Menu
                    </button>
                  </div>

                  <div className="mt-3 flex flex-col items-center gap-2 w-full max-w-xs">
                    {newlyCompletedMissions.length > 0 && (
                      <div className="w-full rounded-lg bg-emerald-500/15 border border-emerald-400/45 px-3 py-1.5 text-[11px] text-emerald-200 font-medium">
                        Mission Complete: {newlyCompletedMissions.join(' · ')}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        setSharePayload({
                          playerName: lastFinishedPlayer,
                          score: hud.score,
                          bestScore: Math.max(hud.bestScore, hud.score),
                          level: hud.level,
                          goodDrops:
                            hud.stats.starsCaught +
                            hud.stats.gemsCaught +
                            hud.stats.crownsCaught,
                          bestCombo: hud.stats.bestCombo,
                          streakCount: dailyState.streakCount,
                          streakLabel: dailyState.streakBadge.label,
                          playerCode: globalProfile?.playerCode ?? null,
                          photoURL:
                            globalProfile?.photoURL ??
                            firebaseUser?.photoURL ??
                            null,
                          topRankLabel: lastFinishedRank
                            ? `Top #${lastFinishedRank} Record`
                            : null,
                        })
                      }
                      className="w-full h-9 inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#22c55e] text-slate-950 font-semibold text-xs sm:text-sm shadow-md transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Share Victory Card (WhatsApp)</span>
                    </button>

                    {globalSyncNotice && (
                      <p className="text-[11px] text-emerald-300 font-medium">
                        {globalSyncNotice}
                      </p>
                    )}
                    {firebaseUser ? (
                      <button
                        type="button"
                        onClick={() => setShowGlobalLeaderboard(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17213E]/90 border border-sky-500/40 text-xs font-medium text-sky-300 hover:text-white transition-colors"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>View Global Top 1000 &amp; Badges</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={authBusy}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17213E]/90 border border-amber-500/40 text-xs font-medium text-amber-300 hover:text-white disabled:opacity-50 transition-colors"
                      >
                        <LogIn className="w-3.5 h-3.5" />
                        <span>
                          {authBusy
                            ? 'Signing in...'
                            : 'Sign in with Google for Global Top 1000'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* SCORE RECORDS & TOP 3 LEADERBOARD Overlay */}
              {showRecords && (
                <div className="absolute inset-0 bg-[#091024]/95 backdrop-blur-sm flex flex-col p-5 sm:p-6 overflow-hidden">
                  <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800">
                    <div>
                      <h2 className="font-display text-xl font-bold text-slate-50">
                        Score Records
                      </h2>
                      <p className="text-xs text-slate-400">
                        Top 3 champions and complete play history
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {records.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const cleared = clearAllRecords();
                            setRecords(cleared);
                            setPlayerScores({});
                            setLastFinishedRank(null);
                          }}
                          aria-label="Clear all records"
                          className="h-9 px-2.5 flex items-center gap-1 rounded-lg bg-[#17213E] border border-slate-700 hover:border-red-500/60 text-slate-300 hover:text-red-300 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowRecords(false)}
                        aria-label="Close records"
                        className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#17213E] border border-slate-700 hover:bg-slate-700/70 text-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto pt-4 space-y-5 pr-1">
                    {/* Top 3 Champions */}
                    <section>
                      <h3 className="text-xs font-semibold text-slate-300 mb-2.5">
                        Top 3 Badges
                      </h3>
                      {records.length === 0 ? (
                        <div className="bg-[#17213E] border border-slate-700/70 rounded-xl p-4 text-center text-xs text-slate-400">
                          No games recorded yet. Play a round to earn a Top 3 badge!
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2">
                          {topThreeRecords.map((rec, idx) => {
                            const rank = (idx + 1) as 1 | 2 | 3;
                            const badgeStyle =
                              rank === 1
                                ? 'text-amber-300 border-amber-400/50 bg-amber-500/10'
                                : rank === 2
                                  ? 'text-slate-200 border-slate-400/50 bg-slate-400/10'
                                  : 'text-orange-300 border-orange-400/50 bg-orange-500/10';
                            const RankIcon =
                              rank === 1 ? Trophy : rank === 2 ? Medal : Award;
                            const rankLabel =
                              rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd';
                            return (
                              <div
                                key={rec.id}
                                className="flex items-center justify-between gap-3 bg-[#17213E] border border-slate-700/70 rounded-xl px-3.5 py-2.5"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-mono-tabular font-bold shrink-0 ${badgeStyle}`}
                                  >
                                    <RankIcon
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>{rankLabel}</span>
                                  </span>
                                  <div className="min-w-0 text-left">
                                    <div className="text-sm font-semibold text-slate-100 truncate">
                                      {rec.playerName}
                                    </div>
                                    <div className="text-xs text-slate-400 font-mono-tabular">
                                      Stage {rec.stage} ·{' '}
                                      {formatPlayedAt(rec.playedAt)}
                                    </div>
                                  </div>
                                </div>
                                <div className="font-mono-tabular text-base font-bold text-amber-400 shrink-0">
                                  {rec.score}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Complete History */}
                    {records.length > 0 && (
                      <section>
                        <h3 className="text-xs font-semibold text-slate-300 mb-2">
                          Complete History ({records.length})
                        </h3>
                        <div className="bg-[#17213E] border border-slate-700/70 rounded-xl divide-y divide-slate-700/50">
                          {records.map((rec) => {
                            const rank = topThreeRankMap[rec.id];
                            return (
                              <div
                                key={rec.id}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                              >
                                <div className="min-w-0 text-left">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-slate-100 truncate">
                                      {rec.playerName}
                                    </span>
                                    {rank && (
                                      <span
                                        className={`inline-flex items-center gap-1 font-mono-tabular font-bold ${
                                          rank === 1
                                            ? 'text-amber-300'
                                            : rank === 2
                                              ? 'text-slate-200'
                                              : 'text-orange-300'
                                        }`}
                                      >
                                        · Top #{rank}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-slate-400 font-mono-tabular mt-0.5">
                                    {formatPlayedAt(rec.playedAt)} · Stg{' '}
                                    {rec.stage} · {rec.goodDrops} drops
                                  </div>
                                </div>
                                <div className="font-mono-tabular text-sm font-bold text-slate-100 shrink-0">
                                  {rec.score}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Desktop Companion Arcade Sidebar */}
          <aside className="hidden lg:flex flex-col gap-4 w-full min-h-0 overflow-y-auto pr-0.5">
            {/* Active Player & Turn Queue */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    Player Roster
                  </h2>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsEditingPlayers((prev) => !prev)}
                    disabled={gameState === 'PLAYING'}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      isEditingPlayers
                        ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                        : 'bg-[#091024]/70 border-slate-700/70 text-slate-200 hover:text-amber-300'
                    }`}
                  >
                    {isEditingPlayers ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </>
                    )}
                  </button>
                  {players.length > 1 && (
                    <button
                      type="button"
                      onClick={skipToNextPlayer}
                      disabled={gameState === 'PLAYING'}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#091024]/70 border border-slate-700/70 text-xs font-medium text-slate-200 hover:text-amber-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Not Here</span>
                    </button>
                  )}
                </div>
              </div>

              {players.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  No players in roster yet. Add a name below to play.
                </p>
              ) : (
                <div className="max-h-56 overflow-y-auto pr-0.5 grid grid-cols-2 gap-1.5">
                  {players.map((name, idx) => {
                    const isActive =
                      gameState === 'PLAYING' || gameState === 'PAUSED'
                        ? hud.playerName === name
                        : idx === playerIndex;
                    const bestForPlayer = playerScores[name];
                    return (
                      <div
                        key={name}
                        className={`flex items-center justify-between gap-1 rounded-lg border transition-colors ${
                          isActive
                            ? 'bg-amber-500 border-amber-400 text-slate-950 font-semibold'
                            : 'bg-[#091024]/55 border-slate-700/50 text-slate-300'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={gameState === 'PLAYING'}
                          onClick={() => selectPlayer(idx)}
                          className={`flex-1 min-w-0 flex items-center justify-between gap-1.5 px-2.5 py-2 text-xs font-medium text-left disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg ${
                            isActive ? 'text-slate-950 font-semibold' : 'hover:text-white'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {name}
                          </span>
                          {!isEditingPlayers && bestForPlayer !== undefined && (
                            <span
                              className={`font-mono-tabular shrink-0 ${
                                isActive ? 'text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {bestForPlayer}
                            </span>
                          )}
                        </button>
                        {isEditingPlayers &&
                          gameState !== 'PLAYING' &&
                          (isLockedPlayer(name) ? (
                            <span
                              title="Protected player"
                              aria-label={`${name} is locked`}
                              className={`pr-2 pl-0.5 py-2 ${
                                isActive
                                  ? 'text-slate-900/80'
                                  : 'text-slate-500'
                              }`}
                            >
                              <Lock className="w-3 h-3" />
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRemovePlayer(idx)}
                              aria-label={`Remove ${name}`}
                              className={`pr-2 pl-0.5 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-r-lg ${
                                isActive
                                  ? 'text-slate-900 hover:text-red-900'
                                  : 'text-slate-400 hover:text-red-400'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    );
                  })}
                </div>
              )}

              <form
                onSubmit={handleAddPlayer}
                className="mt-3 pt-3 border-t border-slate-700/60 flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  disabled={gameState === 'PLAYING'}
                  placeholder="Add player name..."
                  maxLength={24}
                  aria-label="Add player name to roster"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#091024] border border-slate-700/80 text-xs text-slate-100 placeholder:text-slate-500 disabled:opacity-40 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  disabled={
                    gameState === 'PLAYING' ||
                    !normalizePlayerName(newPlayerName)
                  }
                  className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>

              {isEditingPlayers && gameState !== 'PLAYING' && (
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  {players.some((p) => !isLockedPlayer(p)) ? (
                    <button
                      type="button"
                      onClick={handleClearPlayers}
                      className="text-red-400 hover:text-red-300 transition-colors"
                    >
                      Clear Others
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={handleResetDefaultPlayers}
                    className="text-slate-300 hover:text-amber-300 transition-colors"
                  >
                    Reset Default
                  </button>
                </div>
              )}
            </section>

            {/* Top 3 Champions Preview */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Trophy
                    className="w-4 h-4 text-amber-400"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    Top 3 Champions
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (gameState === 'PLAYING') setGameState('PAUSED');
                    setShowRecords(true);
                  }}
                  className="text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
                >
                  All Records
                </button>
              </div>

              {topThreeRecords.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Finish a round to claim the 1st, 2nd, and 3rd place badges.
                </p>
              ) : (
                <div className="space-y-2">
                  {topThreeRecords.map((rec, idx) => {
                    const rank = (idx + 1) as 1 | 2 | 3;
                    const badgeStyle =
                      rank === 1
                        ? 'text-amber-300 border-amber-400/50 bg-amber-500/10'
                        : rank === 2
                          ? 'text-slate-200 border-slate-400/50 bg-slate-400/10'
                          : 'text-orange-300 border-orange-400/50 bg-orange-500/10';
                    const RankIcon =
                      rank === 1 ? Trophy : rank === 2 ? Medal : Award;
                    const rankLabel =
                      rank === 1 ? '1st' : rank === 2 ? '2nd' : '3rd';
                    return (
                      <div
                        key={rec.id}
                        className="flex items-center justify-between gap-2.5 bg-[#091024]/55 border border-slate-700/50 rounded-xl px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-xs font-mono-tabular font-bold shrink-0 ${badgeStyle}`}
                          >
                            <RankIcon className="w-3 h-3" aria-hidden="true" />
                            <span>{rankLabel}</span>
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100 truncate">
                              {rec.playerName}
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono-tabular">
                              Stg {rec.stage} · {formatPlayedAt(rec.playedAt)}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tabular text-sm font-bold text-amber-400 shrink-0">
                          {rec.score}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Desktop Sky Theme Picker */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-sky-300" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    Sky Themes
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  Best Stg {Math.max(highestStage, globalProfile?.bestLevel ?? 1)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {SKY_THEMES.map((t) => {
                  const unlocked = isSkyThemeUnlocked(
                    t,
                    Math.max(highestStage, globalProfile?.bestLevel ?? 1),
                    Math.max(hud.bestScore, globalProfile?.bestScore ?? 0)
                  );
                  const active = skyTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => selectSkyTheme(t.id)}
                      title={
                        unlocked
                          ? t.name
                          : `Reach Stage ${t.unlockStage} or ${t.unlockScore} pts to unlock`
                      }
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium transition-all ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : unlocked
                            ? 'bg-[#091024]/70 border-slate-700/60 text-slate-300 hover:border-slate-500'
                            : 'bg-[#091024]/40 border-slate-800/70 text-slate-500 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className="w-full h-5 rounded flex items-center justify-center border border-white/15"
                        style={{ background: t.previewGradient }}
                      >
                        {!unlocked && (
                          <Lock
                            className="w-2.5 h-2.5 text-white/80"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span className="truncate w-full text-center">
                        {t.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Desktop Paddle Skin Picker */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className="w-4 h-4 text-amber-300"
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    Paddle Skins
                  </h2>
                </div>
                <span className="text-[11px] text-slate-400">
                  Best {Math.max(hud.bestScore, globalProfile?.bestScore ?? 0)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {PADDLE_SKINS.map((s) => {
                  const unlocked = isPaddleSkinUnlocked(
                    s,
                    Math.max(highestStage, globalProfile?.bestLevel ?? 1),
                    Math.max(hud.bestScore, globalProfile?.bestScore ?? 0)
                  );
                  const active = paddleSkin === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => selectPaddleSkin(s.id)}
                      title={
                        unlocked
                          ? s.name
                          : `Reach Stage ${s.unlockStage} or ${s.unlockScore} pts to unlock`
                      }
                      className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border text-[10px] font-medium transition-all ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : unlocked
                            ? 'bg-[#091024]/70 border-slate-700/60 text-slate-300 hover:border-slate-500'
                            : 'bg-[#091024]/40 border-slate-800/70 text-slate-500 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className="w-full h-3.5 rounded-full flex items-center justify-center border"
                        style={{
                          background: s.previewGradient,
                          borderColor: s.borderColor,
                        }}
                      >
                        {!unlocked && (
                          <Lock
                            className="w-2.5 h-2.5 text-white/90"
                            aria-hidden="true"
                          />
                        )}
                      </span>
                      <span className="truncate w-full text-center">
                        {s.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Compact Drop Guide */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <h2 className="font-display text-sm font-semibold text-slate-100 pb-2.5 mb-3 border-b border-slate-700/60">
                Drop Guide
              </h2>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <StarItemIcon className="w-4 h-4 shrink-0" />
                  <span className="text-slate-200 font-mono-tabular">+10</span>
                </div>
                <div className="flex items-center gap-2">
                  <GemItemIcon className="w-4 h-4 shrink-0" />
                  <span className="text-slate-200 font-mono-tabular">+25</span>
                </div>
                <div className="flex items-center gap-2">
                  <CrownItemIcon className="w-4 h-4 shrink-0" />
                  <span className="text-slate-200 font-mono-tabular">
                    +50 &amp; Life
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <HazardItemIcon className="w-4 h-4 shrink-0" />
                  <span className="text-red-400 font-mono-tabular">
                    -1 Life
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <WasifPowerIcon className="w-4 h-4 shrink-0" />
                  <span className="text-sky-300">Wasif Power</span>
                </div>
                <div className="flex items-center gap-2">
                  <WasifSuperPowerIcon className="w-4 h-4 shrink-0" />
                  <span className="text-fuchsia-300 leading-tight">
                    Wasif Super Power
                  </span>
                </div>
              </div>
            </section>

            {/* Desktop Daily Missions & Streak Card */}
            <section className="bg-[#17213E] border border-slate-700/70 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-700/60">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-400" />
                  <h2 className="font-display text-sm font-semibold text-slate-100">
                    Daily Missions ({dailyState.completedCount}/3)
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-[11px] font-semibold text-amber-300">
                  <Flame className="w-3 h-3 text-amber-400" />
                  <span>{dailyState.streakCount}d Streak</span>
                </span>
              </div>
              <div className="space-y-2.5">
                {dailyState.missions.map((m) => {
                  const pct = Math.min(
                    100,
                    Math.round((m.current / m.target) * 100)
                  );
                  return (
                    <div key={m.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={
                            m.completed
                              ? 'text-emerald-300 font-semibold'
                              : 'text-slate-200'
                          }
                        >
                          {m.title}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                          {m.completed ? '✓ Done' : `${m.current}/${m.target}`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#091024] overflow-hidden">
                        <div
                          className={`h-full transition-[width] duration-200 ${
                            m.completed ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-slate-400">
                <span>Streak Badge</span>
                <span className="font-semibold text-amber-300">
                  {dailyState.streakBadge.label}
                </span>
              </div>
            </section>
          </aside>
        </div>
      </main>
      <OfflineIndicator />
      <GlobalLeaderboardModal
        isOpen={showGlobalLeaderboard}
        onClose={() => setShowGlobalLeaderboard(false)}
        user={firebaseUser}
        authReady={authReady}
        myProfile={globalProfile}
        authBusy={authBusy}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
      />
      <ShareCardModal
        isOpen={sharePayload !== null}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
      />
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
    </div>
  );
}
