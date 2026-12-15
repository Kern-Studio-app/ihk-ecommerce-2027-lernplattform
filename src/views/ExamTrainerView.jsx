import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  XCircle,
  Clock,
  FileText,
  Globe,
  Eye,
  EyeOff,
  Copy,
  Check,
  Search,
  Play,
  RotateCcw,
  ClipboardCheck,
} from 'lucide-react';
import examData from '../data/examArchive.json';
import { useLearning } from '../context/LearningContext';
import { pointsToGrade } from '../utils/ihkGrading';
import ExamSimulator from '../components/ExamSimulator';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function isMcCorrect(q, ans) {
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

export default function ExamTrainerView({ initialPayload }) {
  const { state, recordMcAnswer, addQuizSession, updateOpenCaseAnswer, toggleOpenCaseRubric } = useLearning();
  const [subTab, setSubTab] = useState(initialPayload?.tab || 'simulations');

  // 1. Archive state
  const [archiveQuery, setArchiveQuery] = useState('');

  // 2. MC Quiz state
  const [mcArea, setMcArea] = useState(initialPayload?.area || 'all');
  const [mcSize, setMcSize] = useState('10');
  const [mcMode, setMcMode] = useState('practice'); // practice | exam
  const [quizSession, setQuizSession] = useState(null); // { questions, currentIdx, answers, checkedMap, finished, secondsLeft }

  // 3. Open Cases state
  const [openArea, setOpenArea] = useState('all');
  const [selectedCaseId, setSelectedCaseId] = useState(initialPayload?.caseId || examData.openCases[0]?.id);
  const [revealedSubs, setRevealedSubs] = useState({});

  // 4. English Trainer state
  const [engTab, setEngTab] = useState('glossary');
  const [engQuery, setEngQuery] = useState(initialPayload?.englishSearch || '');
  const [copiedId, setCopiedId] = useState(null);
  const [selectedEmailId, setSelectedEmailId] = useState(examData.englishTrainer.emailTasks[0]?.id);
  const [emailDrafts, setEmailDrafts] = useState({});
  const [emailRevealed, setEmailRevealed] = useState({});

  useEffect(() => {
    if (initialPayload?.tab) setSubTab(initialPayload.tab);
    if (initialPayload?.area) setMcArea(initialPayload.area);
    if (initialPayload?.caseId) {
      setSubTab('open');
      setOpenArea('all');
      setSelectedCaseId(initialPayload.caseId);
    }
    if (initialPayload?.englishSearch) {
      setSubTab('english');
      setEngTab('glossary');
      setEngQuery(initialPayload.englishSearch);
    }
  }, [initialPayload]);

  // Timer in Prüfungsmodus
  useEffect(() => {
    if (!quizSession || quizSession.mode !== 'exam' || quizSession.finished) return undefined;
    const id = setInterval(() => {
      setQuizSession((prev) => {
        if (!prev || prev.finished) return prev;
        if (prev.secondsLeft <= 1) {
          return finishExamSession(prev);
        }
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(id);
  });

  // Archive filtering
  const filteredPeriods = useMemo(() => {
    const q = archiveQuery.trim().toLowerCase();
    if (!q) return examData.periods;
    return examData.periods.filter((p) => {
      const hay = `${p.label} ${p.date} ${p.modelCompany} ${p.gpThemes.join(' ')} ${p.kukoThemes.join(' ')} ${p.wisoThemes.join(' ')} ${p.keyFormulas.join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [archiveQuery]);

  // MC Pool counts
  const mcCounts = useMemo(() => {
    const qs = examData.mcQuestions;
    return {
      all: qs.length,
      gp: qs.filter((q) => q.area === 'gp').length,
      kuko: qs.filter((q) => q.area === 'kuko').length,
      wiso: qs.filter((q) => q.area === 'wiso').length,
    };
  }, []);

  const startQuiz = () => {
    const pool = mcArea === 'all' ? examData.mcQuestions : examData.mcQuestions.filter((q) => q.area === mcArea);
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const limit = mcSize === 'all' ? shuffled.length : Math.min(Number(mcSize), shuffled.length);
    const chosen = shuffled.slice(0, limit);
    setQuizSession({
      questions: chosen,
      currentIdx: 0,
      answers: {},
      checkedMap: {},
      mode: mcMode,
      finished: false,
      secondsLeft: limit * 90,
      area: mcArea,
    });
  };

  function finishExamSession(sess) {
    let earnedPts = 0;
    let maxPts = 0;
    let correctCount = 0;
    for (const q of sess.questions) {
      maxPts += q.points || 1;
      const ok = isMcCorrect(q, sess.answers[q.id]);
      if (ok) {
        earnedPts += q.points || 1;
        correctCount += 1;
      }
      recordMcAnswer(q.id, ok);
    }
    const percent = maxPts > 0 ? Math.round((earnedPts / maxPts) * 100) : 0;
    const gradeInfo = pointsToGrade(percent);
    addQuizSession({
      date: new Date().toLocaleDateString('de-DE'),
      area: sess.area.toUpperCase(),
      scorePts: Number(earnedPts.toFixed(1)),
      maxPts: Number(maxPts.toFixed(1)),
      correctCount,
      totalCount: sess.questions.length,
      percent,
      grade: gradeInfo.grade,
    });
    return { ...sess, finished: true };
  }

  const toggleOption = (q, optIdx) => {
    if (!quizSession || quizSession.finished) return;
    if (quizSession.mode === 'practice' && quizSession.checkedMap[q.id]) return;
    setQuizSession((prev) => {
      const cur = prev.answers[q.id]?.indices || [];
      let next;
      if (q.type === 'multi') {
        next = cur.includes(optIdx) ? cur.filter((x) => x !== optIdx) : [...cur, optIdx];
      } else {
        next = [optIdx];
      }
      return {
        ...prev,
        answers: { ...prev.answers, [q.id]: { indices: next } },
      };
    });
  };

  const setNumericAnswer = (q, rawVal) => {
    if (!quizSession || quizSession.finished) return;
    if (quizSession.mode === 'practice' && quizSession.checkedMap[q.id]) return;
    setQuizSession((prev) => ({
      ...prev,
      answers: { ...prev.answers, [q.id]: { num: rawVal } },
    }));
  };

  const checkPracticeQuestion = (q) => {
    const ok = isMcCorrect(q, quizSession.answers[q.id]);
    recordMcAnswer(q.id, ok);
    setQuizSession((prev) => ({
      ...prev,
      checkedMap: { ...prev.checkedMap, [q.id]: true },
    }));
  };

  // Open cases filtering & score calc
  const filteredCases = useMemo(() => {
    if (openArea === 'all') return examData.openCases;
    return examData.openCases.filter((c) => c.area === openArea);
  }, [openArea]);

  const activeCase = useMemo(
    () => examData.openCases.find((c) => c.id === selectedCaseId) || filteredCases[0] || examData.openCases[0],
    [filteredCases, selectedCaseId]
  );

  const caseEarnedPts = useMemo(() => {
    if (!activeCase) return 0;
    const rubrics = state.openCaseProgress?.[activeCase.id]?.rubrics || {};
    let total = 0;
    for (const sub of activeCase.subtasks || []) {
      const list = sub.rubricChecklist || [];
      if (list.length === 0) continue;
      const checked = list.filter((_, ri) => rubrics[`${sub.code}-${ri}`]).length;
      total += (sub.points * checked) / list.length;
    }
    return Math.round(total * 10) / 10;
  }, [activeCase, state.openCaseProgress]);

  // English glossary filtering
  const filteredGlossary = useMemo(() => {
    const q = engQuery.trim().toLowerCase();
    if (!q) return examData.englishTrainer.glossary;
    return examData.englishTrainer.glossary.filter((g) =>
      `${g.en} ${g.de} ${g.context}`.toLowerCase().includes(q)
    );
  }, [engQuery]);

  const activeEmailTask = useMemo(
    () => examData.englishTrainer.emailTasks.find((t) => t.id === selectedEmailId) || examData.englishTrainer.emailTasks[0],
    [selectedEmailId]
  );

  const copyText = (id, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Prüfungen &amp; Klausur-Training</h1>
          <p className="view-subtitle">
            10 komplette IHK-Abschlussprüfungen mit Zeitlimit, 78 Einzelaufgaben (2020–2026), 26 offene Fälle mit Musterlösung und E-Commerce-Englisch.
          </p>
        </div>

        <div className="tab-bar" role="tablist">
          <button id="exam-tab-simulations" type="button" role="tab" aria-selected={subTab === 'simulations'} className={`tab-btn ${subTab === 'simulations' ? 'active' : ''}`} onClick={() => setSubTab('simulations')}>
            <ClipboardCheck size={15} />
            10 Prüfungen
          </button>
          <button id="exam-tab-mc" type="button" role="tab" aria-selected={subTab === 'mc'} className={`tab-btn ${subTab === 'mc' ? 'active' : ''}`} onClick={() => setSubTab('mc')}>
            <Play size={15} />
            MC-Training ({examData.mcQuestions.length})
          </button>
          <button id="exam-tab-open" type="button" role="tab" aria-selected={subTab === 'open'} className={`tab-btn ${subTab === 'open' ? 'active' : ''}`} onClick={() => setSubTab('open')}>
            <FileText size={15} />
            Offene Fälle ({examData.openCases.length})
          </button>
          <button id="exam-tab-archive" type="button" role="tab" aria-selected={subTab === 'archive'} className={`tab-btn ${subTab === 'archive' ? 'active' : ''}`} onClick={() => setSubTab('archive')}>
            <Archive size={15} />
            13 Jahrgänge
          </button>
          <button id="exam-tab-english" type="button" role="tab" aria-selected={subTab === 'english'} className={`tab-btn ${subTab === 'english' ? 'active' : ''}`} onClick={() => setSubTab('english')}>
            <Globe size={15} />
            Englisch
          </button>
        </div>
      </div>

      {/* 0. 10 TIMED EXAM SIMULATIONS */}
      {subTab === 'simulations' && <ExamSimulator />}

      {/* 1. MC & NUMERIC SIMULATOR */}
      {subTab === 'mc' && (
        <>
          {!quizSession ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <section className="card" aria-label="Simulator konfigurieren">
                <h2 style={{ marginBottom: 14 }}>Prüfungssimulation oder Übungsrunde starten</h2>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div>
                    <div className="field-label" style={{ marginBottom: 6 }}>1. Prüfungsbereich</div>
                    <div className="chip-row">
                      {[
                        { id: 'all', label: `Gemischt (${mcCounts.all})` },
                        { id: 'gp', label: `Geschäftsprozesse (${mcCounts.gp})` },
                        { id: 'kuko', label: `Kundenkommunikation (${mcCounts.kuko})` },
                        { id: 'wiso', label: `WiSo (${mcCounts.wiso})` },
                      ].map((a) => (
                        <button key={a.id} id={`mc-area-${a.id}`} type="button" className={`chip ${mcArea === a.id ? 'active' : ''}`} onClick={() => setMcArea(a.id)}>
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid-2">
                    <div>
                      <div className="field-label" style={{ marginBottom: 6 }}>2. Umfang</div>
                      <div className="chip-row">
                        {[
                          { id: '10', label: '10 Fragen' },
                          { id: '20', label: '20 Fragen' },
                          { id: '30', label: '30 Fragen (WiSo-Original)' },
                          { id: 'all', label: 'Alle verfügbaren' },
                        ].map((s) => (
                          <button key={s.id} id={`mc-size-${s.id}`} type="button" className={`chip ${mcSize === s.id ? 'active' : ''}`} onClick={() => setMcSize(s.id)}>
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="field-label" style={{ marginBottom: 6 }}>3. Modus</div>
                      <div className="chip-row">
                        <button id="mc-mode-practice" type="button" className={`chip ${mcMode === 'practice' ? 'active' : ''}`} onClick={() => setMcMode('practice')}>
                          Übungsmodus (sofortige Erklärung)
                        </button>
                        <button id="mc-mode-exam" type="button" className={`chip ${mcMode === 'exam' ? 'active' : ''}`} onClick={() => setMcMode('exam')}>
                          Prüfungsmodus (Timer &amp; IHK-Note)
                        </button>
                      </div>
                    </div>
                  </div>

                  <div>
                    <button id="mc-start-btn" type="button" className="btn btn-primary" onClick={startQuiz}>
                      <Play size={16} />
                      Runde jetzt starten
                    </button>
                  </div>
                </div>
              </section>

              {state.quizHistory?.length > 0 && (
                <section className="card" aria-label="Letzte Ergebnisse">
                  <h3 style={{ marginBottom: 10 }}>Deine letzten Simulations-Ergebnisse</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Datum</th>
                          <th>Bereich</th>
                          <th className="num">Richtig</th>
                          <th className="num">Punkte</th>
                          <th className="num">IHK-Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.quizHistory.slice(0, 8).map((h, i) => (
                          <tr key={i}>
                            <td>{h.date}</td>
                            <td>{h.area}</td>
                            <td className="num">{h.correctCount}/{h.totalCount}</td>
                            <td className="num">{h.scorePts} / {h.maxPts} ({h.percent} %)</td>
                            <td className="num"><span className={`badge ${h.grade <= 3 ? 'badge-teal' : h.grade === 4 ? 'badge-amber' : 'badge-danger'}`}>Note {h.grade}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          ) : quizSession.finished ? (
            /* RESULT SCREEN */
            (() => {
              let pts = 0;
              let max = 0;
              let okCnt = 0;
              for (const q of quizSession.questions) {
                max += q.points || 1;
                if (isMcCorrect(q, quizSession.answers[q.id])) {
                  pts += q.points || 1;
                  okCnt += 1;
                }
              }
              const pct = max > 0 ? Math.round((pts / max) * 100) : 0;
              const gr = pointsToGrade(pct);

              return (
                <div className="view-stack">
                  <section className="card" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                    <div>
                      <span className={`badge ${gr.grade <= 4 ? 'badge-teal' : 'badge-danger'}`} style={{ marginBottom: 8 }}>
                        Auswertung · Note {gr.grade} ({gr.label})
                      </span>
                      <h2>
                        {okCnt} von {quizSession.questions.length} Fragen richtig ({pct} %)
                      </h2>
                      <p style={{ color: 'var(--ink-secondary)', marginTop: 4 }}>
                        Erreichte Punktzahl: {pts.toFixed(1)} von {max.toFixed(1)} Punkten
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button id="mc-retry-btn" type="button" className="btn btn-primary" onClick={startQuiz}>
                        <RotateCcw size={15} />
                        Neue Runde
                      </button>
                      <button id="mc-back-setup-btn" type="button" className="btn" onClick={() => setQuizSession(null)}>
                        Zurück zu Optionen
                      </button>
                    </div>
                  </section>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {quizSession.questions.map((q, idx) => {
                      const ok = isMcCorrect(q, quizSession.answers[q.id]);
                      return (
                        <article key={q.id} className="card">
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                            <div className="chip-row">
                              <span className="badge badge-primary">Frage {idx + 1}</span>
                              <span className="badge">{q.examRef}</span>
                              <span className="badge">{q.akaCode}</span>
                            </div>
                            <span className={`badge ${ok ? 'badge-teal' : 'badge-danger'}`}>
                              {ok ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                              {ok ? 'Richtig' : 'Falsch'}
                            </span>
                          </div>
                          <h3 style={{ marginBottom: 8 }}>{q.question}</h3>
                          {q.type === 'numeric' ? (
                            <p style={{ fontSize: '0.88rem', marginBottom: 8 }}>
                              Deine Eingabe: <strong className="mono">{quizSession.answers[q.id]?.num || '—'}</strong> · Richtiger Wert:{' '}
                              <strong className="mono" style={{ color: 'var(--accent-teal)' }}>
                                {q.correctNumber} {q.unit || ''}
                              </strong>
                            </p>
                          ) : (
                            <ul style={{ margin: '0 0 8px', paddingLeft: 18, fontSize: '0.86rem' }}>
                              {q.correctIndices.map((ci) => (
                                <li key={ci} style={{ color: 'var(--accent-teal-ink)', fontWeight: 600 }}>
                                  ✓ {q.options[ci]}
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="callout">{q.explanation}</div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          ) : (
            /* ACTIVE QUIZ RUNNER */
            (() => {
              const q = quizSession.questions[quizSession.currentIdx];
              const ans = quizSession.answers[q.id];
              const checked = quizSession.mode === 'practice' && !!quizSession.checkedMap[q.id];
              const isOk = checked ? isMcCorrect(q, ans) : false;

              return (
                <section className="card" aria-label="Laufende Fragerunde">
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                    <div className="chip-row">
                      <span className="badge badge-primary">
                        Frage {quizSession.currentIdx + 1} / {quizSession.questions.length}
                      </span>
                      <span className="badge">{q.examRef}</span>
                      <span className="badge badge-amber">{q.akaCode} · {q.points} Pkt.</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {quizSession.mode === 'exam' && (
                        <span className="badge badge-danger mono">
                          <Clock size={14} />
                          {formatClock(quizSession.secondsLeft)}
                        </span>
                      )}
                      <button id="mc-quit-btn" type="button" className="btn btn-sm" onClick={() => setQuizSession(null)}>
                        Beenden
                      </button>
                    </div>
                  </div>

                  <div className="progress-track" style={{ marginBottom: 18 }}>
                    <div
                      className="progress-fill"
                      style={{ width: `${Math.round(((quizSession.currentIdx + 1) / quizSession.questions.length) * 100)}%` }}
                    />
                  </div>

                  <h2 style={{ fontSize: '1.16rem', marginBottom: 8 }}>{q.question}</h2>
                  {q.type === 'multi' && (
                    <p style={{ fontSize: '0.84rem', color: 'var(--accent-amber-ink)', fontWeight: 600, marginBottom: 12 }}>
                      Mehrfachauswahl: Wähle genau {q.correctIndices.length} richtige Aussagen aus.
                    </p>
                  )}

                  {q.type === 'numeric' ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, maxWidth: 320, marginBottom: 16 }}>
                      <input
                        id={`mc-num-input-${q.id}`}
                        type="text"
                        inputMode="decimal"
                        className="input mono"
                        placeholder="Ergebnis eingeben (z. B. 2,75)…"
                        value={ans?.num ?? ''}
                        disabled={checked}
                        onChange={(e) => setNumericAnswer(q, e.target.value)}
                      />
                      {q.unit && <strong className="mono">{q.unit}</strong>}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                      {(q.options || []).map((opt, oi) => {
                        const selected = (ans?.indices || []).includes(oi);
                        const isTarget = q.correctIndices.includes(oi);
                        let cls = 'quiz-option';
                        if (checked) {
                          if (isTarget) cls += ' correct';
                          else if (selected && !isTarget) cls += ' wrong';
                        } else if (selected) {
                          cls += ' selected';
                        }
                        return (
                          <button
                            key={oi}
                            id={`mc-opt-${q.id}-${oi}`}
                            type="button"
                            className={cls}
                            disabled={checked}
                            onClick={() => toggleOption(q, oi)}
                          >
                            <span className="mono" style={{ fontWeight: 700, minWidth: 22 }}>
                              {String.fromCharCode(65 + oi)})
                            </span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {checked && (
                    <div className={`callout ${isOk ? 'teal' : 'danger'}`} style={{ marginBottom: 16 }}>
                      <div style={{ fontWeight: 700, marginBottom: 4 }}>
                        {isOk
                          ? '✓ Richtig beantwortet!'
                          : `✗ Nicht ganz — korrekt ist ${
                              q.type === 'numeric'
                                ? `${q.correctNumber} ${q.unit || ''}`
                                : q.correctIndices.map((ci) => String.fromCharCode(65 + ci)).join(', ')
                            }`}
                      </div>
                      {q.explanation}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <button
                      id="mc-prev-btn"
                      type="button"
                      className="btn"
                      disabled={quizSession.currentIdx === 0}
                      onClick={() => setQuizSession((p) => ({ ...p, currentIdx: p.currentIdx - 1 }))}
                    >
                      Zurück
                    </button>

                    <div style={{ display: 'flex', gap: 8 }}>
                      {quizSession.mode === 'practice' && !checked && (
                        <button id="mc-check-btn" type="button" className="btn btn-primary" onClick={() => checkPracticeQuestion(q)}>
                          Antwort prüfen
                        </button>
                      )}

                      {quizSession.currentIdx < quizSession.questions.length - 1 ? (
                        <button
                          id="mc-next-btn"
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setQuizSession((p) => ({ ...p, currentIdx: p.currentIdx + 1 }))}
                        >
                          Nächste Frage
                        </button>
                      ) : (
                        <button
                          id="mc-finish-btn"
                          type="button"
                          className="btn btn-teal"
                          onClick={() => setQuizSession((p) => finishExamSession(p))}
                        >
                          Auswertung anzeigen
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              );
            })()
          )}
        </>
      )}

      {/* 2. OPEN EXAM CASES */}
      {subTab === 'open' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="chip-row" role="group" aria-label="Offene Fälle filtern">
            {[
              { id: 'all', label: `Alle Fälle (${examData.openCases.length})` },
              { id: 'gp', label: `Geschäftsprozesse (${examData.openCases.filter((c) => c.area === 'gp').length})` },
              { id: 'kuko', label: `Kundenkommunikation (${examData.openCases.filter((c) => c.area === 'kuko').length})` },
            ].map((f) => (
              <button
                key={f.id}
                id={`open-filter-${f.id}`}
                type="button"
                className={`chip ${openArea === f.id ? 'active' : ''}`}
                onClick={() => {
                  setOpenArea(f.id);
                  const first = examData.openCases.find((c) => f.id === 'all' || c.area === f.id);
                  if (first) setSelectedCaseId(first.id);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="split-layout">
            <aside className="selector-list" aria-label="Fallauswahl">
              {filteredCases.map((c) => (
                <button
                  key={c.id}
                  id={`open-case-select-${c.id}`}
                  type="button"
                  className={`selector-btn ${activeCase?.id === c.id ? 'active' : ''}`}
                  onClick={() => setSelectedCaseId(c.id)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span className="mono" style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                      {c.akaCode} · {c.points} Pkt.
                    </span>
                    <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{c.recommendedMinutes} Min.</span>
                  </div>
                  <strong style={{ fontSize: '0.88rem', lineHeight: 1.3 }}>{c.title}</strong>
                  <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{c.examRef}</span>
                </button>
              ))}
            </aside>

            {activeCase && (
              <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <div className="chip-row" style={{ marginBottom: 8 }}>
                      <span className="badge badge-primary">{activeCase.examRef}</span>
                      <span className="badge badge-amber">{activeCase.akaCode}</span>
                      <span className="badge">{activeCase.recommendedMinutes} Min. empfohlen</span>
                    </div>
                    <h2>{activeCase.title}</h2>
                  </div>
                  <span className="badge badge-teal mono" style={{ fontSize: '0.85rem', padding: '6px 12px' }}>
                    Selbstwertung: {caseEarnedPts} / {activeCase.points} Pkt.
                  </span>
                </div>

                <div className="callout">{activeCase.situation}</div>

                {activeCase.subtasks.map((sub) => {
                  const subKey = `${activeCase.id}-${sub.code}`;
                  const revealed = !!revealedSubs[subKey];
                  const savedAnswer = state.openCaseProgress?.[activeCase.id]?.answers?.[sub.code] || '';
                  const rubrics = state.openCaseProgress?.[activeCase.id]?.rubrics || {};
                  return (
                    <section key={sub.code} className="card-subtle" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span className="badge badge-primary mono">Aufgabe {sub.code}</span>
                        <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 700 }}>{sub.points} Punkte</span>
                      </div>
                      <p style={{ fontWeight: 600 }}>{sub.prompt}</p>

                      <textarea
                        id={`open-answer-${subKey}`}
                        className="textarea"
                        placeholder="Schreibe hier deinen Lösungsentwurf / deine Rechenschritte auf…"
                        value={savedAnswer}
                        onChange={(e) => updateOpenCaseAnswer(activeCase.id, sub.code, e.target.value)}
                      />

                      <div>
                        <button
                          id={`open-reveal-${subKey}`}
                          type="button"
                          className="btn btn-sm btn-teal"
                          onClick={() => setRevealedSubs((p) => ({ ...p, [subKey]: !p[subKey] }))}
                        >
                          {revealed ? <EyeOff size={15} /> : <Eye size={15} />}
                          {revealed ? 'Musterlösung verbergen' : 'Musterlösung & Bewertungsbogen anzeigen'}
                        </button>
                      </div>

                      {revealed && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                          <div className="callout teal">
                            <strong style={{ display: 'block', marginBottom: 6 }}>Offizielle Lösungspunkte:</strong>
                            <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                              {sub.modelAnswer.map((ansLine, ai) => (
                                <li key={ai}>{ansLine}</li>
                              ))}
                            </ul>
                          </div>

                          {sub.examTip && (
                            <div className="callout amber" style={{ fontSize: '0.85rem' }}>
                              <strong>IHK-Tipp:</strong> {sub.examTip}
                            </div>
                          )}

                          {sub.rubricChecklist?.length > 0 && (
                            <div>
                              <strong style={{ fontSize: '0.82rem', display: 'block', marginBottom: 6 }}>
                                Bewertungs-Checkliste (abhaken für Punkte):
                              </strong>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                {sub.rubricChecklist.map((rItem, ri) => {
                                  const rKey = `${sub.code}-${ri}`;
                                  return (
                                    <label key={rKey} htmlFor={`rubric-${activeCase.id}-${rKey}`} className="check-label" style={{ fontSize: '0.86rem' }}>
                                      <input
                                        id={`rubric-${activeCase.id}-${rKey}`}
                                        type="checkbox"
                                        checked={!!rubrics[rKey]}
                                        onChange={() => toggleOpenCaseRubric(activeCase.id, rKey)}
                                      />
                                      <span>{rItem}</span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  );
                })}
              </article>
            )}
          </div>
        </div>
      )}

      {/* 3. 13-JAHRGÄNGE ARCHIVE */}
      {subTab === 'archive' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ position: 'relative', maxWidth: 460 }}>
            <Search size={16} color="var(--ink-muted)" style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              id="archive-search-input"
              type="text"
              className="input"
              style={{ paddingLeft: 36 }}
              placeholder="Archiv filtern (z. B. Sommer 2024, E-Bike, Funnel, Prokura)…"
              value={archiveQuery}
              onChange={(e) => setArchiveQuery(e.target.value)}
            />
          </div>

          <div className="grid-2">
            {filteredPeriods.map((p) => (
              <article key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-primary">{p.label}</span>
                  <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{p.date}</span>
                </div>
                <h3>{p.modelCompany}</h3>
                {p.highlights?.length > 0 && (
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{p.highlights[0]}</p>
                )}

                <div style={{ fontSize: '0.84rem', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div><strong>GP:</strong> {p.gpThemes.join(' · ')}</div>
                  <div><strong>KuKo:</strong> {p.kukoThemes.join(' · ')}</div>
                  <div><strong>WiSo:</strong> {p.wisoThemes.join(' · ')}</div>
                </div>

                {p.keyFormulas?.length > 0 && (
                  <div className="chip-row" style={{ marginTop: 4 }}>
                    {p.keyFormulas.map((kf, fi) => (
                      <span key={fi} className="badge badge-amber mono" style={{ fontSize: '0.72rem' }}>
                        {kf}
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 'auto', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  Originaldateien aus Moodle/Drive: {p.availableDocs.map((d) => d.name).join(', ')}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* 4. ENGLISH TRAINER */}
      {subTab === 'english' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="tab-bar">
            <button id="eng-tab-glossary" type="button" className={`tab-btn ${engTab === 'glossary' ? 'active' : ''}`} onClick={() => setEngTab('glossary')}>
              Fachglossar ({examData.englishTrainer.glossary.length})
            </button>
            <button id="eng-tab-phrases" type="button" className={`tab-btn ${engTab === 'phrases' ? 'active' : ''}`} onClick={() => setEngTab('phrases')}>
              E-Mail-Bausteine
            </button>
            <button id="eng-tab-emails" type="button" className={`tab-btn ${engTab === 'emails' ? 'active' : ''}`} onClick={() => setEngTab('emails')}>
              6 Service-E-Mail-Fälle
            </button>
          </div>

          {engTab === 'glossary' && (
            <section className="card">
              <div className="card-header">
                <h3>E-Commerce Fachvokabular Englisch ↔ Deutsch</h3>
                <input
                  id="eng-glossary-search"
                  type="text"
                  className="input"
                  style={{ maxWidth: 280, minHeight: 36 }}
                  placeholder="Vokabel suchen…"
                  value={engQuery}
                  onChange={(e) => setEngQuery(e.target.value)}
                />
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Englisch</th>
                      <th>Deutsch</th>
                      <th>Kontext in KuKo / GP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGlossary.map((g, i) => (
                      <tr key={i}>
                        <td><strong>{g.en}</strong></td>
                        <td>{g.de}</td>
                        <td><span className="badge">{g.context}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {engTab === 'phrases' && (
            <div className="grid-2">
              {examData.englishTrainer.usefulPhrases.map((grp, gi) => (
                <section key={gi} className="card">
                  <h3 style={{ marginBottom: 10 }}>{grp.category}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {grp.phrases.map((ph, pi) => {
                      const pid = `ph-${gi}-${pi}`;
                      return (
                        <div key={pid} className="card-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '9px 12px' }}>
                          <span style={{ fontSize: '0.88rem' }}>{ph}</span>
                          <button
                            id={`eng-copy-${pid}`}
                            type="button"
                            className="btn btn-icon btn-sm"
                            onClick={() => copyText(pid, ph)}
                            title="Satz kopieren"
                            aria-label="Formulierung kopieren"
                          >
                            {copiedId === pid ? <Check size={14} color="var(--accent-teal)" /> : <Copy size={14} />}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          {engTab === 'emails' && (
            <div className="split-layout">
              <aside className="selector-list">
                {examData.englishTrainer.emailTasks.map((t) => (
                  <button
                    key={t.id}
                    id={`eng-task-select-${t.id}`}
                    type="button"
                    className={`selector-btn ${activeEmailTask?.id === t.id ? 'active' : ''}`}
                    onClick={() => setSelectedEmailId(t.id)}
                  >
                    <strong style={{ fontSize: '0.9rem' }}>{t.title}</strong>
                    <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{t.requirements.length} Pflichtpunkte</span>
                  </button>
                ))}
              </aside>

              {activeEmailTask && (
                <article className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <h2>{activeEmailTask.title}</h2>
                  <div className="callout">{activeEmailTask.situation}</div>

                  <div>
                    <strong style={{ fontSize: '0.84rem', display: 'block', marginBottom: 6 }}>Diese Punkte müssen in deine Antwort:</strong>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.88rem' }}>
                      {activeEmailTask.requirements.map((r, ri) => (
                        <li key={ri}>{r}</li>
                      ))}
                    </ul>
                  </div>

                  <textarea
                    id={`eng-draft-${activeEmailTask.id}`}
                    className="textarea"
                    style={{ minHeight: 150 }}
                    placeholder="Write your customer service reply in English here…"
                    value={emailDrafts[activeEmailTask.id] || ''}
                    onChange={(e) => setEmailDrafts((p) => ({ ...p, [activeEmailTask.id]: e.target.value }))}
                  />

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      id={`eng-reveal-${activeEmailTask.id}`}
                      type="button"
                      className="btn btn-teal btn-sm"
                      onClick={() => setEmailRevealed((p) => ({ ...p, [activeEmailTask.id]: !p[activeEmailTask.id] }))}
                    >
                      {emailRevealed[activeEmailTask.id] ? <EyeOff size={15} /> : <Eye size={15} />}
                      {emailRevealed[activeEmailTask.id] ? 'Muster-E-Mail verbergen' : 'Muster-E-Mail anzeigen'}
                    </button>
                  </div>

                  {emailRevealed[activeEmailTask.id] && (
                    <pre
                      className="callout teal"
                      style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--font-sans)', margin: 0, lineHeight: 1.55 }}
                    >
                      {activeEmailTask.modelEmail}
                    </pre>
                  )}
                </article>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
