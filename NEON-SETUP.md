# Getting Started with Neon

This guide will help you set up and use Neon (serverless Postgres) in this project.

## What is Neon?

Neon is a serverless Postgres database that:
- Scales automatically
- Has a generous free tier
- Provides instant branching (like Git for databases)
- Requires no server management

## Project Structure

```
neon-backend/          # Backend API server
  ├── server.js        # Express server with Neon connection
  ├── schema.sql       # Database schema to run in Neon
  ├── env.example      # Environment variables template
  └── README.md        # Backend documentation

neon-demo/             # Frontend demo application
  ├── index.html       # Main HTML file
  ├── app.js           # Frontend JavaScript
  ├── styles.css       # Styling
  └── README.md        # Frontend documentation
```

## Quick Start Guide

### Step 1: Create a Neon Account

1. Go to [neon.tech](https://neon.tech)
2. Sign up for a free account
3. Create a new project

### Step 2: Get Your Connection String

1. In the Neon console, go to your project
2. Click on "Connection Details" or "Connection String"
3. Copy the connection string (it looks like: `postgresql://user:pass@host.neon.tech/dbname?sslmode=require`)

### Step 3: Set Up the Database

1. In the Neon console, open the **SQL Editor**
2. Open `neon-backend/schema.sql` from this project
3. Copy and paste the SQL into the editor
4. Click "Run" to create the tables and sample data

### Step 4: Configure the Backend

1. Navigate to the `neon-backend` directory:
   ```bash
   cd neon-backend
   ```

2. Copy the environment example file:
   ```bash
   cp env.example .env
   ```

3. Edit `.env` and paste your Neon connection string:
   ```
   DATABASE_URL=postgresql://your-actual-connection-string-here
   PORT=3000
   ```

### Step 5: Install Dependencies

From the project root:
```bash
npm install
```

This will install:
- `@neondatabase/serverless` - Neon's serverless driver
- `express` - Web server framework
- `cors` - Cross-origin resource sharing
- `dotenv` - Environment variable management

### Step 6: Start the Backend Server

```bash
npm run neon:server
```

You should see:
```
🚀 Neon Backend Server running on http://localhost:3000
📊 Health check: http://localhost:3000/health
📝 API endpoints: http://localhost:3000/api/items
```

### Step 7: Test the Connection

Open your browser and visit:
```
http://localhost:3000/health
```

You should see a JSON response with `"status": "healthy"` and a database timestamp.

### Step 8: Try the Frontend Demo

1. Open `neon-demo/index.html` in your browser
   - Or use a local server: `python3 -m http.server 8080`
   - Then visit `http://localhost:8080`

2. The demo will:
   - Check the connection to your backend
   - Display existing items from the database
   - Allow you to add, view, and delete items

## API Examples

### Using curl

```bash
# Get all items
curl http://localhost:3000/api/items

# Create an item
curl -X POST http://localhost:3000/api/items \
  -H "Content-Type: application/json" \
  -d '{"title": "My First Item", "description": "Testing Neon!"}'

# Get a specific item
curl http://localhost:3000/api/items/1

# Update an item
curl -X PUT http://localhost:3000/api/items/1 \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated Item", "description": "New description"}'

# Delete an item
curl -X DELETE http://localhost:3000/api/items/1
```

### Using JavaScript (fetch)

```javascript
// Get all items
const response = await fetch('http://localhost:3000/api/items');
const items = await response.json();
console.log(items);

// Create an item
const newItem = await fetch('http://localhost:3000/api/items', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    title: 'My Item',
    description: 'Item description'
  })
});
```

## Common Issues

### "Cannot find module" errors

Make sure you've run `npm install` from the project root directory.

### Connection refused

- Make sure the backend server is running (`npm run neon:server`)
- Check that the port in `.env` matches what you're connecting to
- Verify your `DATABASE_URL` is correct

### Database connection errors

- Double-check your `DATABASE_URL` in `.env`
- Make sure your Neon database is active (not paused)
- Verify the schema has been created (run `schema.sql` in Neon SQL Editor)

### CORS errors in browser

The backend includes CORS middleware, but if you're connecting from a different origin, you may need to configure it in `server.js`.

## Next Steps

1. **Explore the Code**: Look at `neon-backend/server.js` to see how the Neon connection works
2. **Customize the Schema**: Modify `schema.sql` to add your own tables
3. **Build Your App**: Use the backend API in your own applications
4. **Learn More**: Check out [Neon's documentation](https://neon.tech/docs)

## Resources

- [Neon Documentation](https://neon.tech/docs)
- [Neon Console](https://console.neon.tech)
- [Neon Discord Community](https://discord.gg/neondatabase)
- [@neondatabase/serverless npm package](https://www.npmjs.com/package/@neondatabase/serverless)

## Support

If you run into issues:
1. Check the backend server logs
2. Verify your Neon connection string
3. Test the health endpoint: `http://localhost:3000/health`
4. Check the Neon console for database status

Happy coding! 🚀

