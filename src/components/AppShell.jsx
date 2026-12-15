import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Headphones,
  Video,
  Calculator,
  FileCheck,
  Layers,
  Search,
  Sun,
  Moon,
  HardDriveDownload,
  Menu,
  X,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLearning } from '../context/LearningContext';
import { useAudio } from '../context/AudioContext';
import GlobalAudioBar from './GlobalAudioBar';

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getSyncLabel(user, syncStatus) {
  if (!user) return 'Gastmodus (lokal)';
  if (syncStatus === 'loading') return 'Lade Stand…';
  if (syncStatus === 'syncing') return 'Synchronisiert…';
  if (syncStatus === 'error') return 'Sync-Fehler';
  return 'Cloud-Sync aktiv';
}

export default function AppShell({ activeView, navigateTo, dueCardCount, onOpenSearch, onOpenBackup, children }) {
  const { user, isGuest, displayName, signOut, exitGuestMode } = useAuth();
  const { state, syncStatus, flushSync, toggleTheme } = useLearning();
  const { currentEpisode } = useAudio();
  const [mobileMediaOpen, setMobileMediaOpen] = useState(false);

  const initials = getInitials(displayName);
  const syncLabel = getSyncLabel(user, syncStatus);

  const handleAccountAction = async () => {
    if (user) {
      await flushSync();
      await signOut();
    } else if (isGuest) {
      exitGuestMode();
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Start & Lernplan', icon: LayoutDashboard, badge: null },
    { id: 'aka', label: 'AKA-Katalog', icon: BookOpen, badge: '12' },
    { id: 'podcasts', label: 'Podcast-Studio', icon: Headphones, badge: '12' },
    { id: 'videos', label: 'Videothek', icon: Video, badge: '8' },
    { id: 'graphics', label: 'Grafiken & Formeln', icon: Calculator, badge: '8+5' },
    { id: 'exams', label: 'Altklausuren', icon: FileCheck, badge: '13' },
    { id: 'flashcards', label: 'Karteikarten', icon: Layers, badge: String(dueCardCount) },
  ];

  const isMediaView = activeView === 'podcasts' || activeView === 'videos' || activeView === 'graphics';

  return (
    <div className={`app-shell ${currentEpisode ? 'has-audio' : ''}`}>
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Hauptnavigation">
        <div className="sidebar-brand">
          <div className="brand-mark">EC</div>
          <div>
            <div className="brand-title">EComPrep 2027</div>
            <div className="brand-sub">IHK AP2 · 28.04.2027</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                id={`nav-desktop-${item.id}`}
                type="button"
                className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                onClick={() => navigateTo(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.badge !== null && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="account-box">
            <div className="account-avatar" aria-hidden="true">
              {initials}
            </div>
            <div className="account-meta">
              <div className="account-name" title={displayName}>
                {displayName}
              </div>
              <div className={`account-status ${syncStatus === 'error' ? 'is-error' : ''}`}>{syncLabel}</div>
            </div>
            <button
              id="sidebar-account-btn"
              type="button"
              className="btn btn-icon btn-sm"
              onClick={handleAccountAction}
              title={user ? 'Abmelden' : 'Anmelden'}
              aria-label={user ? 'Abmelden' : 'Anmelden'}
            >
              {user ? <LogOut size={15} /> : <LogIn size={15} />}
            </button>
          </div>
          <div className="sidebar-meta-row">
            <span>Rechtsstand 2027</span>
            <span className="mono">AP1 25% · AP2 75%</span>
          </div>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-mobile-brand">
            <div className="brand-mark" style={{ width: 32, height: 32, fontSize: '0.8rem' }}>
              EC
            </div>
            <div>
              <div className="brand-title" style={{ fontSize: '0.95rem' }}>
                EComPrep 2027
              </div>
            </div>
          </div>

          <button id="topbar-search-btn" type="button" className="topbar-search-trigger" onClick={onOpenSearch} aria-label="Plattform durchsuchen">
            <Search size={16} />
            <span className="topbar-search-label">Themen, § 288 BGB, Globetrader, Formeln suchen…</span>
            <span className="topbar-kbd">Ctrl K</span>
          </button>

          <div className="topbar-actions">
            <button id="topbar-backup-btn" type="button" className="btn btn-icon btn-sm" onClick={onOpenBackup} title="Backup Export/Import" aria-label="Backup öffnen">
              <HardDriveDownload size={16} />
            </button>
            <button id="topbar-theme-btn" type="button" className="btn btn-icon btn-sm" onClick={toggleTheme} title="Hell/Dunkel wechseln" aria-label="Farbschema wechseln">
              {state.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="main-content">{children}</main>
      </div>

      {/* Persistent Audio Player */}
      <GlobalAudioBar onOpenStudio={(epId) => navigateTo('podcasts', { podcastId: epId })} />

      {/* Mobile Medien/Tools Quick Drawer */}
      {mobileMediaOpen && (
        <div
          className="modal-backdrop"
          style={{ alignItems: 'flex-end' }}
          onClick={() => setMobileMediaOpen(false)}
        >
          <div className="drawer-sheet" onClick={(e) => e.stopPropagation()} role="menu" aria-label="Medien & Rechner">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 4px 6px' }}>
              <strong style={{ fontSize: '0.94rem' }}>Medien, Formeln &amp; Tools</strong>
              <button
                id="mobile-drawer-close"
                type="button"
                className="btn btn-icon btn-sm"
                onClick={() => setMobileMediaOpen(false)}
                aria-label="Menü schließen"
              >
                <X size={16} />
              </button>
            </div>
            <button
              id="mobile-drawer-podcasts"
              type="button"
              className={`nav-item ${activeView === 'podcasts' ? 'active' : ''}`}
              onClick={() => {
                navigateTo('podcasts');
                setMobileMediaOpen(false);
              }}
            >
              <Headphones size={18} />
              <span>Podcast-Studio (12 Folgen · 72 Min.)</span>
            </button>
            <button
              id="mobile-drawer-videos"
              type="button"
              className={`nav-item ${activeView === 'videos' ? 'active' : ''}`}
              onClick={() => {
                navigateTo('videos');
                setMobileMediaOpen(false);
              }}
            >
              <Video size={18} />
              <span>Videothek (8 HD-Erklärvideos)</span>
            </button>
            <button
              id="mobile-drawer-graphics"
              type="button"
              className={`nav-item ${activeView === 'graphics' ? 'active' : ''}`}
              onClick={() => {
                navigateTo('graphics', { tab: 'posters' });
                setMobileMediaOpen(false);
              }}
            >
              <Calculator size={18} />
              <span>Schaubilder (8) &amp; Formel-Labor (5)</span>
            </button>
            <button
              id="mobile-drawer-backup"
              type="button"
              className="nav-item"
              onClick={() => {
                setMobileMediaOpen(false);
                onOpenBackup();
              }}
            >
              <HardDriveDownload size={18} />
              <span>Lernstand Export / Import</span>
            </button>
            <div className="account-box" style={{ marginTop: 4 }}>
              <div className="account-avatar" aria-hidden="true">
                {initials}
              </div>
              <div className="account-meta">
                <div className="account-name">{displayName}</div>
                <div className={`account-status ${syncStatus === 'error' ? 'is-error' : ''}`}>{syncLabel}</div>
              </div>
              <button
                id="mobile-drawer-account-btn"
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setMobileMediaOpen(false);
                  handleAccountAction();
                }}
              >
                {user ? <LogOut size={15} /> : <LogIn size={15} />}
                {user ? 'Abmelden' : 'Anmelden'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Nav */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button
          id="nav-mobile-dashboard"
          type="button"
          className={`mobile-nav-btn ${activeView === 'dashboard' ? 'active' : ''}`}
          onClick={() => {
            setMobileMediaOpen(false);
            navigateTo('dashboard');
          }}
        >
          <LayoutDashboard size={19} />
          <span>Start</span>
        </button>

        <button
          id="nav-mobile-aka"
          type="button"
          className={`mobile-nav-btn ${activeView === 'aka' ? 'active' : ''}`}
          onClick={() => {
            setMobileMediaOpen(false);
            navigateTo('aka');
          }}
        >
          <BookOpen size={19} />
          <span>Katalog</span>
        </button>

        <button
          id="nav-mobile-media"
          type="button"
          className={`mobile-nav-btn ${isMediaView || mobileMediaOpen ? 'active' : ''}`}
          onClick={() => setMobileMediaOpen((v) => !v)}
        >
          <Menu size={19} />
          <span>Medien</span>
        </button>

        <button
          id="nav-mobile-exams"
          type="button"
          className={`mobile-nav-btn ${activeView === 'exams' ? 'active' : ''}`}
          onClick={() => {
            setMobileMediaOpen(false);
            navigateTo('exams');
          }}
        >
          <FileCheck size={19} />
          <span>Klausuren</span>
        </button>

        <button
          id="nav-mobile-flashcards"
          type="button"
          className={`mobile-nav-btn ${activeView === 'flashcards' ? 'active' : ''}`}
          onClick={() => {
            setMobileMediaOpen(false);
            navigateTo('flashcards');
          }}
        >
          <Layers size={19} />
          <span>Karten ({dueCardCount})</span>
        </button>
      </nav>
    </div>
  );
}
