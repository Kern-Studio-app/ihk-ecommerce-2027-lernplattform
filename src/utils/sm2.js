/** Pure SM-2 Spaced Repetition engine for EComPrep 2027 */

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseIso, days) {
  const dt = new Date(`${baseIso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function isDue(cardState, refDate = todayIso()) {
  if (!cardState || !cardState.dueDate) return true;
  return cardState.dueDate <= refDate;
}

export function isMastered(cardState) {
  if (!cardState) return false;
  return (cardState.reps || 0) >= 2 && (cardState.interval || 0) >= 6;
}

/**
 * quality: 1 = Nochmal, 3 = Schwer, 4 = Gut, 5 = Einfach
 */
export function rateCard(prevState, quality, refDate = todayIso()) {
  const prev = prevState || {
    reps: 0,
    interval: 0,
    easeFactor: 2.5,
    dueDate: refDate,
    lapses: 0,
    lastQuality: null,
  };

  let reps = prev.reps || 0;
  let interval = prev.interval || 0;
  let ef = prev.easeFactor || 2.5;
  let lapses = prev.lapses || 0;

  if (quality < 3) {
    reps = 0;
    interval = 1;
    lapses += 1;
    ef = Math.max(1.3, Math.round((ef - 0.2) * 100) / 100);
  } else {
    reps += 1;
    if (reps === 1) {
      interval = 1;
    } else if (reps === 2) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * ef));
    }
    const nextEf = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    ef = Math.max(1.3, Math.round(nextEf * 100) / 100);
  }

  return {
    reps,
    interval,
    easeFactor: ef,
    dueDate: addDaysIso(refDate, interval),
    lapses,
    lastQuality: quality,
    lastReviewed: refDate,
  };
}

export function formatIntervalLabel(days) {
  if (days <= 1) return '1 Tag';
  if (days < 30) return `${days} Tage`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 Monat' : `${months} Monate`;
}

export function previewIntervals(prevState) {
  return {
    1: formatIntervalLabel(rateCard(prevState, 1).interval),
    3: formatIntervalLabel(rateCard(prevState, 3).interval),
    4: formatIntervalLabel(rateCard(prevState, 4).interval),
    5: formatIntervalLabel(rateCard(prevState, 5).interval),
  };
}
