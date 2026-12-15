import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCw, Download, CheckCircle2, Info, Keyboard, XCircle } from 'lucide-react';
import flashcardsData from '../data/flashcards.json';
import { useLearning } from '../context/LearningContext';
import { BOX_CONFIG, formatIntervalLabel, getCardBox, isDue } from '../utils/sm2';

const CATEGORY_LABELS = {
  all: 'Alle Kategorien',
  'gp-01': 'GP 01 · Online-Kanäle',
  'gp-02': 'GP 02 · Sortiment & Kalkulation',
  'gp-03': 'GP 03 · Marketing & Kennzahlen',
  'gp-04': 'GP 04 · Prozesse, CRM & Recht',
  'kuko-01': 'KuKo 01 · Verträge & Störungen',
  'kuko-02': 'KuKo 02 · Kommunikation',
  wiso: 'WiSo · Betrieb, Markt & Arbeit',
  'recht-2027': 'Rechts-Update 2027',
};

export default function FlashcardsView({ initialPayload }) {
  const { state, reviewFlashcard } = useLearning();
  const [category, setCategory] = useState(initialPayload?.category || 'all');
  const [activeBox, setActiveBox] = useState(initialPayload?.cardId ? 'all' : 'due'); // 'due' | 'all' | 1..5
  const [flipped, setFlipped] = useState(false);
  const [cursorIdx, setCursorIdx] = useState(0);
  const [deferredIds, setDeferredIds] = useState([]);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (initialPayload?.category) {
      setCategory(initialPayload.category);
      setCursorIdx(0);
      setFlipped(false);
      setDeferredIds([]);
      setFeedback(null);
    }
    if (initialPayload?.cardId) {
      setActiveBox('all');
      setFlipped(false);
      setDeferredIds([]);
      setFeedback(null);
    }
  }, [initialPayload]);

  const categoriesWithCounts = useMemo(() => {
    const counts = {};
    for (const c of flashcardsData) {
      counts[c.category] = (counts[c.category] || 0) + 1;
    }
    return [
      { id: 'all', label: CATEGORY_LABELS.all, count: flashcardsData.length },
      ...Object.keys(CATEGORY_LABELS)
        .filter((k) => k !== 'all' && counts[k])
        .map((k) => ({ id: k, label: CATEGORY_LABELS[k], count: counts[k] })),
    ];
  }, []);

  const cardsInCategory = useMemo(
    () => (category === 'all' ? flashcardsData : flashcardsData.filter((c) => c.category === category)),
    [category]
  );

  const boxStats = useMemo(() => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const dueByBox = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let totalDue = 0;

    for (const c of cardsInCategory) {
      const s = state.flashcardSrs[c.id];
      const b = getCardBox(s);
      counts[b] += 1;
      if (isDue(s)) {
        totalDue += 1;
        dueByBox[b] += 1;
      }
    }
    return { counts, dueByBox, totalDue, total: cardsInCategory.length };
  }, [cardsInCategory, state.flashcardSrs]);

  const deck = useMemo(() => {
    let list;
    if (activeBox === 'due') {
      list = cardsInCategory
        .filter((c) => isDue(state.flashcardSrs[c.id]))
        .sort((a, b) => getCardBox(state.flashcardSrs[a.id]) - getCardBox(state.flashcardSrs[b.id]));
    } else if (activeBox === 'all') {
      list = cardsInCategory;
    } else {
      list = cardsInCategory.filter((c) => getCardBox(state.flashcardSrs[c.id]) === activeBox);
    }

    if (deferredIds.length === 0) return list;
    const deferOrder = new Map(deferredIds.map((id, idx) => [id, idx]));
    const front = [];
    const back = [];
    for (const c of list) {
      if (deferOrder.has(c.id)) back.push(c);
      else front.push(c);
    }
    back.sort((a, b) => deferOrder.get(a.id) - deferOrder.get(b.id));
    return [...front, ...back];
  }, [cardsInCategory, activeBox, state.flashcardSrs, deferredIds]);

  useEffect(() => {
    if (initialPayload?.cardId) {
      const idx = deck.findIndex((c) => c.id === initialPayload.cardId);
      if (idx >= 0) setCursorIdx(idx);
    }
  }, [initialPayload?.cardId, deck]);

  const safeIdx = deck.length > 0 ? cursorIdx % deck.length : 0;
  const activeCard = deck[safeIdx] || null;
  const cardSrs = activeCard ? state.flashcardSrs[activeCard.id] : null;
  const currentBox = getCardBox(cardSrs);
  const nextBox = Math.min(5, currentBox + 1);
  const nextIntervalText = formatIntervalLabel(BOX_CONFIG[nextBox - 1].intervalDays);

  const selectBoxMode = (mode) => {
    setActiveBox(mode);
    setCursorIdx(0);
    setFlipped(false);
    setDeferredIds([]);
    setFeedback(null);
  };

  const handleRate = useCallback(
    (outcome) => {
      if (!activeCard) return;
      const isWrong = outcome === 'wrong';
      reviewFlashcard(activeCard.id, outcome);
      setFlipped(false);

      if (isWrong) {
        setDeferredIds((prev) => [...prev.filter((id) => id !== activeCard.id), activeCard.id]);
        setFeedback({
          type: 'wrong',
          text:
            currentBox === 1
              ? 'Bleibt in Fach 1 — kommt später in dieser Runde nochmal.'
              : `Zurück in Fach 1 (von Fach ${currentBox}) — wird später wiederholt.`,
        });
      } else {
        setDeferredIds((prev) => prev.filter((id) => id !== activeCard.id));
        setFeedback({
          type: 'ok',
          text:
            currentBox === 5
              ? `Gewusst — bleibt in Fach 5 gemeistert (${nextIntervalText}).`
              : `Gewusst — aufgestiegen in Fach ${nextBox} (nächste Wdh.: ${nextIntervalText}).`,
        });
      }

      if (activeBox === 'all') {
        setCursorIdx((i) => (i + 1) % Math.max(1, deck.length));
      } else {
        setCursorIdx(0);
      }
    },
    [activeCard, activeBox, currentBox, deck.length, nextBox, nextIntervalText, reviewFlashcard]
  );

  const handleSkip = useCallback(() => {
    if (!activeCard) return;
    setFlipped(false);
    setFeedback(null);
    if (activeBox === 'all') {
      setCursorIdx((i) => (i + 1) % Math.max(1, deck.length));
    } else {
      setDeferredIds((prev) => [...prev.filter((id) => id !== activeCard.id), activeCard.id]);
      setCursorIdx(0);
    }
  }, [activeBox, activeCard, deck.length]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (activeCard) {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      } else if (flipped && activeCard) {
        if (e.key === '1') handleRate('wrong');
        if (e.key === '2') handleRate('correct');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeCard, flipped, handleRate]);

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Karteikarten-Box (Stufen 1–5)</h1>
          <p className="view-subtitle">
            {flashcardsData.length} Lernkarten im 5-Fächer-System: Gewusste Karten wandern ein Fach weiter bis Fach 5 — falsche Karten gehen zurück in Fach 1.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a
            id="flashcards-download-apkg"
            href="./downloads/IHK_ECommerce_AP2_2027.apkg"
            download="IHK_ECommerce_AP2_2027.apkg"
            className="btn btn-sm"
          >
            <Download size={15} />
            Anki-Deck (.apkg)
          </a>
          <a
            id="flashcards-download-csv"
            href="./downloads/IHK_ECommerce_AP2_2027.csv"
            download="IHK_ECommerce_AP2_2027.csv"
            className="btn btn-sm"
          >
            <Download size={15} />
            CSV-Export
          </a>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="chip-row" role="group" aria-label="Kategorie wählen">
        {categoriesWithCounts.map((c) => (
          <button
            key={c.id}
            id={`flashcard-cat-${c.id}`}
            type="button"
            className={`chip ${category === c.id ? 'active' : ''}`}
            onClick={() => {
              setCategory(c.id);
              setCursorIdx(0);
              setFlipped(false);
              setDeferredIds([]);
              setFeedback(null);
            }}
          >
            {c.label} ({c.count})
          </button>
        ))}
      </div>

      {/* 5-Box Leitner Karteikasten */}
      <section className="card" aria-label="Virtuelle Karteikarten-Box mit 5 Fächern">
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="chip-row">
            <button
              id="flashcard-queue-due"
              type="button"
              className={`btn btn-sm ${activeBox === 'due' ? 'btn-primary' : ''}`}
              onClick={() => selectBoxMode('due')}
            >
              Fällige lernen ({boxStats.totalDue})
            </button>
            <button
              id="flashcard-queue-all"
              type="button"
              className={`btn btn-sm ${activeBox === 'all' ? 'btn-primary' : ''}`}
              onClick={() => selectBoxMode('all')}
            >
              Alle Karten ({boxStats.total})
            </button>
          </div>

          <span style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Gemeistert in Fach 5:{' '}
            <strong className="mono" style={{ color: 'var(--ink)' }}>
              {boxStats.counts[5]} / {boxStats.total}
            </strong>
          </span>
        </div>

        <div className="leitner-grid" role="tablist" aria-label="Fächer 1 bis 5">
          {BOX_CONFIG.map((cfg) => {
            const count = boxStats.counts[cfg.box];
            const dueInBox = boxStats.dueByBox[cfg.box];
            const pct = boxStats.total > 0 ? Math.round((count / boxStats.total) * 100) : 0;
            const isSelected = activeBox === cfg.box;
            return (
              <button
                key={cfg.box}
                id={`flashcard-box-${cfg.box}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`leitner-box ${isSelected ? 'active' : ''}`}
                onClick={() => selectBoxMode(cfg.box)}
              >
                <div className="leitner-box-top">
                  <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{cfg.label}</span>
                  <span style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{cfg.short}</span>
                </div>
                <div className="leitner-box-count mono">{count}</div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="leitner-box-sub">
                  <span>{cfg.intervalLabel}</span>
                  {dueInBox > 0 && <span className="mono">{dueInBox} fällig</span>}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {feedback && (
        <div
          className={`leitner-feedback ${feedback.type === 'ok' ? 'is-ok' : 'is-wrong'}`}
          role="status"
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={15} /> : <XCircle size={15} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Interactive Card Stage */}
      {!activeCard ? (
        <div className="card" style={{ textAlign: 'center', padding: '40px 24px', maxWidth: 640, margin: '0 auto' }}>
          <CheckCircle2 size={38} color="var(--accent-teal)" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ marginBottom: 8 }}>
            {typeof activeBox === 'number'
              ? `Fach ${activeBox} ist aktuell leer`
              : 'Alle fälligen Karten für heute erledigt!'}
          </h2>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 18 }}>
            {typeof activeBox === 'number'
              ? 'Lerne Karten aus Fach 1 hoch oder wähle ein anderes Fach aus.'
              : 'Starke Leistung — die nächsten Wiederholungen erscheinen genau nach deinem Stufenplan.'}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {typeof activeBox === 'number' && activeBox !== 1 && boxStats.counts[1] > 0 && (
              <button
                id="flashcards-goto-box1-btn"
                type="button"
                className="btn btn-primary"
                onClick={() => selectBoxMode(1)}
              >
                Zu Fach 1 ({boxStats.counts[1]} Karten)
              </button>
            )}
            <button
              id="flashcards-switch-all-btn"
              type="button"
              className="btn"
              onClick={() => selectBoxMode('all')}
            >
              Alle Karten dieser Kategorie üben ({boxStats.total})
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: 720, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            <span>
              {typeof activeBox === 'number' ? `Fach ${activeBox} · ` : activeBox === 'due' ? 'Fällige · ' : 'Alle · '}
              Karte {safeIdx + 1} von {deck.length}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Keyboard size={14} />
              Leertaste = Umdrehen · 1 = Falsch · 2 = Gewusst
            </span>
          </div>

          <div className="flashcard-scene">
            <div
              id="flashcard-flip-surface"
              className={`flashcard-card ${flipped ? 'flipped' : ''}`}
              onClick={() => setFlipped((f) => !f)}
              role="button"
              tabIndex={0}
              aria-label={flipped ? 'Antwortseite — klicken zum Zurückdrehen' : 'Frageseite — klicken zum Aufdecken'}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setFlipped((f) => !f);
                }
              }}
            >
              {/* FRONT */}
              <div className="flashcard-face">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-primary">{activeCard.akaCode}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge mono">Fach {currentBox} / 5</span>
                    <span className="leitner-dots" aria-label={`Stufe ${currentBox} von 5`}>
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <span key={lvl} className={`leitner-dot ${lvl <= currentBox ? 'filled' : ''}`} />
                      ))}
                    </span>
                  </div>
                </div>

                <div className="flashcard-body">{activeCard.front}</div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  <span>Tippen oder Leertaste für Antwort</span>
                  <RotateCw size={15} />
                </div>
              </div>

              {/* BACK */}
              <div className="flashcard-face flashcard-face-back">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-teal">Musterantwort · {activeCard.akaCode}</span>
                  <span className="badge mono">Fach {currentBox} / 5</span>
                </div>

                <div className="flashcard-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>{activeCard.back}</div>
                  {activeCard.examHint && (
                    <div className="callout amber" style={{ fontSize: '0.84rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, marginBottom: 2 }}>
                        <Info size={14} />
                        Prüfungshinweis
                      </div>
                      {activeCard.examHint}
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Gewusst oder falsch? Unten direkt ins nächste Fach verschieben:
                </div>
              </div>
            </div>
          </div>

          {/* Controls */}
          {!flipped ? (
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                id="flashcard-reveal-btn"
                type="button"
                className="btn btn-primary"
                onClick={() => setFlipped(true)}
              >
                <RotateCw size={16} />
                Antwort aufdecken
              </button>
              <button
                id="flashcard-skip-btn"
                type="button"
                className="btn"
                onClick={handleSkip}
              >
                Überspringen
              </button>
            </div>
          ) : (
            <div className="leitner-actions">
              <button
                id="flashcard-rate-wrong"
                type="button"
                className="btn btn-danger"
                style={{ flexDirection: 'column', padding: '10px 14px', height: 'auto', gap: 2 }}
                onClick={() => handleRate('wrong')}
              >
                <span>1 · Falsch — zurück in Fach 1</span>
                <span style={{ fontSize: '0.74rem', opacity: 0.85, fontWeight: 400 }}>
                  {currentBox === 1 ? 'Bleibt in Fach 1 · kommt nochmal' : 'Zurück auf Start (Fach 1)'}
                </span>
              </button>
              <button
                id="flashcard-rate-correct"
                type="button"
                className="btn btn-primary"
                style={{ flexDirection: 'column', padding: '10px 14px', height: 'auto', gap: 2 }}
                onClick={() => handleRate('correct')}
              >
                <span>
                  {currentBox === 5 ? '2 · Gewusst — bleibt in Fach 5' : `2 · Gewusst — weiter in Fach ${nextBox}`}
                </span>
                <span style={{ fontSize: '0.74rem', opacity: 0.85, fontWeight: 400 }}>
                  Nächste Wiederholung: {nextIntervalText}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
