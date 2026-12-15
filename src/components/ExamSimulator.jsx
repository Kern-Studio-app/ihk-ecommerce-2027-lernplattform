import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import examData from '../data/examArchive.json';
import mockExamsData from '../data/mockExams.json';
import { useLearning } from '../context/LearningContext';
import { pointsToGrade } from '../utils/ihkGrading';

const ACTIVE_SESSION_KEY = 'ecomprepp_active_mock_exam_v1';

function formatTimerClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatDurationMinutes(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} Min. ${String(r).padStart(2, '0')} Sek.`;
}

function isMcAnswerCorrect(q, ans) {
  if (!ans) return false;
  if (q.type === 'numeric') {
    const raw = String(ans.num ?? '').trim().replace(',', '.');
    if (!raw) return false;
    const val = Number(raw);
    if (!Number.isFinite(val)) return false;
    return Math.abs(val - q.correctNumber) <= (q.tolerance ?? 0.05);
  }
  const picked = [...(ans.indices || [])].sort((a, b) => a - b);
  const target = [...(q.correctIndices || [])].sort((a, b) => a - b);
  return picked.length === target.length && picked.every((v, i) => v === target[i]);
}

function isStepAnswered(step, answers, openAnswers) {
  if (!step) return false;
  if (step.kind === 'mc') {
    const a = answers[step.item.id];
    if (step.item.type === 'numeric') {
      return String(a?.num ?? '').trim().length > 0;
    }
    return (a?.indices?.length || 0) > 0;
  }
  const c = step.item;
  return (c.subtasks || []).some((sub) => String(openAnswers[`${c.id}-${sub.code}`] ?? '').trim().length > 0);
}

function readStoredSession() {
  try {
    const raw = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.examId ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredSession(payload) {
  try {
    if (!payload) {
      sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    } else {
      sessionStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(payload));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export default function ExamSimulator() {
  const { state, recordMcAnswer, recordMockExamResult } = useLearning();

  const questionMap = useMemo(() => {
    const all = [...examData.mcQuestions, ...(mockExamsData.extraQuestions || [])];
    return new Map(all.map((q) => [q.id, q]));
  }, []);

  const openCaseMap = useMemo(() => new Map(examData.openCases.map((c) => [c.id, c])), []);

  const exams = mockExamsData.exams || [];

  const [areaFilter, setAreaFilter] = useState('all');
  const [view, setView] = useState('list'); // 'list' | 'briefing' | 'running' | 'result'
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || 'exam-01');
  const [timeScale, setTimeScale] = useState('full'); // 'full' | 'half'
  const [storedSession, setStoredSession] = useState(() => readStoredSession());

  // Running exam state
  const [activeExamId, setActiveExamId] = useState(null);
  const [answers, setAnswers] = useState({});
  const [openAnswers, setOpenAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const [currentStep, setCurrentStep] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [paused, setPaused] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  // Result & self-grading state
  const [rubricChecks, setRubricChecks] = useState({});
  const [durationUsedSec, setDurationUsedSec] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);
  const [showMcReview, setShowMcReview] = useState(false);

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === (activeExamId || selectedExamId)) || exams[0],
    [exams, activeExamId, selectedExamId]
  );

  const buildExamItems = useCallback(
    (exam) => {
      if (!exam) return { mcItems: [], openItems: [], steps: [], mcMax: 0, openMax: 0 };
      const mcItems = (exam.mcIds || []).map((id) => questionMap.get(id)).filter(Boolean);
      const openItems = (exam.openCaseIds || []).map((id) => openCaseMap.get(id)).filter(Boolean);
      const steps = [
        ...mcItems.map((item, idx) => ({ kind: 'mc', label: String(idx + 1), item })),
        ...openItems.map((item, idx) => ({ kind: 'open', label: `F${idx + 1}`, item })),
      ];
      const mcMax = mcItems.reduce((sum, q) => sum + (q.points || 1), 0);
      const openMax = openItems.reduce((sum, c) => sum + (c.points || 0), 0);
      return { mcItems, openItems, steps, mcMax, openMax };
    },
    [questionMap, openCaseMap]
  );

  const activeItems = useMemo(() => buildExamItems(selectedExam), [buildExamItems, selectedExam]);

  const filteredExams = useMemo(() => {
    if (areaFilter === 'all') return exams;
    return exams.filter((e) => e.area === areaFilter);
  }, [exams, areaFilter]);

  const passedCount = useMemo(
    () => exams.filter((e) => state.mockExamResults?.[e.id]?.passed).length,
    [exams, state.mockExamResults]
  );

  // Persist running session cleanly
  useEffect(() => {
    if (view !== 'running' || !activeExamId) return;
    const payload = {
      examId: activeExamId,
      answers,
      openAnswers,
      flags,
      secondsLeft,
      totalSeconds,
      currentStep,
      timeScale,
    };
    writeStoredSession(payload);
    setStoredSession(payload);
  }, [view, activeExamId, answers, openAnswers, flags, secondsLeft, totalSeconds, currentStep, timeScale]);

  const submitExam = useCallback(
    (wasTimedOut = false) => {
      const exam = exams.find((e) => e.id === activeExamId);
      if (!exam) return;
      const { mcItems, openItems, mcMax, openMax } = buildExamItems(exam);

      let mcEarned = 0;
      for (const q of mcItems) {
        const ok = isMcAnswerCorrect(q, answers[q.id]);
        if (ok) mcEarned += q.points || 1;
        recordMcAnswer(q.id, ok);
      }

      const used = Math.max(0, totalSeconds - secondsLeft);
      setDurationUsedSec(used);
      setTimedOut(wasTimedOut);
      setPaused(false);
      setConfirmSubmit(false);
      setRubricChecks({});
      setShowMcReview(false);
      writeStoredSession(null);
      setStoredSession(null);

      if (openItems.length === 0) {
        const pct = mcMax > 0 ? Math.round((mcEarned / mcMax) * 100) : 0;
        const gr = pointsToGrade(pct);
        recordMockExamResult(exam.id, {
          percent: pct,
          grade: gr.grade,
          passed: pct >= 50,
          mcEarned: Number(mcEarned.toFixed(1)),
          mcMax: Number(mcMax.toFixed(1)),
          openEarned: 0,
          openMax: 0,
          durationUsedSec: used,
          date: new Date().toLocaleDateString('de-DE'),
        });
        setResultSaved(true);
      } else {
        setResultSaved(false);
      }

      setView('result');
    },
    [exams, activeExamId, buildExamItems, answers, totalSeconds, secondsLeft, recordMcAnswer, recordMockExamResult]
  );

  const submitExamRef = useRef(submitExam);
  submitExamRef.current = submitExam;

  // Live countdown timer while running & unpaused
  useEffect(() => {
    if (view !== 'running' || paused) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          setTimeout(() => submitExamRef.current(true), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [view, paused]);

  const openBriefing = (examId) => {
    setSelectedExamId(examId);
    setActiveExamId(null);
    setTimeScale('full');
    setView('briefing');
  };

  const startFreshExam = (exam) => {
    const mins = timeScale === 'half' ? Math.max(15, Math.round(exam.durationMinutes / 2)) : exam.durationMinutes;
    const secs = mins * 60;
    setActiveExamId(exam.id);
    setAnswers({});
    setOpenAnswers({});
    setFlags({});
    setCurrentStep(0);
    setSecondsLeft(secs);
    setTotalSeconds(secs);
    setPaused(false);
    setConfirmSubmit(false);
    setRubricChecks({});
    setResultSaved(false);
    setView('running');
  };

  const resumeStoredSession = () => {
    if (!storedSession) return;
    setSelectedExamId(storedSession.examId);
    setActiveExamId(storedSession.examId);
    setAnswers(storedSession.answers || {});
    setOpenAnswers(storedSession.openAnswers || {});
    setFlags(storedSession.flags || {});
    setCurrentStep(storedSession.currentStep || 0);
    setSecondsLeft(storedSession.secondsLeft || 60);
    setTotalSeconds(storedSession.totalSeconds || 3600);
    setTimeScale(storedSession.timeScale || 'full');
    setPaused(false);
    setConfirmSubmit(false);
    setView('running');
  };

  const discardStoredSession = () => {
    writeStoredSession(null);
    setStoredSession(null);
  };

  const toggleOption = (q, optIdx) => {
    setAnswers((prev) => {
      const cur = prev[q.id]?.indices || [];
      const next =
        q.type === 'multi'
          ? cur.includes(optIdx)
            ? cur.filter((x) => x !== optIdx)
            : [...cur, optIdx]
          : [optIdx];
      return { ...prev, [q.id]: { indices: next } };
    });
  };

  const setNumericAnswer = (q, val) => {
    setAnswers((prev) => ({ ...prev, [q.id]: { num: val } }));
  };

  const toggleFlag = (stepKey) => {
    setFlags((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));
  };

  // Live scoring computation for result screen
  const resultMetrics = useMemo(() => {
    if (view !== 'result' || !selectedExam) return null;
    const { mcItems, openItems, mcMax, openMax } = activeItems;
    let mcEarned = 0;
    let mcCorrectCount = 0;
    for (const q of mcItems) {
      if (isMcAnswerCorrect(q, answers[q.id])) {
        mcEarned += q.points || 1;
        mcCorrectCount += 1;
      }
    }

    let openEarned = 0;
    for (const c of openItems) {
      for (const sub of c.subtasks || []) {
        const list = sub.rubricChecklist || [];
        if (list.length === 0) continue;
        const checked = list.filter((_, ri) => rubricChecks[`${c.id}-${sub.code}-${ri}`]).length;
        openEarned += (sub.points * checked) / list.length;
      }
    }

    const totalMax = mcMax + openMax;
    const totalEarned = mcEarned + openEarned;
    const percent = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;
    const gradeInfo = pointsToGrade(percent);
    return {
      mcEarned: Number(mcEarned.toFixed(1)),
      mcMax: Number(mcMax.toFixed(1)),
      mcCorrectCount,
      mcTotalCount: mcItems.length,
      openEarned: Number(openEarned.toFixed(1)),
      openMax: Number(openMax.toFixed(1)),
      totalEarned: Number(totalEarned.toFixed(1)),
      totalMax: Number(totalMax.toFixed(1)),
      percent,
      gradeInfo,
      passed: percent >= 50,
    };
  }, [view, selectedExam, activeItems, answers, rubricChecks]);

  const handleSaveOpenResult = () => {
    if (!selectedExam || !resultMetrics) return;
    recordMockExamResult(selectedExam.id, {
      percent: resultMetrics.percent,
      grade: resultMetrics.gradeInfo.grade,
      passed: resultMetrics.passed,
      mcEarned: resultMetrics.mcEarned,
      mcMax: resultMetrics.mcMax,
      openEarned: resultMetrics.openEarned,
      openMax: resultMetrics.openMax,
      durationUsedSec,
      date: new Date().toLocaleDateString('de-DE'),
    });
    setResultSaved(true);
  };

  // ======================== 1. LIST VIEW ========================
  if (view === 'list') {
    const resumeExam = storedSession ? exams.find((e) => e.id === storedSession.examId) : null;
    return (
      <div className="view-stack">
        {resumeExam && (
          <div className="callout amber" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div>
              <strong>Laufende Prüfung pausiert: {resumeExam.code} · {resumeExam.title}</strong>
              <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                Restzeit: <span className="mono">{formatTimerClock(storedSession.secondsLeft)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button id="sim-resume-btn" type="button" className="btn btn-primary btn-sm" onClick={resumeStoredSession}>
                <Play size={14} />
                Fortsetzen
              </button>
              <button id="sim-discard-btn" type="button" className="btn btn-sm" onClick={discardStoredSession}>
                Verwerfen
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div className="chip-row" role="group" aria-label="Prüfungen nach Bereich filtern">
            {[
              { id: 'all', label: `Alle (${exams.length})` },
              { id: 'gp', label: 'Geschäftsprozesse (4)' },
              { id: 'kuko', label: 'Kundenkommunikation (3)' },
              { id: 'wiso', label: 'WiSo (2)' },
              { id: 'mix', label: 'Generalprobe (1)' },
            ].map((f) => (
              <button
                key={f.id}
                id={`sim-filter-${f.id}`}
                type="button"
                className={`chip ${areaFilter === f.id ? 'active' : ''}`}
                onClick={() => setAreaFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', fontWeight: 500 }}>
            <span className="mono" style={{ fontWeight: 600, color: 'var(--ink)' }}>{passedCount} / {exams.length}</span> Prüfungen bestanden
          </span>
        </div>

        <section className="exam-list" aria-label="10 IHK Abschlussprüfungen mit Zeitlimit">
          {filteredExams.map((exam) => {
            const res = state.mockExamResults?.[exam.id];
            const openCnt = exam.openCaseIds?.length || 0;
            const mcCnt = exam.mcIds?.length || 0;
            return (
              <article key={exam.id} className="exam-row">
                <div className="exam-row-main">
                  <div className="exam-row-meta">
                    <span className="badge badge-primary mono">{exam.code}</span>
                    <span className="badge">{exam.areaLabel}</span>
                    <span className="badge mono">
                      <Clock size={12} />
                      {exam.durationMinutes} Min.
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{exam.difficulty}</span>
                  </div>
                  <h3 style={{ marginTop: 6 }}>{exam.title}</h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{exam.description}</p>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 6 }}>
                    Umfang: {mcCnt} {openCnt > 0 ? `MC-/Rechenaufgaben + ${openCnt} offene Handlungssituationen` : 'gebundene Aufgaben (Original-WiSo-Format)'}
                  </div>
                </div>

                <div className="exam-row-actions">
                  {res && (
                    <div style={{ textAlign: 'right' }}>
                      <span className={`badge ${res.passed ? 'badge-teal' : 'badge-danger'}`}>
                        {res.passed ? 'Bestanden' : 'Nicht bestanden'} · {res.bestPercent} % · Note {res.bestGrade}
                      </span>
                      <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                        {res.attempts}× absolviert · zuletzt {res.lastDate}
                      </div>
                    </div>
                  )}
                  <button
                    id={`sim-open-${exam.id}`}
                    type="button"
                    className={`btn btn-sm ${res ? '' : 'btn-primary'}`}
                    onClick={() => openBriefing(exam.id)}
                  >
                    <Play size={14} />
                    {res ? 'Wiederholen' : 'Starten'}
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </div>
    );
  }

  // ======================== 2. BRIEFING VIEW ========================
  if (view === 'briefing' && selectedExam) {
    const sprintMinutes = Math.max(15, Math.round(selectedExam.durationMinutes / 2));
    const totalPts = activeItems.mcMax + activeItems.openMax;
    return (
      <section className="card" style={{ maxWidth: 740 }} aria-label="Prüfungs-Briefing">
        <button id="sim-briefing-back" type="button" className="btn btn-sm" style={{ marginBottom: 16 }} onClick={() => setView('list')}>
          <ArrowLeft size={15} />
          Alle 10 Prüfungen
        </button>

        <div className="chip-row" style={{ marginBottom: 10 }}>
          <span className="badge badge-primary mono">{selectedExam.code}</span>
          <span className="badge">{selectedExam.areaLabel}</span>
          <span className="badge">{selectedExam.difficulty}</span>
        </div>

        <h2>{selectedExam.title}</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 8 }}>{selectedExam.description}</p>

        <div className="metric-strip" style={{ marginTop: 18 }}>
          <div className="metric-cell">
            <span className="stat-label">Offizielles Zeitlimit</span>
            <span className="stat-value">{selectedExam.durationMinutes} Min.</span>
          </div>
          <div className="metric-cell">
            <span className="stat-label">Teil A (MC / Rechnen)</span>
            <span className="stat-value">{activeItems.mcItems.length} Aufg.</span>
          </div>
          <div className="metric-cell">
            <span className="stat-label">Teil B (Offene Fälle)</span>
            <span className="stat-value">{activeItems.openItems.length} Fälle</span>
          </div>
          <div className="metric-cell">
            <span className="stat-label">Gesamtpunktzahl</span>
            <span className="stat-value">{totalPts.toFixed(0)} Pkt.</span>
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <div className="field-label" style={{ marginBottom: 6 }}>Zeitmodus wählen</div>
          <div className="chip-row">
            <button
              id="sim-time-full"
              type="button"
              className={`chip ${timeScale === 'full' ? 'active' : ''}`}
              onClick={() => setTimeScale('full')}
            >
              Originalzeit ({selectedExam.durationMinutes} Min.)
            </button>
            <button
              id="sim-time-half"
              type="button"
              className={`chip ${timeScale === 'half' ? 'active' : ''}`}
              onClick={() => setTimeScale('half')}
            >
              Sprint-Modus ({sprintMinutes} Min.)
            </button>
          </div>
        </div>

        <div className="callout" style={{ marginTop: 18 }}>
          <strong style={{ display: 'block', marginBottom: 4 }}>So läuft die Simulation ab:</strong>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 3 }}>
            <li>Der Countdown startet sofort und gibt automatisch ab, wenn 00:00 erreicht wird.</li>
            <li>Während der Prüfung werden keine Lösungen oder Hinweise angezeigt (du kannst Aufgaben markieren und beliebig springen).</li>
            <li>Nach Abgabe werden alle MC-/Rechenaufgaben automatisch benotet{activeItems.openItems.length > 0 ? '; offene Fälle bewertest du direkt mit der offiziellen IHK-Checkliste' : ''}.</li>
          </ul>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button id="sim-start-btn" type="button" className="btn btn-primary" onClick={() => startFreshExam(selectedExam)}>
            <Play size={16} />
            Prüfung jetzt starten
          </button>
        </div>
      </section>
    );
  }

  // ======================== 3. RUNNING VIEW ========================
  if (view === 'running' && selectedExam) {
    const steps = activeItems.steps;
    const step = steps[currentStep] || steps[0];
    const answeredCount = steps.filter((s) => isStepAnswered(s, answers, openAnswers)).length;
    const unansweredCount = steps.length - answeredCount;
    const timerTone = secondsLeft <= 180 ? 'is-danger' : secondsLeft <= 600 ? 'is-warn' : '';

    return (
      <div className="view-stack">
        {/* Sticky Exam Bar */}
        <div className="exam-sim-bar">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
              {selectedExam.code} · {selectedExam.areaLabel}
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.94rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {selectedExam.title}
            </div>
          </div>

          <div className="exam-sim-bar-right">
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              <span className="mono" style={{ fontWeight: 600 }}>{answeredCount}/{steps.length}</span> bearbeitet
            </span>

            <span className={`exam-timer-pill mono ${timerTone}`} aria-live="polite">
              <Clock size={14} />
              {formatTimerClock(secondsLeft)}
            </span>

            <button
              id="sim-pause-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play size={14} /> : <Pause size={14} />}
              {paused ? 'Fortsetzen' : 'Pause'}
            </button>

            <button
              id="sim-submit-trigger"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (unansweredCount > 0) setConfirmSubmit(true);
                else submitExam(false);
              }}
            >
              Prüfung abgeben
            </button>
          </div>
        </div>

        {confirmSubmit && (
          <div className="callout amber" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <span>
              Es sind noch <strong>{unansweredCount}</strong> Aufgaben unbeantwortet. Trotzdem jetzt abgeben?
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button id="sim-submit-confirm" type="button" className="btn btn-primary btn-sm" onClick={() => submitExam(false)}>
                Ja, endgültig abgeben
              </button>
              <button id="sim-submit-cancel" type="button" className="btn btn-sm" onClick={() => setConfirmSubmit(false)}>
                Weiterarbeiten
              </button>
            </div>
          </div>
        )}

        {paused ? (
          <section className="card" style={{ textAlign: 'center', padding: '48px 24px' }}>
            <h2 style={{ marginBottom: 8 }}>Prüfung pausiert</h2>
            <p style={{ color: 'var(--ink-secondary)', marginBottom: 18 }}>
              Der Timer steht bei <strong className="mono">{formatTimerClock(secondsLeft)}</strong>. Aufgaben sind während der Pause ausgeblendet.
            </p>
            <button id="sim-resume-overlay-btn" type="button" className="btn btn-primary" onClick={() => setPaused(false)}>
              <Play size={16} />
              Prüfung fortsetzen
            </button>
          </section>
        ) : (
          <>
            {/* Navigator */}
            <div className="exam-palette" role="navigation" aria-label="Aufgaben-Navigator">
              {steps.map((s, idx) => {
                const key = `${s.kind}-${s.item.id}`;
                const done = isStepAnswered(s, answers, openAnswers);
                const flagged = !!flags[key];
                const active = idx === currentStep;
                return (
                  <button
                    key={key}
                    id={`sim-nav-${idx}`}
                    type="button"
                    className={`exam-pill ${active ? 'active' : ''} ${done ? 'done' : ''} ${flagged ? 'flagged' : ''}`}
                    onClick={() => setCurrentStep(idx)}
                    title={s.kind === 'mc' ? `Aufgabe ${s.label}` : `Offener Fall ${s.label}`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            {/* Active Step Content */}
            {step?.kind === 'mc' && (
              <section className="card" aria-label="Prüfungsaufgabe">
                {(() => {
                  const q = step.item;
                  const ans = answers[q.id];
                  const flagKey = `mc-${q.id}`;
                  const isFlagged = !!flags[flagKey];
                  return (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                        <div className="chip-row">
                          <span className="badge badge-primary">Aufgabe {step.label} von {steps.length}</span>
                          <span className="badge">{q.akaCode}</span>
                          <span className="badge mono">{q.points} Pkt.</span>
                        </div>
                        <button
                          id={`sim-flag-${q.id}`}
                          type="button"
                          className={`btn btn-sm ${isFlagged ? 'btn-amber' : ''}`}
                          onClick={() => toggleFlag(flagKey)}
                        >
                          <Flag size={14} />
                          {isFlagged ? 'Markiert' : 'Markieren'}
                        </button>
                      </div>

                      <h2 style={{ fontSize: '1.12rem', marginBottom: 10 }}>{q.question}</h2>
                      {q.type === 'multi' && (
                        <p style={{ fontSize: '0.84rem', color: 'var(--accent-amber-ink)', fontWeight: 600, marginBottom: 12 }}>
                          Mehrfachauswahl: Wähle {q.correctIndices.length} richtige Aussagen aus.
                        </p>
                      )}

                      {q.type === 'numeric' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 320, marginBottom: 16 }}>
                          <input
                            id={`sim-num-${q.id}`}
                            type="text"
                            inputMode="decimal"
                            className="input mono"
                            placeholder="Ergebnis eingeben…"
                            value={ans?.num ?? ''}
                            onChange={(e) => setNumericAnswer(q, e.target.value)}
                          />
                          {q.unit && <strong className="mono">{q.unit}</strong>}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 18 }}>
                          {(q.options || []).map((opt, oi) => {
                            const selected = (ans?.indices || []).includes(oi);
                            return (
                              <button
                                key={oi}
                                id={`sim-opt-${q.id}-${oi}`}
                                type="button"
                                className={`quiz-option ${selected ? 'selected' : ''}`}
                                onClick={() => toggleOption(q, oi)}
                              >
                                <span className="mono" style={{ fontWeight: 600, minWidth: 22 }}>
                                  {String.fromCharCode(65 + oi)})
                                </span>
                                <span>{opt}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  );
                })()}
              </section>
            )}

            {step?.kind === 'open' && (
              <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }} aria-label="Offene Handlungssituation">
                {(() => {
                  const c = step.item;
                  const flagKey = `open-${c.id}`;
                  const isFlagged = !!flags[flagKey];
                  return (
                    <>
                      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                        <div className="chip-row">
                          <span className="badge badge-primary">Teil B · Handlungssituation {step.label}</span>
                          <span className="badge">{c.akaCode}</span>
                          <span className="badge mono">{c.points} Punkte</span>
                        </div>
                        <button
                          id={`sim-flag-${c.id}`}
                          type="button"
                          className={`btn btn-sm ${isFlagged ? 'btn-amber' : ''}`}
                          onClick={() => toggleFlag(flagKey)}
                        >
                          <Flag size={14} />
                          {isFlagged ? 'Markiert' : 'Markieren'}
                        </button>
                      </div>

                      <h2>{c.title}</h2>
                      <div className="callout">{c.situation}</div>

                      {(c.subtasks || []).map((sub) => {
                        const aKey = `${c.id}-${sub.code}`;
                        return (
                          <div key={sub.code} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span className="badge badge-primary mono">Aufgabe {sub.code}</span>
                              <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 600 }}>{sub.points} Punkte</span>
                            </div>
                            <p style={{ fontWeight: 600 }}>{sub.prompt}</p>
                            <textarea
                              id={`sim-open-input-${aKey}`}
                              className="textarea"
                              placeholder="Schreibe hier deine Ausarbeitung / deinen Rechenweg auf…"
                              value={openAnswers[aKey] || ''}
                              onChange={(e) => setOpenAnswers((prev) => ({ ...prev, [aKey]: e.target.value }))}
                            />
                          </div>
                        );
                      })}
                    </>
                  );
                })()}
              </section>
            )}

            {/* Step Navigation Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
              <button
                id="sim-prev-step"
                type="button"
                className="btn"
                disabled={currentStep === 0}
                onClick={() => setCurrentStep((i) => Math.max(0, i - 1))}
              >
                Vorherige Aufgabe
              </button>

              {currentStep < steps.length - 1 ? (
                <button
                  id="sim-next-step"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCurrentStep((i) => Math.min(steps.length - 1, i + 1))}
                >
                  Nächste Aufgabe
                </button>
              ) : (
                <button
                  id="sim-finish-last"
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (unansweredCount > 0) setConfirmSubmit(true);
                    else submitExam(false);
                  }}
                >
                  Prüfung abgeben
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  // ======================== 4. RESULT & SELF-GRADING VIEW ========================
  if (view === 'result' && selectedExam && resultMetrics) {
    const { mcItems, openItems } = activeItems;
    const isSperrklausel = resultMetrics.percent < 30;
    return (
      <div className="view-stack">
        <section className="card" aria-label="Prüfungsauswertung">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}>
            <div>
              <div className="chip-row" style={{ marginBottom: 8 }}>
                <span className="badge badge-primary mono">{selectedExam.code}</span>
                <span className={`badge ${resultMetrics.passed ? 'badge-teal' : 'badge-danger'}`}>
                  {resultMetrics.passed ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                  {resultMetrics.passed ? 'BESTANDEN' : 'NICHT BESTANDEN'}
                </span>
                {timedOut && <span className="badge badge-amber">Zeit abgelaufen</span>}
                {resultSaved && <span className="badge badge-teal">Gespeichert</span>}
              </div>

              <h2>
                {resultMetrics.percent} % · Note {resultMetrics.gradeInfo.grade} ({resultMetrics.gradeInfo.label})
              </h2>
              <p style={{ color: 'var(--ink-secondary)', marginTop: 4 }}>
                {resultMetrics.totalEarned} von {resultMetrics.totalMax} Punkten · Verbrauchte Zeit: {formatDurationMinutes(durationUsedSec)}
              </p>
              {isSperrklausel && (
                <p style={{ color: 'var(--accent-danger-ink)', fontSize: '0.86rem', fontWeight: 600, marginTop: 6 }}>
                  Achtung Sperrklausel: Unter 30 % (Note 6) wäre eine gesamte IHK-AP2 nicht bestanden!
                </p>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {openItems.length > 0 && (
                <button
                  id="sim-save-result-btn"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSaveOpenResult}
                >
                  <Save size={15} />
                  {resultSaved ? 'Bewertung aktualisieren' : 'Ergebnis speichern'}
                </button>
              )}
              <button id="sim-retry-btn" type="button" className="btn btn-sm" onClick={() => openBriefing(selectedExam.id)}>
                <RotateCcw size={15} />
                Wiederholen
              </button>
              <button id="sim-all-btn" type="button" className="btn btn-sm" onClick={() => setView('list')}>
                Alle 10 Prüfungen
              </button>
            </div>
          </div>

          <div className="metric-strip" style={{ marginTop: 18 }}>
            <div className="metric-cell">
              <span className="stat-label">Teil A (MC &amp; Rechnen)</span>
              <span className="stat-value">
                {resultMetrics.mcEarned} / {resultMetrics.mcMax} Pkt.
              </span>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {resultMetrics.mcCorrectCount} von {resultMetrics.mcTotalCount} richtig
              </span>
            </div>

            <div className="metric-cell">
              <span className="stat-label">Teil B (Offene Fälle)</span>
              <span className="stat-value">
                {openItems.length > 0 ? `${resultMetrics.openEarned} / ${resultMetrics.openMax} Pkt.` : '—'}
              </span>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                {openItems.length > 0 ? 'Unten Checkliste abhaken' : 'Reine MC-/Rechenprüfung'}
              </span>
            </div>

            <div className="metric-cell">
              <span className="stat-label">Gesamtergebnis</span>
              <span className="stat-value">{resultMetrics.percent} %</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Note {resultMetrics.gradeInfo.grade} ({resultMetrics.gradeInfo.label})
              </span>
            </div>

            <div className="metric-cell">
              <span className="stat-label">Benötigte Zeit</span>
              <span className="stat-value">{Math.max(1, Math.round(durationUsedSec / 60))} Min.</span>
              <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                Limit: {Math.round(totalSeconds / 60)} Min.
              </span>
            </div>
          </div>
        </section>

        {/* Self-Grading for Open Cases */}
        {openItems.length > 0 && (
          <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }} aria-label="Selbstkorrektur Teil B">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div>
                <h3>Selbstkorrektur Teil B — Offene Handlungssituationen</h3>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  Vergleiche deinen Entwurf mit den offiziellen Lösungspunkten, hake erreichte Kriterien ab und speichere dein Gesamtergebnis.
                </p>
              </div>
              <button
                id="sim-save-result-btn-2"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveOpenResult}
              >
                <Save size={15} />
                {resultSaved ? 'Bewertung gespeichert' : 'Ergebnis speichern'}
              </button>
            </div>

            {openItems.map((c, ci) => (
              <div key={c.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="chip-row">
                  <span className="badge badge-primary">Fall {ci + 1}</span>
                  <span className="badge">{c.akaCode}</span>
                  <span className="badge mono">{c.points} Punkte</span>
                </div>
                <h3>{c.title}</h3>

                {(c.subtasks || []).map((sub) => {
                  const userAns = openAnswers[`${c.id}-${sub.code}`] || '';
                  return (
                    <div key={sub.code} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <strong style={{ fontSize: '0.9rem' }}>Aufgabe {sub.code}: {sub.prompt}</strong>
                        <span className="mono" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{sub.points} Pkt.</span>
                      </div>

                      {userAns && (
                        <div style={{ fontSize: '0.85rem', background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px', whiteSpace: 'pre-wrap' }}>
                          <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginBottom: 3 }}>Deine Antwort:</div>
                          {userAns}
                        </div>
                      )}

                      <div className="callout teal" style={{ fontSize: '0.86rem' }}>
                        <strong style={{ display: 'block', marginBottom: 4 }}>Musterlösung:</strong>
                        <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {(sub.modelAnswer || []).map((line, li) => (
                            <li key={li}>{line}</li>
                          ))}
                        </ul>
                      </div>

                      {(sub.rubricChecklist || []).length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>Bewertung abhaken:</span>
                          {sub.rubricChecklist.map((item, ri) => {
                            const rKey = `${c.id}-${sub.code}-${ri}`;
                            return (
                              <label key={rKey} htmlFor={`sim-rubric-${rKey}`} className="check-label" style={{ fontSize: '0.85rem' }}>
                                <input
                                  id={`sim-rubric-${rKey}`}
                                  type="checkbox"
                                  checked={!!rubricChecks[rKey]}
                                  onChange={() => {
                                    setResultSaved(false);
                                    setRubricChecks((p) => ({ ...p, [rKey]: !p[rKey] }));
                                  }}
                                />
                                <span>{item}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </section>
        )}

        {/* MC & Numeric Answer Review */}
        <section className="card" aria-label="Auswertung Teil A">
          <button
            id="sim-toggle-mc-review"
            type="button"
            style={{ width: '100%', border: 'none', background: 'transparent', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 0, textAlign: 'left' }}
            onClick={() => setShowMcReview((v) => !v)}
          >
            <h3>Teil A: Alle {mcItems.length} MC- &amp; Rechenaufgaben prüfen ({resultMetrics.mcCorrectCount}/{mcItems.length} richtig)</h3>
            {showMcReview ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {showMcReview && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
              {mcItems.map((q, idx) => {
                const ok = isMcAnswerCorrect(q, answers[q.id]);
                const userIndices = answers[q.id]?.indices || [];
                return (
                  <article key={q.id} className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div className="chip-row">
                        <span className="badge badge-primary">Aufgabe {idx + 1}</span>
                        <span className="badge">{q.akaCode}</span>
                        <span className="badge mono">{q.points} Pkt.</span>
                      </div>
                      <span className={`badge ${ok ? 'badge-teal' : 'badge-danger'}`}>
                        {ok ? 'Richtig' : 'Falsch'}
                      </span>
                    </div>
                    <strong style={{ fontSize: '0.94rem' }}>{q.question}</strong>
                    {q.type === 'numeric' ? (
                      <div style={{ fontSize: '0.86rem' }}>
                        Deine Eingabe: <strong className="mono">{answers[q.id]?.num || '—'}</strong> · Richtig:{' '}
                        <strong className="mono" style={{ color: 'var(--accent-teal-ink)' }}>
                          {q.correctNumber} {q.unit || ''}
                        </strong>
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.85rem', display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div>
                          Deine Wahl:{' '}
                          <span style={{ color: ok ? 'var(--accent-teal-ink)' : 'var(--accent-danger-ink)', fontWeight: 600 }}>
                            {userIndices.length ? userIndices.map((i) => q.options[i]).join(' | ') : 'Keine Angabe'}
                          </span>
                        </div>
                        {!ok && (
                          <div>
                            Richtig:{' '}
                            <span style={{ color: 'var(--accent-teal-ink)', fontWeight: 600 }}>
                              {q.correctIndices.map((i) => q.options[i]).join(' | ')}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{q.explanation}</div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  return null;
}
