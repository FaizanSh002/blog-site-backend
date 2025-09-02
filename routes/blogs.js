const express = require('express');
const router = express.Router();
const db = require('../database');

// ✅ Helper to build WHERE clause
function buildWhereClause({ search, category, type }) {
  let whereClause = "WHERE 1=1";
  const params = [];

  if (type) {
    whereClause += " AND blogs.type = ?";
    params.push(type);
  }

  if (search) {
    whereClause += " AND (blogs.title LIKE ? OR blogs.excerpt LIKE ?)";
    params.push(`%${search}%`, `%${search}%`);
  }

  if (category && category !== "All") {
    whereClause += " AND categories.name = ?";
    params.push(category);
  }

  return { whereClause, params };
}

// ✅ GET blogs (supports pagination + search + category + type)
router.get("/", (req, res) => {
  let { page = 1, limit = 10, search = "", category = "All", type = "" } = req.query;
  page = parseInt(page);
  limit = parseInt(limit);
  const offset = (page - 1) * limit;

  const { whereClause, params } = buildWhereClause({ search, category, type });

  const query = `
    SELECT blogs.*, categories.name as categoryName
    FROM blogs
    LEFT JOIN categories ON blogs.categoryId = categories.id
    ${whereClause}
    ORDER BY blogs.createdAt DESC
    LIMIT ? OFFSET ?
  `;

  db.all(query, [...params, limit, offset], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });

    db.get(
      `
      SELECT COUNT(*) as count
      FROM blogs
      LEFT JOIN categories ON blogs.categoryId = categories.id
      ${whereClause}
      `,
      params,
      (err2, countRow) => {
        if (err2) return res.status(500).json({ error: err2.message });

        res.json({
          data: rows,
          total: countRow.count,
          totalPages: Math.ceil(countRow.count / limit),
          currentPage: page,
        });
      }
    );
  });
});

// Get related blogs by category with pagination
router.get('/related/:categoryId', (req, res) => {
  const categoryId = req.params.categoryId;
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 6; // default 6 per page
  const offset = (page - 1) * limit;

  // First count total blogs
  db.get(
    "SELECT COUNT(*) as count FROM blogs WHERE categoryId = ?",
    [categoryId],
    (err, countRow) => {
      if (err) return res.status(500).json({ error: err.message });

      const totalItems = countRow.count;
      const totalPages = Math.ceil(totalItems / limit);

      // Fetch paginated results
      db.all(
        "SELECT * FROM blogs WHERE categoryId = ? ORDER BY createdAt DESC LIMIT ? OFFSET ?",
        [categoryId, limit, offset],
        (err2, rows) => {
          if (err2) return res.status(500).json({ error: err2.message });

          rows.forEach((r) => {
            r.tags = r.tags ? JSON.parse(r.tags) : [];
          });

          res.json({
            data: rows,
            pagination: {
              currentPage: page,
              totalPages,
              totalItems,
              limit,
            },
          });
        }
      );
    }
  );
});


// Get blogs by type with pagination
router.get('/type/:type', (req, res) => {
  const { type } = req.params;
  const validTypes = ['Banner', 'Latest', 'Other'];

  if (!validTypes.includes(type)) {
    return res.status(400).json({ error: 'Invalid type' });
  }

  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
  const offset = (page - 1) * limit;

  db.get(`SELECT COUNT(*) as count FROM blogs WHERE type = ?`, [type], (err, countRow) => {
    if (err) return res.status(500).json({ error: err.message });

    db.all(
      `SELECT blogs.*, categories.name as categoryName 
       FROM blogs 
       LEFT JOIN categories ON blogs.categoryId = categories.id
       WHERE blogs.type = ?
       ORDER BY blogs.createdAt DESC
       LIMIT ? OFFSET ?`,
      [type, limit, offset],
      (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });

        res.json({
          total: countRow.count,
          page,
          limit,
          totalPages: Math.ceil(countRow.count / limit),
          data: rows
        });
      }
    );
  });
});



// Get blog by ID
router.get('/:id', (req, res) => {
    db.get('SELECT * FROM blogs WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Blog not found' });
        res.json(row);
    });
});

// Get blog by slug
router.get('/slug/:slug', (req, res) => {
  db.get('SELECT * FROM blogs WHERE slug = ?', [req.params.slug], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Blog not found' });

    // Parse tags from string to array
    row.tags = row.tags ? JSON.parse(row.tags) : [];

    res.json(row);
  });
});


// Create blog
router.post('/', (req, res) => {
    const {
        slug, title, excerpt, content, thumbnail, bannerImage,
        author, publishDate, readTime, categoryId, tags, type
    } = req.body;

    const validTypes = ['Banner', 'Latest', 'Other'];
    const blogType = validTypes.includes(type) ? type : 'Other';

    db.run(
        `INSERT INTO blogs 
        (slug, title, excerpt, content, thumbnail, bannerImage, author, publishDate, readTime, categoryId, tags, type, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
        [slug, title, excerpt, content, thumbnail, bannerImage, author, publishDate, readTime, categoryId, JSON.stringify(tags), blogType],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.status(201).json({ id: this.lastID, ...req.body, type: blogType });
        }
    );
});

// Update blog
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const {
    slug, title, excerpt, content, thumbnail, bannerImage,
    author, publishDate, readTime, categoryId, tags, type
  } = req.body;

  const validTypes = ['Banner', 'Latest', 'Other'];
  const blogType = validTypes.includes(type) ? type : 'Other';

  const query = `
    UPDATE blogs SET
      slug = ?, 
      title = ?, 
      excerpt = ?, 
      content = ?, 
      thumbnail = ?, 
      bannerImage = ?, 
      author = ?, 
      publishDate = ?, 
      readTime = ?, 
      categoryId = ?, 
      tags = ?, 
      type = ?
    WHERE id = ?
  `;

  const values = [
    slug, title, excerpt, content, thumbnail, bannerImage,
    author, publishDate, readTime, categoryId, JSON.stringify(tags), blogType, id
  ];

  db.run(query, values, function (err) {
    if (err) return res.status(500).json({ error: err.message });

    if (this.changes === 0) {
      return res.status(404).json({ error: "Blog not found" });
    }

    res.json({ id, ...req.body, type: blogType });
  });
});


// Update blog
router.delete('/:id', (req, res) => {
    db.get('SELECT type FROM blogs WHERE id = ?', [req.params.id], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (!row) return res.status(404).json({ error: 'Blog not found' });

        if (row.type === 'Banner' || row.type === 'Latest') {
            // Change to Normal instead of deleting
            db.run('UPDATE blogs SET type = ? WHERE id = ?', ['Normal', req.params.id], function (err) {
                if (err) return res.status(500).json({ error: err.message });
                res.json({ message: `Blog type changed to Normal instead of deleting`, id: req.params.id });
            });
        } else {
            // Normal blogs → delete permanently
            db.run('DELETE FROM blogs WHERE id = ?', [req.params.id], function (err) {
                if (err) return res.status(500).json({ error: err.message });
                if (this.changes === 0) return res.status(404).json({ error: 'Blog not found' });
                res.json({ message: 'Blog deleted successfully', id: req.params.id });
            });
        }
    });
});




// Delete blog
// router.delete('/:id', (req, res) => {
//     db.run('DELETE FROM blogs WHERE id = ?', [req.params.id], function (err) {
//         if (err) return res.status(500).json({ error: err.message });
//         if (this.changes === 0) return res.status(404).json({ error: 'Blog not found' });
//         res.json({ message: 'Blog deleted successfully' });
//     });
// });

module.exports = router;
