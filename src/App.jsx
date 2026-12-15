import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LearningProvider, useLearning } from './context/LearningContext';
import { AudioProvider } from './context/AudioContext';
import AppShell from './components/AppShell';
import AuthScreen from './components/AuthScreen';
import SearchModal from './components/SearchModal';
import BackupModal from './components/BackupModal';
import DashboardView from './views/DashboardView';
import AkaCatalogView from './views/AkaCatalogView';
import PodcastsView from './views/PodcastsView';
import VideosView from './views/VideosView';
import GraphicsFormulasView from './views/GraphicsFormulasView';
import ExamTrainerView from './views/ExamTrainerView';
import FlashcardsView from './views/FlashcardsView';
import flashcardsData from './data/flashcards.json';
import { isDue } from './utils/sm2';

function AppRoot() {
  const { state } = useLearning();
  const [activeView, setActiveView] = useState('dashboard');
  const [viewPayload, setViewPayload] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  const dueCardCount = useMemo(
    () => flashcardsData.filter((c) => isDue(state.flashcardSrs[c.id])).length,
    [state.flashcardSrs]
  );

  const navigateTo = useCallback((view, payload = null) => {
    setActiveView(view);
    setViewPayload(payload ? { ...payload, _ts: Date.now() } : null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <AppShell
        activeView={activeView}
        navigateTo={navigateTo}
        dueCardCount={dueCardCount}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
      >
        {activeView === 'dashboard' && <DashboardView navigateTo={navigateTo} initialTab={viewPayload?.tab} />}
        {activeView === 'aka' && <AkaCatalogView navigateTo={navigateTo} initialPayload={viewPayload} />}
        {activeView === 'podcasts' && <PodcastsView initialPayload={viewPayload} />}
        {activeView === 'videos' && <VideosView initialPayload={viewPayload} />}
        {activeView === 'graphics' && <GraphicsFormulasView initialPayload={viewPayload} />}
        {activeView === 'exams' && <ExamTrainerView initialPayload={viewPayload} />}
        {activeView === 'flashcards' && <FlashcardsView initialPayload={viewPayload} />}
      </AppShell>

      <SearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} navigateTo={navigateTo} />
      <BackupModal isOpen={backupOpen} onClose={() => setBackupOpen(false)} />
    </>
  );
}

function AppGate() {
  const { user, isGuest, loading } = useAuth();

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center', padding: '32px 24px' }}>
          <div style={{ color: 'var(--ink-secondary)', fontSize: '0.94rem' }}>Lade Lernplattform…</div>
        </div>
      </div>
    );
  }

  if (!user && !isGuest) {
    return <AuthScreen />;
  }

  return <AppRoot />;
}

export default function App() {
  return (
    <AuthProvider>
      <LearningProvider>
        <AudioProvider>
          <AppGate />
        </AudioProvider>
      </LearningProvider>
    </AuthProvider>
  );
}
