import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

const POLL_MS = 10000;

// Live notices for kitchen staff: partner accepted, declined, picked up, delivered.
export default function StaffNotices() {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState([]);
  const seen = useRef(new Set());
  const ready = useRef(false);

  useEffect(() => {
    let active = true;
    let timer;
    async function poll() {
      try {
        const data = await api('notifications/');
        if (!active) return;
        const fresh = data.items.filter((n) => !n.isRead && !seen.current.has(n.id));
        data.items.forEach((n) => seen.current.add(n.id));
        if (ready.current && fresh.length) setToasts((c) => [...fresh, ...c].slice(0, 3));
        ready.current = true;
        setItems(data.items);
        setUnread(data.unreadCount);
      } catch {
        // Keep the last known state; the next poll retries.
      }
      if (active) timer = setTimeout(poll, POLL_MS);
    }
    poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="staff-notices" aria-live="polite">
      {toasts.map((n) => (
        <div key={n.id} className="staff-toast">
          <strong>{n.title}</strong>
          <span>{n.message}</span>
          <button type="button" onClick={() => setToasts((c) => c.filter((t) => t.id !== n.id))}>Dismiss</button>
        </div>
      ))}
      <details className="staff-notices-panel">
        <summary>Live updates {unread > 0 && <b>{unread}</b>}</summary>
        <div className="staff-notices-list">
          {items.length === 0 && <p>No updates yet.</p>}
          {items.map((n) => (
            <div key={n.id} className={n.isRead ? '' : 'unread'}>
              <strong>{n.title}</strong>
              <span>{n.message}</span>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
