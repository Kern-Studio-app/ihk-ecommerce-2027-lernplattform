import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Headphones,
  Layers,
  FileCheck,
  Scale,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import studyPlan from '../data/studyPlan.json';
import akaData from '../data/akaKatalog.json';
import flashcardsData from '../data/flashcards.json';
import podcastsData from '../data/podcasts.json';
import videosData from '../data/videos.json';
import { useLearning } from '../context/LearningContext';
import { evaluateExam, pointsToGrade } from '../utils/ihkGrading';
import { isDue, isMastered } from '../utils/sm2';

function computeCountdown(isoTarget) {
  const diff = Math.max(0, new Date(isoTarget).getTime() - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  return { days, hours, mins };
}

export default function DashboardView({ navigateTo, initialTab }) {
  const { state, toggleTask, updateGradeInput } = useLearning();
  const [countdown, setCountdown] = useState(() => computeCountdown(studyPlan.meta.examDateIso));
  const [subTab, setSubTab] = useState(initialTab || 'weeklyPlan');
  const [weekFilter, setWeekFilter] = useState('all');
  const [openQaIdx, setOpenQaIdx] = useState(0);

  useEffect(() => {
    if (initialTab) setSubTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(computeCountdown(studyPlan.meta.examDateIso));
    }, 30000);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const allGebiete = (akaData.teil2 || []).flatMap((a) => a.gebiete || []);
    const masteredGebiete = allGebiete.filter((g) => state.akaMastery[g.id] === 'sicher').length;

    const dueCount = flashcardsData.filter((c) => isDue(state.flashcardSrs[c.id])).length;
    const masteredCards = flashcardsData.filter((c) => isMastered(state.flashcardSrs[c.id])).length;

    const mcEntries = Object.values(state.mcStats || {});
    const mcCorrect = mcEntries.filter((x) => x.correct).length;
    const mcAccuracy = mcEntries.length > 0 ? Math.round((mcCorrect / mcEntries.length) * 100) : null;

    const totalTasks = studyPlan.weeklyPlan.reduce((acc, w) => acc + (w.tasks?.length || 0), 0);
    const doneTasks = studyPlan.weeklyPlan.reduce(
      (acc, w) => acc + (w.tasks || []).filter((_, i) => state.completedTasks[`w${w.week}-${i}`]).length,
      0
    );

    const podsDone = podcastsData.filter((p) => state.podcastProgress?.[p.id]?.completed).length;
    const vidsDone = videosData.filter((v) => state.videoProgress?.[v.id]?.watched).length;

    return {
      totalGebiete: allGebiete.length,
      masteredGebiete,
      dueCount,
      masteredCards,
      totalCards: flashcardsData.length,
      mcAnswered: mcEntries.length,
      mcAccuracy,
      totalTasks,
      doneTasks,
      podsDone,
      vidsDone,
    };
  }, [state]);

  const examEval = useMemo(() => evaluateExam(state.gradeInputs), [state.gradeInputs]);

  const filteredWeeks = useMemo(() => {
    if (weekFilter === 'w1-6') return studyPlan.weeklyPlan.filter((w) => w.week <= 6);
    if (weekFilter === 'w7-13') return studyPlan.weeklyPlan.filter((w) => w.week >= 7 && w.week <= 13);
    if (weekFilter === 'w14-19') return studyPlan.weeklyPlan.filter((w) => w.week >= 14);
    return studyPlan.weeklyPlan;
  }, [weekFilter]);

  const gradeFields = [
    { key: 'ap1', label: 'Teil 1 (25 %)', weight: '90 Min.' },
    { key: 'gp', label: 'GP (30 %)', weight: '120 Min.' },
    { key: 'kuko', label: 'KuKo (15 %)', weight: '60 Min.' },
    { key: 'wiso', label: 'WiSo (10 %)', weight: '60 Min.' },
    { key: 'fg', label: 'Fachgespräch (20 %)', weight: 'max. 20 Min.' },
  ];

  const applyPreset = (preset) => {
    Object.entries(preset).forEach(([k, v]) => updateGradeInput(k, v));
  };

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>IHK Abschlussprüfung E-Commerce 2027</h1>
          <p className="view-subtitle">
            Dein zentrales Cockpit für die Prüfung am <strong>{studyPlan.meta.examDateLabel}</strong> — alle Themen nach AKA-Katalog,
            13 Originalprüfungen (2020–2026) mit {studyPlan.meta.modelCompany} &amp; Rechtsstand April 2027.
          </p>
        </div>
        <span className="badge badge-primary">
          <Calendar size={14} />
          19-Wochen-Plan aktiv
        </span>
      </div>

      {/* Countdown & Quick Actions Hero */}
      <section className="countdown-banner" aria-label="Prüfungscountdown und Schnellstart">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--accent-primary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Zieltermin Teil 2 Schriftlich · 28.04.2027, 08:00 Uhr
          </div>
          <p style={{ fontSize: '0.94rem', color: 'var(--ink-secondary)' }}>
            Denk an deinen gesetzlich bezahlten freien Lerntag am Vortag (<strong>27.04.2027</strong> nach § 15 BBiG).
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 2 }}>
            <button
              id="dash-quick-flashcards"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigateTo('flashcards')}
            >
              <Layers size={15} />
              Fällige Karten ({stats.dueCount})
            </button>
            <button
              id="dash-quick-podcast"
              type="button"
              className="btn btn-teal btn-sm"
              onClick={() => navigateTo('podcasts', { podcastId: 'ep01', autoplay: false })}
            >
              <Headphones size={15} />
              Podcasts (72 Min.)
            </button>
            <button
              id="dash-quick-quiz"
              type="button"
              className="btn btn-sm"
              onClick={() => navigateTo('exams', { tab: 'mc' })}
            >
              <FileCheck size={15} />
              78 Prüfungsfragen
            </button>
          </div>
        </div>

        <div className="countdown-clock" aria-label="Restzeit bis zur Prüfung">
          <div className="clock-unit">
            <div className="clock-val">{countdown.days}</div>
            <div className="clock-lbl">Tage</div>
          </div>
          <div className="clock-unit">
            <div className="clock-val">{String(countdown.hours).padStart(2, '0')}</div>
            <div className="clock-lbl">Stunden</div>
          </div>
          <div className="clock-unit">
            <div className="clock-val">{String(countdown.mins).padStart(2, '0')}</div>
            <div className="clock-lbl">Minuten</div>
          </div>
        </div>
      </section>

      {/* Progress KPI Tiles */}
      <section className="grid-4" aria-label="Lernfortschritt">
        <div className="stat-tile">
          <span className="stat-label">AKA-Gebiete sicher</span>
          <span className="stat-value">
            {stats.masteredGebiete} / {stats.totalGebiete}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${Math.round((stats.masteredGebiete / Math.max(1, stats.totalGebiete)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="stat-tile">
          <span className="stat-label">Karteikarten gemeistert</span>
          <span className="stat-value">
            {stats.masteredCards} / {stats.totalCards}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill teal"
              style={{ width: `${Math.round((stats.masteredCards / Math.max(1, stats.totalCards)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="stat-tile">
          <span className="stat-label">Wochenplan-Aufgaben</span>
          <span className="stat-value">
            {stats.doneTasks} / {stats.totalTasks}
          </span>
          <div className="progress-track">
            <div
              className="progress-fill amber"
              style={{ width: `${Math.round((stats.doneTasks / Math.max(1, stats.totalTasks)) * 100)}%` }}
            />
          </div>
        </div>

        <div className="stat-tile">
          <span className="stat-label">Medien &amp; Quiz</span>
          <span className="stat-value">
            {stats.podsDone}/12 · {stats.vidsDone}/8
          </span>
          <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
            {stats.mcAccuracy !== null ? `MC-Quote: ${stats.mcAccuracy} % (${stats.mcAnswered} Fr.)` : 'Noch kein Quiz gestartet'}
          </span>
        </div>
      </section>

      {/* Interactive IHK Noten- & Bestehensrechner */}
      <section className="card" aria-label="IHK Noten- und Bestehensrechner">
        <div className="card-header">
          <div>
            <h2>IHK-Noten- &amp; Bestehensrechner (AP1 + AP2)</h2>
            <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginTop: 3 }}>
              Prüfe live alle 4 offiziellen Sperrklauseln und berechne den Rettungsanker Mündliche Ergänzungsprüfung (2:1).
            </p>
          </div>
          <div className="chip-row">
            <button
              id="grade-preset-ziel"
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset({ ap1: 82, gp: 83, kuko: 85, wiso: 84, fg: 88 })}
            >
              <Sparkles size={14} />
              Ziel „Gut (2)“
            </button>
            <button
              id="grade-preset-rettung"
              type="button"
              className="btn btn-sm"
              onClick={() => applyPreset({ ap1: 60, gp: 42, kuko: 58, wiso: 48, fg: 64 })}
            >
              Test: Ergänzungsprüfung
            </button>
          </div>
        </div>

        <div className="grid-2" style={{ alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {gradeFields.map((gf) => {
              const val = state.gradeInputs[gf.key];
              const info = pointsToGrade(val);
              return (
                <div key={gf.key} className="card-subtle" style={{ padding: '10px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <label htmlFor={`grade-input-${gf.key}`} style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                      {gf.label}{' '}
                      <span style={{ color: 'var(--ink-muted)', fontWeight: 400, fontSize: '0.78rem' }}>({gf.weight})</span>
                    </label>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className={`badge ${info.grade <= 3 ? 'badge-teal' : info.grade === 4 ? 'badge-amber' : 'badge-danger'}`}>
                        {info.short}
                      </span>
                      <input
                        id={`grade-input-${gf.key}`}
                        type="number"
                        min={0}
                        max={100}
                        className="input mono"
                        style={{ width: 72, minHeight: 34, padding: '4px 8px', textAlign: 'right' }}
                        value={val}
                        onChange={(e) => updateGradeInput(gf.key, e.target.value)}
                      />
                    </div>
                  </div>
                  <input
                    id={`grade-range-${gf.key}`}
                    type="range"
                    min={0}
                    max={100}
                    className="range-slider"
                    value={val}
                    onChange={(e) => updateGradeInput(gf.key, e.target.value)}
                    aria-label={`${gf.label} Schieberegler`}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              className="card-subtle"
              style={{
                background: examEval.passed ? 'var(--accent-teal-soft)' : 'var(--accent-danger-soft)',
                borderColor: examEval.passed ? 'var(--accent-teal)' : 'var(--accent-danger)',
                padding: '16px 18px',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Gesamtergebnis
                  </div>
                  <div className="mono" style={{ fontSize: '1.85rem', fontWeight: 700 }}>
                    {examEval.totalWeighted.toFixed(1)} Pkt. · Note {examEval.totalGrade.grade}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                    ({examEval.totalGrade.label} · Teil 2 gewichtet: {examEval.ap2Weighted.toFixed(1)} Pkt.)
                  </div>
                </div>
                <span className={`badge ${examEval.passed ? 'badge-teal' : 'badge-danger'}`} style={{ fontSize: '0.84rem', padding: '6px 12px' }}>
                  {examEval.passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  {examEval.passed ? 'BESTANDEN' : 'NICHT BESTANDEN'}
                </span>
              </div>
            </div>

            <div className="card-subtle" style={{ padding: '12px 14px' }}>
              <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: 8 }}>
                Die 4 Pflicht-Sperrklauseln im Check:
              </strong>
              {[
                { ok: examEval.cond1Total, text: `Gesamtergebnis ≥ 50 Pkt. (aktuell: ${examEval.totalWeighted.toFixed(1)})` },
                { ok: examEval.cond2Ap2, text: `Teil 2 gesamt ≥ 50 Pkt. (aktuell: ${examEval.ap2Weighted.toFixed(1)})` },
                { ok: examEval.cond3ThreeOfFour, text: `Mind. 3 von 4 Teil-2-Bereichen ≥ 50 Pkt. (aktuell: ${examEval.countGe50}/4)` },
                { ok: examEval.cond4NoSix, text: 'Kein Teil-2-Bereich unter 30 Punkten (keine Note 6)' },
              ].map((c, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', marginBottom: 6 }}>
                  {c.ok ? <CheckCircle2 size={16} color="var(--accent-teal)" /> : <XCircle size={16} color="var(--accent-danger)" />}
                  <span>{c.text}</span>
                </div>
              ))}
            </div>

            {examEval.oralSupplementAdvice && (
              <div className={`callout ${examEval.oralSupplementAdvice.possible ? 'amber' : 'danger'}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, marginBottom: 4 }}>
                  <AlertTriangle size={16} />
                  Mündliche Ergänzungsprüfung (2:1-Regel)
                </div>
                {examEval.oralSupplementAdvice.possible ? (
                  <div style={{ fontSize: '0.86rem' }}>
                    Rettung möglich! Beantrage die 15-minütige Ergänzungsprüfung in{' '}
                    <strong>{examEval.oralSupplementAdvice.best.areaName}</strong> (aktuell {examEval.oralSupplementAdvice.best.currentScore} Pkt.):
                    Ab <strong>{examEval.oralSupplementAdvice.best.minOralPoints} Punkten</strong> im Gespräch bestehst du die Gesamtausbildung.
                  </div>
                ) : (
                  <div style={{ fontSize: '0.86rem' }}>{examEval.oralSupplementAdvice.reason}</div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Tabs: 19-Wochen-Plan, Rechts-Update 2027, Fachgespräch */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="tab-bar" role="tablist" aria-label="Dashboard Themenbereiche">
          <button
            id="dash-tab-weekly"
            type="button"
            role="tab"
            aria-selected={subTab === 'weeklyPlan'}
            className={`tab-btn ${subTab === 'weeklyPlan' ? 'active' : ''}`}
            onClick={() => setSubTab('weeklyPlan')}
          >
            <Calendar size={16} />
            19-Wochen-Lernplan ({stats.doneTasks}/{stats.totalTasks})
          </button>
          <button
            id="dash-tab-legal"
            type="button"
            role="tab"
            aria-selected={subTab === 'legal2027'}
            className={`tab-btn ${subTab === 'legal2027' ? 'active' : ''}`}
            onClick={() => setSubTab('legal2027')}
          >
            <Scale size={16} />
            Rechts-Update 2027 (6 Pflicht-Änderungen)
          </button>
          <button
            id="dash-tab-fg"
            type="button"
            role="tab"
            aria-selected={subTab === 'fachgespraech'}
            className={`tab-btn ${subTab === 'fachgespraech' ? 'active' : ''}`}
            onClick={() => setSubTab('fachgespraech')}
          >
            <MessageSquare size={16} />
            Fachgespräch-Coach (20 %)
          </button>
        </div>

        {subTab === 'weeklyPlan' && (
          <section className="card" aria-label="19-Wochen-Lernplan">
            <div className="card-header">
              <div>
                <h2>Dein Fahrplan bis zum 28. April 2027</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
                  Hake erledigte Aufgaben Woche für Woche ab — alles wird automatisch gespeichert.
                </p>
              </div>
              <div className="chip-row">
                {[
                  { id: 'all', label: 'Alle 19 Wochen' },
                  { id: 'w1-6', label: 'Wo 1–6 (Basis & GP 01/02)' },
                  { id: 'w7-13', label: 'Wo 7–13 (GP 03/04, KuKo & WiSo)' },
                  { id: 'w14-19', label: 'Wo 14–19 (Klausuren & Endspurt)' },
                ].map((f) => (
                  <button
                    key={f.id}
                    id={`plan-filter-${f.id}`}
                    type="button"
                    className={`chip ${weekFilter === f.id ? 'active' : ''}`}
                    onClick={() => setWeekFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid-2">
              {filteredWeeks.map((w) => {
                const doneInWeek = (w.tasks || []).filter((_, i) => state.completedTasks[`w${w.week}-${i}`]).length;
                const allDone = doneInWeek === w.tasks.length && w.tasks.length > 0;
                return (
                  <article key={w.week} className="card-subtle" style={{ padding: '15px 16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span className={`badge ${allDone ? 'badge-teal' : 'badge-primary'}`}>
                        Woche {w.week} · {w.kw}
                      </span>
                      <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        ~{w.hours} h · {doneInWeek}/{w.tasks.length}
                      </span>
                    </div>
                    <h3 style={{ marginBottom: 4 }}>{w.focus}</h3>
                    <div style={{ fontSize: '0.79rem', color: 'var(--accent-amber-ink)', fontWeight: 600, marginBottom: 10 }}>
                      Phase: {w.phase}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                      {w.tasks.map((task, idx) => {
                        const key = `w${w.week}-${idx}`;
                        const checked = !!state.completedTasks[key];
                        return (
                          <label key={key} htmlFor={`task-${key}`} className="check-label" style={{ fontSize: '0.86rem' }}>
                            <input
                              id={`task-${key}`}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTask(key)}
                            />
                            <span style={{ textDecoration: checked ? 'line-through' : 'none', opacity: checked ? 0.65 : 1 }}>
                              {task}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {subTab === 'legal2027' && (
          <section className="card" aria-label="Rechtsstand April 2027">
            <div className="card-header">
              <div>
                <h2>Rechts-Update 2027 vs. ältere Klausuren (2019–2024)</h2>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  Wichtig: Der offizielle AKA-Katalog stammt von 2019. In deiner Prüfung am 28.04.2027 gilt ausschließlich das aktuelle Recht!
                </p>
              </div>
              <button
                id="dash-legal-cards-btn"
                type="button"
                className="btn btn-amber btn-sm"
                onClick={() => navigateTo('flashcards', { category: 'recht-2027' })}
              >
                20 Recht-2027-Karten üben
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Rechtsbereich</th>
                    <th>Veraltet (2019–2024)</th>
                    <th>Aktuell gültig (Prüfung 2027)</th>
                    <th>Auswirkung in GP / KuKo</th>
                  </tr>
                </thead>
                <tbody>
                  {studyPlan.legalUpdates2027.map((row, i) => (
                    <tr key={i}>
                      <td>
                        <strong>{row.area}</strong>
                      </td>
                      <td style={{ color: 'var(--ink-muted)' }}>{row.old2019}</td>
                      <td style={{ color: 'var(--accent-teal-ink)', fontWeight: 600 }}>{row.new2027}</td>
                      <td>{row.impact}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {subTab === 'fachgespraech' && (
          <section className="card" aria-label="Fallbezogenes Fachgespräch Guide">
            <div className="card-header">
              <div>
                <h2>Fallbezogenes Fachgespräch (20 % der Gesamtnote)</h2>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                  Dauer: max. {studyPlan.fachgespraech.durationMinutes} Minuten (davon {studyPlan.fachgespraech.introMinutes} Min. Vorstellung + 15 Min. Fachfragen).
                </p>
              </div>
              <span className="badge badge-amber">Keine PowerPoint / Kein Beamer!</span>
            </div>

            <div className="callout amber" style={{ marginBottom: 16 }}>
              {studyPlan.fachgespraech.note}
            </div>

            <div className="grid-2" style={{ marginBottom: 18 }}>
              <div className="card-subtle">
                <h3 style={{ marginBottom: 8 }}>Wählbare Einsatzgebiete (Report max. 3 S. + 5 S. Anlagen)</h3>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem' }}>
                  {studyPlan.fachgespraech.allowedAreas.map((area, i) => (
                    <li key={i}>{area}</li>
                  ))}
                </ul>
              </div>

              <div className="card-subtle">
                <h3 style={{ marginBottom: 8 }}>Empfohlene Report-Gliederung</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {studyPlan.fachgespraech.reportOutline.map((sec, i) => (
                    <div key={i} style={{ fontSize: '0.86rem' }}>
                      <strong>{sec.section}:</strong> <span style={{ color: 'var(--ink-secondary)' }}>{sec.tip}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <h3 style={{ marginBottom: 10 }}>12 klassische Prüfer-Fragen inkl. Musterantwort</h3>
            <div className="table-wrap">
              {studyPlan.fachgespraech.sampleQuestions.map((qa, idx) => {
                const open = openQaIdx === idx;
                return (
                  <div key={idx} className="list-row" style={{ flexDirection: 'column', gap: 8 }}>
                    <button
                      id={`fg-qa-btn-${idx}`}
                      type="button"
                      style={{
                        width: '100%',
                        border: 'none',
                        background: 'transparent',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        textAlign: 'left',
                        padding: 0,
                        fontWeight: 600,
                      }}
                      onClick={() => setOpenQaIdx(open ? -1 : idx)}
                    >
                      <span>
                        {idx + 1}. {qa.q}
                      </span>
                      {open ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                    </button>
                    {open && (
                      <div className="callout teal" style={{ width: '100%' }}>
                        {qa.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
