import React from 'react';
import { Play, Pause, RotateCcw, RotateCw, X, Headphones } from 'lucide-react';
import { useAudio } from '../context/AudioContext';

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function GlobalAudioBar({ onOpenStudio }) {
  const { currentEpisode, isPlaying, currentTime, duration, playbackRate, togglePlay, seek, skip, setRate, closePlayer } =
    useAudio();

  if (!currentEpisode) return null;

  const totalDur = duration || currentEpisode.durationSec || 1;
  const nextRate = playbackRate === 1 ? 1.25 : playbackRate === 1.25 ? 1.5 : 1.0;

  return (
    <aside className="global-audio-bar" aria-label="Aktiver Podcast-Player">
      <button
        id="mini-player-open-studio"
        type="button"
        className="btn btn-icon btn-sm"
        onClick={() => onOpenStudio(currentEpisode.id)}
        title="Zum Podcast-Studio"
        aria-label="Zum Podcast-Studio wechseln"
      >
        <Headphones size={17} color="var(--accent-primary)" />
      </button>

      <div className="audio-mini-info" onClick={() => onOpenStudio(currentEpisode.id)} style={{ cursor: 'pointer' }}>
        <div className="audio-mini-title">
          Folge {currentEpisode.number}: {currentEpisode.title}
        </div>
        <div className="audio-mini-meta">
          {formatClock(currentTime)} / {formatClock(totalDur)} · {playbackRate.toFixed(2).replace(/\.00$/, '')}x
        </div>
      </div>

      <input
        id="mini-player-seek"
        type="range"
        className="audio-mini-progress"
        min={0}
        max={Math.ceil(totalDur)}
        value={Math.min(Math.floor(currentTime), Math.ceil(totalDur))}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Podcast-Position"
      />

      <div className="audio-mini-controls">
        <button id="mini-player-back15" type="button" className="btn btn-icon btn-sm" onClick={() => skip(-15)} title="15 Sekunden zurück" aria-label="15 Sekunden zurück">
          <RotateCcw size={15} />
        </button>
        <button id="mini-player-toggle" type="button" className="btn btn-primary btn-icon btn-sm" onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Abspielen'}>
          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button id="mini-player-fwd15" type="button" className="btn btn-icon btn-sm" onClick={() => skip(15)} title="15 Sekunden vor" aria-label="15 Sekunden vor">
          <RotateCw size={15} />
        </button>
        <button id="mini-player-rate" type="button" className="btn btn-sm mono" onClick={() => setRate(nextRate)} title="Geschwindigkeit wechseln">
          {playbackRate}x
        </button>
        <button id="mini-player-close" type="button" className="btn btn-icon btn-sm" onClick={closePlayer} aria-label="Player schließen">
          <X size={15} />
        </button>
      </div>
    </aside>
  );
}
