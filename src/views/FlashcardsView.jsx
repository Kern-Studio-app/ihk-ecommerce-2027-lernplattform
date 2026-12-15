import React, { useEffect, useMemo, useState } from 'react';
import { RotateCw, Download, CheckCircle2, Sparkles, Keyboard } from 'lucide-react';
import flashcardsData from '../data/flashcards.json';
import { useLearning } from '../context/LearningContext';
import { isDue, isMastered, previewIntervals } from '../utils/sm2';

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
  const [queueMode, setQueueMode] = useState('due'); // due | all | hard
  const [flipped, setFlipped] = useState(false);
  const [cursorIdx, setCursorIdx] = useState(0);

  useEffect(() => {
    if (initialPayload?.category) {
      setCategory(initialPayload.category);
      setCursorIdx(0);
      setFlipped(false);
    }
    if (initialPayload?.cardId) {
      setQueueMode('all');
      setFlipped(false);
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

  const deck = useMemo(() => {
    const inCat = category === 'all' ? flashcardsData : flashcardsData.filter((c) => c.category === category);
    if (queueMode === 'due') return inCat.filter((c) => isDue(state.flashcardSrs[c.id]));
    if (queueMode === 'hard') {
      return inCat.filter((c) => {
        const s = state.flashcardSrs[c.id];
        return (s && (s.lapses > 0 || s.lastQuality === 1 || s.lastQuality === 3)) || c.difficulty >= 3;
      });
    }
    return inCat;
  }, [category, queueMode, state.flashcardSrs]);

  useEffect(() => {
    if (initialPayload?.cardId) {
      const idx = deck.findIndex((c) => c.id === initialPayload.cardId);
      if (idx >= 0) setCursorIdx(idx);
    }
  }, [initialPayload?.cardId, deck]);

  const safeIdx = deck.length > 0 ? cursorIdx % deck.length : 0;
  const activeCard = deck[safeIdx] || null;
  const cardSrs = activeCard ? state.flashcardSrs[activeCard.id] : null;
  const intervals = useMemo(() => previewIntervals(cardSrs), [cardSrs]);

  const totalDue = useMemo(
    () => flashcardsData.filter((c) => isDue(state.flashcardSrs[c.id])).length,
    [state.flashcardSrs]
  );
  const totalMastered = useMemo(
    () => flashcardsData.filter((c) => isMastered(state.flashcardSrs[c.id])).length,
    [state.flashcardSrs]
  );

  const handleRate = (q) => {
    if (!activeCard) return;
    reviewFlashcard(activeCard.id, q);
    setFlipped(false);
    if (queueMode !== 'due') {
      setCursorIdx((i) => (i + 1) % Math.max(1, deck.length));
    } else {
      setCursorIdx(0);
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        if (activeCard) {
          e.preventDefault();
          setFlipped((f) => !f);
        }
      } else if (flipped && activeCard) {
        if (e.key === '1') handleRate(1);
        if (e.key === '2') handleRate(3);
        if (e.key === '3') handleRate(4);
        if (e.key === '4') handleRate(5);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>SM-2 Karteikarten &amp; Anki-Export</h1>
          <p className="view-subtitle">
            {flashcardsData.length} prüfungserprobte Karteikarten mit intelligentem Spaced-Repetition-Algorithmus (SM-2)
            und direktem Export für die Anki-App (Handy &amp; PC).
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <a
            id="flashcards-download-apkg"
            href="./downloads/IHK_ECommerce_AP2_2027.apkg"
            download="IHK_ECommerce_AP2_2027.apkg"
            className="btn btn-primary btn-sm"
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

      {/* Stats Strip & Queue Mode */}
      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
        <div className="chip-row">
          <span className="badge badge-primary">Heute fällig: {totalDue}</span>
          <span className="badge badge-teal">Gemeistert (≥ 6 Tage): {totalMastered} / {flashcardsData.length}</span>
        </div>

        <div className="tab-bar" role="tablist" aria-label="Stapelmodus">
          {[
            { id: 'due', label: 'Heute fällig' },
            { id: 'all', label: 'Alle Karten' },
            { id: 'hard', label: 'Schwierige' },
          ].map((m) => (
            <button
              key={m.id}
              id={`flashcard-queue-${m.id}`}
              type="button"
              role="tab"
              aria-selected={queueMode === m.id}
              className={`tab-btn ${queueMode === m.id ? 'active' : ''}`}
              onClick={() => {
                setQueueMode(m.id);
                setCursorIdx(0);
                setFlipped(false);
              }}
            >
              {m.label}
            </button>
          ))}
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
            }}
          >
            {c.label} ({c.count})
          </button>
        ))}
      </div>

      {/* Interactive SM-2 Card Stage */}
      {!activeCard ? (
        <div className="card" style={{ textAlign: 'center', padding: '42px 24px', maxWidth: 640, margin: '0 auto' }}>
          <CheckCircle2 size={42} color="var(--accent-teal)" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ marginBottom: 8 }}>Alle fälligen Karten für heute erledigt!</h2>
          <p style={{ color: 'var(--ink-secondary)', marginBottom: 18 }}>
            Starke Leistung — die nächsten Wiederholungen erscheinen genau zum optimalen Erinnerungszeitpunkt.
          </p>
          <button
            id="flashcards-switch-all-btn"
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setQueueMode('all');
              setCursorIdx(0);
              setFlipped(false);
            }}
          >
            Trotzdem alle Karten dieser Kategorie üben
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'center' }}>
          <div style={{ width: '100%', maxWidth: 720, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            <span>
              Karte {safeIdx + 1} von {deck.length}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Keyboard size={14} />
              Leertaste = Umdrehen · Tasten 1–4 = Bewerten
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
                  <span className="badge">Schwierigkeit {'★'.repeat(activeCard.difficulty || 2)}</span>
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
                  {cardSrs && <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>Wdh: {cardSrs.reps}</span>}
                </div>

                <div className="flashcard-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div>{activeCard.back}</div>
                  {activeCard.examHint && (
                    <div className="callout amber" style={{ fontSize: '0.84rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, marginBottom: 2 }}>
                        <Sparkles size={14} />
                        Prüfungshinweis
                      </div>
                      {activeCard.examHint}
                    </div>
                  )}
                </div>

                <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                  Wie sicher sitzt die Antwort? Unten bewerten:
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
                onClick={() => {
                  setFlipped(false);
                  setCursorIdx((i) => (i + 1) % deck.length);
                }}
              >
                Überspringen
              </button>
            </div>
          ) : (
            <div className="sm2-rating-grid">
              <button
                id="flashcard-rate-1"
                type="button"
                className="btn btn-danger"
                style={{ flexDirection: 'column', padding: '10px 8px', height: 'auto' }}
                onClick={() => handleRate(1)}
              >
                <span>1 · Nochmal</span>
                <span className="mono" style={{ fontSize: '0.74rem', opacity: 0.85 }}>{intervals[1]}</span>
              </button>
              <button
                id="flashcard-rate-3"
                type="button"
                className="btn btn-amber"
                style={{ flexDirection: 'column', padding: '10px 8px', height: 'auto' }}
                onClick={() => handleRate(3)}
              >
                <span>2 · Schwer</span>
                <span className="mono" style={{ fontSize: '0.74rem', opacity: 0.9 }}>{intervals[3]}</span>
              </button>
              <button
                id="flashcard-rate-4"
                type="button"
                className="btn btn-primary"
                style={{ flexDirection: 'column', padding: '10px 8px', height: 'auto' }}
                onClick={() => handleRate(4)}
              >
                <span>3 · Gut</span>
                <span className="mono" style={{ fontSize: '0.74rem', opacity: 0.9 }}>{intervals[4]}</span>
              </button>
              <button
                id="flashcard-rate-5"
                type="button"
                className="btn btn-teal"
                style={{ flexDirection: 'column', padding: '10px 8px', height: 'auto' }}
                onClick={() => handleRate(5)}
              >
                <span>4 · Einfach</span>
                <span className="mono" style={{ fontSize: '0.74rem', opacity: 0.9 }}>{intervals[5]}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
