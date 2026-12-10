import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  QueryDocumentSnapshot,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  DocumentData,
} from 'firebase/firestore';
import {
  auth,
  db,
  derivePlayerCode,
  handleFirestoreError,
  MAX_LEVEL_VALUE,
  MAX_SCORE_VALUE,
  OperationType,
  sanitizeDisplayName,
  sanitizeEmail,
  sanitizePhotoURL,
} from '../firebase';

export interface GlobalLeaderboardEntry {
  uid: string;
  playerCode: string;
  displayName: string;
  photoURL: string;
  bestScore: number;
  bestLevel: number;
  lastScore: number;
  lastLevel: number;
  gamesPlayed: number;
  isPublic: boolean;
  updatedAtMs: number;
}

export interface Top50BadgeInfo {
  tier: 'rank1' | 'rank2' | 'rank3' | 'top10' | 'top50';
  label: string;
  shortLabel: string;
}

export function getTop50Badge(rank: number): Top50BadgeInfo | null {
  if (rank === 1) {
    return { tier: 'rank1', label: 'Grand Champion', shortLabel: '#1 Crown' };
  }
  if (rank === 2) {
    return { tier: 'rank2', label: 'Silver Legend', shortLabel: '#2 Silver' };
  }
  if (rank === 3) {
    return { tier: 'rank3', label: 'Bronze Hero', shortLabel: '#3 Bronze' };
  }
  if (rank >= 4 && rank <= 10) {
    return { tier: 'top10', label: 'Top 10 Elite', shortLabel: 'Top 10' };
  }
  if (rank >= 11 && rank <= 50) {
    return { tier: 'top50', label: 'Top 50 Pro', shortLabel: 'Top 50' };
  }
  return null;
}

export const GLOBAL_PAGE_SIZE = 100;
export const GLOBAL_MAX_USERS = 1000;
const CACHE_TTL_MS = 60_000;

interface LeaderboardCache {
  entries: GlobalLeaderboardEntry[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  fetchedAt: number;
}

let memoryCache: LeaderboardCache | null = null;

export function invalidateLeaderboardCache(): void {
  memoryCache = null;
}

function docToEntry(
  snap: QueryDocumentSnapshot<DocumentData> | { data: () => DocumentData | undefined; id: string }
): GlobalLeaderboardEntry | null {
  const data = snap.data();
  if (!data) return null;
  return {
    uid: typeof data.uid === 'string' ? data.uid : snap.id,
    playerCode:
      typeof data.playerCode === 'string'
        ? data.playerCode
        : derivePlayerCode(snap.id),
    displayName: sanitizeDisplayName(
      typeof data.displayName === 'string' ? data.displayName : 'Player'
    ),
    photoURL: sanitizePhotoURL(
      typeof data.photoURL === 'string' ? data.photoURL : ''
    ),
    bestScore: typeof data.bestScore === 'number' ? data.bestScore : 0,
    bestLevel: typeof data.bestLevel === 'number' ? data.bestLevel : 1,
    lastScore: typeof data.lastScore === 'number' ? data.lastScore : 0,
    lastLevel: typeof data.lastLevel === 'number' ? data.lastLevel : 1,
    gamesPlayed: typeof data.gamesPlayed === 'number' ? data.gamesPlayed : 0,
    isPublic: data.isPublic === true,
    updatedAtMs:
      typeof data.updatedAt?.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : 0,
  };
}

export async function ensureUserProfiles(
  user: User
): Promise<GlobalLeaderboardEntry> {
  const uid = user.uid;
  const displayName = sanitizeDisplayName(user.displayName);
  const photoURL = sanitizePhotoURL(user.photoURL);
  const email = sanitizeEmail(user.email);
  const playerCode = derivePlayerCode(uid);

  const privatePath = `users_private/${uid}`;
  const privateRef = doc(db, 'users_private', uid);

  let privateExists = false;
  let existingPrivate: DocumentData | undefined;
  try {
    const privSnap = await getDoc(privateRef);
    privateExists = privSnap.exists();
    existingPrivate = privSnap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (!privateExists) {
    try {
      await setDoc(privateRef, {
        uid,
        email,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, privatePath);
    }
  } else if (
    existingPrivate?.email !== email ||
    existingPrivate?.displayName !== displayName ||
    existingPrivate?.photoURL !== photoURL
  ) {
    try {
      await updateDoc(privateRef, {
        email,
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, privatePath);
    }
  }

  const publicPath = `leaderboard/${uid}`;
  const publicRef = doc(db, 'leaderboard', uid);

  let publicSnap;
  try {
    publicSnap = await getDoc(publicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicPath);
  }

  if (!publicSnap.exists()) {
    const createdEntry: GlobalLeaderboardEntry = {
      uid,
      playerCode,
      displayName,
      photoURL,
      bestScore: 0,
      bestLevel: 1,
      lastScore: 0,
      lastLevel: 1,
      gamesPlayed: 0,
      isPublic: true,
      updatedAtMs: Date.now(),
    };
    try {
      await setDoc(publicRef, {
        uid,
        playerCode,
        displayName,
        photoURL,
        bestScore: 0,
        bestLevel: 1,
        lastScore: 0,
        lastLevel: 1,
        gamesPlayed: 0,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      invalidateLeaderboardCache();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, publicPath);
    }
    return createdEntry;
  }

  const existing = docToEntry(publicSnap);
  if (
    existing &&
    (existing.displayName !== displayName || existing.photoURL !== photoURL)
  ) {
    try {
      await updateDoc(publicRef, {
        displayName,
        photoURL,
        updatedAt: serverTimestamp(),
      });
      invalidateLeaderboardCache();
      return {
        ...existing,
        displayName,
        photoURL,
        updatedAtMs: Date.now(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, publicPath);
    }
  }

  return (
    existing ?? {
      uid,
      playerCode,
      displayName,
      photoURL,
      bestScore: 0,
      bestLevel: 1,
      lastScore: 0,
      lastLevel: 1,
      gamesPlayed: 0,
      isPublic: true,
      updatedAtMs: Date.now(),
    }
  );
}

export async function submitGlobalRun(
  user: User,
  runScore: number,
  runLevel: number
): Promise<GlobalLeaderboardEntry> {
  const uid = user.uid;
  const safeScore = Math.max(
    0,
    Math.min(MAX_SCORE_VALUE, Math.round(runScore))
  );
  const safeLevel = Math.max(1, Math.min(MAX_LEVEL_VALUE, Math.round(runLevel)));
  const displayName = sanitizeDisplayName(user.displayName);
  const photoURL = sanitizePhotoURL(user.photoURL);
  const playerCode = derivePlayerCode(uid);

  const publicPath = `leaderboard/${uid}`;
  const publicRef = doc(db, 'leaderboard', uid);

  let snap;
  try {
    snap = await getDoc(publicRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, publicPath);
  }

  if (!snap.exists()) {
    await ensureUserProfiles(user);
    try {
      snap = await getDoc(publicRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, publicPath);
    }
  }

  const existing = snap.exists() ? docToEntry(snap) : null;
  if (!existing) {
    const created: GlobalLeaderboardEntry = {
      uid,
      playerCode,
      displayName,
      photoURL,
      bestScore: safeScore,
      bestLevel: safeLevel,
      lastScore: safeScore,
      lastLevel: safeLevel,
      gamesPlayed: 1,
      isPublic: true,
      updatedAtMs: Date.now(),
    };
    try {
      await setDoc(publicRef, {
        uid,
        playerCode,
        displayName,
        photoURL,
        bestScore: safeScore,
        bestLevel: safeLevel,
        lastScore: safeScore,
        lastLevel: safeLevel,
        gamesPlayed: 1,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      invalidateLeaderboardCache();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, publicPath);
    }
    return created;
  }

  const nextBestScore = Math.max(existing.bestScore, safeScore);
  const nextBestLevel = Math.max(existing.bestLevel, safeLevel);
  const nextGamesPlayed = Math.min(1000000, existing.gamesPlayed + 1);

  try {
    await updateDoc(publicRef, {
      displayName,
      photoURL,
      bestScore: nextBestScore,
      bestLevel: nextBestLevel,
      lastScore: safeScore,
      lastLevel: safeLevel,
      gamesPlayed: nextGamesPlayed,
      updatedAt: serverTimestamp(),
    });
    invalidateLeaderboardCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, publicPath);
  }

  return {
    ...existing,
    displayName,
    photoURL,
    bestScore: nextBestScore,
    bestLevel: nextBestLevel,
    lastScore: safeScore,
    lastLevel: safeLevel,
    gamesPlayed: nextGamesPlayed,
    updatedAtMs: Date.now(),
  };
}

export interface LeaderboardPageResult {
  entries: GlobalLeaderboardEntry[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
  fromCache: boolean;
}

export async function fetchGlobalLeaderboardInitial(
  forceRefresh: boolean = false
): Promise<LeaderboardPageResult> {
  if (!auth.currentUser) {
    return { entries: [], lastDoc: null, hasMore: false, fromCache: false };
  }

  if (
    !forceRefresh &&
    memoryCache &&
    Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS
  ) {
    return {
      entries: memoryCache.entries,
      lastDoc: memoryCache.lastDoc,
      hasMore: memoryCache.hasMore,
      fromCache: true,
    };
  }

  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('bestScore', '>=', 0),
      where('bestScore', '<=', MAX_SCORE_VALUE),
      orderBy('bestScore', 'desc'),
      limit(GLOBAL_PAGE_SIZE)
    );
    const snap = await getDocs(q);
    const entries: GlobalLeaderboardEntry[] = [];
    for (const d of snap.docs) {
      const parsed = docToEntry(d);
      if (parsed) entries.push(parsed);
    }
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    const hasMore =
      snap.docs.length === GLOBAL_PAGE_SIZE &&
      entries.length < GLOBAL_MAX_USERS;

    memoryCache = {
      entries,
      lastDoc,
      hasMore,
      fetchedAt: Date.now(),
    };

    return { entries, lastDoc, hasMore, fromCache: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchGlobalLeaderboardNextPage(
  currentEntries: GlobalLeaderboardEntry[],
  cursor: QueryDocumentSnapshot<DocumentData> | null
): Promise<LeaderboardPageResult> {
  if (!auth.currentUser || !cursor || currentEntries.length >= GLOBAL_MAX_USERS) {
    return {
      entries: currentEntries,
      lastDoc: cursor,
      hasMore: false,
      fromCache: false,
    };
  }

  const remainingAllowed = GLOBAL_MAX_USERS - currentEntries.length;
  const pageLimit = Math.min(GLOBAL_PAGE_SIZE, remainingAllowed);
  const path = 'leaderboard';

  try {
    const q = query(
      collection(db, path),
      where('bestScore', '>=', 0),
      where('bestScore', '<=', MAX_SCORE_VALUE),
      orderBy('bestScore', 'desc'),
      startAfter(cursor),
      limit(pageLimit)
    );
    const snap = await getDocs(q);
    const nextBatch: GlobalLeaderboardEntry[] = [];
    for (const d of snap.docs) {
      const parsed = docToEntry(d);
      if (parsed) nextBatch.push(parsed);
    }

    const merged = [...currentEntries, ...nextBatch].slice(0, GLOBAL_MAX_USERS);
    const lastDoc =
      snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : cursor;
    const hasMore =
      snap.docs.length === pageLimit && merged.length < GLOBAL_MAX_USERS;

    memoryCache = {
      entries: merged,
      lastDoc,
      hasMore,
      fetchedAt: Date.now(),
    };

    return { entries: merged, lastDoc, hasMore, fromCache: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
