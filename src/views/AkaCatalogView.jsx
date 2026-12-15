import React, { useEffect, useMemo, useState } from 'react';
import {
  Headphones,
  Video,
  Image as ImageIcon,
  Layers,
  AlertTriangle,
  BookOpen,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  Briefcase,
  Lightbulb,
} from 'lucide-react';
import akaData from '../data/akaKatalog.json';
import { useLearning } from '../context/LearningContext';

const MASTERY_LABELS = {
  offen: { label: 'Offen', badge: '' },
  arbeit: { label: 'In Arbeit', badge: 'badge-amber' },
  sicher: { label: 'Sicher', badge: 'badge-teal' },
};

export default function AkaCatalogView({ initialPayload, navigateTo }) {
  const { state, setAkaMastery } = useLearning();
  const [areaFilter, setAreaFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(initialPayload?.gebietId || 'gp-01');
  const [innerTab, setInnerTab] = useState('notes');
  const [showTeil1, setShowTeil1] = useState(false);

  useEffect(() => {
    if (initialPayload?.gebietId) {
      setSelectedId(initialPayload.gebietId);
      setAreaFilter('all');
    }
  }, [initialPayload]);

  const allGebiete = useMemo(() => {
    const out = [];
    for (const area of akaData.teil2 || []) {
      for (const g of area.gebiete || []) {
        out.push({ ...g, parentArea: area });
      }
    }
    return out;
  }, []);

  const filteredGebiete = useMemo(() => {
    if (areaFilter === 'all') return allGebiete;
    return allGebiete.filter((g) => g.parentArea.id === areaFilter);
  }, [allGebiete, areaFilter]);

  const activeGebiet = useMemo(
    () => allGebiete.find((g) => g.id === selectedId) || filteredGebiete[0] || allGebiete[0],
    [allGebiete, filteredGebiete, selectedId]
  );

  const currentMastery = state.akaMastery[activeGebiet?.id] || 'offen';

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>AKA-Prüfungskatalog &amp; Tiefen-Lernmodule</h1>
          <p className="view-subtitle">
            Alle {allGebiete.length} offiziellen Prüfungsgebiete und 50 Handlungskomplexe von Teil 2 — angereichert mit
            28 ausführlichen Lernkapiteln, Globetrader-Praxisfällen und Rechtsstand April 2027.
          </p>
        </div>
        <button
          id="aka-toggle-teil1"
          type="button"
          className="btn btn-sm"
          onClick={() => setShowTeil1((v) => !v)}
        >
          {showTeil1 ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          Teil-1-Referenz (25 %)
        </button>
      </div>

      {/* Collapsible Teil 1 Reference */}
      {showTeil1 && akaData.teil1_ref && (
        <section className="card" aria-label="Teil 1 Wiederholungs-Referenz">
          <div className="card-header">
            <div>
              <h2>{akaData.teil1_ref.title}</h2>
              <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{akaData.teil1_ref.note}</p>
            </div>
            <span className="badge badge-primary">{akaData.teil1_ref.durationMinutes} Min. · 25 %</span>
          </div>
          <div className="grid-2">
            {akaData.teil1_ref.gebiete.map((g1, idx) => (
              <div key={idx} className="card-subtle">
                <span className="badge badge-amber" style={{ marginBottom: 6 }}>
                  Gebiet {g1.code}
                </span>
                <h3 style={{ marginBottom: 8 }}>{g1.title}</h3>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                  {g1.topics.map((t, ti) => (
                    <li key={ti}>{t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Area Filter Chips */}
      <div className="chip-row" role="group" aria-label="Prüfungsbereich filtern">
        {[
          { id: 'all', label: `Alle Gebiete (${allGebiete.length})` },
          ...(akaData.teil2 || []).map((a) => ({
            id: a.id,
            label: `${a.shortTitle} (${a.gebiete.length})`,
          })),
        ].map((chip) => (
          <button
            key={chip.id}
            id={`aka-filter-${chip.id}`}
            type="button"
            className={`chip ${areaFilter === chip.id ? 'active' : ''}`}
            onClick={() => {
              setAreaFilter(chip.id);
              if (chip.id !== 'all') {
                const first = allGebiete.find((g) => g.parentArea.id === chip.id);
                if (first) setSelectedId(first.id);
              }
            }}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Main Split Dossier */}
      <div className="split-layout">
        <aside className="selector-list" aria-label="Gebietsliste">
          {filteredGebiete.map((g) => {
            const m = state.akaMastery[g.id] || 'offen';
            const mCfg = MASTERY_LABELS[m];
            return (
              <button
                key={g.id}
                id={`aka-select-${g.id}`}
                type="button"
                className={`selector-btn ${activeGebiet?.id === g.id ? 'active' : ''}`}
                onClick={() => setSelectedId(g.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="mono" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    {g.code}
                  </span>
                  <span className={`badge ${mCfg.badge}`} style={{ fontSize: '0.7rem', padding: '1px 8px' }}>
                    {mCfg.label}
                  </span>
                </div>
                <strong style={{ fontSize: '0.9rem', lineHeight: 1.3 }}>{g.title}</strong>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                  Gewicht im Bereich: {g.weightPercent} % · {g.examFrequency}
                </span>
              </button>
            );
          })}
        </aside>

        {activeGebiet && (
          <article className="card" aria-label={`Dossier ${activeGebiet.code}`}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14, marginBottom: 14 }}>
              <div>
                <div className="chip-row" style={{ marginBottom: 8 }}>
                  <span className="badge badge-primary">{activeGebiet.parentArea.shortTitle}</span>
                  <span className="badge badge-amber">{activeGebiet.code} · {activeGebiet.weightPercent} % im Bereich</span>
                  <span className="badge">{activeGebiet.examFrequency}</span>
                </div>
                <h2>{activeGebiet.title}</h2>
              </div>

              {/* 3-State Mastery Control */}
              <div className="tab-bar" role="group" aria-label="Beherrschungsstatus">
                {(['offen', 'arbeit', 'sicher']).map((lvl) => (
                  <button
                    key={lvl}
                    id={`aka-mastery-${activeGebiet.id}-${lvl}`}
                    type="button"
                    className={`tab-btn ${currentMastery === lvl ? 'active' : ''}`}
                    onClick={() => setAkaMastery(activeGebiet.id, lvl)}
                  >
                    {MASTERY_LABELS[lvl].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cross-Media Action Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {activeGebiet.relatedPodcastId && (
                <button
                  id={`aka-goto-podcast-${activeGebiet.id}`}
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigateTo('podcasts', { podcastId: activeGebiet.relatedPodcastId, autoplay: true })}
                >
                  <Headphones size={15} />
                  Passenden Podcast starten
                </button>
              )}
              {activeGebiet.relatedVideoId && (
                <button
                  id={`aka-goto-video-${activeGebiet.id}`}
                  type="button"
                  className="btn btn-teal btn-sm"
                  onClick={() => navigateTo('videos', { videoId: activeGebiet.relatedVideoId })}
                >
                  <Video size={15} />
                  Erklärvideo ansehen
                </button>
              )}
              {activeGebiet.relatedGraphicId && (
                <button
                  id={`aka-goto-graphic-${activeGebiet.id}`}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigateTo('graphics', { tab: 'posters', graphicId: activeGebiet.relatedGraphicId })}
                >
                  <ImageIcon size={15} />
                  Schaubild öffnen
                </button>
              )}
              {activeGebiet.flashcardCategory && (
                <button
                  id={`aka-goto-cards-${activeGebiet.id}`}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => navigateTo('flashcards', { category: activeGebiet.flashcardCategory })}
                >
                  <Layers size={15} />
                  Karteikarten üben
                </button>
              )}
            </div>

            {/* 2027 Legal Warnings */}
            {activeGebiet.legalUpdates2027?.length > 0 && (
              <div className="callout amber" style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, marginBottom: 5 }}>
                  <AlertTriangle size={16} />
                  Rechts-Update für Prüfung 2027 beachten!
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {activeGebiet.legalUpdates2027.map((u, idx) => (
                    <li key={idx}>{u}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Seen in Real Exams */}
            {activeGebiet.seenInExams?.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}>
                  Echte Klausur-Fundstellen (2020–2026):
                </div>
                <div className="chip-row">
                  {activeGebiet.seenInExams.map((ex, idx) => (
                    <span key={idx} className="badge">
                      {ex}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Deep Study Notes vs AKA Handlungskomplexe Tabs */}
            <div className="tab-bar" style={{ marginBottom: 18 }}>
              <button
                id="aka-tab-notes"
                type="button"
                className={`tab-btn ${innerTab === 'notes' ? 'active' : ''}`}
                onClick={() => setInnerTab('notes')}
              >
                <BookOpen size={15} />
                Tiefen-Lernkapitel ({activeGebiet.deepStudyNotes?.length || 0})
              </button>
              <button
                id="aka-tab-hk"
                type="button"
                className={`tab-btn ${innerTab === 'hk' ? 'active' : ''}`}
                onClick={() => setInnerTab('hk')}
              >
                <ClipboardList size={15} />
                AKA-Handlungskomplexe ({activeGebiet.handlungskomplexe?.length || 0})
              </button>
            </div>

            {innerTab === 'notes' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {(activeGebiet.deepStudyNotes || []).map((note, idx) => (
                  <section key={idx} className="card-subtle" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div>
                      <h3 style={{ fontSize: '1.08rem', color: 'var(--accent-primary-ink)' }}>{note.title}</h3>
                      {note.summary && (
                        <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 4, fontWeight: 500 }}>
                          {note.summary}
                        </p>
                      )}
                    </div>

                    {note.paragraphs?.map((p, pi) => (
                      <p key={pi} style={{ fontSize: '0.93rem', lineHeight: 1.62 }}>
                        {p}
                      </p>
                    ))}

                    {note.bullets?.length > 0 && (
                      <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.9rem' }}>
                        {note.bullets.map((b, bi) => (
                          <li key={bi}>{b}</li>
                        ))}
                      </ul>
                    )}

                    {note.globetraderExample && (
                      <div className="callout teal">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 3 }}>
                          <Briefcase size={15} />
                          Globetrader-Praxisbeispiel
                        </div>
                        {note.globetraderExample}
                      </div>
                    )}

                    {note.examTip && (
                      <div className="callout">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, marginBottom: 3 }}>
                          <Lightbulb size={15} />
                          Prüfungs-Tipp
                        </div>
                        {note.examTip}
                      </div>
                    )}
                  </section>
                ))}
              </div>
            )}

            {innerTab === 'hk' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(activeGebiet.handlungskomplexe || []).map((hk) => (
                  <div key={hk.code} className="card-subtle" style={{ padding: '15px 17px' }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', marginBottom: 10 }}>
                      <span className="badge badge-primary mono">HK {hk.code}</span>
                      <h3>{hk.title}</h3>
                    </div>

                    <div className="grid-2">
                      <div>
                        <strong style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', display: 'block', marginBottom: 6 }}>
                          Themenkreise
                        </strong>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {(hk.themenkreise || []).map((tk, ti) => (
                            <li key={ti}>{tk}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <strong style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', display: 'block', marginBottom: 6 }}>
                          Betriebliche Handlungen (P / D / K)
                        </strong>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {(hk.betrieblicheHandlungen || []).map((bh, bi) => (
                            <li key={bi}>{bh}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
