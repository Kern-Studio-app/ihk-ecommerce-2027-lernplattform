import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, BookOpen, Headphones, Video, Image as ImageIcon, Layers, FileCheck, Globe } from 'lucide-react';
import akaData from '../data/akaKatalog.json';
import podcastsData from '../data/podcasts.json';
import videosData from '../data/videos.json';
import graphicsData from '../data/graphics.json';
import flashcardsData from '../data/flashcards.json';
import examData from '../data/examArchive.json';

export default function SearchModal({ isOpen, onClose, navigateTo }) {
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const hits = [];

    // 1. AKA Teil 2 Gebiete & Deep Study Notes
    for (const area of akaData.teil2 || []) {
      for (const g of area.gebiete || []) {
        const hay = `${g.code} ${g.title} ${(g.seenInExams || []).join(' ')} ${(g.deepStudyNotes || [])
          .map((n) => `${n.title} ${n.summary}`)
          .join(' ')}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: `aka-${g.id}`,
            kind: 'AKA-Katalog',
            title: `${g.code} · ${g.title}`,
            sub: `${area.shortTitle} · ${g.examFrequency}`,
            view: 'aka',
            payload: { gebietId: g.id },
            icon: BookOpen,
          });
        }
      }
    }

    // 2. Podcasts
    for (const p of podcastsData) {
      const hay = `${p.title} ${p.subtitle} ${p.area} ${p.keyTakeaways.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `pod-${p.id}`,
          kind: 'Podcast',
          title: `Folge ${p.number}: ${p.title}`,
          sub: `${p.area} · ${Math.round(p.durationSec / 60)} Min.`,
          view: 'podcasts',
          payload: { podcastId: p.id, autoplay: false },
          icon: Headphones,
        });
      }
    }

    // 3. Videos
    for (const v of videosData) {
      const hay = `${v.title} ${v.subtitle} ${v.area} ${v.keyFormulas.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `vid-${v.id}`,
          kind: 'Video',
          title: `Video ${v.number}: ${v.title}`,
          sub: `${v.area}`,
          view: 'videos',
          payload: { videoId: v.id },
          icon: Video,
        });
      }
    }

    // 4. Graphics
    for (const g of graphicsData) {
      const hay = `${g.title} ${g.description} ${g.keyTakeaways.join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `gfx-${g.id}`,
          kind: 'Schaubild',
          title: g.title,
          sub: `${g.area} · ${g.examRelevance}`,
          view: 'graphics',
          payload: { tab: 'posters', graphicId: g.id },
          icon: ImageIcon,
        });
      }
    }

    // 5. Open Cases
    for (const oc of examData.openCases || []) {
      const hay = `${oc.title} ${oc.situation} ${oc.examRef} ${oc.akaCode}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `oc-${oc.id}`,
          kind: 'Offener Fall',
          title: oc.title,
          sub: `${oc.examRef} · ${oc.points} Pkt.`,
          view: 'exams',
          payload: { tab: 'open', caseId: oc.id },
          icon: FileCheck,
        });
      }
    }

    // 6. MC Questions
    let mcCount = 0;
    for (const mc of examData.mcQuestions || []) {
      if (mcCount >= 6) break;
      const hay = `${mc.question} ${mc.explanation} ${mc.akaCode} ${mc.examRef}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `mc-${mc.id}`,
          kind: 'Prüfungsfrage',
          title: mc.question.slice(0, 100) + (mc.question.length > 100 ? '…' : ''),
          sub: `${mc.examRef} · ${mc.akaCode}`,
          view: 'exams',
          payload: { tab: 'mc', area: mc.area },
          icon: FileCheck,
        });
        mcCount += 1;
      }
    }

    // 7. Flashcards
    let fcCount = 0;
    for (const fc of flashcardsData) {
      if (fcCount >= 6) break;
      const hay = `${fc.front} ${fc.back} ${fc.akaCode}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: `fc-${fc.id}`,
          kind: 'Karteikarte',
          title: fc.front,
          sub: `${fc.akaCode} · ${fc.category}`,
          view: 'flashcards',
          payload: { category: fc.category, cardId: fc.id },
          icon: Layers,
        });
        fcCount += 1;
      }
    }

    // 8. English Glossary
    let enCount = 0;
    for (const gl of examData.englishTrainer?.glossary || []) {
      if (enCount >= 4) break;
      if (`${gl.en} ${gl.de} ${gl.context}`.toLowerCase().includes(q)) {
        hits.push({
          id: `en-${gl.en}`,
          kind: 'Englisch-Glossar',
          title: `${gl.en} ↔ ${gl.de}`,
          sub: gl.context,
          view: 'exams',
          payload: { tab: 'english', englishSearch: q },
          icon: Globe,
        });
        enCount += 1;
      }
    }

    return hits.slice(0, 28);
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Globale Suche">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1 }}>
            <Search size={18} color="var(--ink-muted)" />
            <input
              id="global-search-input"
              ref={inputRef}
              className="input"
              style={{ border: 'none', boxShadow: 'none', padding: '4px 0' }}
              placeholder="Suche nach Themen, Paragrafen (§ 288, § 5 DDG), Formeln, Globetrader-Fällen…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <button id="global-search-close" type="button" className="btn btn-icon btn-sm" onClick={onClose} aria-label="Suche schließen">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {query.trim().length < 2 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
                Gib mindestens 2 Zeichen ein, um gleichzeitig in allen 8 Modulen zu suchen:
              </p>
              <div className="chip-row">
                {['Break-Even', 'Widerruf', '§ 25 TDDDG', 'Handelskalkulation', 'RFM', 'Verjährung', 'Re-Commerce', 'NPS', 'Prokura', 'Englisch'].map((tag) => (
                  <button
                    key={tag}
                    id={`search-quick-${tag.replace(/[^a-z0-9]/gi, '').toLowerCase()}`}
                    type="button"
                    className="chip"
                    onClick={() => setQuery(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <p style={{ color: 'var(--ink-muted)' }}>Keine Treffer für „{query}“. Probiere einen anderen Begriff.</p>
          ) : (
            <div className="selector-list">
              {results.map((hit) => {
                const Icon = hit.icon;
                return (
                  <button
                    key={hit.id}
                    id={`search-hit-${hit.id}`}
                    type="button"
                    className="selector-btn"
                    onClick={() => {
                      navigateTo(hit.view, hit.payload);
                      onClose();
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <span className="badge badge-primary">
                        <Icon size={13} />
                        {hit.kind}
                      </span>
                      <ArrowRight size={15} color="var(--ink-muted)" />
                    </div>
                    <strong style={{ fontSize: '0.93rem' }}>{hit.title}</strong>
                    <span style={{ fontSize: '0.79rem', color: 'var(--ink-muted)' }}>{hit.sub}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
