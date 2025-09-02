const express = require('express');
const router = express.Router();
const db = require('../database');

// Helper: Validate integer ID
function isValidId(id) {
    return !isNaN(id) && Number.isInteger(Number(id)) && Number(id) > 0;
}

// Get all categories
router.get('/', (req, res) => {
    db.all('SELECT * FROM categories', [], (err, rows) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch categories', details: err.message });
        res.json({ success: true, data: rows });
    });
});

// Get single category by ID
router.get('/:id', (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid category ID' });
    }

    db.get('SELECT * FROM categories WHERE id = ?', [req.params.id , req.params.email], (err, row) => {
        if (err) return res.status(500).json({ error: 'Failed to fetch category', details: err.message });
        if (!row) return res.status(404).json({ error: 'Category not found' });
        res.json({ success: true, data: row });
    });
});

// Create category
router.post('/', (req, res) => {
    const name = req.body.name?.trim();
    const slug = req.body.slug?.trim();
    const description = req.body.description?.trim() || null;

    if (!name || !slug) {
        return res.status(400).json({ error: 'Name and slug are required' });
    }

    db.run(
        'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
        [name, slug, description],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(409).json({ error: 'Slug already exists' });
                }
                return res.status(500).json({ error: 'Failed to create category', details: err.message });
            }
            res.status(201).json({ success: true, data: { id: this.lastID, name, slug, description } });
        }
    );
});

// Update category
router.post('/:id', (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid category ID' });
    }

    const name = req.body.name?.trim();
    const slug = req.body.slug?.trim();
    const description = req.body.description?.trim() || null;

    if (!name || !slug) {
        return res.status(400).json({ error: 'Name and slug are required' });
    }

    db.run(
        'UPDATE categories SET name = ?, slug = ?, description = ? WHERE id = ?',
        [name, slug, description, req.params.id],
        function (err) {
            if (err) {
                if (err.message.includes('UNIQUE constraint failed')) {
                    return res.status(409).json({ error: 'Slug already exists' });
                }
                return res.status(500).json({ error: 'Failed to update category', details: err.message });
            }
            if (this.changes === 0) return res.status(404).json({ error: 'Category not found' });
            res.json({ success: true, data: { id: req.params.id, name, slug, description } });
        }
    );
});

// Delete category
router.delete('/:id', (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ error: 'Invalid category ID' });
    }

    db.run('DELETE FROM categories WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: 'Failed to delete category', details: err.message });
        if (this.changes === 0) return res.status(404).json({ error: 'Category not found' });
        res.json({ success: true, message: 'Category deleted successfully' });
    });
});

module.exports = router;
