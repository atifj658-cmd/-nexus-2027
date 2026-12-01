import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className="btn btn-secondary btn-sm">
        <Download size={15} />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="btn btn-secondary btn-sm"
        >
          <Download size={15} />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="modal-panel">
              <div className="modal-header">
                <h3>Install NEXUS 2027 on iPhone / iPad</h3>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label="Close"
                  onClick={() => setShowIOSGuide(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                1. Tap the <strong>Share</strong> icon in Safari’s toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowIOSGuide(false)}
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
