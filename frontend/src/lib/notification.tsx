import React, { useEffect, useState } from 'react';

type Notif = { type: 'success' | 'error'; title?: string; message: string } | null;

// Global emitter using window events so any component can call showNotification()
export function showNotification(type: 'success' | 'error', message?: string, title?: string) {
  try {
    const ev = new CustomEvent('app-notification', { detail: { type, message: message ?? '', title } });
    window.dispatchEvent(ev);
  } catch (e) {
    // fallback: console
    // eslint-disable-next-line no-console
    console.log('notify', type, title, message);
  }
}

export function NotificationBanner() {
  const [notif, setNotif] = useState<Notif>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail: any = (e as CustomEvent).detail;
      setNotif({ type: detail.type, title: detail.title, message: detail.message });
      window.setTimeout(() => setNotif(null), 4000);
    };
    window.addEventListener('app-notification', handler as EventListener);
    return () => window.removeEventListener('app-notification', handler as EventListener);
  }, []);

  if (!notif) return null;

  // Minimal banner markup: reuse classes similar to Catalogos alert
  return (
    <div className="fixed top-4 right-4 z-50">
      <div className={`rounded-md p-3 shadow-lg ${notif.type === 'error' ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'}`}>
        <div className="font-medium">{notif.title ?? (notif.type === 'error' ? 'Error' : 'Proceso Completado')}</div>
        <div className="text-sm">{notif.message}</div>
      </div>
    </div>
  );
}

export default NotificationBanner;
