const { Author } = require('../models');
const cache = require('../utils/cache');

const AUTHORS_CACHE_KEY = 'authors:all';
const AUTHORS_TTL_MS = 120 * 1000;

exports.getAuthors = async (req, res) => {
  try {
    const cached = cache.get(AUTHORS_CACHE_KEY);
    if (cached) {
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json(cached);
    }

    const authors = await Author.findAll({ order: [['name', 'ASC']] });
    const payload = { success: true, data: authors };
    cache.set(AUTHORS_CACHE_KEY, payload, AUTHORS_TTL_MS);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createAuthor = async (req, res) => {
  try {
    const author = await Author.create(req.body);
    cache.invalidatePrefix('authors:');
    cache.invalidatePrefix('books:');
    res.status(201).json({ success: true, data: author });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateAuthor = async (req, res) => {
  try {
    const author = await Author.findByPk(req.params.id);
    if (!author) return res.status(404).json({ success: false, message: 'Author not found' });
    await author.update(req.body);
    cache.invalidatePrefix('authors:');
    cache.invalidatePrefix('books:');
    res.json({ success: true, data: author });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteAuthor = async (req, res) => {
  try {
    const author = await Author.findByPk(req.params.id);
    if (!author) return res.status(404).json({ success: false, message: 'Author not found' });
    await author.destroy();
    cache.invalidatePrefix('authors:');
    cache.invalidatePrefix('books:');
    res.json({ success: true, message: 'Author removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
