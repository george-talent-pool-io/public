# Neon Authentication Server

A complete OAuth authentication system using Google, Facebook, and Apple, with user profiles stored in Neon Postgres.

## Features

- ✅ Google OAuth authentication
- ✅ Facebook OAuth authentication
- ✅ Apple Sign In authentication
- ✅ User profiles stored in Neon Postgres
- ✅ Session management
- ✅ Secure password-less authentication

## Prerequisites

1. **Node.js** (v18 or higher)
2. **Neon Database** - Already set up! ✅
3. **OAuth App Credentials** - See setup instructions below

## Quick Start

### 1. Set Up Database Schema

1. Open your Neon console SQL Editor
2. Copy and paste the contents of `schema.sql`
3. Run the SQL to create the `users` and `sessions` tables

### 2. Configure Environment Variables

1. Copy `env.example` to `.env`:
   ```bash
   cd neon-auth
   cp env.example .env
   ```

2. Edit `.env` and add:
   - Your Neon `DATABASE_URL`
   - OAuth credentials (see OAuth Setup below)

### 3. Install Dependencies

From project root:
```bash
npm install
```

### 4. Start the Server

```bash
npm run neon:auth
```

Or for development with auto-reload:
```bash
npm run neon:auth:dev
```

The server will start on `http://localhost:3001`

## OAuth Provider Setup

### Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable **Google+ API**
4. Go to **Credentials** → **Create Credentials** → **OAuth client ID**
5. Choose **Web application**
6. Add authorized redirect URI: `http://localhost:3001/auth/google/callback`
7. Copy **Client ID** and **Client Secret** to your `.env` file

### Facebook OAuth

1. Go to [Facebook Developers](https://developers.facebook.com/)
2. Create a new app
3. Add **Facebook Login** product
4. Go to **Settings** → **Basic**
5. Add **Valid OAuth Redirect URIs**: `http://localhost:3001/auth/facebook/callback`
6. Copy **App ID** and **App Secret** to your `.env` file

### Apple Sign In

1. Go to [Apple Developer](https://developer.apple.com/)
2. Create a new App ID with Sign in with Apple capability
3. Create a **Services ID** for web authentication
4. Create a **Key** for Sign in with Apple
5. Download the private key (.p8 file)
6. Add the key contents to your `.env` file as `APPLE_PRIVATE_KEY`
7. Copy **Team ID**, **Key ID**, and **Client ID** to your `.env` file

**Note**: Apple Sign In requires an Apple Developer account ($99/year)

## Environment Variables

```env
# Required
DATABASE_URL=postgresql://...
SESSION_SECRET=your-secret-key-here
FRONTEND_URL=http://localhost:8080

# Google (optional - only if using Google)
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_CALLBACK_URL=http://localhost:3001/auth/google/callback

# Facebook (optional - only if using Facebook)
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
FACEBOOK_CALLBACK_URL=http://localhost:3001/auth/facebook/callback

# Apple (optional - only if using Apple)
APPLE_CLIENT_ID=...
APPLE_TEAM_ID=...
APPLE_KEY_ID=...
APPLE_PRIVATE_KEY=...
APPLE_CALLBACK_URL=http://localhost:3001/auth/apple/callback
```

## API Endpoints

### Authentication

- `GET /auth/google` - Initiate Google OAuth
- `GET /auth/google/callback` - Google OAuth callback
- `GET /auth/facebook` - Initiate Facebook OAuth
- `GET /auth/facebook/callback` - Facebook OAuth callback
- `GET /auth/apple` - Initiate Apple Sign In
- `POST /auth/apple/callback` - Apple Sign In callback
- `POST /auth/logout` - Logout current user

### User Data

- `GET /api/user` - Get current authenticated user
- `GET /api/users` - Get all users (for demo purposes)

### Health

- `GET /health` - Check server and database status

## Frontend Integration

See `../neon-auth-demo/` for a complete frontend example.

The frontend should:
1. Redirect users to `/auth/{provider}` to initiate login
2. After successful login, users are redirected to your frontend
3. Make authenticated requests to `/api/user` with `credentials: 'include'`

## Testing

### Test Health Endpoint

```bash
curl http://localhost:3001/health
```

### Test Authentication (in browser)

1. Open `http://localhost:3001/auth/google` (or facebook/apple)
2. Complete OAuth flow
3. You'll be redirected to your frontend

### Test API (with session cookie)

```bash
# Get current user (requires session cookie from browser)
curl http://localhost:3001/api/user --cookie "connect.sid=..."
```

## Database Schema

The schema creates two tables:

- **users** - Stores user profiles from OAuth providers
- **sessions** - Manages user sessions

See `schema.sql` for full details.

## Security Notes

- ⚠️ **Production**: Change `SESSION_SECRET` to a strong random string
- ⚠️ **Production**: Use HTTPS for all OAuth callbacks
- ⚠️ **Production**: Remove `/api/users` endpoint or add authentication
- ⚠️ **Production**: Set `NODE_ENV=production` for secure cookies

## Troubleshooting

### "Cannot find module" errors

Make sure you've run `npm install` from the project root.

### OAuth redirect errors

- Verify callback URLs match exactly in OAuth provider settings
- Check that `FRONTEND_URL` in `.env` matches your frontend URL
- Ensure OAuth credentials are correct

### Database connection errors

- Verify `DATABASE_URL` is correct
- Make sure schema has been created (run `schema.sql`)
- Check Neon console for database status

### Session not persisting

- Ensure `credentials: 'include'` in frontend fetch requests
- Check that CORS is configured correctly
- Verify `SESSION_SECRET` is set

## Next Steps

- Add email/password authentication
- Implement JWT tokens instead of sessions
- Add role-based access control
- Implement password reset flow
- Add two-factor authentication

