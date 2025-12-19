-- Neon Database Schema
-- Run this SQL in your Neon SQL Editor to create the initial tables

-- Create items table
CREATE TABLE IF NOT EXISTS items (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create index on created_at for faster sorting
CREATE INDEX IF NOT EXISTS idx_items_created_at ON items(created_at DESC);

-- Insert some sample data
INSERT INTO items (title, description) VALUES
    ('Welcome to Neon', 'This is your first item stored in Neon Postgres!'),
    ('Serverless Postgres', 'Neon provides serverless Postgres with automatic scaling'),
    ('Get Started', 'You can now use this database in your applications')
ON CONFLICT DO NOTHING;

