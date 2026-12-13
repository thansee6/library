const { Book, Author, Category } = require('../models');
const { Op } = require('sequelize');
const cache = require('../utils/cache');

const ALLOWED_SORT_FIELDS = new Set(['createdAt', 'title', 'publicationYear', 'stock', 'availableStock']);
const BOOKS_CACHE_TTL_MS = 60 * 1000;

exports.getBooks = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      category = '',
      author = '',
      sortBy = 'createdAt',
      order = 'DESC',
      compact = ''
    } = req.query;

    const parsedPage = Math.max(1, parseInt(page, 10) || 1);
    const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (parsedPage - 1) * parsedLimit;
    const safeSortBy = ALLOWED_SORT_FIELDS.has(sortBy) ? sortBy : 'createdAt';
    const safeOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const normalizedSearch = String(search).trim();

    const cacheKey = `books:list:${parsedPage}:${parsedLimit}:${normalizedSearch.toLowerCase()}:${category}:${author}:${safeSortBy}:${safeOrder}:${compact}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return res.json(cached);
    }

    const where = {};
    if (normalizedSearch) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${normalizedSearch}%` } },
        { isbn: { [Op.iLike]: `%${normalizedSearch}%` } }
      ];
    }

    if (category) where.categoryId = category;
    if (author) where.authorId = author;

    const queryOptions = {
      where,
      limit: parsedLimit,
      offset,
      order: [[safeSortBy, safeOrder]],
      include: [
        { model: Author, as: 'author', attributes: ['name', 'id'] },
        { model: Category, as: 'category', attributes: ['name', 'id'] }
      ]
    };

    if (compact === '1' || compact === 'true') {
      queryOptions.attributes = ['id', 'title', 'isbn', 'publicationYear', 'stock', 'availableStock', 'coverImage', 'authorId', 'categoryId', 'createdAt'];
    }

    const [count, rows] = await Promise.all([
      Book.count({ where }),
      Book.findAll(queryOptions)
    ]);

    const payload = {
      success: true,
      total: count,
      pages: Math.ceil(count / parsedLimit),
      currentPage: parsedPage,
      data: rows
    };

    cache.set(cacheKey, payload, BOOKS_CACHE_TTL_MS);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getBook = async (req, res) => {
  try {
    const cacheKey = `books:detail:${req.params.id}`;
    const cached = cache.get(cacheKey);
    if (cached) {
      res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
      return res.json(cached);
    }

    const book = await Book.findByPk(req.params.id, {
      include: [
        { model: Author, as: 'author' },
        { model: Category, as: 'category' }
      ]
    });
    if (!book) return res.status(404).json({ success: false, message: 'Book not found' });

    const payload = { success: true, data: book };
    cache.set(cacheKey, payload, BOOKS_CACHE_TTL_MS);
    res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
    res.json(payload);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createBook = async (req, res) => {
  try {
    const bookData = { ...req.body };
    if (req.file) {
      bookData.coverImage = `/uploads/books/${req.file.filename}`;
    }

    if (bookData.stock) {
      bookData.availableStock = bookData.stock;
    }
    const book = await Book.create(bookData);
    cache.invalidatePrefix('books:');
    res.status(201).json({ success: true, data: book });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateBook = async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ success: false, message: 'Book not found' });

    const bookData = { ...req.body };
    if (req.file) {
      bookData.coverImage = `/uploads/books/${req.file.filename}`;
    }

    await book.update(bookData);
    cache.invalidatePrefix('books:');
    res.json({ success: true, data: book });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteBook = async (req, res) => {
  try {
    const book = await Book.findByPk(req.params.id);
    if (!book) return res.status(404).json({ success: false, message: 'Book not found' });

    await book.destroy();
    cache.invalidatePrefix('books:');
    res.json({ success: true, message: 'Book removed' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
