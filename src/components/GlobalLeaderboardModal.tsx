import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  Award,
  CalendarDays,
  Crown,
  Globe,
  LogIn,
  LogOut,
  Medal,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  fetchGlobalLeaderboardInitial,
  fetchGlobalLeaderboardNextPage,
  getTop50Badge,
  GLOBAL_MAX_USERS,
  GlobalLeaderboardEntry,
} from '../game/globalLeaderboard';

interface GlobalLeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  authReady: boolean;
  myProfile: GlobalLeaderboardEntry | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

type LeaderboardViewTab = 'TOP_100' | 'WEEKLY' | 'TOP_1000' | 'TOP_50_BADGES';

function PlayerAvatar({
  name,
  photoURL,
  size = 'md',
}: {
  name: string;
  photoURL: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const initial = (name.trim().charAt(0) || 'P').toUpperCase();
  const dim =
    size === 'lg'
      ? 'w-11 h-11 text-base'
      : size === 'sm'
        ? 'w-7 h-7 text-xs'
        : 'w-9 h-9 text-sm';

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dim} rounded-full object-cover border border-slate-600/80 shrink-0 bg-slate-800`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dim} rounded-full bg-gradient-to-br from-amber-500/30 to-sky-500/30 border border-amber-400/40 text-amber-200 font-display font-bold flex items-center justify-center shrink-0`}
    >
      {initial}
    </div>
  );
}

function RankBadgePill({ rank }: { rank: number }) {
  const badge = getTop50Badge(rank);
  if (!badge) return null;

  if (badge.tier === 'rank1') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/60 text-amber-300 text-[10px] font-semibold whitespace-nowrap">
        <Crown className="w-3 h-3 text-amber-300" aria-hidden="true" />
        <span>{badge.label}</span>
      </span>
    );
  }
  if (badge.tier === 'rank2') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-300/15 border border-slate-300/50 text-slate-200 text-[10px] font-semibold whitespace-nowrap">
        <Medal className="w-3 h-3 text-slate-200" aria-hidden="true" />
        <span>{badge.label}</span>
      </span>
    );
  }
  if (badge.tier === 'rank3') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-500/20 border border-orange-400/55 text-orange-300 text-[10px] font-semibold whitespace-nowrap">
        <Award className="w-3 h-3 text-orange-300" aria-hidden="true" />
        <span>{badge.label}</span>
      </span>
    );
  }
  if (badge.tier === 'top10') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/50 text-emerald-300 text-[10px] font-semibold whitespace-nowrap">
        <Sparkles className="w-3 h-3 text-emerald-300" aria-hidden="true" />
        <span>{badge.label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/50 text-sky-300 text-[10px] font-semibold whitespace-nowrap">
      <Shield className="w-3 h-3 text-sky-300" aria-hidden="true" />
      <span>{badge.label}</span>
    </span>
  );
}

export const GlobalLeaderboardModal: React.FC<GlobalLeaderboardModalProps> = ({
  isOpen,
  onClose,
  user,
  authReady,
  myProfile,
  authBusy,
  onSignIn,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<LeaderboardViewTab>('TOP_100');
  const [entries, setEntries] = useState<GlobalLeaderboardEntry[]>([]);
  const [lastDoc, setLastDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadInitial = useCallback(
    async (forceRefresh: boolean = false) => {
      if (!authReady || !user) return;
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchGlobalLeaderboardInitial(forceRefresh);
        setEntries(res.entries);
        setLastDoc(res.lastDoc);
        setHasMore(res.hasMore);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('Quota exceeded')) {
          setErrorMsg(
            'Daily leaderboard read quota reached. Please try again tomorrow.'
          );
        } else {
          setErrorMsg('Could not load global leaderboard. Please retry.');
        }
      } finally {
        setLoading(false);
      }
    },
    [authReady, user]
  );

  useEffect(() => {
    if (isOpen && authReady && user) {
      void loadInitial(false);
    }
  }, [isOpen, authReady, user, loadInitial]);

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore) return;
    setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await fetchGlobalLeaderboardNextPage(entries, lastDoc);
      setEntries(res.entries);
      setLastDoc(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('Quota exceeded')) {
        setErrorMsg('Daily leaderboard quota reached for today.');
      } else {
        setErrorMsg('Could not load next players.');
      }
    } finally {
      setLoadingMore(false);
    }
  };

  if (!isOpen) return null;

  const myRankIdx = user ? entries.findIndex((e) => e.uid === user.uid) : -1;
  const myRank = myRankIdx >= 0 ? myRankIdx + 1 : null;
  const myBadge = myRank ? getTop50Badge(myRank) : null;

  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const visibleRows = entries
    .map((entry, idx) => ({ entry, globalRank: idx + 1 }))
    .filter(({ entry, globalRank }) => {
      if (activeTab === 'WEEKLY') {
        return entry.updatedAtMs === 0 || entry.updatedAtMs >= sevenDaysAgoMs;
      }
      if (activeTab === 'TOP_50_BADGES') return globalRank <= 50;
      if (activeTab === 'TOP_100') return globalRank <= 100;
      return globalRank <= GLOBAL_MAX_USERS;
    })
    .map((row, filteredIdx) => ({
      entry: row.entry,
      displayRank: activeTab === 'WEEKLY' ? filteredIdx + 1 : row.globalRank,
      globalRank: row.globalRank,
    }));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Leaderboard Top 1000"
      className="fixed inset-0 z-50 bg-[#091024]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
    >
      <div className="w-full max-w-xl max-h-[90dvh] bg-[#0F1B3A] border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-slate-700/70 flex items-center justify-between gap-2 bg-[#17213E]">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-50 truncate">
                Global Leaderboard
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Top 100 · This Week · Top 1000 · Top 50 Badges
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {user && (
              <button
                type="button"
                onClick={() => void loadInitial(true)}
                disabled={loading}
                aria-label="Refresh global leaderboard"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#091024]/70 border border-slate-700/70 text-slate-300 hover:text-amber-300 disabled:opacity-40 transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close global leaderboard"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-[#091024]/70 border border-slate-700/70 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Account & Player ID Card */}
        <div className="px-4 py-3 border-b border-slate-800/80 bg-[#091024]/50">
          {!user ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="text-center sm:text-left">
                <div className="text-sm font-semibold text-slate-100">
                  Join Global Players (Top 1000)
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sign in with Google to get your unique Player ID, photo, global level tracking, and Top 50 badges.
                </p>
              </div>
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="h-9 px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs whitespace-nowrap shrink-0 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{authBusy ? 'Signing In...' : 'Sign in with Google'}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <PlayerAvatar
                  name={myProfile?.displayName ?? user.displayName ?? 'Player'}
                  photoURL={myProfile?.photoURL ?? user.photoURL ?? ''}
                  size="lg"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-bold text-slate-50 truncate">
                      {myProfile?.displayName ?? user.displayName ?? 'Player'}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono-tabular text-amber-300">
                      {myProfile?.playerCode ?? 'WG-PLAYER'}
                    </span>
                    {myRank && myBadge && <RankBadgePill rank={myRank} />}
                  </div>
                  <div className="flex items-center gap-2.5 text-xs text-slate-300 font-mono-tabular mt-0.5 flex-wrap">
                    <span>
                      Rank:{' '}
                      <strong className="text-amber-300">
                        {myRank ? `#${myRank}` : '100+'}
                      </strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      Level{' '}
                      <strong className="text-emerald-300">
                        {myProfile?.bestLevel ?? 1}
                      </strong>
                    </span>
                    <span className="text-slate-600">·</span>
                    <span>
                      Best{' '}
                      <strong className="text-amber-400">
                        {myProfile?.bestScore ?? 0}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                title="Sign out"
                aria-label="Sign out"
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg bg-[#17213E] border border-slate-700/70 text-slate-300 hover:text-red-300 text-xs shrink-0 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          )}
        </div>

        {/* View Tabs: Top 100 | This Week | Top 1000 | Top 50 Badges */}
        {user && (
          <div className="px-4 py-2.5 border-b border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-1.5 bg-[#0F1B3A]">
            <button
              type="button"
              onClick={() => setActiveTab('TOP_100')}
              className={`h-8 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'TOP_100'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#17213E] text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Top 100</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('WEEKLY')}
              className={`h-8 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'WEEKLY'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-[#17213E] text-slate-300 hover:text-white'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>This Week</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('TOP_1000')}
              className={`h-8 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'TOP_1000'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-[#17213E] text-slate-300 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Top 1000 ({entries.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('TOP_50_BADGES')}
              className={`h-8 rounded-lg text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                activeTab === 'TOP_50_BADGES'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-[#17213E] text-slate-300 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Top 50 Badges</span>
            </button>
          </div>
        )}

        {/* Leaderboard Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2">
          {!user ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Sign in above to view live global players, profile photos, player IDs, levels, and Top 50 badges.
            </div>
          ) : loading && entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-300">
              Loading global rankings...
            </div>
          ) : errorMsg ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-xs text-red-300">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadInitial(true)}
                className="h-8 px-3 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                Retry
              </button>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {activeTab === 'WEEKLY'
                ? 'No players active in the last 7 days yet. Play a round to top this week!'
                : 'No players ranked yet. Play a round to claim Rank #1!'}
            </div>
          ) : (
            <>
              {visibleRows.map(({ entry, displayRank, globalRank }) => {
                const isMe = user.uid === entry.uid;
                const badge = getTop50Badge(globalRank);
                return (
                  <div
                    key={entry.uid}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 border transition-colors ${
                      isMe
                        ? 'bg-amber-500/12 border-amber-400/60'
                        : displayRank <= 3
                          ? 'bg-[#17213E] border-amber-500/30'
                          : 'bg-[#17213E]/70 border-slate-700/50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 text-center font-mono-tabular text-xs font-bold shrink-0 ${
                          displayRank === 1
                            ? 'text-amber-300 text-sm'
                            : displayRank === 2
                              ? 'text-slate-200 text-sm'
                              : displayRank === 3
                                ? 'text-orange-300 text-sm'
                                : displayRank <= 50
                                  ? 'text-sky-300'
                                  : 'text-slate-400'
                        }`}
                      >
                        #{displayRank}
                      </span>

                      <PlayerAvatar
                        name={entry.displayName}
                        photoURL={entry.photoURL}
                        size="md"
                      />

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate max-w-[140px] sm:max-w-[190px]">
                            {entry.displayName}
                          </span>
                          <span className="text-[10px] font-mono-tabular text-slate-400 bg-[#091024]/70 px-1.5 py-0.5 rounded border border-slate-700/60">
                            {entry.playerCode}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-mono-tabular font-semibold">
                            Lv {entry.bestLevel}
                          </span>
                          {badge && <RankBadgePill rank={globalRank} />}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-tabular text-sm sm:text-base font-bold text-amber-400">
                        {entry.bestScore}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono-tabular">
                        {entry.gamesPlayed} runs
                      </div>
                    </div>
                  </div>
                );
              })}

              {activeTab === 'TOP_1000' && hasMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    className="h-9 px-4 rounded-xl bg-[#17213E] hover:bg-slate-700/70 border border-slate-600/80 text-xs font-semibold text-amber-300 disabled:opacity-50 transition-colors"
                  >
                    {loadingMore
                      ? 'Loading next 100...'
                      : `Load More Players (${entries.length + 1}–${Math.min(GLOBAL_MAX_USERS, entries.length + 100)})`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
