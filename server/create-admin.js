
require('dotenv').config();

const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const readline = require('readline');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

async function createAdmin() {
  try {
    const username = (await ask('Choose admin username: ')).trim();
    const password = await ask('Choose a strong admin password: ');

    if (!/^[a-zA-Z0-9_-]{3,80}$/.test(username)) {
      throw new Error('Username must be 3-80 characters: letters, numbers, _ or -.');
    }

    if (password.length < 12 || password.length > 200) {
      throw new Error('Password must be at least 12 characters.');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO admin_users (username, password_hash, role)
       VALUES ($1, $2, 'super_admin')
       RETURNING id, username, role`,
      [username, passwordHash]
    );

    console.log('\nAdministrator created successfully:');
    console.log(result.rows[0]);
  } catch (error) {
    console.error('\nAdmin creation failed:', error.message);
  } finally {
    rl.close();
    await pool.end();
  }
}

createAdmin();
