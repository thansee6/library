const { Category } = require('../models');
const cache = require('../utils/cache');

const CATEGORIES_CACHE_KEY = 'categories:all';
const CATEGORIES_TTL_MS = 120 * 1000;

exports.getCategories = async (req, res) => {
  try {
    const cached = cache.get(CATEGORIES_CACHE_KEY);
    if (cached) {
      res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
      return res.json(cached);
    }

    const categories = await Category.findAll({ order: [['name', 'ASC']] });
    const payload = { success: true, data: categories };
    cache.set(CATEGORIES_CACHE_KEY, payload, CATEGORIES_TTL_MS);
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createCategory = async (req, res) => {
  try {
    const category = await Category.create(req.body);
    cache.invalidatePrefix('categories:');
    cache.invalidatePrefix('books:');
    res.status(201).json({ success: true, data: category });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateCategory = async (req, res) => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    await category.update(req.body);
    cache.invalidatePrefix('categories:');
    cache.invalidatePrefix('books:');
    res.json({ success: true, data: category });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByPk(req.params.id);
    if (!category) return res.status(404).json({ success: false, message: 'Category not found' });
    await category.destroy();
    cache.invalidatePrefix('categories:');
    cache.invalidatePrefix('books:');
    res.json({ success: true, message: 'Category removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
