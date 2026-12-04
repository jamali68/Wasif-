import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  Check,
  Heart,
  Lock,
  Magnet,
  Medal,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Shield,
  SkipForward,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
import { SplashScreen } from './components/SplashScreen';
import {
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
    const initialWorld = createWorld('STANDARD', loadBestScore(), initialPlayer);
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
        DEFAULT_PLAYERS[0]
    )
  );
  const gameStateRef = useRef<GameState>('TITLE_MENU');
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
    playersRef.current = players;
  }, [players]);

  useEffect(() => {
    playerIndexRef.current = playerIndex;
    saveActivePlayerIndex(playerIndex);
  }, [playerIndex]);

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
        logicalHeightRef.current
      );
      worldRef.current = freshWorld;
      inputRef.current = { left: false, right: false, pointerX: null };
      soundEngine.clearSpeech();
      setIsEditingPlayers(false);
      setShowRecords(false);
      syncHudFromWorld(freshWorld);
      setGameState('PLAYING');
    },
    [difficulty, syncHudFromWorld]
  );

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

  // Main 60fps animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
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
        } else if (events.caughtKind === 'hazard' && !events.blockedHazard) {
          soundEngine.playHazard();
        }

        if (events.blockedHazard) {
          soundEngine.playShieldBlock();
        }

        if (events.activatedPower) {
          soundEngine.playPowerUp(
            events.activatedPower === 'wasif_super_power'
          );
        }

        if (events.leveledUp) {
          soundEngine.playLevelUp();
        }

        if (events.gameOver) {
          saveBestScore(world.bestScore);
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
              delayMs: 160,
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
      } else if (currentState === 'TITLE_MENU') {
        world.elapsed += dt;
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
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = WORLD_WIDTH * dpr;
        const targetH = world.height * dpr;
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

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [syncHudFromWorld]);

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
  }, [showRecords, togglePause]);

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
    <div className="h-[100dvh] w-full overflow-hidden bg-[#091024] text-slate-100 flex flex-col items-center px-0 sm:px-5 pt-2 sm:pt-3 pb-0 sm:pb-4 select-none">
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
                (hud.wasifPowerTimer > 0 || hud.wasifSuperPowerTimer > 0) && (
                  <div
                    aria-live="polite"
                    className="pointer-events-none absolute top-10 inset-x-3 flex flex-wrap items-center justify-center gap-2"
                  >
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
                    hud.wasifPowerTimer > 0 || hud.wasifSuperPowerTimer > 0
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
          </aside>
        </div>
      </main>
      <OfflineIndicator />
      {showSplash && <SplashScreen onDone={() => setShowSplash(false)} />}
    </div>
  );
}
