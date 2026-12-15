import React, { useEffect, useMemo, useState } from 'react';
import { Image as ImageIcon, Calculator, ZoomIn, ZoomOut, ChevronLeft, ChevronRight, X, Download, RotateCcw, AlertTriangle } from 'lucide-react';
import graphicsData from '../data/graphics.json';
import formulasData from '../data/formulas.json';

const fmtEur = (n) =>
  Number.isFinite(n)
    ? n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'
    : '—';

const fmtNum = (n, dec = 2) =>
  Number.isFinite(n)
    ? n.toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec })
    : '—';

function BreakEvenSvg({ preisNetto, kv, fixkosten, menge }) {
  const db = preisNetto - kv;
  const valid = db > 0.01 && fixkosten >= 0;
  const bepX = valid ? fixkosten / db : menge || 500;
  const maxX = Math.max(100, menge * 1.25, valid ? bepX * 1.65 : 1000);
  const maxY = Math.max(fixkosten * 1.4, preisNetto * maxX, fixkosten + kv * maxX, 1000);

  const W = 620;
  const H = 290;
  const padL = 62;
  const padR = 24;
  const padT = 22;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const sx = (x) => padL + (x / maxX) * plotW;
  const sy = (y) => padT + plotH - (y / maxY) * plotH;

  const bepY = preisNetto * bepX;
  const curX = Math.min(maxX, Math.max(0, menge));
  const curRev = preisNetto * curX;

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        id="breakeven-live-svg"
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', maxWidth: 640, height: 'auto', display: 'block', background: 'var(--bg-surface)', borderRadius: 10, border: '1px solid var(--border)' }}
        role="img"
        aria-label="Live Break-Even-Diagramm"
      >
        {/* Grid lines */}
        {[0.25, 0.5, 0.75, 1].map((t) => {
          const gy = sy(maxY * t);
          return (
            <g key={t}>
              <line x1={padL} y1={gy} x2={W - padR} y2={gy} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={padL - 8} y={gy + 4} textAnchor="end" fontSize="10" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
                {Math.round((maxY * t) / 1000)}k
              </text>
            </g>
          );
        })}

        {/* Axes */}
        <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--border-strong)" strokeWidth="1.5" />
        <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--border-strong)" strokeWidth="1.5" />

        {/* Fixkosten Kf */}
        <line x1={sx(0)} y1={sy(fixkosten)} x2={sx(maxX)} y2={sy(fixkosten)} stroke="var(--accent-amber)" strokeWidth="2" strokeDasharray="6 4" />

        {/* Gesamtkosten */}
        <line x1={sx(0)} y1={sy(fixkosten)} x2={sx(maxX)} y2={sy(fixkosten + kv * maxX)} stroke="var(--accent-danger)" strokeWidth="2.5" />

        {/* Netto-Erlös */}
        <line x1={sx(0)} y1={sy(0)} x2={sx(maxX)} y2={sy(preisNetto * maxX)} stroke="var(--accent-primary)" strokeWidth="2.5" />

        {/* BEP intersection */}
        {valid && bepX <= maxX && (
          <g>
            <line x1={sx(bepX)} y1={padT} x2={sx(bepX)} y2={H - padB} stroke="var(--accent-teal)" strokeDasharray="3 3" strokeWidth="1.5" />
            <circle cx={sx(bepX)} cy={sy(bepY)} r="6" fill="var(--accent-teal)" />
            <text
              x={Math.min(W - padR - 115, sx(bepX) + 8)}
              y={Math.min(H - padB - 12, sy(bepY) + 18)}
              fontSize="11"
              fontWeight="700"
              fill="var(--accent-teal)"
              fontFamily="var(--font-mono)"
            >
              BEP: {Math.ceil(bepX)} Stk.
            </text>
          </g>
        )}

        {/* Current Menge Marker */}
        <circle cx={sx(curX)} cy={sy(curRev)} r="4.5" fill="var(--ink)" />

        {/* X Axis labels */}
        <text x={padL} y={H - 12} fontSize="10" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
          0
        </text>
        <text x={W - padR} y={H - 12} textAnchor="end" fontSize="10" fill="var(--ink-muted)" fontFamily="var(--font-mono)">
          {Math.round(maxX)} Stk.
        </text>
        <text x={padL + plotW / 2} y={H - 12} textAnchor="middle" fontSize="10.5" fill="var(--ink-secondary)">
          Absatzmenge (blau = Erlös · rot = Gesamtkosten · orange = Fixkosten)
        </text>
      </svg>
    </div>
  );
}

export default function GraphicsFormulasView({ initialPayload }) {
  const [mainTab, setMainTab] = useState(initialPayload?.tab || 'posters');
  const [lightboxIdx, setLightboxIdx] = useState(-1);
  const [zoomed, setZoomed] = useState(false);

  const [activeSuiteId, setActiveSuiteId] = useState(initialPayload?.suiteId || formulasData.suites[0]?.id || 'kalkulation');
  const [kalkMode, setKalkMode] = useState('vorwaerts');
  const [bruttoZiel, setBruttoZiel] = useState(1990);

  const [inputsBySuite, setInputsBySuite] = useState(() => {
    const map = {};
    for (const s of formulasData.suites) {
      map[s.id] = { ...s.defaults };
    }
    map.clv_logistik = { ...map.clv_logistik, wareneinsatz: 180000, avgBestand: 30000 };
    map.marketing_shop = { ...map.marketing_shop, maxKurPct: 20 };
    map.finanz_verzug = { ...map.finanz_verzug, tageBasis: 365 };
    return map;
  });

  useEffect(() => {
    if (initialPayload?.tab) setMainTab(initialPayload.tab);
    if (initialPayload?.graphicId) {
      setMainTab('posters');
      const idx = graphicsData.findIndex((g) => g.id === initialPayload.graphicId);
      if (idx >= 0) setLightboxIdx(idx);
    }
    if (initialPayload?.suiteId) {
      setMainTab('formulas');
      setActiveSuiteId(initialPayload.suiteId);
    }
  }, [initialPayload]);

  useEffect(() => {
    if (lightboxIdx < 0) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setLightboxIdx(-1);
      if (e.key === 'ArrowRight') setLightboxIdx((i) => (i + 1) % graphicsData.length);
      if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i - 1 + graphicsData.length) % graphicsData.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIdx]);

  const activeSuite = useMemo(
    () => formulasData.suites.find((s) => s.id === activeSuiteId) || formulasData.suites[0],
    [activeSuiteId]
  );

  const curVals = inputsBySuite[activeSuite.id] || {};
  const setField = (field, val) => {
    setInputsBySuite((prev) => ({
      ...prev,
      [activeSuite.id]: { ...prev[activeSuite.id], [field]: val },
    }));
  };

  const resetSuite = () => {
    const base = { ...activeSuite.defaults };
    if (activeSuite.id === 'clv_logistik') {
      base.wareneinsatz = 180000;
      base.avgBestand = 30000;
    }
    if (activeSuite.id === 'marketing_shop') base.maxKurPct = 20;
    if (activeSuite.id === 'finanz_verzug') base.tageBasis = 365;
    setInputsBySuite((prev) => ({ ...prev, [activeSuite.id]: base }));
    setBruttoZiel(1990);
  };

  // Live Calculations
  const kalkResult = useMemo(() => {
    const v = inputsBySuite.kalkulation;
    const lr = Number(v.lieferRabatt) || 0;
    const ls = Number(v.lieferSkonto) || 0;
    const bk = Number(v.bezugskosten) || 0;
    const hkz = Number(v.hkz) || 0;
    const gew = Number(v.gewinn) || 0;
    const ks = Number(v.kundenSkonto) || 0;
    const kr = Number(v.kundenRabatt) || 0;
    const ust = Number(v.ust) || 0;

    if (kalkMode === 'vorwaerts') {
      const lep = Number(v.lep) || 0;
      const lrAmt = lep * (lr / 100);
      const zep = lep - lrAmt;
      const lsAmt = zep * (ls / 100);
      const bep = zep - lsAmt;
      const bezugspreis = bep + bk;
      const hkAmt = bezugspreis * (hkz / 100);
      const skp = bezugspreis + hkAmt;
      const gewAmt = skp * (gew / 100);
      const bvp = skp + gewAmt;
      const zvp = bvp / Math.max(0.01, 1 - ks / 100);
      const ksAmt = zvp - bvp;
      const lvp = zvp / Math.max(0.01, 1 - kr / 100);
      const krAmt = lvp - zvp;
      const ustAmt = lvp * (ust / 100);
      const brutto = lvp + ustAmt;
      const handelsspanne = lvp > 0 ? ((lvp - bezugspreis) / lvp) * 100 : 0;
      const zuschlag = bezugspreis > 0 ? ((lvp - bezugspreis) / bezugspreis) * 100 : 0;
      return {
        rows: [
          ['Listeneinkaufspreis (netto)', fmtEur(lep), 'Ausgangswert'],
          [`− Lieferantenrabatt (${lr} % v. H.)`, `− ${fmtEur(lrAmt)}`, 'auf LEP'],
          ['= Zieleinkaufspreis', fmtEur(zep), ''],
          [`− Lieferantenskonto (${ls} % v. H.)`, `− ${fmtEur(lsAmt)}`, 'auf ZEP'],
          ['= Bareinkaufspreis', fmtEur(bep), ''],
          ['+ Bezugskosten', `+ ${fmtEur(bk)}`, 'immer NACH Skonto!'],
          ['= Bezugspreis (Einstandspreis)', fmtEur(bezugspreis), 'Basis für HKZ'],
          [`+ Handlungskostenzuschlag (${hkz} %)`, `+ ${fmtEur(hkAmt)}`, 'auf Bezugspreis'],
          ['= Selbstkostenpreis (SKP)', fmtEur(skp), ''],
          [`+ Gewinnzuschlag (${gew} %)`, `+ ${fmtEur(gewAmt)}`, 'auf SKP'],
          ['= Barverkaufspreis (BVP)', fmtEur(bvp), ''],
          [`+ Kundenskonto (${ks} % IM Hundert)`, `+ ${fmtEur(ksAmt)}`, `BVP ÷ ${(1 - ks / 100).toFixed(2)}`],
          ['= Zielverkaufspreis (ZVP)', fmtEur(zvp), ''],
          [`+ Kundenrabatt (${kr} % IM Hundert)`, `+ ${fmtEur(krAmt)}`, `ZVP ÷ ${(1 - kr / 100).toFixed(2)}`],
          ['= Listenverkaufspreis (netto)', fmtEur(lvp), ''],
          [`+ Umsatzsteuer (${ust} %)`, `+ ${fmtEur(ustAmt)}`, 'auf Netto-LVP'],
          ['= Bruttoverkaufspreis (Shop)', fmtEur(brutto), 'Endpreis B2C'],
        ],
        handelsspanne,
        zuschlag,
      };
    } else {
      const brutto = Number(bruttoZiel) || 0;
      const lvp = brutto / (1 + ust / 100);
      const zvp = lvp * (1 - kr / 100);
      const bvp = zvp * (1 - ks / 100);
      const skp = bvp / (1 + gew / 100);
      const bezugspreis = skp / (1 + hkz / 100);
      const bep = bezugspreis - bk;
      const zep = bep / Math.max(0.01, 1 - ls / 100);
      const lep = zep / Math.max(0.01, 1 - lr / 100);
      const handelsspanne = lvp > 0 ? ((lvp - bezugspreis) / lvp) * 100 : 0;
      const zuschlag = bezugspreis > 0 ? ((lvp - bezugspreis) / bezugspreis) * 100 : 0;
      return {
        rows: [
          ['Ziel-Bruttoverkaufspreis', fmtEur(brutto), 'Start unten'],
          [`= Listenverkaufspreis (netto, ÷ ${(1 + ust / 100).toFixed(2)})`, fmtEur(lvp), 'USt herausgerechnet'],
          [`− Kundenrabatt (${kr} % v. H.)`, `− ${fmtEur(lvp - zvp)}`, 'vom Hundert!'],
          ['= Zielverkaufspreis (ZVP)', fmtEur(zvp), ''],
          [`− Kundenskonto (${ks} % v. H.)`, `− ${fmtEur(zvp - bvp)}`, 'vom Hundert!'],
          ['= Barverkaufspreis (BVP)', fmtEur(bvp), ''],
          [`− Gewinn (${gew} % i. H., ÷ ${(1 + gew / 100).toFixed(2)})`, `− ${fmtEur(bvp - skp)}`, 'im Hundert!'],
          ['= Selbstkostenpreis (SKP)', fmtEur(skp), ''],
          [`− Handlungskosten (${hkz} % i. H., ÷ ${(1 + hkz / 100).toFixed(2)})`, `− ${fmtEur(skp - bezugspreis)}`, 'im Hundert!'],
          ['= Max. Bezugspreis (Einstandspreis)', fmtEur(bezugspreis), ''],
          ['− Bezugskosten', `− ${fmtEur(bk)}`, ''],
          ['= Max. Bareinkaufspreis', fmtEur(bep), ''],
          [`= Max. Zieleinkaufspreis (÷ ${(1 - ls / 100).toFixed(2)})`, fmtEur(zep), 'Skonto i. H.'],
          ['= Max. Listeneinkaufspreis (LEP)', fmtEur(lep), 'Preisobergrenze Einkauf!'],
        ],
        handelsspanne,
        zuschlag,
      };
    }
  }, [inputsBySuite.kalkulation, kalkMode, bruttoZiel]);

  const activePoster = lightboxIdx >= 0 ? graphicsData[lightboxIdx] : null;

  return (
    <div className="view-stack">
      <div className="view-header">
        <div>
          <h1>Schaubilder &amp; Interaktives Formel-Labor</h1>
          <p className="view-subtitle">
            8 hochauflösende Lern-Poster zum Download &amp; Zoomen sowie 5 Live-Rechenwerkzeuge für sämtliche IHK-Klausurformeln.
          </p>
        </div>

        <div className="tab-bar" role="tablist">
          <button
            id="gf-tab-posters"
            type="button"
            role="tab"
            aria-selected={mainTab === 'posters'}
            className={`tab-btn ${mainTab === 'posters' ? 'active' : ''}`}
            onClick={() => setMainTab('posters')}
          >
            <ImageIcon size={16} />
            Schaubilder &amp; Poster (8)
          </button>
          <button
            id="gf-tab-formulas"
            type="button"
            role="tab"
            aria-selected={mainTab === 'formulas'}
            className={`tab-btn ${mainTab === 'formulas' ? 'active' : ''}`}
            onClick={() => setMainTab('formulas')}
          >
            <Calculator size={16} />
            Interaktives Formel-Labor (5 Rechner)
          </button>
        </div>
      </div>

      {/* POSTERS TAB */}
      {mainTab === 'posters' && (
        <section className="grid-2" aria-label="8 Lernposter">
          {graphicsData.map((g, idx) => (
            <article key={g.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-primary">{g.area}</span>
                <span className="badge badge-amber">{g.examRelevance}</span>
              </div>

              <button
                id={`poster-open-${g.id}`}
                type="button"
                style={{ padding: 0, border: 'none', background: 'transparent', textAlign: 'left' }}
                onClick={() => {
                  setLightboxIdx(idx);
                  setZoomed(false);
                }}
              >
                <img src={g.imageUrl} alt={g.title} className="poster-thumb" loading="lazy" />
              </button>

              <div>
                <h2 style={{ fontSize: '1.15rem', marginBottom: 4 }}>{g.title}</h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{g.description}</p>
              </div>

              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>
                {g.keyTakeaways.map((kt, ki) => (
                  <li key={ki}>{kt}</li>
                ))}
              </ul>

              <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                <button
                  id={`poster-zoom-btn-${g.id}`}
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setLightboxIdx(idx);
                    setZoomed(false);
                  }}
                >
                  <ZoomIn size={15} />
                  Vollbild öffnen
                </button>
                <a id={`poster-download-${g.id}`} href={g.imageUrl} download={`${g.id}.png`} className="btn btn-sm">
                  <Download size={15} />
                  PNG speichern
                </a>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* FORMULA LAB TAB */}
      {mainTab === 'formulas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="chip-row" role="tablist" aria-label="Rechner auswählen">
            {formulasData.suites.map((s) => (
              <button
                key={s.id}
                id={`formula-suite-${s.id}`}
                type="button"
                className={`chip ${activeSuite.id === s.id ? 'active' : ''}`}
                onClick={() => setActiveSuiteId(s.id)}
              >
                {s.title}
              </button>
            ))}
          </div>

          <section className="card" aria-label={`Rechner ${activeSuite.title}`}>
            <div className="card-header">
              <div>
                <span className="badge badge-primary" style={{ marginBottom: 6 }}>
                  {activeSuite.akaCode}
                </span>
                <h2>{activeSuite.title}</h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{activeSuite.description}</p>
              </div>
              <button id="formula-reset-btn" type="button" className="btn btn-sm" onClick={resetSuite}>
                <RotateCcw size={15} />
                Standardwerte
              </button>
            </div>

            {/* 1. KALKULATION */}
            {activeSuite.calculatorType === 'kalkulation' && (
              <div className="grid-2" style={{ alignItems: 'start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="tab-bar">
                    <button
                      id="kalk-mode-vorwaerts"
                      type="button"
                      className={`tab-btn ${kalkMode === 'vorwaerts' ? 'active' : ''}`}
                      onClick={() => setKalkMode('vorwaerts')}
                    >
                      Vorwärtskalkulation (LEP → Shop)
                    </button>
                    <button
                      id="kalk-mode-rueckwaerts"
                      type="button"
                      className={`tab-btn ${kalkMode === 'rueckwaerts' ? 'active' : ''}`}
                      onClick={() => setKalkMode('rueckwaerts')}
                    >
                      Rückwärtskalkulation (Shop → max. LEP)
                    </button>
                  </div>

                  <div className="grid-2" style={{ gap: 10 }}>
                    {kalkMode === 'vorwaerts' ? (
                      <label className="field">
                        <span className="field-label">Listeneinkaufspreis (€ netto)</span>
                        <input
                          id="kalk-input-lep"
                          type="number"
                          step="0.01"
                          className="input mono"
                          value={curVals.lep}
                          onChange={(e) => setField('lep', Number(e.target.value))}
                        />
                      </label>
                    ) : (
                      <label className="field">
                        <span className="field-label">Ziel-Bruttoverkaufspreis (€)</span>
                        <input
                          id="kalk-input-bruttoziel"
                          type="number"
                          step="0.01"
                          className="input mono"
                          value={bruttoZiel}
                          onChange={(e) => setBruttoZiel(Number(e.target.value))}
                        />
                      </label>
                    )}

                    {[
                      ['lieferRabatt', 'Lieferrabatt (%)'],
                      ['lieferSkonto', 'Lieferskonto (%)'],
                      ['bezugskosten', 'Bezugskosten (€)'],
                      ['hkz', 'Handlungskostenzuschlag (%)'],
                      ['gewinn', 'Gewinnzuschlag (%)'],
                      ['kundenSkonto', 'Kundenskonto (% i. H.)'],
                      ['kundenRabatt', 'Kundenrabatt (% i. H.)'],
                      ['ust', 'Umsatzsteuer (%)'],
                    ].map(([k, lbl]) => (
                      <label key={k} className="field">
                        <span className="field-label">{lbl}</span>
                        <input
                          id={`kalk-input-${k}`}
                          type="number"
                          step="0.1"
                          className="input mono"
                          value={curVals[k]}
                          onChange={(e) => setField(k, Number(e.target.value))}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="stat-tile">
                      <span className="stat-label">Handelsspanne (bez. auf Netto-VK)</span>
                      <span className="stat-value">{fmtNum(kalkResult.handelsspanne)} %</span>
                    </div>
                    <div className="stat-tile">
                      <span className="stat-label">Kalkulationszuschlag (auf Bezugspr.)</span>
                      <span className="stat-value">{fmtNum(kalkResult.zuschlag)} %</span>
                    </div>
                  </div>
                </div>

                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Kalkulationsschritt</th>
                        <th className="num">Betrag</th>
                        <th>Rechenregel</th>
                      </tr>
                    </thead>
                    <tbody>
                      {kalkResult.rows.map(([lbl, val, note], idx) => (
                        <tr key={idx} style={lbl.startsWith('=') ? { fontWeight: 700 } : undefined}>
                          <td>{lbl}</td>
                          <td className="num">{val}</td>
                          <td style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 2. BREAK-EVEN */}
            {activeSuite.calculatorType === 'breakeven' && (() => {
              const p = Number(curVals.preisNetto) || 0;
              const kv = Number(curVals.kv) || 0;
              const kf = Number(curVals.fixkosten) || 0;
              const x = Number(curVals.menge) || 0;
              const db = p - kv;
              const DB = db * x;
              const erg = DB - kf;
              const bep = db > 0 ? Math.ceil(kf / db) : null;
              const fixDeck = kf > 0 ? (DB / kf) * 100 : 0;
              const pugLang = x > 0 ? kv + kf / x : null;

              return (
                <div className="grid-2" style={{ alignItems: 'start' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="grid-2" style={{ gap: 10 }}>
                      {[
                        ['preisNetto', 'Netto-VK je Stück (€)'],
                        ['kv', 'Variable Stückkosten kv (€)'],
                        ['fixkosten', 'Fixkosten Kf (€)'],
                        ['menge', 'Geplante Absatzmenge (Stk.)'],
                      ].map(([k, lbl]) => (
                        <label key={k} className="field">
                          <span className="field-label">{lbl}</span>
                          <input
                            id={`be-input-${k}`}
                            type="number"
                            step="0.01"
                            className="input mono"
                            value={curVals[k]}
                            onChange={(e) => setField(k, Number(e.target.value))}
                          />
                        </label>
                      ))}
                    </div>

                    <div className="grid-2" style={{ gap: 10 }}>
                      <div className="stat-tile">
                        <span className="stat-label">Stückdeckungsbeitrag (db)</span>
                        <span className="stat-value">{fmtEur(db)}</span>
                      </div>
                      <div className="stat-tile">
                        <span className="stat-label">Break-Even-Menge (aufgerundet)</span>
                        <span className="stat-value">{bep !== null ? `${bep} Stk.` : 'Kein BEP'}</span>
                      </div>
                      <div className="stat-tile">
                        <span className="stat-label">Gesamt-DB &amp; Betriebsergebnis</span>
                        <span className="stat-value" style={{ fontSize: '1.15rem' }}>
                          {fmtEur(DB)} / {fmtEur(erg)}
                        </span>
                      </div>
                      <div className="stat-tile">
                        <span className="stat-label">Fixkostendeckung · PUG kurz / lang</span>
                        <span className="stat-value" style={{ fontSize: '1.1rem' }}>
                          {fmtNum(fixDeck, 1)} % · {fmtEur(kv)} / {pugLang ? fmtEur(pugLang) : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <BreakEvenSvg preisNetto={p} kv={kv} fixkosten={kf} menge={x} />
                </div>
              );
            })()}

            {/* 3. MARKETING KPIs */}
            {activeSuite.calculatorType === 'marketing' && (() => {
              const imp = Math.max(1, Number(curVals.impressions) || 0);
              const clicks = Math.max(1, Number(curVals.clicks) || 0);
              const orders = Math.max(1, Number(curVals.orders) || 0);
              const aov = Number(curVals.aovNetto) || 0;
              const spend = Number(curVals.adSpend) || 0;
              const bounces = Number(curVals.bounces) || 0;
              const maxKur = Number(curVals.maxKurPct) || 20;

              const ctr = (clicks / imp) * 100;
              const cr = (orders / clicks) * 100;
              const cpc = spend / clicks;
              const cpm = (spend / imp) * 1000;
              const cpo = spend / orders;
              const umsatz = orders * aov;
              const roas = spend > 0 ? umsatz / spend : 0;
              const kur = umsatz > 0 ? (spend / umsatz) * 100 : 0;
              const bounceRate = (bounces / clicks) * 100;
              const maxCpc = (maxKur / 100) * aov * (cr / 100);

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="grid-4">
                    {[
                      ['impressions', 'Impressions'],
                      ['clicks', 'Klicks / Visits'],
                      ['orders', 'Bestellungen (Käufe)'],
                      ['aovNetto', 'Ø Bestellwert netto (€)'],
                      ['adSpend', 'Werbekosten (€)'],
                      ['bounces', 'Absprünge (Bounces)'],
                      ['maxKurPct', 'Ziel-Max-KUR (%)'],
                    ].map(([k, lbl]) => (
                      <label key={k} className="field">
                        <span className="field-label">{lbl}</span>
                        <input
                          id={`mkt-input-${k}`}
                          type="number"
                          className="input mono"
                          value={curVals[k]}
                          onChange={(e) => setField(k, Number(e.target.value))}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid-4">
                    <div className="stat-tile"><span className="stat-label">CTR</span><span className="stat-value">{fmtNum(ctr)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">Conversion Rate (CR)</span><span className="stat-value">{fmtNum(cr)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">CPC / TKP (CPM)</span><span className="stat-value" style={{ fontSize: '1.18rem' }}>{fmtEur(cpc)} / {fmtEur(cpm)}</span></div>
                    <div className="stat-tile"><span className="stat-label">CPO (Kosten je Kauf)</span><span className="stat-value">{fmtEur(cpo)}</span></div>
                    <div className="stat-tile"><span className="stat-label">Werbeumsatz · ROAS</span><span className="stat-value" style={{ fontSize: '1.15rem' }}>{fmtEur(umsatz)} ({fmtNum(roas)}×)</span></div>
                    <div className="stat-tile"><span className="stat-label">KUR (Kosten-Umsatz-Rel.)</span><span className="stat-value">{fmtNum(kur)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">Absprungrate</span><span className="stat-value">{fmtNum(bounceRate)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">Max. CPC (bei {maxKur} % KUR)</span><span className="stat-value" style={{ color: 'var(--accent-teal)' }}>{fmtEur(maxCpc)}</span></div>
                  </div>
                </div>
              );
            })()}

            {/* 4. CLV & RETOUREN & LAGER */}
            {activeSuite.calculatorType === 'clv_retouren' && (() => {
              const brutto = Math.max(1, Number(curVals.bruttoUmsatz) || 0);
              const storno = Number(curVals.storno) || 0;
              const retouren = Number(curVals.retouren) || 0;
              const orders = Math.max(1, Number(curVals.orders) || 0);
              const retQty = Number(curVals.retourenQty) || 0;
              const margin = Number(curVals.avgOrderMargin) || 0;
              const freq = Number(curVals.freqPerYear) || 0;
              const yrs = Number(curVals.years) || 0;
              const cac = Number(curVals.cac) || 0;
              const we = Number(curVals.wareneinsatz) || 0;
              const bestand = Math.max(1, Number(curVals.avgBestand) || 1);

              const netto = brutto - storno - retouren;
              const stornoQ = (storno / brutto) * 100;
              const retWertQ = (retouren / brutto) * 100;
              const retMengQ = (retQty / orders) * 100;
              const clv = margin * freq * yrs - cac;
              const umschlag = we / bestand;
              const lagerdauer = umschlag > 0 ? 360 / umschlag : 0;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="grid-4">
                    {[
                      ['bruttoUmsatz', 'Bruttoumsatz (€)'],
                      ['storno', 'Stornos (€)'],
                      ['retouren', 'Retouren (€)'],
                      ['orders', 'Bestellungen (Stk.)'],
                      ['retourenQty', 'Retournierte Bestellungen'],
                      ['avgOrderMargin', 'Ø DB je Bestellung (€)'],
                      ['freqPerYear', 'Käufe pro Jahr'],
                      ['years', 'Kundenlebensdauer (Jahre)'],
                      ['cac', 'Akquisitionskosten CAC (€)'],
                      ['wareneinsatz', 'Wareneinsatz/Jahr (€)'],
                      ['avgBestand', 'Ø Lagerbestand (€)'],
                    ].map(([k, lbl]) => (
                      <label key={k} className="field">
                        <span className="field-label">{lbl}</span>
                        <input
                          id={`clv-input-${k}`}
                          type="number"
                          step="0.1"
                          className="input mono"
                          value={curVals[k]}
                          onChange={(e) => setField(k, Number(e.target.value))}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="grid-4">
                    <div className="stat-tile"><span className="stat-label">Netto-Umsatz (nach Storno &amp; Ret.)</span><span className="stat-value">{fmtEur(netto)}</span></div>
                    <div className="stat-tile"><span className="stat-label">Storno- / Retourenquote (Wert)</span><span className="stat-value" style={{ fontSize: '1.15rem' }}>{fmtNum(stornoQ)} % / {fmtNum(retWertQ)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">Retourenquote (Menge)</span><span className="stat-value">{fmtNum(retMengQ)} %</span></div>
                    <div className="stat-tile"><span className="stat-label">Customer Lifetime Value (CLV)</span><span className="stat-value" style={{ color: 'var(--accent-teal)' }}>{fmtEur(clv)}</span></div>
                    <div className="stat-tile"><span className="stat-label">Lagerumschlag / Ø Dauer</span><span className="stat-value" style={{ fontSize: '1.15rem' }}>{fmtNum(umschlag, 1)}× · {fmtNum(lagerdauer, 0)} Tage</span></div>
                  </div>
                </div>
              );
            })()}

            {/* 5. FINANZ & VERZUGSZINSEN */}
            {activeSuite.calculatorType === 'finanz_verzug' && (() => {
              const fl = Number(curVals.fluessig) || 0;
              const fd = Number(curVals.forderungen) || 0;
              const kv = Math.max(1, Number(curVals.kurzVerb) || 1);
              const gew = Number(curVals.gewinn) || 0;
              const ek = Math.max(1, Number(curVals.eigenkapital) || 1);
              const rb = Number(curVals.rechnungsbetrag) || 0;
              const bz = Number(curVals.basiszins) || 0;
              const tage = Number(curVals.tage) || 0;
              const isB2B = !!curVals.isB2B;
              const basis = Number(curVals.tageBasis) || 365;

              const liq1 = (fl / kv) * 100;
              const liq2 = ((fl + fd) / kv) * 100;
              const ekRent = (gew / ek) * 100;
              const zinssatz = bz + (isB2B ? 9 : 5);
              const zinsen = (rb * zinssatz * tage) / (100 * basis);
              const pauschale = isB2B ? 40 : 0;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div className="grid-4">
                    {[
                      ['fluessig', 'Flüssige Mittel (€)'],
                      ['forderungen', 'Kurzfr. Forderungen (€)'],
                      ['kurzVerb', 'Kurzfr. Verbindlichkeiten (€)'],
                      ['gewinn', 'Jahresgewinn (€)'],
                      ['eigenkapital', 'Eigenkapital (€)'],
                      ['rechnungsbetrag', 'Offene Rechnung (€)'],
                      ['basiszins', 'Basiszinssatz (%)'],
                      ['tage', 'Verzugstage'],
                    ].map(([k, lbl]) => (
                      <label key={k} className="field">
                        <span className="field-label">{lbl}</span>
                        <input
                          id={`fin-input-${k}`}
                          type="number"
                          step="0.01"
                          className="input mono"
                          value={curVals[k]}
                          onChange={(e) => setField(k, Number(e.target.value))}
                        />
                      </label>
                    ))}
                  </div>

                  <div className="chip-row">
                    <button
                      id="fin-toggle-b2b"
                      type="button"
                      className={`chip ${isB2B ? 'active' : ''}`}
                      onClick={() => setField('isB2B', !isB2B)}
                    >
                      {isB2B ? 'Kundentyp: B2B (+9 %-Pkt. + 40 € Pauschale)' : 'Kundentyp: B2C (+5 %-Pkt.)'}
                    </button>
                    <button
                      id="fin-toggle-basis"
                      type="button"
                      className={`chip ${basis === 360 ? 'active' : ''}`}
                      onClick={() => setField('tageBasis', basis === 365 ? 360 : 365)}
                    >
                      Zinstage-Basis: {basis} Tage/Jahr
                    </button>
                  </div>

                  <div className="grid-4">
                    <div className="stat-tile"><span className="stat-label">Liquidität 1. Grades</span><span className="stat-value">{fmtNum(liq1, 1)} %</span></div>
                    <div className="stat-tile">
                      <span className="stat-label">Liquidität 2. Grades (Ziel ≥ 100 %)</span>
                      <span className="stat-value" style={{ color: liq2 >= 100 ? 'var(--accent-teal)' : 'var(--accent-danger)' }}>
                        {fmtNum(liq2, 1)} %
                      </span>
                    </div>
                    <div className="stat-tile"><span className="stat-label">EK-Rentabilität</span><span className="stat-value">{fmtNum(ekRent, 1)} %</span></div>
                    <div className="stat-tile">
                      <span className="stat-label">Verzugszinsen ({fmtNum(zinssatz, 2)} % p. a.)</span>
                      <span className="stat-value" style={{ fontSize: '1.15rem' }}>
                        {fmtEur(zinsen)} {pauschale > 0 ? `+ ${pauschale} €` : ''}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Formula Reference Cards */}
          <div className="grid-3">
            {activeSuite.formulas.map((f) => (
              <article key={f.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h3>{f.name}</h3>
                <div className="callout mono" style={{ fontSize: '0.82rem' }}>
                  {f.formula}
                </div>
                {f.variables?.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    {f.variables.map((vr, i) => (
                      <li key={i}>{vr}</li>
                    ))}
                  </ul>
                )}
                <div className="callout teal" style={{ fontSize: '0.83rem' }}>
                  <strong>Originalbeispiel:</strong> {f.workedExample}
                </div>
                <div className="callout danger" style={{ fontSize: '0.83rem', marginTop: 'auto' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
                    <AlertTriangle size={14} />
                    Prüfungs-Falle
                  </div>
                  {f.examTrap}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* Poster Lightbox Modal */}
      {activePoster && (
        <div
          className="modal-backdrop"
          onClick={() => setLightboxIdx(-1)}
          role="dialog"
          aria-modal="true"
          aria-label={`Schaubild ${activePoster.title}`}
        >
          <div className="modal-panel lightbox" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 style={{ fontSize: '1.08rem' }}>{activePoster.title}</h2>
                <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{activePoster.area}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  id="lightbox-prev"
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setLightboxIdx((i) => (i - 1 + graphicsData.length) % graphicsData.length)}
                  aria-label="Vorheriges Poster"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  id="lightbox-next"
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setLightboxIdx((i) => (i + 1) % graphicsData.length)}
                  aria-label="Nächstes Poster"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  id="lightbox-zoom-toggle"
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setZoomed((z) => !z)}
                >
                  {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
                  {zoomed ? '100 %' : '145 %'}
                </button>
                <a id="lightbox-download" href={activePoster.imageUrl} download={`${activePoster.id}.png`} className="btn btn-primary btn-sm">
                  <Download size={15} />
                  PNG
                </a>
                <button
                  id="lightbox-close"
                  type="button"
                  className="btn btn-icon btn-sm"
                  onClick={() => setLightboxIdx(-1)}
                  aria-label="Schließen"
                >
                  <X size={17} />
                </button>
              </div>
            </div>
            <div className="modal-body">
              <div className="lightbox-stage">
                <img
                  src={activePoster.imageUrl}
                  alt={activePoster.title}
                  className={`lightbox-img ${zoomed ? 'zoomed' : ''}`}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
