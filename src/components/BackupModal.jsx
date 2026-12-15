import React, { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useLearning } from '../context/LearningContext';

export default function BackupModal({ isOpen, onClose }) {
  const { exportBackup, importBackup, resetAllProgress } = useLearning();
  const fileRef = useRef(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ok = importBackup(text);
    setStatusMsg(
      ok
        ? { type: 'ok', text: 'Lernstand erfolgreich aus Backup wiederhergestellt!' }
        : { type: 'err', text: 'Ungültige Backup-Datei. Bitte eine gültige EComPrep2027 JSON-Datei wählen.' }
    );
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Lernstand sichern & übertragen">
      <div className="modal-panel" style={{ maxWidth: 540 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 style={{ fontSize: '1.15rem' }}>Lernstand sichern &amp; zwischen Geräten übertragen</h2>
          <button id="backup-modal-close" type="button" className="btn btn-icon btn-sm" onClick={onClose} aria-label="Dialog schließen">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
            Dein gesamter Lernstand (SM-2 Karteikarten, abgehakter Wochenplan, Quiz-Ergebnisse, gehörte Podcasts und offene Aufgaben) wird automatisch lokal auf diesem Gerät gespeichert.
            Mit Export/Import überträgst du ihn jederzeit zwischen Handy und PC.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              id="backup-export-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => {
                exportBackup();
                setStatusMsg({ type: 'ok', text: 'Backup-JSON wurde heruntergeladen.' });
              }}
            >
              <Download size={16} />
              Lernstand als JSON exportieren
            </button>

            <button
              id="backup-import-trigger"
              type="button"
              className="btn"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={16} />
              JSON-Backup importieren
            </button>
            <input
              id="backup-import-file"
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImport}
            />
          </div>

          {statusMsg && (
            <div className={`callout ${statusMsg.type === 'ok' ? 'teal' : 'danger'}`} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {statusMsg.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
              <span>{statusMsg.text}</span>
            </div>
          )}

          <div className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <strong style={{ fontSize: '0.88rem' }}>Fortschritt zurücksetzen</strong>
            {!confirmReset ? (
              <button
                id="backup-reset-ask"
                type="button"
                className="btn btn-danger btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => setConfirmReset(true)}
              >
                <RotateCcw size={15} />
                Alle Lerndaten löschen
              </button>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--accent-danger-ink)' }}>Wirklich komplett zurücksetzen?</span>
                <button
                  id="backup-reset-confirm"
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    resetAllProgress();
                    setConfirmReset(false);
                    setStatusMsg({ type: 'ok', text: 'Alle Lerndaten wurden zurückgesetzt.' });
                  }}
                >
                  Ja, endgültig löschen
                </button>
                <button id="backup-reset-cancel" type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
                  Abbrechen
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
