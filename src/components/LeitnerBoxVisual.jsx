import React, { useState } from 'react';
import { BOX_CONFIG } from '../utils/sm2';

// Isometric geometry constants for the 3/4-perspective open 5-compartment Karteikasten
const BASE_X = 88;
const BASE_Y = 178;
const STEP_X = 37;
const STEP_Y = 23;
const CARD_WX = 114;
const CARD_WY = -46;
const CARD_H = 58;

function getSlotOrigin(box) {
  const idx = 5 - box; // 0 = Fach 5 (back), 4 = Fach 1 (front)
  return {
    x: BASE_X + idx * STEP_X,
    y: BASE_Y + idx * STEP_Y,
  };
}

function getVisibleStackDepth(count) {
  if (!count || count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 12) return 2;
  if (count <= 35) return 3;
  if (count <= 80) return 4;
  if (count <= 150) return 5;
  return 6;
}

export default function LeitnerBoxVisual({ boxStats, activeBox, onSelectBox, lastMove }) {
  const [hoveredBox, setHoveredBox] = useState(null);

  // Tray outer corners (back-left, back-right, front-left, front-right)
  const BL = { x: 66, y: 172 };
  const BR = { x: 208, y: 115 };
  const FL = { x: 268, y: 299 };
  const FR = { x: 410, y: 242 };
  const TRAY_H = 38;

  const flyFrom = lastMove ? getSlotOrigin(lastMove.from) : null;
  const flyTo = lastMove ? getSlotOrigin(lastMove.to) : null;

  return (
    <div className="leitner-visual-shell">
      {/* Interactive 3/4 Perspective Open Karteikasten */}
      <div className="leitner-svg-wrap">
        <svg
          id="leitner-visual-box"
          viewBox="0 0 460 355"
          className="leitner-svg"
          role="img"
          aria-label="Virtuelle 5-Fächer-Karteikartenbox"
        >
          <defs>
            <linearGradient id="lidGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fafaf9" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#e7e5e4" stopOpacity="0.72" />
            </linearGradient>
            <linearGradient id="trayFrontLeft" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#eab308" />
            </linearGradient>
            <linearGradient id="trayFrontRight" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
            <linearGradient id="trayInner" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a16207" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>
          </defs>

          {/* Soft Ground Drop Shadow */}
          <ellipse cx="242" cy="306" rx="164" ry="34" transform="rotate(-18 242 306)" fill="rgba(24,24,27,0.08)" />

          {/* Open Frosted Translucent Hinged Lid */}
          <path
            d={`M 56 26 Q 55 18 64 17 L 236 10 Q 246 10 243 20 L ${BR.x + 4} ${BR.y + 4} L ${BL.x - 2} ${BL.y + 4} Z`}
            fill="url(#lidGrad)"
            stroke="rgba(168,162,158,0.55)"
            strokeWidth="1.2"
          />
          <path
            d={`M 62 24 L 236 16`}
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Tray Inner Floor & Back-Right Inner Wall */}
          <polygon
            points={`${BL.x},${BL.y + 8} ${BR.x},${BR.y + 8} ${FR.x},${FR.y + 8} ${FL.x},${FL.y + 8}`}
            fill="url(#trayInner)"
          />
          <polygon
            points={`${BR.x},${BR.y} ${FR.x},${FR.y} ${FR.x},${FR.y + TRAY_H} ${BR.x},${BR.y + TRAY_H}`}
            fill="#b47808"
          />
          {/* Back Rim */}
          <polygon
            points={`${BL.x},${BL.y} ${BR.x},${BR.y} ${BR.x},${BR.y + 14} ${BL.x},${BL.y + 14}`}
            fill="#d99b12"
          />
          {/* Left Hinge Tab */}
          <ellipse cx={BL.x - 2} cy={BL.y + 4} rx="8" ry="12" transform="rotate(-12 64 176)" fill="#f5e7c6" stroke="#d6c297" strokeWidth="1" />

          {/* 5 Compartments rendered back-to-front (Fach 5 -> Fach 1) */}
          {[5, 4, 3, 2, 1].map((box) => {
            const count = boxStats.counts[box] || 0;
            const depth = getVisibleStackDepth(count);
            const origin = getSlotOrigin(box);
            const isSelected = activeBox === box;
            const isHovered = hoveredBox === box;
            const liftY = isSelected ? -9 : isHovered ? -5 : 0;

            // Staggered divider tab position along the top edge (5 on left -> 1 on right)
            const tabT = 0.08 + (5 - box) * 0.18;
            const tabW = 0.16;
            const p0x = origin.x;
            const p0y = origin.y - 34;
            const divTopLx = p0x;
            const divTopLy = p0y;
            const divTopRx = p0x + CARD_WX;
            const divTopRy = p0y + CARD_WY;
            const tabStartX = p0x + CARD_WX * tabT;
            const tabStartY = p0y + CARD_WY * tabT;
            const tabEndX = p0x + CARD_WX * (tabT + tabW);
            const tabEndY = p0y + CARD_WY * (tabT + tabW);

            return (
              <g
                key={box}
                id={`leitner-svg-box-${box}`}
                className="leitner-svg-slot"
                role="button"
                tabIndex={0}
                aria-label={`Fach ${box}: ${count} Karten`}
                onClick={() => onSelectBox(box)}
                onMouseEnter={() => setHoveredBox(box)}
                onMouseLeave={() => setHoveredBox(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBox(box);
                  }
                }}
              >
                {/* Frosted Divider Plate with Raised Staggered Tab */}
                <path
                  d={`M ${divTopLx} ${divTopLy + 54}
                      L ${divTopLx} ${divTopLy}
                      L ${tabStartX} ${tabStartY}
                      L ${tabStartX} ${tabStartY - 11}
                      L ${tabEndX} ${tabEndY - 11}
                      L ${tabEndX} ${tabEndY}
                      L ${divTopRx} ${divTopRy}
                      L ${divTopRx} ${divTopRy + 54} Z`}
                  fill={isSelected ? 'rgba(255, 255, 255, 0.94)' : 'rgba(248, 248, 246, 0.78)'}
                  stroke={isSelected ? '#18181b' : isHovered ? '#71717a' : 'rgba(161, 161, 170, 0.55)'}
                  strokeWidth={isSelected ? '1.6' : '1'}
                />
                {/* Tab Number */}
                <text
                  x={(tabStartX + tabEndX) / 2}
                  y={(tabStartY + tabEndY) / 2 - 2.5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill={isSelected ? '#18181b' : '#52525b'}
                  style={{ pointerEvents: 'none', userSelect: 'none' }}
                >
                  {box}
                </text>

                {/* Invisible Hit Target for Empty Compartments */}
                <polygon
                  points={`${origin.x},${origin.y - 34} ${origin.x + CARD_WX},${origin.y - 34 + CARD_WY} ${origin.x + CARD_WX},${origin.y + 24 + CARD_WY} ${origin.x},${origin.y + 24}`}
                  fill="transparent"
                />

                {/* Physical Stacked White Ruled Index Cards */}
                {depth > 0 && (
                  <g
                    className="leitner-svg-cards"
                    style={{ transform: `translateY(${liftY}px)` }}
                  >
                    {Array.from({ length: depth }).map((_, layerIdx) => {
                      const cx = origin.x + 2 + layerIdx * 2.5;
                      const cy = origin.y - 26 + layerIdx * 2.2;
                      const cw = CARD_WX - 4;
                      const cwy = CARD_WY * ((CARD_WX - 4) / CARD_WX);
                      const isFrontCard = layerIdx === depth - 1;
                      return (
                        <g key={layerIdx}>
                          <polygon
                            points={`${cx},${cy} ${cx + cw},${cy + cwy} ${cx + cw},${cy + cwy + CARD_H} ${cx},${cy + CARD_H}`}
                            fill="#ffffff"
                            stroke={isSelected && isFrontCard ? '#18181b' : '#d6d3cd'}
                            strokeWidth={isSelected && isFrontCard ? '1.4' : '0.9'}
                          />
                          {isFrontCard && (
                            <>
                              {/* Header Rule */}
                              <line
                                x1={cx + 8}
                                y1={cy + 11}
                                x2={cx + cw - 10}
                                y2={cy + cwy + 11}
                                stroke="#a1a1aa"
                                strokeWidth="0.9"
                              />
                              {/* Body Ruled Lines */}
                              {[20, 28, 36].map((offset) => (
                                <line
                                  key={offset}
                                  x1={cx + 8}
                                  y1={cy + offset}
                                  x2={cx + cw - 12}
                                  y2={cy + cwy + offset}
                                  stroke="#e4e4e7"
                                  strokeWidth="0.8"
                                />
                              ))}
                              {/* Card Count Pill on Front Card */}
                              <text
                                x={cx + cw - 14}
                                y={cy + cwy + 8}
                                textAnchor="end"
                                fontSize="9.5"
                                fontWeight="700"
                                fill="#18181b"
                                style={{ pointerEvents: 'none', userSelect: 'none' }}
                              >
                                {count}
                              </text>
                            </>
                          )}
                        </g>
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}

          {/* Outer Front Tray Walls (rendered AFTER cards so stacks sit inside the tray) */}
          {/* Front-Left Long Wall */}
          <polygon
            points={`${BL.x},${BL.y} ${FL.x},${FL.y} ${FL.x},${FL.y + TRAY_H} ${BL.x},${BL.y + TRAY_H}`}
            fill="url(#trayFrontLeft)"
            stroke="#ca8a04"
            strokeWidth="1"
          />
          {/* Front-Right Short Wall */}
          <polygon
            points={`${FL.x},${FL.y} ${FR.x},${FR.y} ${FR.x},${FR.y + TRAY_H} ${FL.x},${FL.y + TRAY_H}`}
            fill="url(#trayFrontRight)"
            stroke="#b47808"
            strokeWidth="1"
          />
          {/* Subtle Top Rim Highlights */}
          <polyline
            points={`${BL.x},${BL.y} ${FL.x},${FL.y} ${FR.x},${FR.y}`}
            fill="none"
            stroke="#fde047"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Characteristic Front Latch Ears */}
          <path
            d={`M ${FL.x - 16} ${FL.y - 8} Q ${FL.x - 12} ${FL.y - 24} ${FL.x - 4} ${FL.y - 16} L ${FL.x - 4} ${FL.y + 4} Z`}
            fill="#facc15"
            stroke="#ca8a04"
            strokeWidth="0.9"
          />
          <path
            d={`M ${FR.x - 6} ${FR.y - 14} Q ${FR.x + 2} ${FR.y - 22} ${FR.x + 3} ${FR.y - 6} L ${FR.x - 2} ${FR.y + 4} Z`}
            fill="#eab308"
            stroke="#b47808"
            strokeWidth="0.9"
          />

          {/* Flying Card Transition on Rating */}
          {lastMove && flyFrom && flyTo && (
            <g
              key={lastMove.ts}
              className="leitner-flying-card"
              style={{
                '--from-x': `${flyFrom.x + 12}px`,
                '--from-y': `${flyFrom.y - 24}px`,
                '--to-x': `${flyTo.x + 12}px`,
                '--to-y': `${flyTo.y - 24}px`,
                pointerEvents: 'none',
              }}
            >
              <polygon
                points={`0,0 ${CARD_WX - 12},${CARD_WY * 0.9} ${CARD_WX - 12},${CARD_WY * 0.9 + 46} 0,46`}
                fill="#ffffff"
                stroke={lastMove.type === 'ok' ? '#15803d' : '#b91c1c'}
                strokeWidth="1.8"
              />
              <line x1="8" y1="12" x2={CARD_WX - 22} y2={CARD_WY * 0.8 + 12} stroke="#a1a1aa" strokeWidth="1" />
              <line x1="8" y1="21" x2={CARD_WX - 26} y2={CARD_WY * 0.8 + 21} stroke="#e4e4e7" strokeWidth="0.9" />
            </g>
          )}
        </svg>
      </div>

      {/* Companion Interactive 5-Compartment List */}
      <div className="leitner-slot-list" role="tablist" aria-label="Fächer 1 bis 5">
        {BOX_CONFIG.map((cfg) => {
          const count = boxStats.counts[cfg.box] || 0;
          const dueInBox = boxStats.dueByBox[cfg.box] || 0;
          const pct = boxStats.total > 0 ? Math.round((count / boxStats.total) * 100) : 0;
          const isSelected = activeBox === cfg.box;
          const isHovered = hoveredBox === cfg.box;

          return (
            <button
              key={cfg.box}
              id={`flashcard-box-${cfg.box}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`leitner-slot-row ${isSelected ? 'active' : ''} ${isHovered ? 'hovered' : ''}`}
              onClick={() => onSelectBox(cfg.box)}
              onMouseEnter={() => setHoveredBox(cfg.box)}
              onMouseLeave={() => setHoveredBox(null)}
            >
              <div className="leitner-slot-num mono">{cfg.box}</div>
              <div className="leitner-slot-info">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                    {cfg.label}{' '}
                    <span style={{ fontWeight: 400, color: 'var(--ink-muted)', fontSize: '0.78rem' }}>· {cfg.short}</span>
                  </span>
                  <span className="mono" style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                    {count}
                  </span>
                </div>
                <div className="progress-track" style={{ marginTop: 5 }}>
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--ink-muted)', marginTop: 4 }}>
                  <span>{cfg.intervalLabel}</span>
                  {dueInBox > 0 && <span className="mono">{dueInBox} fällig</span>}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
