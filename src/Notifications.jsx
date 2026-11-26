
import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  X,
  RefreshCw
} from 'lucide-react';
import './Notifications.css';

const API_URL = 'http://localhost:5000/api';

export default function Notifications({ onOpenContact }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const unreadCount = notifications.filter(
    item => !item.read_at
  ).length;

  const fetchNotifications = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/notifications`,
        { credentials: 'include' }
      );

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        setError('Your session has expired. Please log in again.');
        return;
      }

      if (!response.ok) {
        throw new Error(
          result.message || 'Unable to load notifications.'
        );
      }

      setNotifications(
        Array.isArray(result.notifications)
          ? result.notifications
          : []
      );

      setError('');
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();

    const interval = setInterval(() => {
      fetchNotifications();
    }, 15000);

    return () => clearInterval(interval);
  }, [fetchNotifications]);

  async function markAsRead(id) {
    try {
      const response = await fetch(
        `${API_URL}/admin/notifications/${id}/read`,
        {
          method: 'PATCH',
          credentials: 'include'
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || 'Unable to mark as read.');
      }

      setNotifications(previous =>
        previous.map(item =>
          item.id === id
            ? { ...item, read_at: result.notification.read_at }
            : item
        )
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function markAllAsRead() {
    try {
      const response = await fetch(
        `${API_URL}/admin/notifications/read-all`,
        {
          method: 'PATCH',
          credentials: 'include'
        }
      );

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(result.message || 'Unable to update notifications.');
      }

      const now = new Date().toISOString();

      setNotifications(previous =>
        previous.map(item => ({
          ...item,
          read_at: item.read_at || now
        }))
      );

      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function openNotification(item) {
    if (!item.read_at) {
      await markAsRead(item.id);
    }

    setIsOpen(false);

    if (item.contact_id && item.name) {
      onOpenContact?.({
        id: item.contact_id,
        name: item.name,
        email: item.email,
        phone: item.phone,
        service: item.service,
        message: item.customer_message,
        status: item.status || 'new',
        created_at: item.contact_created_at || item.created_at
      });
    }
  }

  return (
    <div className="notification-wrapper">
      <button
        className="notification-button"
        onClick={() => setIsOpen(previous => !previous)}
        aria-label="Open notifications"
        aria-expanded={isOpen}
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="notification-count">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="notification-dropdown">
          <div className="notification-heading">
            <div>
              <h3>Notifications</h3>
              <p>{unreadCount} unread notifications</p>
            </div>

            <div className="notification-heading-actions">
              <button
                className="notification-close"
                onClick={() => fetchNotifications(true)}
                disabled={refreshing}
                title="Refresh notifications"
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? 'spin' : ''}
                />
              </button>

              <button
                className="notification-close"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <button
            className="mark-all-button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            <CheckCheck size={15} />
            Mark all as read
          </button>

          {error && (
            <p className="notification-error">{error}</p>
          )}

          <div className="notification-list">
            {loading ? (
              <div className="notification-empty">
                <p>Loading notifications...</p>
              </div>
            ) : notifications.length === 0 ? (
              <div className="notification-empty">
                <Bell size={28} />
                <p>No notifications yet.</p>
              </div>
            ) : (
              notifications.map(item => (
                <button
                  key={item.id}
                  className={`notification-item ${
                    item.read_at ? 'read' : 'unread'
                  }`}
                  onClick={() => openNotification(item)}
                >
                  <span className="notification-dot" />

                  <span className="notification-item-content">
                    <strong>{item.title}</strong>
                    <span>{item.name || 'Customer request'}</span>
                    <small>{item.service || item.message}</small>
                    <small>
                      {new Date(item.created_at).toLocaleString()}
                    </small>
                  </span>

                  {item.read_at && (
                    <Check size={16} className="read-check" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
