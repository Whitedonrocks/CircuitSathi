import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, PackageSearch, LayoutGrid, List, X } from 'lucide-react';
import { listingsApi } from '../api';
import ListingCard from '../components/catalog/ListingCard';
import FilterPanel from '../components/catalog/FilterPanel';
import EmptyState from '../components/common/EmptyState';
import AnimatedTabs from '../components/common/AnimatedTabs';
import { usePreferences } from '../context/PreferencesContext';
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

const FILTER_LABELS = {
  q: 'Search',
  category: 'Category',
  type: 'Type',
  condition: 'Condition',
  logicVoltage: 'Voltage',
  interface: 'Interface',
  minPrice: 'Min NPR',
  maxPrice: 'Max NPR',
};

export default function CatalogPage() {
  usePageTitle('Marketplace Catalog', 'Search and filter Arduino, ESP32, sensors, displays, and electronics rentals in Nepal.');
  const { prefs, updatePref } = usePreferences();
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

  const view = prefs.catalogView || 'grid';

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    const catParam = searchParams.get('category') || '';
    if (qParam !== filters.q || (catParam && catParam !== filters.category)) {
      setFilters((prev) => ({
        ...prev,
        q: qParam,
        ...(catParam ? { category: catParam } : {}),
        page: 1,
      }));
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

  const activeChips = Object.entries(FILTER_LABELS)
    .filter(([key]) => Boolean(filters[key]))
    .map(([key, label]) => ({
      key,
      label,
      value: key === 'logicVoltage' ? `${filters[key]}V` : key === 'interface' ? filters[key].toUpperCase() : filters[key],
    }));

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight">Marketplace Catalog</h1>
          <p className="text-sm text-base-content/70 tabular-nums">
            {pagination.total} approved, in-stock listing(s)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <label className="input input-sm input-bordered rounded-full bg-base-200/60 border-base-300/60 flex items-center gap-2 flex-1 sm:w-64">
            <Search className="size-4 text-base-content/50 shrink-0" aria-hidden="true" />
            <input
              type="search"
              className="grow bg-transparent outline-none"
              placeholder="Filter by keyword..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
              aria-label="Filter by keyword"
            />
          </label>

          <select
            className="select select-sm select-bordered rounded-full bg-base-200/60 border-base-300/60"
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value, page: 1 })}
            aria-label="Sort listings"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <div className="inline-flex items-center rounded-full bg-base-200/80 p-1 gap-1">
            <button
              type="button"
              className={`btn btn-xs btn-circle tactile ${view === 'grid' ? 'btn-primary shadow-sm' : 'btn-ghost'}`}
              onClick={() => updatePref('catalogView', 'grid')}
              aria-label="Grid view"
              title="Grid view"
            >
              <LayoutGrid className="size-3.5" />
            </button>
            <button
              type="button"
              className={`btn btn-xs btn-circle tactile ${view === 'list' ? 'btn-primary shadow-sm' : 'btn-ghost'}`}
              onClick={() => updatePref('catalogView', 'list')}
              aria-label="List view"
              title="List view"
            >
              <List className="size-3.5" />
            </button>
          </div>

          <button
            type="button"
            className="btn-arch lg:hidden !py-1.5"
            onClick={() => setShowMobileFilters((v) => !v)}
          >
            <SlidersHorizontal className="size-3.5" /> Filters
          </button>
        </div>
      </div>

      {/* Quick-filter tabs so users see individual Buy/Rent parts immediately */}
      <AnimatedTabs
        variant="underline"
        ariaLabel="Quick catalog filters"
        activeId={
          filters.category
            ? `cat:${filters.category}`
            : filters.type === 'sale'
              ? 'type:sale'
              : filters.type === 'rent'
                ? 'type:rent'
                : 'all'
        }
        onChange={(id) => {
          if (id === 'all') setFilters({ ...filters, category: '', type: '', page: 1 });
          else if (id === 'type:sale') setFilters({ ...filters, category: '', type: 'sale', page: 1 });
          else if (id === 'type:rent') setFilters({ ...filters, category: '', type: 'rent', page: 1 });
          else if (id.startsWith('cat:')) {
            setFilters({ ...filters, category: id.slice(4), type: '', page: 1 });
          }
        }}
        tabs={[
          { id: 'all', label: 'All Parts' },
          { id: 'type:sale', label: 'Buy' },
          { id: 'type:rent', label: 'Rent' },
          { id: 'cat:Microcontroller Board', label: 'Boards' },
          { id: 'cat:Sensor', label: 'Sensors' },
          { id: 'cat:Display', label: 'Displays' },
          { id: 'cat:Actuator', label: 'Actuators' },
          { id: 'cat:Communication', label: 'Communication' },
          { id: 'cat:Accessory', label: 'Accessories' },
        ]}
      />

      {/* Active filter chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setFilters({ ...filters, [chip.key]: '', page: 1 })}
              className="rounded-full bg-primary/10 text-primary hover:bg-error/15 hover:text-error inline-flex items-center gap-1.5 py-1 px-3 text-xs transition-colors tactile cursor-pointer"
              aria-label={`Remove filter ${chip.label}`}
            >
              <span>{chip.label}: <strong>{chip.value}</strong></span>
              <X className="size-3" />
            </button>
          ))}
          <button type="button" onClick={handleReset} className="btn btn-ghost btn-xs">
            Clear all
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        <aside className={`${showMobileFilters ? 'block' : 'hidden'} lg:block lg:col-span-1`}>
          <FilterPanel filters={filters} onChange={setFilters} onReset={handleReset} />
        </aside>

        <section className="lg:col-span-3 space-y-6">
          {loading ? (
            <div className={view === 'list' ? 'space-y-4' : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6'}>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className={`skeleton rounded-2xl w-full ${view === 'list' ? 'h-32' : 'h-72'}`} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No matching listings found"
              description="Try loosening your voltage, interface, or price filters."
              action={
                <button type="button" onClick={handleReset} className="btn-arch">
                  Reset Filters
                </button>
              }
            />
          ) : (
            <>
              <div className={view === 'list' ? 'space-y-4' : 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6'}>
                {items.map((listing) => (
                  <ListingCard key={listing._id} listing={listing} view={view} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="flex justify-center pt-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-base-200/70 p-1">
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost rounded-full tactile"
                      disabled={pagination.page <= 1}
                      onClick={() => setFilters({ ...filters, page: pagination.page - 1 })}
                    >
                      Prev
                    </button>
                    <span className="px-3 text-xs font-mono tabular-nums text-base-content/75">
                      Page {pagination.page} / {pagination.totalPages}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost rounded-full tactile"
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
