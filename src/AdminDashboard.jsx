
import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard, Users, ShieldCheck, Camera, MapPin,
  FileBarChart, Settings, Bell, Search, Menu, X,
  RefreshCw, Download, Eye, Clock3, CheckCircle2,
  AlertCircle, Activity, CalendarDays, Mail, Phone,
  MessageSquare, Filter, ChevronDown, ClipboardList,
  LockKeyhole, Server, Wifi, Building2
} from 'lucide-react';

import Notifications from './Notifications';
import ActivityLogs from './ActivityLogs';
import SystemHealth from './SystemHealth';
import AdminProfile from './AdminProfile';
import AdminManagement from './AdminManagement';
import AdminLogin from './AdminLogin';
import Loader from './Loader';
import './AdminDashboard.css';

const API_URL = 'https://alxtech-security-hub-r5fs.onrender.com/api';

const menuItems = [
  { name: 'Activity Logs', icon: Activity },
  { name: 'System Health', icon: Activity },
  { name: 'My Profile', icon: LockKeyhole },
  { name: 'Admin Management', icon: Users },
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Customer Requests', icon: Users },
  { name: 'Cybersecurity', icon: ShieldCheck },
  { name: 'Physical Security', icon: Camera },
  { name: 'Tracking Solutions', icon: MapPin },
  { name: 'Reports', icon: FileBarChart },
  { name: 'Settings', icon: Settings },
];

const statusOptions = ['new', 'pending', 'completed', 'cancelled'];

function formatDate(date) {
  if (!date) return '—';
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '—';

  return parsedDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatDateTime(date) {
  if (!date) return '—';
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return '—';

  return parsedDate.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function StatusBadge({ status }) {
  const safeStatus = statusOptions.includes(status) ? status : 'new';

  return (
    <span className={`request-status ${safeStatus}`}>
      {safeStatus}
    </span>
  );
}

function EmptyState({ message }) {
  return (
    <div className="empty-state">
      <ClipboardList size={34} />
      <p>{message}</p>
    </div>
  );
}

/* ADMIN DASHBOARD CONTENT */

function AdminDashboardContent({ admin, onLogout }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [selectedContact, setSelectedContact] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activePage, setActivePage] = useState('Overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const totalRequests = contacts.length;
  const newRequests = contacts.filter(contact => contact.status === 'new').length;
  const pendingRequests = contacts.filter(contact => contact.status === 'pending').length;
  const completedRequests = contacts.filter(contact => contact.status === 'completed').length;
  const cancelledRequests = contacts.filter(contact => contact.status === 'cancelled').length;

  const serviceSummary = useMemo(() => {
    const counts = new Map();

    contacts.forEach(contact => {
      const service = contact.service || 'Unspecified';
      counts.set(service, (counts.get(service) || 0) + 1);
    });

    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [contacts]);

  async function fetchContacts(showRefresh = false) {
    if (showRefresh) setRefreshing(true);

    try {
      const response = await fetch(`${API_URL}/contacts`, {
        credentials: 'include'
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        onLogout();
        throw new Error('Your session has expired. Please sign in again.');
      }

      if (!response.ok) {
        throw new Error(result.message || 'Could not load requests.');
      }

      setContacts(Array.isArray(result.contacts) ? result.contacts : []);
      setError('');
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    fetchContacts();

    const refreshInterval = setInterval(() => {
      fetchContacts();
    }, 10000);

    return () => clearInterval(refreshInterval);
  }, []);

  async function updateContactStatus(id, newStatus) {
    setUpdatingId(id);

    try {
      const response = await fetch(`${API_URL}/contacts/${id}/status`, {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status: newStatus })
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      if (!response.ok) {
        throw new Error(result.message || 'Status update failed.');
      }

      const updatedStatus = result.contact?.status || newStatus;

      setContacts(previous =>
        previous.map(contact =>
          contact.id === id
            ? { ...contact, status: updatedStatus }
            : contact
        )
      );

      setSelectedContact(previous =>
        previous && previous.id === id
          ? { ...previous, status: updatedStatus }
          : previous
      );
    } catch (err) {
      window.alert(`Status update failed: ${err.message}`);

      if (err.message?.includes('session has expired')) {
        onLogout();
      } else {
        fetchContacts();
      }
    } finally {
      setUpdatingId(null);
    }
  }

  const filteredContacts = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    return [...contacts]
      .filter(contact => {
        const matchesSearch =
          !query ||
          [
            contact.name,
            contact.email,
            contact.phone,
            contact.service,
            contact.message,
            String(contact.id)
          ]
            .filter(Boolean)
            .some(value => String(value).toLowerCase().includes(query));

        const matchesStatus =
          statusFilter === 'all' || contact.status === statusFilter;

        return matchesSearch && matchesStatus;
      })
      .sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
  }, [contacts, searchTerm, statusFilter]);

  function exportContacts() {
    if (filteredContacts.length === 0) {
      window.alert('There are no requests to export.');
      return;
    }

    const columns = [
      'ID', 'Customer', 'Email', 'Phone',
      'Service', 'Message', 'Status', 'Date'
    ];

    const rows = filteredContacts.map(contact => [
      contact.id,
      contact.name,
      contact.email,
      contact.phone,
      contact.service,
      contact.message,
      contact.status,
      formatDateTime(contact.created_at)
    ]);

    const escapeCSV = value =>
      `"${String(value ?? '').replace(/"/g, '""')}"`;

    const csvContent = [
      columns.map(escapeCSV).join(','),
      ...rows.map(row => row.map(escapeCSV).join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;'
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = `ALXTECH-customer-requests-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function openPage(page) {
    setActivePage(page);
    setSearchTerm('');
    setStatusFilter('all');

    if (window.innerWidth <= 850) {
      setSidebarOpen(false);
    }
  }

  function renderOverview() {
    const latestContacts = [...contacts]
      .sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      )
      .slice(0, 5);

    return (
      <>
        <div className="overview-grid">
          <div className="overview-card">
            <div className="overview-card-top">
              <div className="overview-card-icon">
                <Users size={23} />
              </div>
              <span className="card-label">All requests</span>
            </div>
            <h2>{totalRequests}</h2>
            <p>Total customer requests</p>
          </div>

          <div className="overview-card">
            <div className="overview-card-top">
              <div className="overview-card-icon orange">
                <Bell size={23} />
              </div>
              <span className="card-label">Needs attention</span>
            </div>
            <h2>{newRequests}</h2>
            <p>New requests awaiting review</p>
          </div>

          <div className="overview-card">
            <div className="overview-card-top">
              <div className="overview-card-icon brown">
                <Clock3 size={23} />
              </div>
              <span className="card-label">In progress</span>
            </div>
            <h2>{pendingRequests}</h2>
            <p>Requests currently pending</p>
          </div>

          <div className="overview-card">
            <div className="overview-card-top">
              <div className="overview-card-icon green">
                <CheckCircle2 size={23} />
              </div>
              <span className="card-label">Completed</span>
            </div>
            <h2>{completedRequests}</h2>
            <p>Completed customer requests</p>
          </div>
        </div>

        <div className="overview-lower-grid">
          <div className="dashboard-panel recent-requests">
            <div className="panel-heading">
              <div>
                <h2>Recent Customer Requests</h2>
                <p>Latest requests received by ALXTECH</p>
              </div>

              <button
                className="text-action"
                onClick={() => openPage('Customer Requests')}
              >
                View All
              </button>
            </div>

            {loading ? (
              <EmptyState message="Loading customer requests..." />
            ) : error ? (
              <div className="error-message">
                <AlertCircle size={18} />
                {error}
              </div>
            ) : latestContacts.length === 0 ? (
              <EmptyState message="No customer requests have been received yet." />
            ) : (
              <div className="requests-table-wrapper">
                <table className="requests-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Service</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>View</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestContacts.map(contact => (
                      <tr key={contact.id}>
                        <td>
                          <strong>{contact.name}</strong>
                          <small className="table-subtext">
                            {contact.email}
                          </small>
                        </td>
                        <td>{contact.service}</td>
                        <td>
                          <StatusBadge status={contact.status} />
                        </td>
                        <td>{formatDate(contact.created_at)}</td>
                        <td>
                          <button
                            className="icon-action"
                            title="View request"
                            onClick={() => setSelectedContact(contact)}
                          >
                            <Eye size={17} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="dashboard-panel service-summary">
            <div className="panel-heading">
              <div>
                <h2>Service Overview</h2>
                <p>Requests by service category</p>
              </div>
              <Activity size={20} />
            </div>

            {serviceSummary.length === 0 ? (
              <EmptyState message="Service data will appear here." />
            ) : (
              <div className="service-summary-list">
                {serviceSummary.slice(0, 6).map(([service, count]) => (
                  <div className="service-summary-item" key={service}>
                    <div className="service-summary-info">
                      <span>{service}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="service-progress">
                      <span
                        style={{
                          width: `${Math.max(
                            5,
                            (count / totalRequests) * 100
                          )}%`
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="summary-footer">
              <span>Cancelled requests</span>
              <strong>{cancelledRequests}</strong>
            </div>
          </div>
        </div>
      </>
    );
  }

  function renderCustomerRequests() {
    return (
      <div className="dashboard-panel requests-page-panel">
        <div className="panel-heading requests-page-heading">
          <div>
            <h2>All Customer Requests</h2>
            <p>Review customer enquiries and manage their progress.</p>
          </div>

          <button className="primary-action" onClick={exportContacts}>
            <Download size={17} />
            Export CSV
          </button>
        </div>

        <div className="request-toolbar">
          <div className="request-filter-search">
            <Search size={17} />
            <input
              type="search"
              placeholder="Search name, email, service or ID..."
              value={searchTerm}
              onChange={event => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="request-filter-select">
            <Filter size={17} />
            <select
              value={statusFilter}
              onChange={event => setStatusFilter(event.target.value)}
            >
              <option value="all">All statuses</option>
              {statusOptions.map(status => (
                <option value={status} key={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </div>
        </div>

        <div className="request-results-info">
          Showing {filteredContacts.length} of {contacts.length} requests
        </div>

        {loading ? (
          <EmptyState message="Loading customer requests..." />
        ) : error ? (
          <div className="error-message">
            <AlertCircle size={18} />
            {error}
          </div>
        ) : filteredContacts.length === 0 ? (
          <EmptyState message="No requests match your search or filter." />
        ) : (
          <div className="requests-table-wrapper">
            <table className="requests-table full-requests-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Service</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {filteredContacts.map(contact => (
                  <tr key={contact.id}>
                    <td>#{contact.id}</td>
                    <td>
                      <strong>{contact.name}</strong>
                      <small className="table-subtext">
                        {contact.email}
                      </small>
                    </td>
                    <td>{contact.phone || '—'}</td>
                    <td>{contact.service}</td>
                    <td>
                      <select
                        value={contact.status || 'new'}
                        disabled={updatingId === contact.id}
                        onChange={event =>
                          updateContactStatus(
                            contact.id,
                            event.target.value
                          )
                        }
                        className="status-select"
                      >
                        {statusOptions.map(status => (
                          <option value={status} key={status}>
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{formatDate(contact.created_at)}</td>
                    <td>
                      <button
                        className="icon-action"
                        title="View full details"
                        onClick={() => setSelectedContact(contact)}
                      >
                        <Eye size={17} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  function renderServicePage(page) {
    const serviceCards = {
      Cybersecurity: [
        {
          icon: ShieldCheck,
          title: 'Security Assessments',
          description: 'Manage authorized security assessment enquiries.'
        },
        {
          icon: LockKeyhole,
          title: 'Website & Application Security',
          description: 'Organize website and application protection requests.'
        },
        {
          icon: Server,
          title: 'Server & Data Protection',
          description: 'Review requests related to server and data security.'
        }
      ],
      'Physical Security': [
        {
          icon: Camera,
          title: 'CCTV Systems',
          description: 'Manage CCTV installation and maintenance enquiries.'
        },
        {
          icon: Building2,
          title: 'Business & Home Security',
          description: 'Review physical security service requests.'
        },
        {
          icon: Bell,
          title: 'Alarm Systems',
          description: 'Organize alarm and security monitoring enquiries.'
        }
      ],
      'Tracking Solutions': [
        {
          icon: MapPin,
          title: 'GPS Tracking',
          description: 'Manage GPS tracking service enquiries.'
        },
        {
          icon: Wifi,
          title: 'Device Connectivity',
          description: 'Prepare device connection and tracking integrations.'
        },
        {
          icon: Activity,
          title: 'Tracking Operations',
          description: 'A future area for connected tracking operations.'
        }
      ]
    };

    const cards = serviceCards[page] || [];

    return (
      <>
        <div className="module-notice">
          <AlertCircle size={20} />
          <div>
            <strong>Module setup in progress</strong>
            <p>
              This section is a management interface. Live monitoring,
              scanning, cameras and GPS devices have not yet been connected.
            </p>
          </div>
        </div>

        <div className="module-grid">
          {cards.map(card => {
            const Icon = card.icon;

            return (
              <div className="module-card" key={card.title}>
                <div className="module-card-icon">
                  <Icon size={24} />
                </div>
                <h3>{card.title}</h3>
                <p>{card.description}</p>
                <span className="module-status">Setup pending</span>
              </div>
            );
          })}
        </div>

        <div className="dashboard-panel module-requests-panel">
          <h2>Related Customer Requests</h2>
          <p>Customer enquiries that may relate to this department.</p>

          {contacts.length === 0 ? (
            <EmptyState message="No customer enquiries are available." />
          ) : (
            <div className="requests-table-wrapper">
              <table className="requests-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {contacts
                    .filter(contact =>
                      page === 'Cybersecurity'
                        ? /cyber|website|app|server|data|security assessment/i.test(contact.service || '')
                        : page === 'Physical Security'
                          ? /physical|cctv|camera|alarm|home|business security/i.test(contact.service || '')
                          : /tracking|gps|vehicle|location/i.test(contact.service || '')
                    )
                    .slice(0, 10)
                    .map(contact => (
                      <tr key={contact.id}>
                        <td>{contact.name}</td>
                        <td>{contact.service}</td>
                        <td>
                          <StatusBadge status={contact.status} />
                        </td>
                        <td>{formatDate(contact.created_at)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  function renderReports() {
    return (
      <>
        <div className="overview-grid reports-stats">
          <div className="overview-card">
            <div className="overview-card-icon">
              <ClipboardList size={23} />
            </div>
            <p>Total requests</p>
            <h2>{totalRequests}</h2>
          </div>

          <div className="overview-card">
            <div className="overview-card-icon orange">
              <Bell size={23} />
            </div>
            <p>New requests</p>
            <h2>{newRequests}</h2>
          </div>

          <div className="overview-card">
            <div className="overview-card-icon brown">
              <Clock3 size={23} />
            </div>
            <p>Pending requests</p>
            <h2>{pendingRequests}</h2>
          </div>

          <div className="overview-card">
            <div className="overview-card-icon green">
              <CheckCircle2 size={23} />
            </div>
            <p>Completed requests</p>
            <h2>{completedRequests}</h2>
          </div>
        </div>

        <div className="dashboard-panel report-panel">
          <div className="panel-heading">
            <div>
              <h2>Customer Request Report</h2>
              <p>Export the current customer request records.</p>
            </div>
            <FileBarChart size={24} />
          </div>

          <div className="report-summary">
            <div>
              <span>Cancelled requests</span>
              <strong>{cancelledRequests}</strong>
            </div>
            <div>
              <span>Service categories</span>
              <strong>{serviceSummary.length}</strong>
            </div>
            <div>
              <span>Last updated</span>
              <strong>
                {lastUpdated ? lastUpdated.toLocaleTimeString() : '—'}
              </strong>
            </div>
          </div>

          <button className="primary-action" onClick={exportContacts}>
            <Download size={18} />
            Download Customer Report (CSV)
          </button>
        </div>
      </>
    );
  }

  function renderSettings() {
    return (
      <div className="settings-grid">
        <div className="dashboard-panel settings-panel">
          <div className="settings-icon">
            <Building2 size={24} />
          </div>
          <h2>Company Information</h2>
          <p>ALXTECH Security Services</p>
          <p>Product: ALXTECH Security Hub</p>
          <p>Platform: Administrative Dashboard</p>
        </div>

        <div className="dashboard-panel settings-panel">
          <div className="settings-icon">
            <Server size={24} />
          </div>
          <h2>Backend Connection</h2>
          <p>API address: localhost:5000</p>
          <p>Database: PostgreSQL</p>
          <p>Automatic refresh: Every 10 seconds</p>

          <button
            className="secondary-action"
            onClick={() => fetchContacts(true)}
            disabled={refreshing}
          >
            <RefreshCw
              size={16}
              className={refreshing ? 'spin' : ''}
            />
            Test / Refresh Connection
          </button>
        </div>

        <div className="dashboard-panel settings-panel">
          <div className="settings-icon">
            <LockKeyhole size={24} />
          </div>
          <h2>Administrator Security</h2>
          <p>Administrator authentication is active.</p>
          <p>Signed in as: {admin?.username}</p>
          <p>Role: {admin?.role}</p>
          <span className="module-status">
            Protected administrator access
          </span>
        </div>
      </div>
    );
  }

  function renderPageContent() {
    switch (activePage) {
      case 'Activity Logs':
        return <ActivityLogs />;

      case 'System Health':
        return <SystemHealth />;

      case 'My Profile':
        return <AdminProfile admin={admin} onLogout={onLogout} />;

      case 'Admin Management':
        return (
          <AdminManagement
            currentAdmin={admin}
            onLogout={onLogout}
          />
        );

      case 'Overview':
        return renderOverview();

      case 'Customer Requests':
        return renderCustomerRequests();

      case 'Cybersecurity':
      case 'Physical Security':
      case 'Tracking Solutions':
        return renderServicePage(activePage);

      case 'Reports':
        return renderReports();

      case 'Settings':
        return renderSettings();

      default:
        return renderOverview();
    }
  }

  return (
    <>
      {(loading || refreshing || updatingId !== null) && (
        <Loader
          message={
            updatingId !== null
              ? 'Updating customer request...'
              : refreshing
                ? 'Refreshing dashboard data...'
                : 'Loading customer requests...'
          }
        />
      )}

      <div className="admin-dashboard">
        {sidebarOpen && (
          <button
            className="mobile-sidebar-overlay"
            aria-label="Close navigation"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside className={`admin-sidebar ${sidebarOpen ? '' : 'closed'}`}>
          <div className="admin-brand">
            <h2>ALX<span>TECH</span></h2>
            <p>SECURITY HUB</p>
          </div>

          <div className="admin-menu">
            <p className="menu-label">MAIN MENU</p>

            {menuItems.map(item => {
              const Icon = item.icon;

              return (
                <button
                  key={item.name}
                  className={
                    activePage === item.name
                      ? 'menu-item active'
                      : 'menu-item'
                  }
                  onClick={() => openPage(item.name)}
                  title={item.name}
                >
                  <Icon size={19} />
                  <span>{item.name}</span>
                </button>
              );
            })}
          </div>

          <div className="admin-sidebar-footer">
            <ShieldCheck size={20} />
            <span>Security Management</span>
          </div>
        </aside>

        <main className="admin-main">
          <header className="admin-header">
            <button
              className="menu-toggle"
              aria-label="Toggle navigation"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <div className="admin-search">
              <Search size={18} />
              <input
                type="search"
                placeholder="Search customer requests..."
                value={searchTerm}
                onChange={event => {
                  setSearchTerm(event.target.value);
                  setActivePage('Customer Requests');
                }}
              />
            </div>

            <div className="admin-profile">
              <Notifications
                onOpenContact={contact => setSelectedContact(contact)}
              />

              <div className="profile-avatar">
                {(admin?.username || 'A').charAt(0).toUpperCase()}
              </div>

              <div className="profile-text">
                <strong>{admin?.username || 'Administrator'}</strong>
                <small>{admin?.role || 'Administrator'}</small>
              </div>

              <button
                className="secondary-action"
                onClick={onLogout}
                title="Sign out"
              >
                <LockKeyhole size={16} />
                Logout
              </button>
            </div>
          </header>

          <section className="admin-content">
            <div className="dashboard-heading">
              <p>ALXTECH SECURITY HUB</p>
              <h1>{activePage}</h1>
              <span>
                Manage your security operations and customer requests.
              </span>
            </div>

            <div className="dashboard-toolbar">
              <div className="last-updated">
                <CalendarDays size={15} />
                <span>
                  {lastUpdated
                    ? `Updated ${lastUpdated.toLocaleTimeString()}`
                    : 'Waiting for data'}
                </span>
              </div>

              <button
                className="secondary-action"
                onClick={() => fetchContacts(true)}
                disabled={refreshing}
              >
                <RefreshCw
                  size={16}
                  className={refreshing ? 'spin' : ''}
                />
                {refreshing ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>

            {error && !loading && (
              <div className="error-banner">
                <AlertCircle size={18} />
                <span>{error}</span>
                <button onClick={() => fetchContacts(true)}>
                  Try again
                </button>
              </div>
            )}

            {renderPageContent()}
          </section>
        </main>

        {selectedContact && (
          <div
            className="modal-backdrop"
            onClick={() => setSelectedContact(null)}
          >
            <div
              className="contact-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="contact-modal-title"
              onClick={event => event.stopPropagation()}
            >
              <div className="modal-heading">
                <div>
                  <p>CUSTOMER REQUEST #{selectedContact.id}</p>
                  <h2 id="contact-modal-title">Request Details</h2>
                </div>

                <button
                  className="icon-action modal-close"
                  aria-label="Close details"
                  onClick={() => setSelectedContact(null)}
                >
                  <X size={20} />
                </button>
              </div>

              <div className="contact-detail-list">
                <div className="contact-detail">
                  <Users size={18} />
                  <div>
                    <small>Customer name</small>
                    <strong>{selectedContact.name}</strong>
                  </div>
                </div>

                <div className="contact-detail">
                  <Mail size={18} />
                  <div>
                    <small>Email address</small>
                    <strong>{selectedContact.email}</strong>
                  </div>
                </div>

                <div className="contact-detail">
                  <Phone size={18} />
                  <div>
                    <small>Phone number</small>
                    <strong>{selectedContact.phone || 'Not provided'}</strong>
                  </div>
                </div>

                <div className="contact-detail">
                  <ShieldCheck size={18} />
                  <div>
                    <small>Requested service</small>
                    <strong>{selectedContact.service}</strong>
                  </div>
                </div>

                <div className="contact-detail">
                  <CalendarDays size={18} />
                  <div>
                    <small>Date received</small>
                    <strong>
                      {formatDateTime(selectedContact.created_at)}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="message-detail">
                <div>
                  <MessageSquare size={17} />
                  <strong>Customer message</strong>
                </div>
                <p>
                  {selectedContact.message || 'No message provided.'}
                </p>
              </div>

              <div className="modal-status-row">
                <label htmlFor="modal-status">Request status</label>
                <select
                  id="modal-status"
                  className="status-select"
                  value={selectedContact.status || 'new'}
                  disabled={updatingId === selectedContact.id}
                  onChange={event =>
                    updateContactStatus(
                      selectedContact.id,
                      event.target.value
                    )
                  }
                >
                  {statusOptions.map(status => (
                    <option value={status} key={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="primary-action modal-done"
                onClick={() => setSelectedContact(null)}
              >
                Close Details
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/* AUTHENTICATION WRAPPER */

function AdminDashboard() {
  const [admin, setAdmin] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch(`${API_URL}/admin/me`, {
          credentials: 'include'
        });

        if (!response.ok) {
          throw new Error('No active administrator session.');
        }

        const result = await response.json().catch(() => ({}));

        if (active) {
          setAdmin(result.admin || null);
        }
      } catch {
        if (active) {
          setAdmin(null);
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, []);

  async function handleLogout() {
    try {
      await fetch(`${API_URL}/admin/logout`, {
        method: 'POST',
        credentials: 'include'
      });
    } catch (error) {
      console.error('Logout request failed:', error);
    } finally {
      setAdmin(null);
    }
  }

  if (checkingSession) {
    return <Loader message="Verifying administrator session..." />;
  }

  if (!admin) {
    return (
      <AdminLogin
        onLogin={loggedInAdmin => {
          setAdmin(loggedInAdmin);
        }}
      />
    );
  }

  return (
    <AdminDashboardContent
      admin={admin}
      onLogout={handleLogout}
    />
  );
}

export default AdminDashboard;
