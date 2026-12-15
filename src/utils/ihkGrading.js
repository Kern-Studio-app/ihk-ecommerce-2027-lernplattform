/** Official IHK Gestreckte Abschlussprüfung grading & passing rules for Kaufmann im E-Commerce */

export function pointsToGrade(rawPts) {
  const pts = Math.max(0, Math.min(100, Number(rawPts) || 0));
  if (pts >= 92) return { grade: 1, label: 'sehr gut', short: 'Note 1' };
  if (pts >= 81) return { grade: 2, label: 'gut', short: 'Note 2' };
  if (pts >= 67) return { grade: 3, label: 'befriedigend', short: 'Note 3' };
  if (pts >= 50) return { grade: 4, label: 'ausreichend', short: 'Note 4' };
  if (pts >= 30) return { grade: 5, label: 'mangelhaft', short: 'Note 5' };
  return { grade: 6, label: 'ungenügend', short: 'Note 6' };
}

function checkCore(scores) {
  const ap1 = Math.max(0, Math.min(100, Number(scores.ap1) || 0));
  const gp = Math.max(0, Math.min(100, Number(scores.gp) || 0));
  const kuko = Math.max(0, Math.min(100, Number(scores.kuko) || 0));
  const wiso = Math.max(0, Math.min(100, Number(scores.wiso) || 0));
  const fg = Math.max(0, Math.min(100, Number(scores.fg) || 0));

  const ap2Weighted = (gp * 30 + kuko * 15 + wiso * 10 + fg * 20) / 75;
  const totalWeighted = ap1 * 0.25 + gp * 0.30 + kuko * 0.15 + wiso * 0.10 + fg * 0.20;

  const areas = [
    { id: 'gp', name: 'Geschäftsprozesse (30 %)', score: gp, written: true },
    { id: 'kuko', name: 'Kundenkommunikation (15 %)', score: kuko, written: true },
    { id: 'wiso', name: 'WiSo (10 %)', score: wiso, written: true },
    { id: 'fg', name: 'Fachgespräch (20 %)', score: fg, written: false },
  ];

  const countGe50 = areas.filter((a) => a.score >= 50).length;
  const cond1Total = totalWeighted >= 50;
  const cond2Ap2 = ap2Weighted >= 50;
  const cond3ThreeOfFour = countGe50 >= 3;
  const cond4NoSix = areas.every((a) => a.score >= 30);

  return {
    ap1,
    gp,
    kuko,
    wiso,
    fg,
    ap2Weighted,
    totalWeighted,
    areas,
    countGe50,
    cond1Total,
    cond2Ap2,
    cond3ThreeOfFour,
    cond4NoSix,
    passed: cond1Total && cond2Ap2 && cond3ThreeOfFour && cond4NoSix,
  };
}

export function evaluateExam(scores) {
  const res = checkCore(scores);
  const totalInfo = pointsToGrade(res.totalWeighted);
  const ap2Info = pointsToGrade(res.ap2Weighted);

  let oralSupplementAdvice = null;
  if (!res.passed && res.cond4NoSix) {
    const writtenFailing = res.areas.filter((a) => a.written && a.score < 50 && a.score >= 30);
    const candidates = [];
    for (const candidate of writtenFailing) {
      let minOral = null;
      for (let oral = 0; oral <= 100; oral++) {
        const combined = (2 * candidate.score + oral) / 3;
        const sim = checkCore({ ...res, [candidate.id]: combined });
        if (sim.passed) {
          minOral = oral;
          break;
        }
      }
      if (minOral !== null) {
        candidates.push({
          areaId: candidate.id,
          areaName: candidate.name,
          currentScore: candidate.score,
          minOralPoints: minOral,
        });
      }
    }
    if (candidates.length > 0) {
      candidates.sort((a, b) => a.minOralPoints - b.minOralPoints);
      oralSupplementAdvice = {
        possible: true,
        options: candidates,
        best: candidates[0],
      };
    } else {
      oralSupplementAdvice = {
        possible: false,
        options: [],
        reason: 'Mit einer einzelnen mündlichen Ergänzungsprüfung (2:1) sind hier leider nicht alle 4 Bestehenskriterien erfüllbar.',
      };
    }
  }

  return {
    ...res,
    totalGrade: totalInfo,
    ap2Grade: ap2Info,
    oralSupplementAdvice,
  };
}
