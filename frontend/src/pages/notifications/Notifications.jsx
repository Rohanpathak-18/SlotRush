import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import notificationService from '../../services/notification.service';

const socketUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(
  /\/api\/?$/,
  ''
);

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const result = await notificationService.list();
      setItems(result.items);
      setUnreadCount(result.unreadCount);
      setStatus('ready');
    } catch (error) {
      setStatus('error');
      toast.error(error.response?.data?.message || 'Could not load notifications.');
    }
  }, []);

  useEffect(() => {
    void load();
    const socket = io(socketUrl, { withCredentials: true, path: '/api/socket.io' });
    socket.on('notification:new', (notification) => {
      setItems((current) => [
        notification,
        ...current.filter((item) => item._id !== notification._id),
      ]);
      setUnreadCount((count) => count + 1);
    });
    return () => socket.disconnect();
  }, [load]);

  async function markOne(notification) {
    if (notification.readAt) return;
    const updated = await notificationService.markRead(notification._id);
    setItems((current) => current.map((item) => (item._id === updated._id ? updated : item)));
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  async function markAll() {
    await notificationService.markAllRead();
    setItems((current) => current.map((item) => ({ ...item, readAt: new Date().toISOString() })));
    setUnreadCount(0);
  }

  return (
    <section className="content-shell booking-list-page">
      <div className="section-heading-row">
        <div>
          <p className="eyebrow">YOUR ACCOUNT</p>
          <h1>Notifications</h1>
          <p>{unreadCount ? `${unreadCount} unread` : 'You are all caught up.'}</p>
        </div>
        {unreadCount > 0 && (
          <button className="button button-quiet" type="button" onClick={markAll}>
            <CheckCheck size={16} /> Mark all read
          </button>
        )}
      </div>
      {status === 'loading' && <p role="status">Loading notifications…</p>}
      {status === 'error' && (
        <button className="button button-quiet" onClick={load}>
          Try again
        </button>
      )}
      {status === 'ready' && items.length === 0 && (
        <div className="empty-state">
          <Bell size={22} />
          <h2>No notifications yet</h2>
          <p>Booking and waitlist updates will appear here.</p>
        </div>
      )}
      <div className="booking-list">
        {items.map((notification) => (
          <button
            className={`booking-card notification-card${notification.readAt ? '' : ' notification-unread'}`}
            key={notification._id}
            type="button"
            onClick={() => void markOne(notification)}
          >
            <span className="booking-card-copy">
              <strong>{notification.title}</strong>
              <span>{notification.message}</span>
              <small>{new Date(notification.createdAt).toLocaleString()}</small>
            </span>
            {!notification.readAt && <span className="notification-dot" aria-label="Unread" />}
          </button>
        ))}
      </div>
    </section>
  );
}
