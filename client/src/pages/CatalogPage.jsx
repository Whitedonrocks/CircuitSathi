import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, PackageSearch } from 'lucide-react';
import { listingsApi } from '../api';
import ListingCard from '../components/catalog/ListingCard';
import FilterPanel from '../components/catalog/FilterPanel';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import { usePageTitle } from '../hooks/usePageTitle';

const EMPTY_FILTERS = {
  q: '',
  category: '',
  type: '',
  condition: '',
  logicVoltage: '',
  interface: '',
  minPrice: '',
  maxPrice: '',
  sort: 'newest',
  page: 1,
};

export default function CatalogPage() {
  usePageTitle('Marketplace Catalog', 'Search and filter Arduino, ESP32, sensors, displays, and electronics rentals in Nepal.');
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    ...EMPTY_FILTERS,
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || '',
    type: searchParams.get('type') || '',
  });
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    if (qParam !== filters.q) {
      setFilters((prev) => ({ ...prev, q: qParam, page: 1 }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v != null)
    );
    listingsApi
      .search(params)
      .then((res) => {
        if (!active) return;
        setItems(res.data.data || []);
        setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [filters]);

  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Marketplace Catalog</h1>
          <p className="text-sm text-base-content/70">
            {pagination.total} approved, in-stock listing(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="join flex-1 sm:w-64">
            <input
              type="search"
              className="input input-sm input-bordered join-item w-full"
              placeholder="Filter by keyword..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
            />
            <span className="btn btn-sm join-item btn-square border-base-300 pointer-events-none">
              <Search className="w-4 h-4" />
            </span>
          </div>

          <select
            className="select select-sm select-bordered"
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
            aria-label="Sort listings"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <button
            type="button"
            className="btn btn-sm btn-outline lg:hidden gap-1"
            onClick={() => setShowMobileFilters((v) => !v)}
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <aside className={`${showMobileFilters ? 'block' : 'hidden'} lg:block lg:col-span-1`}>
          <FilterPanel filters={filters} onChange={setFilters} onReset={handleReset} />
        </aside>

        <section className="lg:col-span-3 space-y-6">
          {loading ? (
            <LoadingSpinner label="Searching listings..." />
          ) : items.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No matching listings found"
              description="Try loosening your voltage, interface, or price filters."
              action={
                <button type="button" onClick={handleReset} className="btn btn-sm btn-outline">
                  Reset Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {items.map((listing) => (
                  <ListingCard key={listing._id} listing={listing} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="flex justify-center pt-2">
                  <div className="join">
                    <button
                      type="button"
                      className="join-item btn btn-sm"
                      disabled={pagination.page <= 1}
                      onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
                    >
                      Prev
                    </button>
                    <button type="button" className="join-item btn btn-sm btn-disabled">
                      Page {pagination.page} / {pagination.totalPages}
                    </button>
                    <button
                      type="button"
                      className="join-item btn btn-sm"
                      disabled={pagination.page >= pagination.totalPages}
                      onClick={() => setFilters({ ...filters, page: pagination.page + 1 })}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
