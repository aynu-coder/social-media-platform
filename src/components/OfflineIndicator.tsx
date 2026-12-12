import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      className="bg-[#1E1916] text-[#FAF6F2] text-xs font-medium py-2 px-4 text-center flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#C84B31]" />
      <span>You are currently offline. Cached content remains readable until connection returns.</span>
    </div>
  );
};
