const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./blog.db', (err) => {
    if (err) {
        console.error('Database opening error:', err);
    } else {
        console.log('✅ Connected to SQLite database');
    }
});

db.configure("busyTimeout", 5000);

// Create Categories table
db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT
)`);

// Create Blogs table
db.run(`CREATE TABLE IF NOT EXISTS blogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    excerpt TEXT,
    content TEXT,
    thumbnail TEXT,
    bannerImage TEXT,
    author TEXT,
    publishDate TEXT,
    readTime INTEGER,
    categoryId INTEGER,
    tags TEXT,
    FOREIGN KEY (categoryId) REFERENCES categories (id)
)`);

module.exports = db;
