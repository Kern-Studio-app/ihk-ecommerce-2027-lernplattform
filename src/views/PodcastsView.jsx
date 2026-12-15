import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, RotateCw, CheckCircle2, Download, Search, Bookmark } from 'lucide-react';
import podcastsData from '../data/podcasts.json';
import { useAudio } from '../context/AudioContext';
import { useLearning } from '../context/LearningContext';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function PodcastsView({ initialPayload }) {
  const { state, updatePodcastProgress } = useLearning();
  const { currentEpisode, isPlaying, currentTime, duration, playbackRate, selectEpisode, playEpisode, togglePlay, seek, skip, setRate } =
    useAudio();

  const [areaFilter, setAreaFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(initialPayload?.podcastId || podcastsData[0]?.id || 'ep01');
  const [transcriptQuery, setTranscriptQuery] = useState('');
  const activeTurnRef = useRef(null);

  useEffect(() => {
    if (initialPayload?.podcastId) {
      const target = podcastsData.find((p) => p.id === initialPayload.podcastId);
      if (target) {
        setSelectedId(target.id);
        setAreaFilter('all');
        if (initialPayload.autoplay) {
          playEpisode(target);
        } else {
          selectEpisode(target);
        }
      }
    }
  }, [initialPayload, playEpisode, selectEpisode]);

  const areas = useMemo(() => {
    const groups = [
      { id: 'all', label: `Alle (${podcastsData.length})` },
      { id: 'gp', label: 'Geschäftsprozesse (GP)' },
      { id: 'kuko', label: 'Kundenkomm. (KuKo)' },
      { id: 'wiso', label: 'WiSo' },
      { id: 'other', label: 'Strategie & Recht' },
    ];
    return groups;
  }, []);

  const filteredPodcasts = useMemo(() => {
    if (areaFilter === 'all') return podcastsData;
    if (areaFilter === 'gp') return podcastsData.filter((p) => p.area.includes('(GP'));
    if (areaFilter === 'kuko') return podcastsData.filter((p) => p.area.includes('(KuKo'));
    if (areaFilter === 'wiso') return podcastsData.filter((p) => p.area.includes('WiSo'));
    return podcastsData.filter((p) => !p.area.includes('(GP') && !p.area.includes('(KuKo') && !p.area.includes('WiSo'));
  }, [areaFilter]);

  const selectedEp = useMemo(
    () => podcastsData.find((p) => p.id === selectedId) || filteredPodcasts[0] || podcastsData[0],
    [filteredPodcasts, selectedId]
  );

  const isCurrentActive = currentEpisode?.id === selectedEp?.id;
  const displayTime = isCurrentActive ? currentTime : state.podcastProgress?.[selectedEp?.id]?.positionSec || 0;
  const displayDur = isCurrentActive ? duration || selectedEp.durationSec : selectedEp.durationSec;

  const filteredTranscript = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return selectedEp?.transcript || [];
    return (selectedEp?.transcript || []).filter(
      (t) => t.text.toLowerCase().includes(q) || t.speaker.toLowerCase().includes(q)
    );
  }, [selectedEp, transcriptQuery]);

  const activeTurnIndex = useMemo(() => {
    if (!isCurrentActive) return -1;
    return filteredTranscript.findIndex((t) => displayTime >= t.startSec - 0.15 && displayTime <= t.endSec + 0.15);
  }, [displayTime, filteredTranscript, isCurrentActive]);

  useEffect(() => {
    if (activeTurnRef.current && isPlaying && isCurrentActive) {
      activeTurnRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [activeTurnIndex, isPlaying, isCurrentActive]);

  const listenedCount = podcastsData.filter((p) => state.podcastProgress?.[p.id]?.completed).length;
  const totalMinutes = Math.round(podcastsData.reduce((acc, p) => acc + p.durationSec, 0) / 60);

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Podcast-Studio — 12 Episoden mit Tom &amp; Clara</h1>
          <p className="view-subtitle">
            {totalMinutes} Minuten ausführliche Studio-Gespräche im Prüfungsformat: echte Globetrader-Fälle,
            Rechentricks, BGB/DDG/TDDDG-Paragrafen und interaktives Mitlese-Transkript.
          </p>
        </div>
        <span className="badge badge-teal">
          <CheckCircle2 size={14} />
          {listenedCount} / {podcastsData.length} Episoden gehört
        </span>
      </div>

      {/* Filter Bar */}
      <div className="chip-row" role="group" aria-label="Podcast-Themenbereich filtern">
        {areas.map((a) => (
          <button
            key={a.id}
            id={`podcast-filter-${a.id}`}
            type="button"
            className={`chip ${areaFilter === a.id ? 'active' : ''}`}
            onClick={() => setAreaFilter(a.id)}
          >
            {a.label}
          </button>
        ))}
      </div>

      <div className="split-layout">
        {/* Episode List */}
        <aside className="selector-list" aria-label="Episodenliste">
          {filteredPodcasts.map((ep) => {
            const done = !!state.podcastProgress?.[ep.id]?.completed;
            const playingNow = currentEpisode?.id === ep.id && isPlaying;
            return (
              <button
                key={ep.id}
                id={`podcast-select-${ep.id}`}
                type="button"
                className={`selector-btn ${selectedEp?.id === ep.id ? 'active' : ''}`}
                onClick={() => setSelectedId(ep.id)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span className="mono" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    FOLGE {String(ep.number).padStart(2, '0')} · {formatClock(ep.durationSec)}
                  </span>
                  {done ? (
                    <span className="badge badge-teal" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                      Gehört
                    </span>
                  ) : playingNow ? (
                    <span className="badge badge-amber" style={{ fontSize: '0.7rem', padding: '1px 7px' }}>
                      Läuft
                    </span>
                  ) : null}
                </div>
                <strong style={{ fontSize: '0.89rem', lineHeight: 1.3 }}>{ep.title}</strong>
                <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{ep.area}</span>
              </button>
            );
          })}
        </aside>

        {/* Active Episode Deck */}
        {selectedEp && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <section className="card" aria-label="Aktiver Podcast-Player">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
                <div>
                  <div className="chip-row" style={{ marginBottom: 8 }}>
                    <span className="badge badge-primary">Folge {selectedEp.number}</span>
                    <span className="badge">{selectedEp.area}</span>
                    {(selectedEp.akaCodes || []).map((c) => (
                      <span key={c} className="badge badge-amber">
                        {c}
                      </span>
                    ))}
                  </div>
                  <h2>{selectedEp.title}</h2>
                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{selectedEp.subtitle}</p>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    id="podcast-mark-done"
                    type="button"
                    className={`btn btn-sm ${state.podcastProgress?.[selectedEp.id]?.completed ? 'btn-teal' : ''}`}
                    onClick={() =>
                      updatePodcastProgress(
                        selectedEp.id,
                        displayTime,
                        !state.podcastProgress?.[selectedEp.id]?.completed
                      )
                    }
                  >
                    <CheckCircle2 size={15} />
                    {state.podcastProgress?.[selectedEp.id]?.completed ? 'Als gehört markiert' : 'Als gehört abhaken'}
                  </button>
                  <a
                    id="podcast-download-mp3"
                    href={selectedEp.audioUrl}
                    download={`EComPrep2027_Folge_${String(selectedEp.number).padStart(2, '0')}.mp3`}
                    className="btn btn-sm"
                  >
                    <Download size={15} />
                    MP3
                  </a>
                </div>
              </div>

              {/* Studio Audio Controls */}
              <div className="card-subtle" style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="mono" style={{ fontSize: '0.82rem', minWidth: 46 }}>
                    {formatClock(displayTime)}
                  </span>
                  <input
                    id="podcast-seek-slider"
                    type="range"
                    className="range-slider"
                    min={0}
                    max={Math.ceil(displayDur)}
                    value={Math.min(Math.floor(displayTime), Math.ceil(displayDur))}
                    onChange={(e) => {
                      const targetSec = Number(e.target.value);
                      if (isCurrentActive) seek(targetSec);
                      else playEpisode(selectedEp, targetSec);
                    }}
                    aria-label="Podcast-Zeitleiste"
                  />
                  <span className="mono" style={{ fontSize: '0.82rem', minWidth: 46, textAlign: 'right' }}>
                    {formatClock(displayDur)}
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      id="podcast-skip-back"
                      type="button"
                      className="btn btn-sm"
                      onClick={() => (isCurrentActive ? skip(-15) : playEpisode(selectedEp, Math.max(0, displayTime - 15)))}
                    >
                      <RotateCcw size={15} />
                      −15s
                    </button>
                    <button
                      id="podcast-play-main"
                      type="button"
                      className="btn btn-primary"
                      onClick={() => (isCurrentActive ? togglePlay() : playEpisode(selectedEp))}
                    >
                      {isCurrentActive && isPlaying ? <Pause size={17} /> : <Play size={17} />}
                      {isCurrentActive && isPlaying ? 'Pause' : 'Abspielen'}
                    </button>
                    <button
                      id="podcast-skip-fwd"
                      type="button"
                      className="btn btn-sm"
                      onClick={() => (isCurrentActive ? skip(15) : playEpisode(selectedEp, displayTime + 15))}
                    >
                      +15s
                      <RotateCw size={15} />
                    </button>
                  </div>

                  <div className="chip-row" aria-label="Abspielgeschwindigkeit">
                    {[0.85, 1.0, 1.25, 1.5, 1.75].map((r) => (
                      <button
                        key={r}
                        id={`podcast-speed-${String(r).replace('.', '_')}`}
                        type="button"
                        className={`chip mono ${playbackRate === r ? 'active' : ''}`}
                        onClick={() => setRate(r)}
                      >
                        {r}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Chapters + Key Takeaways */}
              <div className="grid-2" style={{ marginTop: 16 }}>
                <div className="card-subtle">
                  <h3 style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Bookmark size={16} color="var(--accent-primary)" />
                    Kapitel-Sprungmarken
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {selectedEp.chapters.map((ch, idx) => (
                      <button
                        key={idx}
                        id={`podcast-chapter-${selectedEp.id}-${idx}`}
                        type="button"
                        className="btn btn-sm"
                        style={{ justifyContent: 'space-between', textAlign: 'left', height: 'auto', minHeight: 36 }}
                        onClick={() => playEpisode(selectedEp, ch.startSec)}
                      >
                        <span>{ch.title}</span>
                        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-primary)' }}>
                          {formatClock(ch.startSec)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="card-subtle">
                  <h3 style={{ marginBottom: 8 }}>Wichtigste Mitnahme-Punkte</h3>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem' }}>
                    {selectedEp.keyTakeaways.map((kt, idx) => (
                      <li key={idx}>{kt}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {/* Interactive Synchronized Transcript */}
            <section className="card" aria-label="Durchsuchbares Dialog-Transkript">
              <div className="card-header">
                <h3>Synchronisiertes Dialog-Transkript (Klick springt direkt zur Stelle)</h3>
                <div style={{ position: 'relative', minWidth: 240, flex: '0 1 300px' }}>
                  <Search
                    size={15}
                    color="var(--ink-muted)"
                    style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    id="podcast-transcript-search"
                    type="text"
                    className="input"
                    style={{ paddingLeft: 34, minHeight: 36 }}
                    placeholder="Im Transkript suchen…"
                    value={transcriptQuery}
                    onChange={(e) => setTranscriptQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="transcript-scroll">
                {filteredTranscript.map((turn, idx) => {
                  const active = idx === activeTurnIndex;
                  const isTom = turn.speaker.toLowerCase().includes('tom');
                  return (
                    <button
                      key={`${turn.startSec}-${idx}`}
                      id={`transcript-turn-${idx}`}
                      ref={active ? activeTurnRef : null}
                      type="button"
                      className={`transcript-turn ${active ? 'active' : ''}`}
                      onClick={() => playEpisode(selectedEp, turn.startSec)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                        <span className={`badge ${isTom ? 'badge-primary' : 'badge-teal'}`} style={{ fontSize: '0.72rem' }}>
                          {turn.speaker}
                        </span>
                        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {formatClock(turn.startSec)}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>{turn.text}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
