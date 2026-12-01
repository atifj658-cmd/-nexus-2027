import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="offline-toast" role="status">
      Offline Mode — Cached shell active; changes need connection to sync.
    </div>
  );
};
