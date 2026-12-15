import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useLearning } from './LearningContext';

const AudioContext = createContext(null);

export function AudioProvider({ children }) {
  const audioRef = useRef(null);
  const lastSyncRef = useRef(0);
  const { state, updatePodcastProgress } = useLearning();

  const [currentEpisode, setCurrentEpisode] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const pendingSeekRef = useRef(null);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
      if (pendingSeekRef.current !== null) {
        audio.currentTime = Math.max(0, pendingSeekRef.current);
        pendingSeekRef.current = null;
      }
    };

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onEnded = () => {
      setIsPlaying(false);
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  // Sync progress periodically into LearningContext
  useEffect(() => {
    if (!currentEpisode) return;
    const dur = duration || currentEpisode.durationSec || 1;
    const now = Date.now();
    const nearEnd = currentTime > 0 && currentTime / dur >= 0.92;
    if (nearEnd) {
      updatePodcastProgress(currentEpisode.id, currentTime, true);
      lastSyncRef.current = now;
    } else if (now - lastSyncRef.current > 4000) {
      updatePodcastProgress(currentEpisode.id, currentTime, undefined);
      lastSyncRef.current = now;
    }
  }, [currentEpisode, currentTime, duration, updatePodcastProgress]);

  const loadEpisode = useCallback(
    (ep, startSec = null, autoplay = false) => {
      const audio = audioRef.current;
      if (!audio || !ep) return;
      const savedPos = state.podcastProgress?.[ep.id]?.positionSec || 0;
      const targetStart = startSec !== null ? startSec : savedPos;

      if (!currentEpisode || currentEpisode.id !== ep.id) {
        setCurrentEpisode(ep);
        setDuration(ep.durationSec || 0);
        setCurrentTime(targetStart);
        pendingSeekRef.current = targetStart;
        audio.src = ep.audioUrl;
        audio.playbackRate = playbackRate;
        audio.load();
      } else if (startSec !== null) {
        if (audio.readyState >= 1) {
          audio.currentTime = Math.max(0, Math.min(startSec, audio.duration || ep.durationSec || 9999));
          setCurrentTime(audio.currentTime);
        } else {
          pendingSeekRef.current = startSec;
        }
      }

      if (autoplay) {
        audio.play().catch(() => {});
      }
    },
    [currentEpisode, playbackRate, state.podcastProgress]
  );

  const playEpisode = useCallback(
    (ep, startSec = null) => {
      loadEpisode(ep, startSec, true);
    },
    [loadEpisode]
  );

  const selectEpisode = useCallback(
    (ep) => {
      loadEpisode(ep, null, false);
    },
    [loadEpisode]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentEpisode) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, [currentEpisode]);

  const seek = useCallback(
    (sec) => {
      const audio = audioRef.current;
      if (!audio || !currentEpisode) return;
      const maxD = audio.duration || currentEpisode.durationSec || 9999;
      const clamped = Math.max(0, Math.min(sec, maxD));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [currentEpisode]
  );

  const skip = useCallback(
    (deltaSec) => {
      const audio = audioRef.current;
      if (!audio || !currentEpisode) return;
      seek((audio.currentTime || currentTime) + deltaSec);
    },
    [currentEpisode, currentTime, seek]
  );

  const setRate = useCallback((rate) => {
    const next = Number(rate) || 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  }, []);

  const closePlayer = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
    setCurrentEpisode(null);
  }, []);

  return (
    <AudioContext.Provider
      value={{
        currentEpisode,
        isPlaying,
        currentTime,
        duration,
        playbackRate,
        selectEpisode,
        playEpisode,
        togglePlay,
        seek,
        skip,
        setRate,
        closePlayer,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used inside AudioProvider');
  return ctx;
}
