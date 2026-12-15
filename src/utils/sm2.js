/** 5-Box Leitner Spaced Repetition engine for EComPrep 2027 */

export const BOX_CONFIG = [
  { box: 1, label: 'Fach 1', short: 'Neu / Falsch', intervalDays: 1, intervalLabel: 'Sofort / Täglich' },
  { box: 2, label: 'Fach 2', short: 'Kurzzeit', intervalDays: 2, intervalLabel: 'Alle 2 Tage' },
  { box: 3, label: 'Fach 3', short: 'Festigen', intervalDays: 5, intervalLabel: 'Alle 5 Tage' },
  { box: 4, label: 'Fach 4', short: 'Sicher', intervalDays: 14, intervalLabel: 'Alle 14 Tage' },
  { box: 5, label: 'Fach 5', short: 'Gemeistert', intervalDays: 30, intervalLabel: 'Alle 30 Tage' },
];

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysIso(baseIso, days) {
  const dt = new Date(`${baseIso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function getCardBox(cardState) {
  if (!cardState) return 1;
  if (typeof cardState.box === 'number') {
    return Math.min(5, Math.max(1, Math.round(cardState.box)));
  }
  return Math.min(5, Math.max(1, (cardState.reps || 0) + 1));
}

export function isDue(cardState, refDate = todayIso()) {
  if (!cardState || !cardState.dueDate) return true;
  if (getCardBox(cardState) === 1) return true;
  return cardState.dueDate <= refDate;
}

export function isMastered(cardState) {
  return getCardBox(cardState) === 5;
}

/**
 * outcome: 'correct' | 'wrong' | boolean | legacy numeric quality (<3 = wrong, >=3 = correct)
 */
export function rateCard(prevState, outcome, refDate = todayIso()) {
  const isWrong =
    outcome === 'wrong' ||
    outcome === false ||
    outcome === 1 ||
    (typeof outcome === 'number' && outcome < 3);

  const currentBox = getCardBox(prevState);

  if (isWrong) {
    return {
      box: 1,
      reps: 0,
      interval: 0,
      dueDate: refDate,
      lapses: (prevState?.lapses || 0) + 1,
      lastResult: 'wrong',
      lastReviewed: refDate,
    };
  }

  const nextBox = Math.min(5, currentBox + 1);
  const interval = BOX_CONFIG[nextBox - 1].intervalDays;

  return {
    box: nextBox,
    reps: (prevState?.reps || 0) + 1,
    interval,
    dueDate: addDaysIso(refDate, interval),
    lapses: prevState?.lapses || 0,
    lastResult: 'correct',
    lastReviewed: refDate,
  };
}

export function formatIntervalLabel(days) {
  if (days <= 0) return 'Sofort';
  if (days === 1) return '1 Tag';
  if (days < 30) return `${days} Tage`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 Monat' : `${months} Monate`;
}
