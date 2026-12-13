import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import API from '../utils/api';

const CATEGORIES_STORAGE_KEY = 'library_categories_v1';

const getCachedCategories = () => {
  try {
    const raw = sessionStorage.getItem(CATEGORIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const BookCatalog = () => {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [categories, setCategories] = useState(getCachedCategories);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [favorites, setFavorites] = useState([]);
  const abortRef = useRef(null);
  const hasLoadedBooksRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const stored = localStorage.getItem('favorites');
    if (stored) {
      setFavorites(JSON.parse(stored));
    }
  }, []);

  const toggleFavorite = useCallback((book) => {
    let updated;
    if (favorites.some(f => f.id === book.id)) {
      updated = favorites.filter(f => f.id !== book.id);
    } else {
      updated = [...favorites, book];
    }
    setFavorites(updated);
    localStorage.setItem('favorites', JSON.stringify(updated));
  }, [favorites]);

  const fetchCategories = useCallback(async () => {
    try {
      const { data } = await API.get('/categories');
      setCategories(data.data);
      try {
        sessionStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(data.data));
      } catch {
        // Ignore storage quota errors
      }
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  }, []);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const fetchBooks = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (!hasLoadedBooksRef.current) {
      setLoading(true);
    } else {
      setIsRefreshing(true);
    }

    try {
      const { data } = await API.get('/books', {
        signal: controller.signal,
        params: {
          search: debouncedSearch,
          category,
          page,
          limit: 6,
          compact: '1'
        }
      });
      hasLoadedBooksRef.current = true;
      setBooks(data.data);
      setTotalPages(data.pages);
    } catch (err) {
      if (err.name !== 'CanceledError' && err.code !== 'ERR_CANCELED') {
        console.error('Error fetching books:', err);
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        setIsRefreshing(false);
      }
    }
  }, [debouncedSearch, category, page]);

  useEffect(() => {
    fetchBooks();
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, [fetchBooks]);

  return (
    <div className="min-h-screen bg-[#f7f8fc] font-sans pb-12">
      <main className="max-w-6xl mx-auto p-6">
        <div className="mb-10 text-center lg:text-left">
          <h1 className="text-4xl font-bold text-[#2c3e50] mb-2">Book Collection</h1>
          <p className="text-[#607d8b]">Browse and discover your next favorite read.</p>
        </div>


        <div className="mb-8 flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
            <input 
              id="catalog-search"
              name="search"
              type="text" 
              placeholder="Search by title or ISBN..." 
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              aria-label="Search by title or ISBN"
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#1a237e]/50"
            />
          </div>
          <select 
            id="catalog-category"
            name="category"
            value={category}
            onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            aria-label="Filter by category"
            className="px-4 py-2 rounded-lg border border-gray-300 bg-white min-w-[200px] focus:outline-none focus:ring-2 focus:ring-[#1a237e]/50"
          >
            <option value="">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
        </div>


        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 animate-pulse">
                <div className="w-full h-48 bg-gray-200 rounded-lg mb-4" />
                <div className="h-5 bg-gray-200 rounded w-3/4 mb-2" />
                <div className="h-4 bg-gray-100 rounded w-1/2 mb-4" />
                <div className="flex justify-between items-center">
                  <div className="h-5 bg-gray-100 rounded-full w-20" />
                  <div className="h-4 bg-gray-100 rounded w-24" />
                </div>
              </div>
            ))}
          </div>
        ) : books.length > 0 ? (
          <>
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 transition-opacity duration-200 ${isRefreshing ? 'opacity-60' : 'opacity-100'}`}>
              {books.map(book => (
                <div key={book.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 hover:shadow-md transition-shadow group relative">
                  <button
                    onClick={() => toggleFavorite(book)}
                    className="absolute top-4 right-4 bg-white/90 hover:bg-white text-lg p-1.5 rounded-full shadow-sm hover:scale-110 active:scale-95 transition-all z-10 cursor-pointer"
                    title={favorites.some(f => f.id === book.id) ? "Remove from wishlist" : "Add to wishlist"}
                  >
                    {favorites.some(f => f.id === book.id) ? '❤️' : '🤍'}
                  </button>
                  <div className="w-full h-48 bg-gray-50 rounded-lg mb-4 flex items-center justify-center text-gray-400 group-hover:bg-gray-100 transition-colors overflow-hidden">
                    {book.coverImage ? (
                       <img 
                        src={`${import.meta.env.VITE_API_URL || 'http://localhost:5000'}${book.coverImage}`} 
                        alt={book.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover rounded-lg" 
                      />
                    ) : (
                      <span className="text-5xl opacity-50">📖</span>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-[#1a237e] mb-1 line-clamp-1">{book.title}</h2>
                  <p className="text-[#607d8b] mb-4 text-sm">by {book.author?.name || 'Unknown Author'}</p>
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold px-2 py-1 bg-[#e8eaf6] text-[#1a237e] rounded-full">
                      {book.category?.name || 'Uncategorized'}
                    </span>
                    <Link to={`/book/${book.id}`} className="text-[#009688] font-bold hover:text-[#00796b] transition-colors text-sm">
                      View Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>


            {totalPages > 1 && (
              <div className="mt-12 flex justify-center items-center gap-2">
                <button 
                  disabled={page === 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
                >
                  Previous
                </button>
                <span className="text-[#607d8b] text-sm font-medium">
                  Page {page} of {totalPages}
                </span>
                <button 
                  disabled={page === totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="px-4 py-2 rounded-lg border border-gray-300 disabled:opacity-50 hover:bg-gray-50 transition-colors"
                >
                  Next
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-20 bg-white rounded-xl border border-dashed border-gray-300">
            <span className="text-4xl mb-4 block">🔍</span>
            <h3 className="text-xl font-bold text-[#2c3e50]">No books found</h3>
            <p className="text-[#607d8b]">Try adjusting your search or filters.</p>
          </div>
        )}
      </main>
    </div>
  );
};

export default BookCatalog;
