import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { rateCard } from '../utils/sm2';

const STORAGE_KEY = 'ecomprepp_2027_v1';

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
  gradeInputs: { ap1: 78, gp: 76, kuko: 80, wiso: 82, fg: 84 },
};

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      gradeInputs: { ...DEFAULT_STATE.gradeInputs, ...(parsed.gradeInputs || {}) },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

const LearningContext = createContext(null);

export function LearningProvider({ children }) {
  const [state, setState] = useState(loadInitialState);

  useEffect(() => {
    document.documentElement.dataset.theme = state.theme === 'dark' ? 'dark' : 'light';
  }, [state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [state]);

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
      setState({
        ...DEFAULT_STATE,
        ...next,
        gradeInputs: { ...DEFAULT_STATE.gradeInputs, ...(next.gradeInputs || {}) },
      });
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
        toggleTheme,
        setAkaMastery,
        toggleTask,
        reviewFlashcard,
        recordMcAnswer,
        addQuizSession,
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
