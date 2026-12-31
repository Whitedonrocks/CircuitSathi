import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  ShieldCheck,
  Repeat,
  ArrowRight,
  Wrench,
  Search,
  Zap,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Lightbulb,
  ShoppingCart,
} from 'lucide-react';
import { listingsApi } from '../api';
import ListingCard from '../components/catalog/ListingCard';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import { usePageTitle } from '../hooks/usePageTitle';

const CATEGORIES = [
  { label: 'Microcontrollers', value: 'Microcontroller Board' },
  { label: 'Sensors', value: 'Sensor' },
  { label: 'Displays', value: 'Display' },
  { label: 'Actuators', value: 'Actuator' },
  { label: 'Communication', value: 'Communication' },
  { label: 'Accessories', value: 'Accessory' },
];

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
    <div className="space-y-14">
      {/* Hero */}
      <section className="bg-base-200 bg-tech-grid border-b border-base-300">
        <div className="max-w-7xl mx-auto px-4 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 badge badge-primary badge-outline text-xs font-medium py-2.5 px-3">
              <Zap className="size-3.5" aria-hidden="true" />
              Nepal&apos;s Student Electronics Exchange · NPR
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight text-balance">
              Build circuits safely. Buy or rent parts from fellow students.
            </h1>
            <p className="text-base-content/75 text-base max-w-xl text-pretty">
              Check logic voltage, shared I2C/SPI pins, address collisions, and 5V/3.3V current limits automatically before adding a single component to your cart.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/kit-builder" className="btn btn-primary gap-2">
                <Wrench className="size-4" /> Open Kit Builder
              </Link>
              <Link to="/catalog" className="btn btn-outline border-base-300 bg-base-100 gap-2">
                <Search className="size-4" /> Browse Marketplace
              </Link>
            </div>

            <div className="flex flex-wrap gap-2 pt-3">
              {CATEGORIES.map((c) => (
                <Link
                  key={c.value}
                  to={`/catalog?category=${encodeURIComponent(c.value)}`}
                  className="btn btn-xs rounded-full bg-base-100 border border-base-300 hover:border-primary"
                >
                  {c.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Visual Workbench + Live Compatibility Preview Card */}
          <div className="lg:col-span-5 space-y-3">
            <div className="rounded-box overflow-hidden border border-base-300 shadow-md bg-base-100">
              <img
                src="/images/hero-workbench.jpg"
                alt="Student electronics workbench with Arduino, ESP32, breadboard, OLED display, and sensors"
                className="w-full h-48 sm:h-52 object-cover"
              />
            </div>

            <div className="card bg-base-100 border border-base-300 shadow-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-base-200 pb-2.5">
                <div>
                  <div className="text-xs text-base-content/60 font-medium">Sample Check Preview</div>
                  <div className="font-bold text-sm">ESP32 Flood &amp; Weather Node</div>
                </div>
                <span className="badge badge-error badge-sm gap-1">
                  <XCircle className="size-3" /> Incompatible
                </span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between rounded-lg bg-base-200 px-3 py-1.5">
                  <span className="font-medium">BMP280 Sensor (3.3V · I2C)</span>
                  <span className="inline-flex items-center gap-1 text-success font-semibold">
                    <CheckCircle2 className="size-3.5" /> Compatible
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-base-200 px-3 py-1.5">
                  <span className="font-medium">HC-SR04 Echo (5V logic)</span>
                  <span className="inline-flex items-center gap-1 text-error font-semibold">
                    <XCircle className="size-3.5" /> 5V → 3.3V Risk
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-base-200 px-3 py-1.5">
                  <span className="font-medium">3.3V Rail Draw</span>
                  <span className="inline-flex items-center gap-1 text-warning font-semibold tabular-nums">
                    <AlertTriangle className="size-3.5" /> 161 / 600 mA
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-info/10 border border-info/25 p-2.5 flex items-start gap-2 text-xs">
                <Lightbulb className="size-4 text-info shrink-0 mt-0.5" />
                <span>
                  <strong>Auto-fix tip:</strong> Add a 4-channel Bidirectional Logic Level Shifter between HC-SR04 and ESP32.
                </span>
              </div>

              <Link to="/kit-builder" className="btn btn-sm btn-primary btn-outline w-full gap-1.5">
                Try it with your own kit <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 space-y-6">
        <div className="text-center max-w-xl mx-auto space-y-1">
          <h2 className="text-2xl font-bold text-balance">How CircuitSathi Works</h2>
          <p className="text-sm text-base-content/70">From project idea to tested hardware in three simple steps.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card bg-base-100 border border-base-300 shadow-sm p-5 space-y-2">
            <span className="size-9 rounded-lg bg-primary/12 text-primary flex items-center justify-center">
              <Cpu className="size-5" />
            </span>
            <h3 className="font-bold text-base">1. Pick a Board &amp; Parts</h3>
            <p className="text-sm text-base-content/70 text-pretty">
              Choose Arduino, ESP32, NodeMCU, or Pico and add sensors, displays, and actuators from 25+ datasheet-verified specs.
            </p>
          </div>
          <div className="card bg-base-100 border border-base-300 shadow-sm p-5 space-y-2">
            <span className="size-9 rounded-lg bg-secondary/12 text-secondary flex items-center justify-center">
              <Repeat className="size-5" />
            </span>
            <h3 className="font-bold text-base">2. Buy or Rent Atomically</h3>
            <p className="text-sm text-base-content/70 text-pretty">
              Add your checked kit to cart with one click, pick the best student seller, and pay via eSewa ePay v2 or Khalti sandbox.
            </p>
          </div>
          <div className="card bg-base-100 border border-base-300 shadow-sm p-5 space-y-2">
            <span className="size-9 rounded-lg bg-success/12 text-success flex items-center justify-center">
              <ShieldCheck className="size-5" />
            </span>
            <h3 className="font-bold text-base">3. Protected Handover</h3>
            <p className="text-sm text-base-content/70 text-pretty">
              Funds stay held in simulated escrow until receipt confirmation, with photo-backed return inspections and dispute resolution.
            </p>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="max-w-7xl mx-auto px-4 space-y-5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-bold">Popular Student Listings</h2>
            <p className="text-sm text-base-content/70">Admin-moderated, in-stock components ready for sale or rent.</p>
          </div>
          <Link to="/catalog" className="btn btn-ghost btn-sm gap-1">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton h-72 w-full rounded-box" />
            ))}
          </div>
        ) : featured.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((listing) => (
              <ListingCard key={listing._id} listing={listing} />
            ))}
          </div>
        ) : (
          <div className="card bg-base-100 border border-dashed border-base-300 p-8 text-center space-y-2">
            <ShoppingCart className="size-8 mx-auto text-base-content/40" />
            <p className="text-sm text-base-content/70">No approved listings yet. Seed demo data or list your spare parts!</p>
            <Link to="/seller" className="btn btn-primary btn-sm mx-auto">List a Component</Link>
          </div>
        )}

        <SafetyDisclaimer compact />
      </section>
    </div>
  );
}
