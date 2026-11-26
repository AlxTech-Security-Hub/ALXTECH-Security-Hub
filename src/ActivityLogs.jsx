
import { useEffect, useState } from 'react';
import {
  Activity, RefreshCw, Search,
  AlertCircle, Clock, ShieldCheck
} from 'lucide-react';

const API_URL = 'http://localhost:5000/api';

export default function ActivityLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  async function loadLogs() {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${API_URL}/admin/audit-logs?limit=200`,
        { credentials: 'include' }
      );

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        throw new Error('Your session has expired. Please log in again.');
      }

      if (!response.ok) {
        throw new Error(result.message || 'Unable to load activity logs.');
      }

      setLogs(Array.isArray(result.logs) ? result.logs : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  const filteredLogs = logs.filter(log => {
    const text = [
      log.admin_username,
      log.action,
      log.description,
      log.ip_address
    ].join(' ').toLowerCase();

    return text.includes(search.toLowerCase());
  });

  function formatDate(date) {
    if (!date) return 'Unknown';

    return new Date(date).toLocaleString();
  }

  return (
    <div className="activity-logs-page">
      <div className="dashboard-panel">
        <div className="panel-heading">
          <div>
            <h2><Activity size={21} /> Activity Logs</h2>
            <p>Monitor administrator activities across ALXTECH Security Hub.</p>
          </div>

          <button
            className="secondary-action"
            onClick={loadLogs}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        <div className="activity-search">
          <Search size={18} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search username, action, description or IP..."
          />
        </div>

        {error && (
          <div className="error-message">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {loading ? (
          <p>Loading activity logs...</p>
        ) : filteredLogs.length === 0 ? (
          <p className="activity-empty">No activity logs found.</p>
        ) : (
          <div className="requests-table-wrapper">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>Administrator</th>
                  <th>Action</th>
                  <th>Description</th>
                  <th>IP Address</th>
                  <th>Date & Time</th>
                </tr>
              </thead>

              <tbody>
                {filteredLogs.map(log => (
                  <tr key={log.id}>
                    <td>
                      <strong>{log.admin_username}</strong>
                    </td>
                    <td>
                      <span className="request-status completed">
                        <ShieldCheck size={14} />
                        {log.action}
                      </span>
                    </td>
                    <td>{log.description || 'No description'}</td>
                    <td>{log.ip_address || 'Not recorded'}</td>
                    <td>
                      <span className="activity-date">
                        <Clock size={14} />
                        {formatDate(log.created_at)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="activity-count">
          Showing {filteredLogs.length} of {logs.length} records
        </p>
      </div>
    </div>
  );
}
