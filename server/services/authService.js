const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const AdminAuth = require('../models/AdminAuth');

const BCRYPT_COST = 12;
const TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const SESSION_IDLE_OR_INVALID_MSG = 'Your session has expired or is no longer valid. Please log in again.';

// Per-process CSPRNG fallback used ONLY for Partner tokens if AUTH_TOKEN_SECRET env var is unset and DB is offline.
// Admin authentication always requires authoritative MongoDB storage and fails closed if DB is unavailable.
const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

function isDbReady() {
  return mongoose.connection && mongoose.connection.readyState === 1;
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  let padded = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) padded += '=';
  return Buffer.from(padded, 'base64').toString('utf8');
}

function validatePasswordPolicy(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return { valid: false, message: 'Password must contain at least 8 characters.' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain an uppercase letter.' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain a lowercase letter.' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain a number.' };
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return { valid: false, message: 'Password must contain a special character.' };
  }
  return { valid: true };
}

async function getAdminAuthRecord() {
  if (!isDbReady()) return null;
  return AdminAuth.findOne({ key: 'admin_auth' }).lean();
}

async function initializeAdminAuth() {
  if (!isDbReady()) {
    console.warn('[Auth] Skipping AdminAuth initialization: MongoDB is not connected.');
    return { initialized: false, reason: 'db_unavailable' };
  }

  try {
    const existing = await AdminAuth.findOne({ key: 'admin_auth' });
    if (existing && existing.passwordHash) {
      // Never overwrite an existing password hash or reset tokenVersion on restart/deploy
      if (!existing.tokenSecret) {
        existing.tokenSecret = crypto.randomBytes(32).toString('hex');
        await existing.save();
      }
      return { initialized: true, alreadyExists: true };
    }

    const initialPassword = process.env.ADMIN_INITIAL_PASSWORD;
    if (!initialPassword || typeof initialPassword !== 'string') {
      console.warn('[Auth] Admin password not initialized yet. Set ADMIN_INITIAL_PASSWORD in environment variables.');
      return { initialized: false, reason: 'missing_env' };
    }

    const passwordHash = await bcrypt.hash(initialPassword, BCRYPT_COST);
    const tokenSecret = crypto.randomBytes(32).toString('hex');

    await AdminAuth.findOneAndUpdate(
      { key: 'admin_auth' },
      {
        $setOnInsert: {
          key: 'admin_auth',
          passwordHash,
          tokenVersion: 1,
          tokenSecret,
          migratedFromLegacyPin: true,
          initializedAt: new Date(),
          passwordChangedAt: null
        }
      },
      { upsert: true, new: true }
    );

    console.log('[Auth] Initialized Admin password hash in MongoDB from ADMIN_INITIAL_PASSWORD.');
    return { initialized: true, created: true };
  } catch (err) {
    console.error('[Auth] Failed to initialize AdminAuth:', err.message);
    return { initialized: false, reason: 'error', error: err.message };
  }
}

function resolveSigningSecret(adminAuthRecord) {
  if (process.env.AUTH_TOKEN_SECRET && process.env.AUTH_TOKEN_SECRET.trim().length >= 16) {
    return process.env.AUTH_TOKEN_SECRET.trim();
  }
  if (adminAuthRecord && adminAuthRecord.tokenSecret) {
    return adminAuthRecord.tokenSecret;
  }
  return ephemeralFallbackSecret;
}

function signAuthToken(payload, secret) {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerB64}.${payloadB64}`;
  const sig = crypto.createHmac('sha256', secret).update(data).digest();
  return `${data}.${base64UrlEncode(sig)}`;
}

function verifyTokenSignature(token, secret) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const data = `${headerB64}.${payloadB64}`;
  const expectedSigB64 = base64UrlEncode(crypto.createHmac('sha256', secret).update(data).digest());

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64));
    const now = Math.floor(Date.now() / 1000);
    if (!payload || typeof payload.exp !== 'number' || payload.exp < now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function authenticateAdmin(password, portalPath) {
  if (!isDbReady()) {
    return {
      ok: false,
      status: 503,
      message: 'Authentication database is currently unavailable. Please try again shortly.'
    };
  }

  let adminAuth = await getAdminAuthRecord();
  if (!adminAuth || !adminAuth.passwordHash) {
    await initializeAdminAuth();
    adminAuth = await getAdminAuthRecord();
  }

  if (!adminAuth || !adminAuth.passwordHash) {
    return {
      ok: false,
      status: 503,
      message: 'Administrator authentication is not initialized. Contact system administrator.'
    };
  }

  if (typeof password !== 'string' || password.length === 0) {
    return {
      ok: false,
      status: 400,
      message: 'Please enter your administrator password.'
    };
  }

  const isMatch = await bcrypt.compare(password, adminAuth.passwordHash);
  if (!isMatch) {
    return {
      ok: false,
      status: 401,
      message: 'Invalid administrator password.'
    };
  }

  const normalizedPath = portalPath === 'local' ? 'local' : 'global';
  const title = normalizedPath === 'local' ? 'Kosgama Yard Administrator' : 'Consortium Admin';
  const secret = resolveSigningSecret(adminAuth);
  const token = signAuthToken(
    {
      sub: 'admin',
      role: 'ADMIN',
      path: normalizedPath,
      title,
      tv: Number(adminAuth.tokenVersion || 1)
    },
    secret
  );

  return {
    ok: true,
    status: 200,
    token,
    user: { role: 'ADMIN', title, path: normalizedPath }
  };
}

async function authenticatePartner(pin, portalPath) {
  if (portalPath === 'local') {
    return {
      ok: false,
      status: 401,
      message: 'Partner access is restricted to the Global Enterprises portal.'
    };
  }

  const partnerPin = process.env.PARTNER_ACCESS_PIN || '1234';
  if (typeof pin !== 'string' || pin !== partnerPin) {
    return {
      ok: false,
      status: 401,
      message: 'Invalid Access PIN for Partner View.'
    };
  }

  const adminAuth = await getAdminAuthRecord().catch(() => null);
  const secret = resolveSigningSecret(adminAuth);
  const title = 'Consortium Partner (Global Enterprises)';
  const token = signAuthToken(
    {
      sub: 'partner',
      role: 'PARTNER',
      path: 'global',
      title
    },
    secret
  );

  return {
    ok: true,
    status: 200,
    token,
    user: { role: 'PARTNER', title, path: 'global' }
  };
}

async function changeAdminPassword({ currentPassword, newPassword, confirmPassword }) {
  if (!isDbReady()) {
    return {
      ok: false,
      status: 503,
      message: 'Unable to change password while authoritative database is unavailable.'
    };
  }

  const adminAuth = await AdminAuth.findOne({ key: 'admin_auth' });
  if (!adminAuth || !adminAuth.passwordHash) {
    return {
      ok: false,
      status: 503,
      message: 'Unable to change password. Authentication record is unavailable.'
    };
  }

  if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
    return { ok: false, status: 400, message: 'Current password is incorrect.' };
  }

  const currentValid = await bcrypt.compare(currentPassword, adminAuth.passwordHash);
  if (!currentValid) {
    return { ok: false, status: 400, message: 'Current password is incorrect.' };
  }

  const policy = validatePasswordPolicy(newPassword);
  if (!policy.valid) {
    return { ok: false, status: 400, message: policy.message };
  }

  if (newPassword !== confirmPassword) {
    return { ok: false, status: 400, message: 'Passwords do not match.' };
  }

  const isSameAsCurrent = newPassword === currentPassword || await bcrypt.compare(newPassword, adminAuth.passwordHash);
  if (isSameAsCurrent) {
    return { ok: false, status: 400, message: 'New password must be different from the current password.' };
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  await AdminAuth.findOneAndUpdate(
    { key: 'admin_auth' },
    {
      $set: {
        passwordHash: newHash,
        passwordChangedAt: new Date()
      },
      $inc: { tokenVersion: 1 }
    },
    { new: true }
  );

  return {
    ok: true,
    status: 200,
    message: 'Password changed successfully.'
  };
}

function extractBearerToken(req) {
  const authHeader = req.headers && req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;
  return parts[1].trim() || null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const dbReady = isDbReady();
    const adminAuth = dbReady ? await getAdminAuthRecord() : null;
    const secret = resolveSigningSecret(adminAuth);
    const payload = verifyTokenSignature(token, secret);

    if (!payload || !payload.role) {
      return res.status(401).json({ success: false, message: SESSION_IDLE_OR_INVALID_MSG });
    }

    if (payload.role === 'ADMIN') {
      if (!dbReady) {
        return res.status(503).json({
          success: false,
          message: 'Authentication database is currently unavailable. Please try again shortly.'
        });
      }
      if (!adminAuth || Number(payload.tv) !== Number(adminAuth.tokenVersion)) {
        return res.status(401).json({
          success: false,
          code: 'SESSION_INVALIDATED',
          message: 'Your session has been invalidated. Please log in with your current password.'
        });
      }
    } else if (payload.role !== 'PARTNER') {
      return res.status(401).json({ success: false, message: SESSION_IDLE_OR_INVALID_MSG });
    }

    req.user = {
      sub: payload.sub,
      role: payload.role,
      path: payload.path || (payload.role === 'PARTNER' ? 'global' : 'global'),
      title: payload.title || payload.role
    };
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: SESSION_IDLE_OR_INVALID_MSG });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'Forbidden: Administrator privileges required.' });
  }
  return next();
}

// ── Sliding-window Rate Limiters ──
function createRateLimiter({ windowMs, maxAttempts, message }) {
  const store = new Map();

  const cleanup = () => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (now - entry.windowStart >= windowMs) {
        store.delete(key);
      }
    }
  };

  const timer = setInterval(cleanup, Math.min(windowMs, 5 * 60 * 1000));
  if (timer.unref) timer.unref();

  const getKey = (req) => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip = (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) || req.ip || 'unknown';
    return `${ip}`;
  };

  const middleware = (req, res, next) => {
    const key = getKey(req);
    const now = Date.now();
    let entry = store.get(key);
    if (!entry || now - entry.windowStart >= windowMs) {
      entry = { count: 0, windowStart: now };
      store.set(key, entry);
    }

    if (entry.count >= maxAttempts) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + windowMs - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message: message || 'Too many attempts. Please try again later.'
      });
    }

    req.recordRateLimitAttempt = () => {
      const current = store.get(key);
      const t = Date.now();
      if (!current || t - current.windowStart >= windowMs) {
        store.set(key, { count: 1, windowStart: t });
      } else {
        current.count += 1;
      }
    };

    req.resetRateLimitAttempts = () => {
      store.delete(key);
    };

    return next();
  };

  middleware._clearForTests = () => store.clear();
  return middleware;
}

const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 12,
  message: 'Too many failed login attempts. Please wait a few minutes and try again.'
});

const passwordChangeRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxAttempts: 10,
  message: 'Too many password change attempts. Please wait a few minutes and try again.'
});

module.exports = {
  BCRYPT_COST,
  validatePasswordPolicy,
  initializeAdminAuth,
  getAdminAuthRecord,
  authenticateAdmin,
  authenticatePartner,
  changeAdminPassword,
  requireAuth,
  requireAdmin,
  loginRateLimiter,
  passwordChangeRateLimiter,
  signAuthToken,
  verifyTokenSignature,
  resolveSigningSecret
};
