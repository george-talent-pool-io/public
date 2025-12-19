# Complete Authentication Setup Guide

This guide will help you set up OAuth authentication with Google, Facebook, and Apple, storing user profiles in Neon Postgres.

## Overview

The authentication system consists of:
- **Backend Server** (`neon-auth/`) - Handles OAuth flows and database operations
- **Frontend Demo** (`neon-auth-demo/`) - Beautiful login page and dashboard
- **Neon Database** - Stores user profiles securely

## Step-by-Step Setup

### Step 1: Set Up Database Schema

1. Open your Neon console: [console.neon.tech](https://console.neon.tech)
2. Select your project
3. Open the **SQL Editor**
4. Copy the entire contents of `neon-auth/schema.sql`
5. Paste into the SQL Editor
6. Click **Run** to create the tables

You should see:
- ✅ `users` table created
- ✅ `sessions` table created
- ✅ Indexes created
- ✅ Triggers created

### Step 2: Install Dependencies

From the project root:

```bash
npm install
```

This installs:
- Express.js (web server)
- Passport.js (authentication)
- OAuth strategies (Google, Facebook, Apple)
- Neon serverless driver
- Session management

### Step 3: Configure Environment Variables

1. Navigate to `neon-auth` directory:
   ```bash
   cd neon-auth
   ```

2. Copy the example file:
   ```bash
   cp env.example .env
   ```

3. Edit `.env` and add your Neon connection string:
   ```env
   DATABASE_URL=postgresql://your-neon-connection-string
   SESSION_SECRET=generate-a-random-secret-here
   FRONTEND_URL=http://localhost:8080
   PORT=3001
   ```

### Step 4: Set Up OAuth Providers

You can set up one, two, or all three providers. The system works with any combination.

#### Google OAuth Setup

1. **Create Google Cloud Project**:
   - Go to [Google Cloud Console](https://console.cloud.google.com/)
   - Click "New Project"
   - Name it (e.g., "Neon Auth Demo")
   - Click "Create"

2. **Enable Google+ API**:
   - Go to "APIs & Services" → "Library"
   - Search for "Google+ API"
   - Click "Enable"

3. **Create OAuth Credentials**:
   - Go to "APIs & Services" → "Credentials"
   - Click "Create Credentials" → "OAuth client ID"
   - If prompted, configure OAuth consent screen first:
     - User Type: External
     - App name: "Neon Auth Demo"
     - Support email: Your email
     - Save and continue through scopes
   - Application type: **Web application**
   - Name: "Neon Auth Demo"
   - Authorized redirect URIs: `http://localhost:3001/auth/google/callback`
   - Click "Create"

4. **Add to .env**:
   ```env
   GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret-here
   GOOGLE_CALLBACK_URL=http://localhost:3001/auth/google/callback
   ```

#### Facebook OAuth Setup

1. **Create Facebook App**:
   - Go to [Facebook Developers](https://developers.facebook.com/)
   - Click "My Apps" → "Create App"
   - Choose "Consumer" app type
   - Fill in app details and create

2. **Add Facebook Login**:
   - In your app dashboard, find "Add Product"
   - Click "Set Up" on "Facebook Login"
   - Choose "Web" platform
   - Site URL: `http://localhost:8080`

3. **Configure Settings**:
   - Go to "Settings" → "Basic"
   - Add **App Domains**: `localhost`
   - Go to "Facebook Login" → "Settings"
   - Add **Valid OAuth Redirect URIs**: `http://localhost:3001/auth/facebook/callback`

4. **Get Credentials**:
   - Go to "Settings" → "Basic"
   - Copy **App ID** and **App Secret**

5. **Add to .env**:
   ```env
   FACEBOOK_APP_ID=your-app-id-here
   FACEBOOK_APP_SECRET=your-app-secret-here
   FACEBOOK_CALLBACK_URL=http://localhost:3001/auth/facebook/callback
   ```

#### Apple Sign In Setup

⚠️ **Note**: Apple Sign In requires an Apple Developer account ($99/year)

1. **Create App ID**:
   - Go to [Apple Developer](https://developer.apple.com/)
   - Certificates, Identifiers & Profiles
   - Identifiers → App IDs
   - Create new App ID with "Sign in with Apple" capability

2. **Create Services ID**:
   - Identifiers → Services IDs
   - Create new Services ID
   - Enable "Sign in with Apple"
   - Configure domains and redirect URLs

3. **Create Key**:
   - Keys → Create new key
   - Enable "Sign in with Apple"
   - Download the `.p8` key file
   - Note the Key ID

4. **Add to .env**:
   ```env
   APPLE_CLIENT_ID=your-services-id
   APPLE_TEAM_ID=your-team-id
   APPLE_KEY_ID=your-key-id
   APPLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----
   APPLE_CALLBACK_URL=http://localhost:3001/auth/apple/callback
   ```

   For `APPLE_PRIVATE_KEY`, paste the entire contents of the `.p8` file, including the header and footer, with `\n` for newlines.

### Step 5: Start the Auth Server

```bash
npm run neon:auth
```

You should see:
```
🔐 Neon Auth Server running on http://localhost:3001
📊 Health check: http://localhost:3001/health
🔑 Auth endpoints:
   - Google: http://localhost:3001/auth/google
   - Facebook: http://localhost:3001/auth/facebook
   - Apple: http://localhost:3001/auth/apple
```

### Step 6: Test the Server

Open in browser:
```
http://localhost:3001/health
```

You should see JSON with:
- `status: "healthy"`
- `database: "connected"`
- `auth: { google: true/false, facebook: true/false, apple: true/false }`

### Step 7: Start the Frontend Demo

1. **Start a local server** (in `neon-auth-demo` directory):
   ```bash
   python3 -m http.server 8080
   ```

2. **Open in browser**:
   ```
   http://localhost:8080
   ```

3. **Test login**:
   - Click a provider button (Google, Facebook, or Apple)
   - Complete OAuth flow
   - You'll be redirected to the dashboard
   - Your profile will be stored in Neon!

## Testing the Complete Flow

1. **Login**: Click "Continue with Google" (or other provider)
2. **OAuth**: Complete authentication with provider
3. **Dashboard**: See your profile and all users
4. **Database**: Check Neon console to see your user record

## Troubleshooting

### "Cannot find module 'passport'"

Run `npm install` from the project root.

### OAuth redirect errors

- **"redirect_uri_mismatch"**: Check that callback URLs match exactly in provider settings
- **"Invalid client"**: Verify client ID and secret are correct
- **CORS errors**: Ensure `FRONTEND_URL` in `.env` matches your frontend URL

### Database errors

- **"relation 'users' does not exist"**: Run `schema.sql` in Neon SQL Editor
- **Connection refused**: Check `DATABASE_URL` in `.env`
- **Authentication failed**: Verify Neon connection string is correct

### Session not working

- **Not staying logged in**: Check browser allows cookies
- **"Not authenticated"**: Verify `credentials: 'include'` in fetch requests
- **Session expires immediately**: Check `SESSION_SECRET` is set

## Production Deployment

Before deploying to production:

1. **Environment Variables**:
   - Use strong `SESSION_SECRET` (32+ random characters)
   - Set `NODE_ENV=production`
   - Use HTTPS URLs for all callbacks
   - Update OAuth provider redirect URIs

2. **Security**:
   - Remove or secure `/api/users` endpoint
   - Enable HTTPS only cookies
   - Add rate limiting
   - Implement CSRF protection

3. **Database**:
   - Use connection pooling
   - Set up database backups
   - Monitor query performance

## Next Steps

- ✅ Add email/password authentication
- ✅ Implement password reset
- ✅ Add two-factor authentication
- ✅ Create admin panel
- ✅ Add user roles and permissions
- ✅ Implement JWT tokens
- ✅ Add social profile linking

## Resources

- [Neon Documentation](https://neon.tech/docs)
- [Passport.js Documentation](http://www.passportjs.org/)
- [Google OAuth Guide](https://developers.google.com/identity/protocols/oauth2)
- [Facebook Login Guide](https://developers.facebook.com/docs/facebook-login/web)
- [Apple Sign In Guide](https://developer.apple.com/sign-in-with-apple/)

Happy authenticating! 🔐

