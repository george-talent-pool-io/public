# Neon Auth Demo - Frontend

A beautiful, modern frontend demo for the Neon authentication system.

## Features

- 🎨 Modern, responsive UI
- 🔐 Login with Google, Facebook, or Apple
- 👤 User profile dashboard
- 📊 View all registered users
- 🔒 Secure session management

## Quick Start

### 1. Start the Auth Server

Make sure the Neon auth server is running:

```bash
npm run neon:auth
```

The server should be running on `http://localhost:3001`

### 2. Open the Demo

You can open the demo in several ways:

**Option 1: Direct file**
- Simply open `index.html` in your browser
- Note: Some browsers may block cookies for `file://` URLs

**Option 2: Local server (recommended)**
```bash
# Using Python
python3 -m http.server 8080

# Using Node.js (http-server)
npx http-server -p 8080

# Using PHP
php -S localhost:8080
```

Then navigate to `http://localhost:8080`

### 3. Configure API URL (if needed)

If your auth server is running on a different URL, edit `app.js` and `dashboard.js`:

```javascript
const AUTH_API_URL = 'http://your-server-url:port';
```

## Pages

### Login Page (`index.html`)

- Shows login buttons for Google, Facebook, and Apple
- Automatically redirects to dashboard if already logged in
- Displays error messages if authentication fails

### Dashboard (`dashboard.html`)

- Shows current user profile with:
  - Profile picture
  - Name and email
  - Provider (Google/Facebook/Apple)
  - Account creation date
  - Last login time
- Lists all users in the database
- Logout button

## How It Works

1. **Login Flow**:
   - User clicks a provider button
   - Redirected to auth server OAuth endpoint
   - Completes OAuth flow with provider
   - Redirected back to dashboard
   - Session cookie is set

2. **Session Management**:
   - Uses HTTP-only cookies for security
   - Session persists across page refreshes
   - Automatically redirects to login if not authenticated

3. **Data Storage**:
   - All user profiles stored in Neon Postgres
   - User data fetched from `/api/user` endpoint
   - All users visible in dashboard (for demo)

## Customization

### Styling

All styles are in `styles.css`. The design uses:
- Modern gradient backgrounds
- Card-based layout
- Smooth animations
- Responsive design

### Adding More Providers

To add more OAuth providers:
1. Configure provider in `neon-auth/server.js`
2. Add button in `index.html`
3. Add login function in `app.js`

## Browser Compatibility

Works in all modern browsers that support:
- ES6 Modules
- Fetch API with credentials
- CSS Grid and Flexbox
- LocalStorage (optional)

## Troubleshooting

### "Not authenticated" errors

- Make sure auth server is running
- Check that `AUTH_API_URL` matches your server
- Verify cookies are enabled in browser
- Check browser console for CORS errors

### OAuth redirects not working

- Verify callback URLs in OAuth provider settings
- Check that `FRONTEND_URL` in server `.env` matches your frontend URL
- Ensure OAuth credentials are configured

### Profile pictures not showing

- Some OAuth providers may not return profile pictures
- Check browser console for image loading errors
- Verify CORS settings allow image requests

## Next Steps

- Add user profile editing
- Implement user search/filter
- Add user activity tracking
- Create admin panel
- Add email verification

