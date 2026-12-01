
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set in server/.env and be at least 32 characters.');
}

const pool = new Pool(
  process.env.DATABASE_URL
    ? {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false },
      }
    : {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        database: process.env.DB_NAME,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        ssl: false,
      }
);

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));

app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

const COOKIE_NAME = 'alxtech_admin_session';
const isProduction = process.env.NODE_ENV === 'production';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.'
  }
});

const adminCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false
});

function setAdminCookie(res, token) {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    maxAge: 2 * 60 * 60 * 1000,
    path: '/'
  });
}

function clearAdminCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/'
  });
}

async function writeAuditLog(req, action, description = '', username = '') {
  try {
    const adminUsername =
      username || req.admin?.username || 'Unknown';

    await pool.query(
      `INSERT INTO admin_activity_logs
       (admin_username, action, description, ip_address)
       VALUES ($1, $2, $3, $4)`,
      [adminUsername, action, description, req.ip || null]
    );
  } catch (error) {
    console.error('Activity log error:', error.message);
  }
}

// AUTHENTICATION
async function requireAdmin(req, res, next) {
  const token = req.cookies[COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Administrator authentication required.'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await pool.query(
      `SELECT id, username, role, is_active
       FROM admin_users
       WHERE id = $1`,
      [decoded.id]
    );

    if (
      result.rows.length === 0 ||
      result.rows[0].is_active !== true
    ) {
      clearAdminCookie(res);

      return res.status(401).json({
        success: false,
        message: 'This administrator account is inactive.'
      });
    }

    const admin = result.rows[0];

    req.admin = {
      id: admin.id,
      username: admin.username,
      role: admin.role
    };

    next();
  } catch (error) {
    if (
      error.name === 'JsonWebTokenError' ||
      error.name === 'TokenExpiredError'
    ) {
      clearAdminCookie(res);

      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.'
      });
    }

    console.error('Authentication error:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to verify administrator session.'
    });
  }
}

function requireAdminRole(...roles) {
  return (req, res, next) => {
    if (!req.admin || !roles.includes(req.admin.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.'
      });
    }

    next();
  };
}

// DATABASE INITIALIZATION
async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(80) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(30) NOT NULL DEFAULT 'admin',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    ALTER TABLE admin_users
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id SERIAL PRIMARY KEY,
      admin_username VARCHAR(80) NOT NULL,
      action VARCHAR(100) NOT NULL,
      description TEXT,
      ip_address VARCHAR(50),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at
    ON admin_activity_logs(created_at DESC)
  `);

  // PERMANENT NOTIFICATIONS TABLE
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id SERIAL PRIMARY KEY,
      admin_id INTEGER NOT NULL
        REFERENCES admin_users(id) ON DELETE CASCADE,
      contact_id INTEGER NOT NULL,
      title VARCHAR(150) NOT NULL,
      message TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      read_at TIMESTAMP NULL,
      UNIQUE (admin_id, contact_id)
    )
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_admin_notifications_admin_created
    ON admin_notifications(admin_id, created_at DESC)
  `);

  console.log('Database tables initialized successfully.');
}

// HOME
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'ALXTECH Backend is running!'
  });
});

// ADMIN LOGIN
app.post('/api/admin/login', loginLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');

    if (
      !username ||
      !password ||
      username.length > 80 ||
      password.length > 200
    ) {
      return res.status(400).json({
        success: false,
        message: 'Enter a valid username and password.'
      });
    }

    const result = await pool.query(
      `SELECT id, username, password_hash, role, is_active
       FROM admin_users
       WHERE username = $1`,
      [username]
    );

    if (result.rows.length === 0) {
      await writeAuditLog(
        { ip: req.ip },
        'LOGIN_FAILED',
        `Failed login attempt for username: ${username}`,
        username
      );

      return res.status(401).json({
        success: false,
        message: 'Incorrect username or password.'
      });
    }

    const admin = result.rows[0];
    const passwordMatches = await bcrypt.compare(
      password,
      admin.password_hash
    );

    if (!passwordMatches || !admin.is_active) {
      await writeAuditLog(
        { ip: req.ip },
        'LOGIN_FAILED',
        `Failed login attempt for username: ${username}`,
        username
      );

      return res.status(401).json({
        success: false,
        message: 'Incorrect username or password.'
      });
    }

    const token = jwt.sign(
      {
        id: admin.id,
        username: admin.username
      },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    setAdminCookie(res, token);

    req.admin = {
      id: admin.id,
      username: admin.username,
      role: admin.role
    };

    await writeAuditLog(
      req,
      'LOGIN_SUCCESS',
      `Administrator ${admin.username} logged in successfully.`
    );

    return res.json({
      success: true,
      message: 'Login successful.',
      admin: {
        id: admin.id,
        username: admin.username,
        role: admin.role
      }
    });
  } catch (error) {
    console.error('Admin login failed:', error.message);

    return res.status(500).json({
      success: false,
      message: 'Unable to log in at this time.'
    });
  }
});

// CURRENT SESSION
app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({
    success: true,
    admin: req.admin
  });
});

// LOGOUT
app.post('/api/admin/logout', requireAdmin, async (req, res) => {
  await writeAuditLog(
    req,
    'LOGOUT',
    `Administrator ${req.admin.username} logged out.`
  );

  clearAdminCookie(res);

  res.json({
    success: true,
    message: 'You have been logged out.'
  });
});

// LIST ADMINISTRATORS
app.get(
  '/api/admin/users',
  requireAdmin,
  requireAdminRole('super_admin'),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT id, username, role, is_active, created_at
        FROM admin_users
        ORDER BY id ASC
      `);

      res.json({
        success: true,
        total: result.rows.length,
        admins: result.rows
      });
    } catch (error) {
      console.error('Admin list error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to retrieve administrators.'
      });
    }
  }
);

// CREATE ADMINISTRATOR
app.post(
  '/api/admin/users',
  requireAdmin,
  requireAdminRole('super_admin'),
  adminCreateLimiter,
  async (req, res) => {
    try {
      const username = String(req.body.username || '').trim();
      const password = String(req.body.password || '');
      const role = String(req.body.role || 'admin');

      if (!/^[a-zA-Z0-9_-]{3,80}$/.test(username)) {
        return res.status(400).json({
          success: false,
          message: 'Username must be 3-80 characters using letters, numbers, _ or -.'
        });
      }

      if (
        password.length < 12 ||
        password.length > 200 ||
        !/[a-z]/.test(password) ||
        !/[A-Z]/.test(password) ||
        !/[0-9]/.test(password) ||
        !/[^a-zA-Z0-9]/.test(password)
      ) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 12 characters and include uppercase, lowercase, number and symbol.'
        });
      }

      if (!['admin', 'super_admin'].includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid administrator role.'
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);

      const result = await pool.query(
        `INSERT INTO admin_users (username, password_hash, role)
         VALUES ($1, $2, $3)
         RETURNING id, username, role, is_active, created_at`,
        [username, passwordHash, role]
      );

      await writeAuditLog(
        req,
        'ADMIN_CREATED',
        `Created administrator ${username} with role ${role}.`
      );

      res.status(201).json({
        success: true,
        message: 'Administrator created successfully.',
        admin: result.rows[0]
      });
    } catch (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          success: false,
          message: 'This username already exists.'
        });
      }

      console.error('Admin creation error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to create administrator.'
      });
    }
  }
);

// UPDATE ADMIN ROLE OR ACTIVE STATUS
app.patch(
  '/api/admin/users/:id',
  requireAdmin,
  requireAdminRole('super_admin'),
  async (req, res) => {
    const targetId = Number(req.params.id);
    const hasRole = Object.prototype.hasOwnProperty.call(req.body, 'role');
    const hasActive = Object.prototype.hasOwnProperty.call(req.body, 'is_active');

    if (!Number.isInteger(targetId) || targetId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid administrator ID.'
      });
    }

    if (!hasRole && !hasActive) {
      return res.status(400).json({
        success: false,
        message: 'Provide a role or is_active value.'
      });
    }

    if (hasRole && !['admin', 'super_admin'].includes(req.body.role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid administrator role.'
      });
    }

    if (hasActive && typeof req.body.is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_active must be true or false.'
      });
    }

    if (
      targetId === req.admin.id &&
      hasActive &&
      req.body.is_active === false
    ) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own account.'
      });
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE admin_users IN EXCLUSIVE MODE');

      const currentResult = await client.query(
        `SELECT id, username, role, is_active
         FROM admin_users
         WHERE id = $1`,
        [targetId]
      );

      if (currentResult.rows.length === 0) {
        await client.query('ROLLBACK');

        return res.status(404).json({
          success: false,
          message: 'Administrator not found.'
        });
      }

      const current = currentResult.rows[0];
      const newRole = hasRole ? req.body.role : current.role;
      const newActive = hasActive ? req.body.is_active : current.is_active;

      if (
        current.role === 'super_admin' &&
        current.is_active &&
        (newRole !== 'super_admin' || newActive === false)
      ) {
        const countResult = await client.query(`
          SELECT COUNT(*)::int AS total
          FROM admin_users
          WHERE role = 'super_admin' AND is_active = TRUE
        `);

        if (countResult.rows[0].total <= 1) {
          await client.query('ROLLBACK');

          return res.status(400).json({
            success: false,
            message: 'The last active Super Admin cannot be demoted or deactivated.'
          });
        }
      }

      const updated = await client.query(
        `UPDATE admin_users
         SET role = $1, is_active = $2
         WHERE id = $3
         RETURNING id, username, role, is_active, created_at`,
        [newRole, newActive, targetId]
      );

      await client.query('COMMIT');

      await writeAuditLog(
        req,
        'ADMIN_UPDATED',
        `Updated administrator ${current.username}: role=${newRole}, active=${newActive}.`
      );

      res.json({
        success: true,
        message: 'Administrator updated successfully.',
        admin: updated.rows[0]
      });
    } catch (error) {
      await client.query('ROLLBACK');

      console.error('Admin update error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to update administrator.'
      });
    } finally {
      client.release();
    }
  }
);

// CHANGE ADMIN PASSWORD
app.patch(
  '/api/admin/change-password',
  requireAdmin,
  async (req, res) => {
    try {
      const currentPassword = String(req.body.currentPassword || '');
      const newPassword = String(req.body.newPassword || '');

      if (
        !currentPassword ||
        newPassword.length < 12 ||
        newPassword.length > 200 ||
        !/[a-z]/.test(newPassword) ||
        !/[A-Z]/.test(newPassword) ||
        !/[0-9]/.test(newPassword) ||
        !/[^a-zA-Z0-9]/.test(newPassword)
      ) {
        return res.status(400).json({
          success: false,
          message: 'New password must be at least 12 characters with uppercase, lowercase, number and symbol.'
        });
      }

      const result = await pool.query(
        'SELECT password_hash FROM admin_users WHERE id = $1',
        [req.admin.id]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          success: false,
          message: 'Administrator account not found.'
        });
      }

      const matches = await bcrypt.compare(
        currentPassword,
        result.rows[0].password_hash
      );

      if (!matches) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect.'
        });
      }

      const passwordHash = await bcrypt.hash(newPassword, 12);

      await pool.query(
        'UPDATE admin_users SET password_hash = $1 WHERE id = $2',
        [passwordHash, req.admin.id]
      );

      await writeAuditLog(
        req,
        'PASSWORD_CHANGED',
        `Administrator ${req.admin.username} changed their password.`
      );

      clearAdminCookie(res);

      return res.json({
        success: true,
        message: 'Password changed. Please log in again.'
      });
    } catch (error) {
      console.error('Password change error:', error.message);

      return res.status(500).json({
        success: false,
        message: 'Unable to change password.'
      });
    }
  }
);

// ACTIVITY LOGS
app.get(
  '/api/admin/audit-logs',
  requireAdmin,
  requireAdminRole('super_admin'),
  async (req, res) => {
    try {
      const requestedLimit = Number(req.query.limit) || 100;
      const limit = Math.min(Math.max(requestedLimit, 1), 500);

      const result = await pool.query(
        `SELECT id, admin_username, action, description, ip_address, created_at
         FROM admin_activity_logs
         ORDER BY created_at DESC
         LIMIT $1`,
        [limit]
      );

      res.json({
        success: true,
        total: result.rows.length,
        logs: result.rows
      });
    } catch (error) {
      console.error('Activity logs error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to retrieve administrator activity logs.'
      });
    }
  }
);

// GET PERMANENT NOTIFICATIONS
app.get('/api/admin/notifications', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         n.id,
         n.contact_id,
         n.title,
         n.message,
         n.created_at,
         n.read_at,
         c.name,
         c.email,
         c.phone,
         c.service,
         c.message AS customer_message,
         c.status,
         c.created_at AS contact_created_at
       FROM admin_notifications n
       LEFT JOIN contact_requests c ON c.id = n.contact_id
       WHERE n.admin_id = $1
       ORDER BY n.created_at DESC
       LIMIT 100`,
      [req.admin.id]
    );

    res.json({
      success: true,
      notifications: result.rows,
      unreadCount: result.rows.filter(item => !item.read_at).length
    });
  } catch (error) {
    console.error('Notifications fetch error:', error.message);

    res.status(500).json({
      success: false,
      message: 'Unable to retrieve notifications.'
    });
  }
});

// MARK ONE NOTIFICATION AS READ
app.patch(
  '/api/admin/notifications/:id/read',
  requireAdmin,
  async (req, res) => {
    try {
      const id = Number(req.params.id);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid notification ID.'
        });
      }

      const result = await pool.query(
        `UPDATE admin_notifications
         SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
         WHERE id = $1 AND admin_id = $2
         RETURNING id, read_at`,
        [id, req.admin.id]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found.'
        });
      }

      res.json({
        success: true,
        notification: result.rows[0]
      });
    } catch (error) {
      console.error('Mark notification read error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to update notification.'
      });
    }
  }
);

// MARK ALL NOTIFICATIONS AS READ
app.patch(
  '/api/admin/notifications/read-all',
  requireAdmin,
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE admin_notifications
         SET read_at = CURRENT_TIMESTAMP
         WHERE admin_id = $1 AND read_at IS NULL`,
        [req.admin.id]
      );

      res.json({
        success: true,
        updated: result.rowCount
      });
    } catch (error) {
      console.error('Mark all notifications read error:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to update notifications.'
      });
    }
  }
);

// PUBLIC CUSTOMER CONTACT FORM
app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, phone, service, message } = req.body;

    if (
      !name || !email || !phone || !service || !message ||
      typeof name !== 'string' ||
      typeof email !== 'string' ||
      typeof phone !== 'string' ||
      typeof service !== 'string' ||
      typeof message !== 'string' ||
      name.length > 150 ||
      email.length > 255 ||
      phone.length > 30 ||
      service.length > 150 ||
      message.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid information in all required fields.'
      });
    }

    const result = await pool.query(
      `INSERT INTO contact_requests
       (name, email, phone, service, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, created_at`,
      [
        name.trim(),
        email.trim(),
        phone.trim(),
        service.trim(),
        message.trim()
      ]
    );

    // CREATE NOTIFICATION FOR EVERY ACTIVE ADMIN
    try {
      await pool.query(
        `INSERT INTO admin_notifications
          (admin_id, contact_id, title, message)
         SELECT id, $1, $2, $3
         FROM admin_users
         WHERE is_active = TRUE
         ON CONFLICT (admin_id, contact_id) DO NOTHING`,
        [
          result.rows[0].id,
          'New customer request',
          `A new request has been received from ${name.trim()} for ${service.trim()}.`
        ]
      );
    } catch (notificationError) {
      console.error(
        'Notification creation error:',
        notificationError.message
      );
    }

    res.status(201).json({
      success: true,
      message: 'Your request has been submitted successfully!',
      request: result.rows[0]
    });
  } catch (error) {
    console.error('Contact submission failed:', error.message);

    res.status(500).json({
      success: false,
      message: 'Unable to submit your request. Please try again.'
    });
  }
});

// DATABASE CHECK
app.get('/api/database-check', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');

    res.json({
      success: true,
      message: 'ALXTECH Database connected successfully!',
      time: result.rows[0].now
    });
  } catch (error) {
    console.error('Database connection failed:', error.message);

    res.status(500).json({
      success: false,
      message: 'Database connection failed.'
    });
  }
});

// CUSTOMER REQUESTS
app.get('/api/contacts', requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, name, email, phone, service, message, status, created_at
      FROM contact_requests
      ORDER BY created_at DESC
    `);

    res.json({
      success: true,
      total: result.rows.length,
      contacts: result.rows
    });
  } catch (error) {
    console.error('Unable to fetch contacts:', error.message);

    res.status(500).json({
      success: false,
      message: 'Unable to retrieve customer requests.'
    });
  }
});

// UPDATE CUSTOMER REQUEST STATUS
app.patch(
  '/api/contacts/:id/status',
  requireAdmin,
  requireAdminRole('admin', 'super_admin'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      const { status } = req.body;

      const allowedStatuses = [
        'new',
        'pending',
        'completed',
        'cancelled'
      ];

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid request ID.'
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid status.'
        });
      }

      const result = await pool.query(
        `UPDATE contact_requests
         SET status = $1
         WHERE id = $2
         RETURNING id, status`,
        [status, id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Customer request not found.'
        });
      }

      await writeAuditLog(
        req,
        'CONTACT_STATUS_UPDATED',
        `Customer request #${id} status changed to ${status}.`
      );

      res.json({
        success: true,
        message: 'Request status updated successfully.',
        contact: result.rows[0]
      });
    } catch (error) {
      console.error('Status update failed:', error.message);

      res.status(500).json({
        success: false,
        message: 'Unable to update request status.'
      });
    }
  }
);

// SYSTEM HEALTH
app.get('/api/admin/system-health', requireAdmin, async (req, res) => {
  try {
    await pool.query('SELECT 1');

    const adminsResult = await pool.query(
      'SELECT COUNT(*)::int AS total FROM admin_users WHERE is_active = TRUE'
    );

    return res.json({
      success: true,
      system: {
        backend: 'Online',
        database: 'Connected',
        uptime: Math.floor(process.uptime()),
        activeAdmins: adminsResult.rows[0].total,
        memoryUsage: Math.round(
          process.memoryUsage().rss / 1024 / 1024
        ),
        lastChecked: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('System health error:', error);

    return res.status(503).json({
      success: false,
      system: {
        backend: 'Online',
        database: 'Disconnected'
      }
    });
  }
});

// START SERVER
initializeDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`ALXTECH Backend running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Database initialization failed:', error);
    process.exit(1);
  });
