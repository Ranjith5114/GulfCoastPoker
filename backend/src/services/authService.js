const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/database');
const env = require('../config/environment');
const logger = require('../utils/logger');

// In-memory user store for dev/mock mode (used when DB is unavailable)
const MOCK_USERS = [
  { id: 'staff-1', email: 'admin@gcpoker.com',   password_hash: bcrypt.hashSync('admin123', 10), name: 'Admin',          role: 'admin',    is_active: true },
  { id: 'staff-2', email: 'mike@gcpoker.com',     password_hash: bcrypt.hashSync('staff123', 10), name: 'Mike Rodriguez', role: 'reporter', is_active: true },
  { id: 'staff-3', email: 'jessica@gcpoker.com',  password_hash: bcrypt.hashSync('staff123', 10), name: 'Jessica Lane',   role: 'reporter', is_active: true },
  { id: 'user-1',  email: 'player@example.com',   password_hash: bcrypt.hashSync('user123', 10),  name: 'John Player',    role: 'viewer',   is_active: true },
];

let dbAvailable = null;

async function isDbUp() {
  if (dbAvailable !== null) return dbAvailable;
  try {
    await query('SELECT 1');
    dbAvailable = true;
  } catch {
    dbAvailable = false;
  }
  return dbAvailable;
}

const generateTokens = (user) => {
  const payload = { id: user.id, email: user.email, name: user.name, role: user.role };
  const accessToken = jwt.sign(payload, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
  const refreshToken = jwt.sign({ id: user.id }, env.jwt.secret, { expiresIn: env.jwt.refreshExpiresIn });
  return { accessToken, refreshToken };
};

const sanitizeUser = (user) => ({
  id:          user.id,
  name:        user.name,
  email:       user.email,
  role:        user.role,
  fbConnected: !!user.fb_user_id,   // true once the user completes Facebook OAuth
  createdAt:   user.created_at,
});

const register = async ({ name, email, password }) => {
  const passwordHash = await bcrypt.hash(password, 12);

  if (await isDbUp()) {
    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) throw Object.assign(new Error('Email already registered'), { statusCode: 409 });

    const result = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'admin') RETURNING *`,
      [name, email, passwordHash]
    );
    const user = result.rows[0];
    const tokens = generateTokens(user);
    logger.info('User registered (DB)', { userId: user.id, email });
    return { user: sanitizeUser(user), ...tokens };
  }

  // Mock mode
  if (MOCK_USERS.find(u => u.email === email)) throw Object.assign(new Error('Email already registered'), { statusCode: 409 });
  const newUser = { id: uuidv4(), name, email, password_hash: passwordHash, role: 'viewer', is_active: true, created_at: new Date() };
  MOCK_USERS.push(newUser);
  const tokens = generateTokens(newUser);
  logger.info('User registered (mock)', { email });
  return { user: sanitizeUser(newUser), ...tokens };
};

const login = async ({ email, password }) => {
  let user;

  if (await isDbUp()) {
    const result = await query('SELECT * FROM users WHERE email = $1 AND is_active = TRUE', [email]);
    user = result.rows[0];
  } else {
    user = MOCK_USERS.find(u => u.email === email && u.is_active);
  }

  if (!user) throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) throw Object.assign(new Error('Invalid email or password'), { statusCode: 401 });

  if (await isDbUp()) {
    await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
  }

  const tokens = generateTokens(user);
  logger.info('User logged in', { userId: user.id, role: user.role });
  return { user: sanitizeUser(user), ...tokens };
};

const refreshToken = (token) => {
  try {
    const payload = jwt.verify(token, env.jwt.secret);
    const mockUser = MOCK_USERS.find(u => u.id === payload.id);
    if (!mockUser && !payload.email) throw new Error('Invalid refresh token');
    const tokens = generateTokens(payload);
    return tokens;
  } catch {
    throw Object.assign(new Error('Invalid or expired refresh token'), { statusCode: 401 });
  }
};

module.exports = { register, login, refreshToken };
