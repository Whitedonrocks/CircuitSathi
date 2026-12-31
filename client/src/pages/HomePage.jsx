import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, ShieldCheck, Repeat, ArrowRight, Wrench, Search } from 'lucide-react';
import { listingsApi } from '../api';
import ListingCard from '../components/catalog/ListingCard';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import { usePageTitle } from '../hooks/usePageTitle';

export default function HomePage() {
  usePageTitle('Buy, Sell & Rent Electronics Parts in Nepal');
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listingsApi
      .search({ sort: 'rating', limit: 8 })
      .then((res) => setFeatured(res.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="bg-base-200 border-b border-base-300">
        <div className="max-w-7xl mx-auto px-4 py-14 lg:py-20 grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-5">
            <span className="badge badge-primary badge-outline text-xs font-medium">
              Nepal&apos;s Student Electronics Exchange · NPR
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Build circuits safely. Buy or rent parts from fellow students.
            </h1>
            <p className="text-base-content/75 text-base max-w-xl">
              Stop guessing pinouts or buying expensive boards for a single semester. Check logic voltage, shared I2C/SPI pins, addresses, and 5V/3.3V current limits automatically before adding to cart.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/kit-builder" className="btn btn-primary gap-2">
                <Wrench className="w-4 h-4" /> Open Kit Builder
              </Link>
              <Link to="/catalog" className="btn btn-outline gap-2">
                <Search className="w-4 h-4" /> Browse Marketplace
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="card bg-base-100 border border-base-300 p-5 space-y-2">
              <Cpu className="w-7 h-7 text-primary" />
              <h2 className="font-bold text-base">Automated Kit Check</h2>
              <p className="text-sm text-base-content/70">
                Catches 5V vs 3.3V mismatches, pin shortages, I2C address collisions, and rail overloads.
              </p>
            </div>
            <div className="card bg-base-100 border border-base-300 p-5 space-y-2">
              <Repeat className="w-7 h-7 text-secondary" />
              <h2 className="font-bold text-base">Buy or Rent Flexibly</h2>
              <p className="text-sm text-base-content/70">
                Rent Arduino, ESP32, or Pico kits for a semester with refundable deposits and overlap blocking.
              </p>
            </div>
            <div className="card bg-base-100 border border-base-300 p-5 space-y-2">
              <ShieldCheck className="w-7 h-7 text-success" />
              <h2 className="font-bold text-base">Simulated Escrow Trust</h2>
              <p className="text-sm text-base-content/70">
                Seller funds stay held until handover receipt is confirmed or disputes are resolved by Admin.
              </p>
            </div>
            <div className="card bg-base-100 border border-base-300 p-5 space-y-2">
              <Wrench className="w-7 h-7 text-accent" />
              <h2 className="font-bold text-base">Datasheet-Verified</h2>
              <p className="text-sm text-base-content/70">
                25+ student-favorite boards &amp; sensors curated strictly by Admin with REQ-52 safety screening.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="max-w-7xl mx-auto px-4 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold">Popular Student Listings</h2>
            <p className="text-sm text-base-content/70">Admin-moderated, in-stock components ready for sale or rent.</p>
          </div>
          <Link to="/catalog" className="btn btn-ghost btn-sm gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton h-64 w-full rounded-box" />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="alert">No approved listings yet. Check back soon or list your spare parts!</div>
        )}

        <SafetyDisclaimer compact />
      </section>
    </div>
  );
}
