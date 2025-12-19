/**
 * Neon Authentication Server
 * 
 * Express server with OAuth authentication (Google, Facebook, Apple)
 * Stores user profiles in Neon Postgres database
 */

import express from 'express';
import cors from 'cors';
import session from 'express-session';
import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as FacebookStrategy } from 'passport-facebook';
import { Strategy as AppleStrategy } from 'passport-apple';
import { Pool } from '@neondatabase/serverless';
import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Initialize Neon connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:8080',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

app.use(passport.initialize());
app.use(passport.session());

// Passport serialization
passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return done(null, false);
    }
    done(null, result.rows[0]);
  } catch (error) {
    done(error, null);
  }
});

// Helper function to find or create user
async function findOrCreateUser(profile, provider) {
  const { id: providerId, emails, name, photos, displayName } = profile;
  const email = emails && emails[0] ? emails[0].value : null;
  const picture = photos && photos[0] ? photos[0].value : null;
  const fullName = displayName || name?.givenName + ' ' + name?.familyName || 'User';
  const firstName = name?.givenName || fullName.split(' ')[0] || null;
  const lastName = name?.familyName || fullName.split(' ').slice(1).join(' ') || null;

  // Check if user exists
  const existing = await pool.query(
    'SELECT * FROM users WHERE provider = $1 AND provider_id = $2',
    [provider, providerId]
  );

  if (existing.rows.length > 0) {
    // Update last login
    const updated = await pool.query(
      'UPDATE users SET last_login = CURRENT_TIMESTAMP, picture = COALESCE($1, picture), name = COALESCE($2, name) WHERE id = $3 RETURNING *',
      [picture, fullName, existing.rows[0].id]
    );
    return updated.rows[0];
  }

  // Create new user
  const result = await pool.query(
    `INSERT INTO users (provider, provider_id, email, name, first_name, last_name, picture, email_verified, last_login)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
     RETURNING *`,
    [provider, providerId, email, fullName, firstName, lastName, picture, email ? true : false]
  );

  return result.rows[0];
}

// Google OAuth Strategy
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await findOrCreateUser(profile, 'google');
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
}

// Facebook OAuth Strategy
if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
  passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: process.env.FACEBOOK_CALLBACK_URL || '/auth/facebook/callback',
    profileFields: ['id', 'displayName', 'photos', 'email', 'first_name', 'last_name']
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const user = await findOrCreateUser(profile, 'facebook');
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
}

// Apple OAuth Strategy
if (process.env.APPLE_CLIENT_ID && process.env.APPLE_TEAM_ID && process.env.APPLE_KEY_ID && process.env.APPLE_PRIVATE_KEY) {
  passport.use(new AppleStrategy({
    clientID: process.env.APPLE_CLIENT_ID,
    teamID: process.env.APPLE_TEAM_ID,
    keyID: process.env.APPLE_KEY_ID,
    privateKeyString: process.env.APPLE_PRIVATE_KEY,
    callbackURL: process.env.APPLE_CALLBACK_URL || '/auth/apple/callback'
  }, async (accessToken, refreshToken, idToken, profile, done) => {
    try {
      // Apple profile structure is different
      const appleProfile = {
        id: profile.id,
        emails: profile.email ? [{ value: profile.email }] : null,
        name: profile.name ? {
          givenName: profile.name.firstName,
          familyName: profile.name.lastName
        } : null,
        displayName: profile.name ? `${profile.name.firstName} ${profile.name.lastName}` : null,
        photos: null
      };
      const user = await findOrCreateUser(appleProfile, 'apple');
      return done(null, user);
    } catch (error) {
      return done(error, null);
    }
  }));
}

// Auth Routes
app.get('/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
app.get('/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/login?error=google' }),
  (req, res) => {
    res.redirect(process.env.FRONTEND_URL + '/dashboard');
  }
);

app.get('/auth/facebook', passport.authenticate('facebook', { scope: ['email'] }));
app.get('/auth/facebook/callback',
  passport.authenticate('facebook', { failureRedirect: '/login?error=facebook' }),
  (req, res) => {
    res.redirect(process.env.FRONTEND_URL + '/dashboard');
  }
);

app.get('/auth/apple', passport.authenticate('apple'));
app.post('/auth/apple/callback',
  passport.authenticate('apple', { failureRedirect: '/login?error=apple' }),
  (req, res) => {
    res.redirect(process.env.FRONTEND_URL + '/dashboard');
  }
);

// Logout
app.post('/auth/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      return res.status(500).json({ error: 'Logout failed' });
    }
    res.json({ message: 'Logged out successfully' });
  });
});

// Get current user
app.get('/api/user', (req, res) => {
  if (req.user) {
    // Don't send sensitive data
    const { id, provider, email, name, picture, first_name, last_name, created_at, last_login } = req.user;
    res.json({
      id,
      provider,
      email,
      name,
      picture,
      first_name,
      last_name,
      created_at,
      last_login
    });
  } else {
    res.status(401).json({ error: 'Not authenticated' });
  }
});

// Get all users (for demo purposes - remove in production)
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, provider, email, name, picture, created_at, last_login FROM users ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({
      status: 'healthy',
      database: 'connected',
      timestamp: result.rows[0].now,
      auth: {
        google: !!process.env.GOOGLE_CLIENT_ID,
        facebook: !!process.env.FACEBOOK_APP_ID,
        apple: !!process.env.APPLE_CLIENT_ID
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🔐 Neon Auth Server running on http://localhost:${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔑 Auth endpoints:`);
  if (process.env.GOOGLE_CLIENT_ID) console.log(`   - Google: http://localhost:${PORT}/auth/google`);
  if (process.env.FACEBOOK_APP_ID) console.log(`   - Facebook: http://localhost:${PORT}/auth/facebook`);
  if (process.env.APPLE_CLIENT_ID) console.log(`   - Apple: http://localhost:${PORT}/auth/apple`);
});

