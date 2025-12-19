# Neon Database Backend

A simple Express.js backend server that connects to Neon Postgres and provides REST API endpoints.

## Prerequisites

1. **Node.js** (v18 or higher)
2. **A Neon account** - Sign up at [neon.tech](https://neon.tech)

## Quick Start

### 1. Create a Neon Database

1. Go to [console.neon.tech](https://console.neon.tech)
2. Sign up or log in
3. Create a new project
4. Copy your connection string (it looks like: `postgresql://user:password@host.neon.tech/dbname?sslmode=require`)

### 2. Set Up the Database Schema

1. In the Neon console, open the SQL Editor
2. Copy and paste the contents of `schema.sql`
3. Run the SQL to create the `items` table and sample data

### 3. Configure Environment Variables

1. Copy `env.example` to `.env`:
   ```bash
   cp env.example .env
   ```

2. Edit `.env` and add your Neon connection string:
   ```
   DATABASE_URL=postgresql://your-connection-string-here
   PORT=3000
   ```

### 4. Install Dependencies

From the project root:
```bash
npm install
```

### 5. Start the Server

```bash
npm run neon:server
```

Or for development with auto-reload:
```bash
npm run neon:dev
```

The server will start on `http://localhost:3000`

## API Endpoints

### Health Check
```
GET /health
```
Returns the database connection status.

### Get All Items
```
GET /api/items
```
Returns all items from the database.

### Get Single Item
```
GET /api/items/:id
```
Returns a specific item by ID.

### Create Item
```
POST /api/items
Content-Type: application/json

{
  "title": "My Item",
  "description": "Optional description"
}
```

### Update Item
```
PUT /api/items/:id
Content-Type: application/json

{
  "title": "Updated Title",
  "description": "Updated description"
}
```

### Delete Item
```
DELETE /api/items/:id
```

## Testing the API

You can test the API using curl or any HTTP client:

```bash
# Health check
curl http://localhost:3000/health

# Get all items
curl http://localhost:3000/api/items

# Create an item
curl -X POST http://localhost:3000/api/items \
  -H "Content-Type: application/json" \
  -d '{"title": "Test Item", "description": "This is a test"}'

# Get a specific item (replace 1 with actual ID)
curl http://localhost:3000/api/items/1

# Update an item
curl -X PUT http://localhost:3000/api/items/1 \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated Item", "description": "Updated description"}'

# Delete an item
curl -X DELETE http://localhost:3000/api/items/1
```

## Frontend Demo

See the `../neon-demo/` directory for a complete frontend example that uses this backend API.

## Troubleshooting

### Connection Issues

- Verify your `DATABASE_URL` is correct in `.env`
- Check that your Neon database is active (not paused)
- Ensure your IP is allowed (Neon allows all IPs by default)

### Port Already in Use

If port 3000 is already in use, change the `PORT` in your `.env` file.

### Module Not Found Errors

Make sure you've run `npm install` from the project root directory.

