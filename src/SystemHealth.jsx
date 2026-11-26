
import React, { useEffect, useState } from 'react';
import {
  Activity,
  Server,
  Database,
  Users,
  HardDrive,
  RefreshCw,
  Clock
} from 'lucide-react';

import './SystemHealth.css';

const API = 'http://localhost:5000';

export default function SystemHealth() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHealth = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch(
        `${API}/api/admin/system-health`,
        { credentials: 'include' }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error('Unable to retrieve system health.');
      }

      setHealth(data.system);
    } catch (err) {
      setError(err.message || 'Connection failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();

    const interval = setInterval(fetchHealth, 30000);

    return () => clearInterval(interval);
  }, []);

  const formatUptime = (seconds = 0) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    return `${days}d ${hours}h ${minutes}m`;
  };

  const cards = health ? [
    {
      title: 'Backend Status',
      value: health.backend,
      icon: Server
    },
    {
      title: 'Database Status',
      value: health.database,
      icon: Database
    },
    {
      title: 'Active Administrators',
      value: health.activeAdmins,
      icon: Users
    },
    {
      title: 'Server Uptime',
      value: formatUptime(health.uptime),
      icon: Clock
    },
    {
      title: 'Memory Usage',
      value: `${health.memoryUsage} MB`,
      icon: HardDrive
    }
  ] : [];

  return (
    <div className="system-health">

      <div className="page-header">
        <div>
          <h2>System Health</h2>
          <p>Monitor your ALXTECH Security Hub system.</p>
        </div>

        <button
          className="refresh-button"
          onClick={fetchHealth}
          disabled={loading}
        >
          <RefreshCw size={16} />
          {loading ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="health-error">
          {error}
        </div>
      )}

      {loading && !health ? (
        <div className="health-loading">
          Checking system health...
        </div>
      ) : health && (
        <>
          <div className="health-grid">
            {cards.map((card) => {
              const Icon = card.icon;

              return (
                <div className="health-card" key={card.title}>
                  <div className="health-icon">
                    <Icon size={23} />
                  </div>

                  <div>
                    <p>{card.title}</p>
                    <h3>{card.value}</h3>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="health-status">
            <Activity size={25} />

            <div>
              <h3>System Operational</h3>
              <p>
                Last checked: {
                  new Date(health.lastChecked).toLocaleString()
                }
              </p>
            </div>
          </div>
        </>
      )}

    </div>
  );
}
