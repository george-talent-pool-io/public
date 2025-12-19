# Neon Database Demo - Frontend

A simple, beautiful frontend that connects to the Neon backend API to demonstrate database operations.

## Features

- ✅ Real-time connection status indicator
- ✅ Add new items to the database
- ✅ View all items with timestamps
- ✅ Delete items
- ✅ Beautiful, responsive UI
- ✅ Error handling and notifications

## Setup

### 1. Start the Backend Server

First, make sure the Neon backend server is running (see `../neon-backend/README.md`):

```bash
npm run neon:server
```

The backend should be running on `http://localhost:3000`

### 2. Open the Demo

Simply open `index.html` in your browser, or use a local server:

```bash
# Using Python
python3 -m http.server 8080

# Using Node.js (http-server)
npx http-server -p 8080

# Using PHP
php -S localhost:8080
```

Then navigate to `http://localhost:8080` (or whatever port you chose).

## Usage

1. **Check Connection**: The status bar at the top shows if you're connected to the Neon database
2. **Add Items**: Fill in the form and click "Add Item"
3. **View Items**: All items are displayed below with their creation timestamps
4. **Delete Items**: Click the × button on any item to delete it

## Customization

### Change API URL

If your backend is running on a different URL, edit `app.js`:

```javascript
const API_URL = 'http://your-backend-url:port/api';
const HEALTH_URL = 'http://your-backend-url:port/health';
```

### Styling

All styles are in `styles.css`. The design uses a modern gradient theme that you can easily customize.

## Browser Compatibility

Works in all modern browsers that support:
- ES6 Modules
- Fetch API
- CSS Grid and Flexbox

## Next Steps

- Add edit functionality
- Add search/filter
- Add pagination for large datasets
- Add authentication
- Deploy to production

