import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { rateCard } from '../utils/sm2';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';

const LEGACY_STORAGE_KEY = 'ecomprepp_2027_v1';
const USER_STORAGE_PREFIX = 'ecomprepp_2027_v1_';
const GUEST_STORAGE_KEY = 'ecomprepp_2027_v1_guest';

const DEFAULT_STATE = {
  theme: 'light',
  akaMastery: {},
  completedTasks: {},
  flashcardSrs: {},
  mcStats: {},
  quizHistory: [],
  openCaseProgress: {},
  podcastProgress: {},
  videoProgress: {},
  mockExamResults: {},
  gradeInputs: { ap1: 78, gp: 76, kuko: 80, wiso: 82, fg: 84 },
};

function mergeWithDefaults(parsed) {
  if (!parsed || typeof parsed !== 'object') return DEFAULT_STATE;
  return {
    ...DEFAULT_STATE,
    ...parsed,
    mockExamResults: { ...(parsed.mockExamResults || {}) },
    gradeInputs: { ...DEFAULT_STATE.gradeInputs, ...(parsed.gradeInputs || {}) },
  };
}

function readLocalState(key, fallbackKey = null) {
  try {
    const raw = localStorage.getItem(key) || (fallbackKey ? localStorage.getItem(fallbackKey) : null);
    if (!raw) return DEFAULT_STATE;
    return mergeWithDefaults(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
}

function writeLocalState(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Ignore quota errors cleanly
  }
}

const LearningContext = createContext(null);

export function LearningProvider({ children }) {
  const { user, isGuest, displayName } = useAuth();
  const [state, setState] = useState(() => readLocalState(GUEST_STORAGE_KEY, LEGACY_STORAGE_KEY));
  const [syncStatus, setSyncStatus] = useState('idle');

  const hydratedUserRef = useRef(null);
  const syncTimerRef = useRef(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const pushToCloud = useCallback(async (uid, name, payloadState) => {
    setSyncStatus('syncing');
    const { error } = await supabase.from('user_progress').upsert(
      {
        user_id: uid,
        display_name: name || '',
        progress_data: payloadState,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );
    if (error) {
      setSyncStatus('error');
      return false;
    }
    setSyncStatus('saved');
    return true;
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
  }, [state.theme]);

  useEffect(() => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    if (!user?.id) {
      hydratedUserRef.current = null;
      setSyncStatus('idle');
      if (isGuest) {
        setState(readLocalState(GUEST_STORAGE_KEY, LEGACY_STORAGE_KEY));
      } else {
        setState(readLocalState(GUEST_STORAGE_KEY, LEGACY_STORAGE_KEY));
      }
      return;
    }

    let cancelled = false;
    const userKey = `${USER_STORAGE_PREFIX}${user.id}`;
    const localInitial = readLocalState(userKey);
    hydratedUserRef.current = null;
    setState(localInitial);
    setSyncStatus('loading');

    supabase
      .from('user_progress')
      .select('progress_data, updated_at')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (cancelled) return;
        if (error) {
          hydratedUserRef.current = user.id;
          setSyncStatus('error');
          return;
        }

        const remoteData = data?.progress_data;
        if (remoteData && typeof remoteData === 'object' && Object.keys(remoteData).length > 0) {
          const merged = mergeWithDefaults(remoteData);
          setState(merged);
          writeLocalState(userKey, merged);
          hydratedUserRef.current = user.id;
          setSyncStatus('saved');
        } else {
          hydratedUserRef.current = user.id;
          await pushToCloud(user.id, displayName, localInitial);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id, isGuest, displayName, pushToCloud]);

  useEffect(() => {
    if (user?.id) {
      const userKey = `${USER_STORAGE_PREFIX}${user.id}`;
      writeLocalState(userKey, state);

      if (hydratedUserRef.current !== user.id) return;

      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      setSyncStatus('syncing');
      syncTimerRef.current = setTimeout(() => {
        syncTimerRef.current = null;
        pushToCloud(user.id, displayName, stateRef.current);
      }, 700);

      return () => {
        if (syncTimerRef.current) {
          clearTimeout(syncTimerRef.current);
          syncTimerRef.current = null;
        }
      };
    }

    if (isGuest) {
      writeLocalState(GUEST_STORAGE_KEY, state);
    }
  }, [state, user?.id, isGuest, displayName, pushToCloud]);

  const flushSync = useCallback(async () => {
    if (syncTimerRef.current) {
      clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (user?.id && hydratedUserRef.current === user.id) {
      await pushToCloud(user.id, displayName, stateRef.current);
    }
  }, [user?.id, displayName, pushToCloud]);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }));
  }, []);

  const setAkaMastery = useCallback((gebietId, level) => {
    setState((prev) => ({
      ...prev,
      akaMastery: { ...prev.akaMastery, [gebietId]: level },
    }));
  }, []);

  const toggleTask = useCallback((taskKey) => {
    setState((prev) => ({
      ...prev,
      completedTasks: {
        ...prev.completedTasks,
        [taskKey]: !prev.completedTasks[taskKey],
      },
    }));
  }, []);

  const reviewFlashcard = useCallback((cardId, quality) => {
    setState((prev) => {
      const nextCard = rateCard(prev.flashcardSrs[cardId], quality);
      return {
        ...prev,
        flashcardSrs: {
          ...prev.flashcardSrs,
          [cardId]: nextCard,
        },
      };
    });
  }, []);

  const recordMcAnswer = useCallback((qId, isCorrect) => {
    setState((prev) => {
      const cur = prev.mcStats[qId] || { correct: false, attempts: 0 };
      return {
        ...prev,
        mcStats: {
          ...prev.mcStats,
          [qId]: { correct: isCorrect, attempts: cur.attempts + 1 },
        },
      };
    });
  }, []);

  const addQuizSession = useCallback((session) => {
    setState((prev) => ({
      ...prev,
      quizHistory: [session, ...(prev.quizHistory || [])].slice(0, 30),
    }));
  }, []);

  const recordMockExamResult = useCallback((examId, result) => {
    setState((prev) => {
      const prevMap = prev.mockExamResults || {};
      const cur = prevMap[examId];
      const historyEntry = {
        percent: result.percent,
        grade: result.grade,
        passed: result.passed,
        mcEarned: result.mcEarned,
        mcMax: result.mcMax,
        openEarned: result.openEarned,
        openMax: result.openMax,
        durationUsedSec: result.durationUsedSec,
        date: result.date,
      };
      const bestPercent = cur ? Math.max(cur.bestPercent ?? 0, result.percent) : result.percent;
      const bestGrade = cur ? Math.min(cur.bestGrade ?? 6, result.grade) : result.grade;
      const passed = Boolean(cur?.passed || result.passed);
      return {
        ...prev,
        mockExamResults: {
          ...prevMap,
          [examId]: {
            bestPercent,
            bestGrade,
            passed,
            attempts: (cur?.attempts || 0) + 1,
            lastPercent: result.percent,
            lastGrade: result.grade,
            lastDate: result.date,
            lastDurationUsedSec: result.durationUsedSec,
            history: [historyEntry, ...(cur?.history || [])].slice(0, 10),
          },
        },
      };
    });
  }, []);

  const updateOpenCaseAnswer = useCallback((caseId, subCode, text) => {
    setState((prev) => {
      const cur = prev.openCaseProgress[caseId] || { answers: {}, rubrics: {} };
      return {
        ...prev,
        openCaseProgress: {
          ...prev.openCaseProgress,
          [caseId]: {
            ...cur,
            answers: { ...cur.answers, [subCode]: text },
          },
        },
      };
    });
  }, []);

  const toggleOpenCaseRubric = useCallback((caseId, rubricKey) => {
    setState((prev) => {
      const cur = prev.openCaseProgress[caseId] || { answers: {}, rubrics: {} };
      return {
        ...prev,
        openCaseProgress: {
          ...prev.openCaseProgress,
          [caseId]: {
            ...cur,
            rubrics: { ...cur.rubrics, [rubricKey]: !cur.rubrics[rubricKey] },
          },
        },
      };
    });
  }, []);

  const updatePodcastProgress = useCallback((epId, positionSec, completed) => {
    setState((prev) => {
      const cur = prev.podcastProgress[epId] || { positionSec: 0, completed: false };
      const nextCompleted = typeof completed === 'boolean' ? completed : cur.completed;
      const nextPos = typeof positionSec === 'number' ? positionSec : cur.positionSec;
      if (cur.completed === nextCompleted && Math.abs(cur.positionSec - nextPos) < 1) {
        return prev;
      }
      return {
        ...prev,
        podcastProgress: {
          ...prev.podcastProgress,
          [epId]: { positionSec: nextPos, completed: nextCompleted },
        },
      };
    });
  }, []);

  const toggleVideoWatched = useCallback((vidId, forceVal) => {
    setState((prev) => {
      const cur = prev.videoProgress[vidId] || { watched: false };
      const watched = typeof forceVal === 'boolean' ? forceVal : !cur.watched;
      return {
        ...prev,
        videoProgress: {
          ...prev.videoProgress,
          [vidId]: { watched },
        },
      };
    });
  }, []);

  const updateGradeInput = useCallback((field, val) => {
    const clean = Math.max(0, Math.min(100, Number(val) || 0));
    setState((prev) => ({
      ...prev,
      gradeInputs: { ...prev.gradeInputs, [field]: clean },
    }));
  }, []);

  const exportBackup = useCallback(() => {
    const payload = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), state }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EComPrep2027_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, [state]);

  const importBackup = useCallback((jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      const next = parsed.state || parsed;
      if (!next || typeof next !== 'object') return false;
      setState(mergeWithDefaults(next));
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetAllProgress = useCallback(() => {
    setState(DEFAULT_STATE);
  }, []);

  return (
    <LearningContext.Provider
      value={{
        state,
        syncStatus,
        flushSync,
        toggleTheme,
        setAkaMastery,
        toggleTask,
        reviewFlashcard,
        recordMcAnswer,
        addQuizSession,
        recordMockExamResult,
        updateOpenCaseAnswer,
        toggleOpenCaseRubric,
        updatePodcastProgress,
        toggleVideoWatched,
        updateGradeInput,
        exportBackup,
        importBackup,
        resetAllProgress,
      }}
    >
      {children}
    </LearningContext.Provider>
  );
}

export function useLearning() {
  const ctx = useContext(LearningContext);
  if (!ctx) throw new Error('useLearning must be used inside LearningProvider');
  return ctx;
}
