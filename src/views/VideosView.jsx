import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, CheckCircle2, Download, Bookmark, Calculator } from 'lucide-react';
import videosData from '../data/videos.json';
import { useLearning } from '../context/LearningContext';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function VideosView({ initialPayload }) {
  const { state, toggleVideoWatched } = useLearning();
  const [selectedId, setSelectedId] = useState(initialPayload?.videoId || videosData[0]?.id || 'vid01');
  const videoRef = useRef(null);

  useEffect(() => {
    if (initialPayload?.videoId) {
      setSelectedId(initialPayload.videoId);
    }
  }, [initialPayload]);

  const selectedVid = useMemo(() => videosData.find((v) => v.id === selectedId) || videosData[0], [selectedId]);

  const jumpToChapter = (sec) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, sec);
    el.play().catch(() => {});
  };

  const watchedCount = videosData.filter((v) => state.videoProgress?.[v.id]?.watched).length;

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Erklärvideos — 8 HD-Visuals mit Sprecherstimme</h1>
          <p className="view-subtitle">
            Kompakte Video-Lektionen (je ca. 3 Min.) mit animierten Folien, Original-Charts, Break-Even-Grafiken,
            EPK-Abläufen und Prüfungsformeln.
          </p>
        </div>
        <span className="badge badge-teal">
          <CheckCircle2 size={14} />
          {watchedCount} / {videosData.length} angesehen
        </span>
      </div>

      {/* Active Featured Video Player */}
      {selectedVid && (
        <section className="card" aria-label="Video-Player">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <div>
              <div className="chip-row" style={{ marginBottom: 8 }}>
                <span className="badge badge-primary">Video {selectedVid.number}</span>
                <span className="badge">{selectedVid.area}</span>
                <span className="badge mono">{formatClock(selectedVid.durationSec)} Min.</span>
              </div>
              <h2>{selectedVid.title}</h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{selectedVid.subtitle}</p>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                id="video-mark-watched"
                type="button"
                className={`btn btn-sm ${state.videoProgress?.[selectedVid.id]?.watched ? 'btn-teal' : ''}`}
                onClick={() => toggleVideoWatched(selectedVid.id)}
              >
                <CheckCircle2 size={15} />
                {state.videoProgress?.[selectedVid.id]?.watched ? 'Gesehen' : 'Als gesehen abhaken'}
              </button>
              <a
                id="video-download-mp4"
                href={selectedVid.videoUrl}
                download={`EComPrep2027_Video_${String(selectedVid.number).padStart(2, '0')}.mp4`}
                className="btn btn-sm"
              >
                <Download size={15} />
                MP4 ({(selectedVid.fileSizeBytes / 1024 / 1024).toFixed(1)} MB)
              </a>
            </div>
          </div>

          <div className="video-stage">
            <video
              key={selectedVid.id}
              id="video-main-player"
              ref={videoRef}
              src={selectedVid.videoUrl}
              poster={selectedVid.posterUrl}
              controls
              playsInline
              preload="metadata"
              onEnded={() => toggleVideoWatched(selectedVid.id, true)}
            />
          </div>

          <div className="grid-2" style={{ marginTop: 18 }}>
            <div className="card-subtle">
              <h3 style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Bookmark size={16} color="var(--accent-primary)" />
                Kapitel direkt anspringen
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {selectedVid.chapters.map((ch, idx) => (
                  <button
                    key={idx}
                    id={`video-chapter-${selectedVid.id}-${idx}`}
                    type="button"
                    className="btn btn-sm"
                    style={{ justifyContent: 'space-between', textAlign: 'left', height: 'auto', minHeight: 38 }}
                    onClick={() => jumpToChapter(ch.startSec)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <Play size={13} color="var(--accent-primary)" />
                      {ch.title}
                    </span>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-primary)' }}>
                      {formatClock(ch.startSec)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="card-subtle">
              <h3 style={{ marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calculator size={16} color="var(--accent-teal)" />
                Schlüssel-Formeln &amp; Merksätze aus diesem Video
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {selectedVid.keyFormulas.map((kf, idx) => (
                  <div key={idx} className="callout teal mono" style={{ fontSize: '0.84rem', padding: '9px 12px' }}>
                    {kf}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Video Grid */}
      <section aria-label="Alle 8 Erklärvideos">
        <h3 style={{ marginBottom: 12 }}>Alle 8 Video-Lektionen auswählen</h3>
        <div className="grid-4">
          {videosData.map((vid) => {
            const active = vid.id === selectedVid?.id;
            const watched = !!state.videoProgress?.[vid.id]?.watched;
            return (
              <button
                key={vid.id}
                id={`video-card-${vid.id}`}
                type="button"
                className={`selector-btn ${active ? 'active' : ''}`}
                style={{ padding: 10 }}
                onClick={() => {
                  setSelectedId(vid.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              >
                <img
                  src={vid.posterUrl}
                  alt={vid.title}
                  className="poster-thumb"
                  style={{ aspectRatio: '16 / 9', marginBottom: 8 }}
                  loading="lazy"
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                  <span className="mono" style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--accent-primary)' }}>
                    VID {String(vid.number).padStart(2, '0')} · {formatClock(vid.durationSec)}
                  </span>
                  {watched && (
                    <span className="badge badge-teal" style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                      ✓
                    </span>
                  )}
                </div>
                <strong style={{ fontSize: '0.86rem', lineHeight: 1.3 }}>{vid.title}</strong>
                <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{vid.area}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
