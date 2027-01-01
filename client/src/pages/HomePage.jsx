import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, RefreshCw, AlertCircle, PackageOpen } from 'lucide-react';
import { listingsApi } from '../api';
import { getErrorMessage } from '../api/client';
import ListingCard from '../components/catalog/ListingCard';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import TiltCard from '../components/common/TiltCard';
import ScrollReveal from '../components/common/ScrollReveal';
import { usePageTitle } from '../hooks/usePageTitle';

const HOME_FEATURED_CACHE_KEY = 'circuitsathi_home_featured_v2';
const HOME_FEATURED_CACHE_TTL_MS = 10 * 60 * 1000;
const RETRY_DELAYS_MS = [800, 2000];

function readFeaturedCache() {
  try {
    const raw = sessionStorage.getItem(HOME_FEATURED_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || !parsed.savedAt) return null;
    if (Date.now() - parsed.savedAt > HOME_FEATURED_CACHE_TTL_MS) {
      sessionStorage.removeItem(HOME_FEATURED_CACHE_KEY);
      return null;
    }
    return parsed.items;
  } catch {
    return null;
  }
}

function writeFeaturedCache(items) {
  try {
    sessionStorage.setItem(
      HOME_FEATURED_CACHE_KEY,
      JSON.stringify({ items, savedAt: Date.now() })
    );
  } catch {
    // ignore storage errors
  }
}

const HERO_COLLECTIONS = [
  {
    index: '01',
    label: 'Microcontrollers',
    category: 'Microcontroller Board',
    image: '/images/hero-workbench.jpg',
    caption: 'Arduino Uno R3, ESP32 DevKit V1, NodeMCU & Raspberry Pi Pico ready for semester builds.',
  },
  {
    index: '02',
    label: 'Sensor Modules',
    category: 'Sensor',
    image: '/images/components/hc-sr04-ultrasonic.jpg',
    caption: 'Datasheet-verified ultrasonic, gas, IMU, barometric, and environmental sensors.',
  },
  {
    index: '03',
    label: 'Display & I/O',
    category: 'Display',
    image: '/images/components/ssd1306-oled-i2c.jpg',
    caption: 'Crisp I2C OLED and 16×2 LCD modules checked automatically for address collisions.',
  },
];

const FEATURED_THUMBS = [
  { label: 'Arduino Uno R3', src: '/images/components/arduino-uno-r3.jpg', q: 'Arduino Uno' },
  { label: 'ESP32 DevKit V1', src: '/images/components/esp32-devkit-v1.jpg', q: 'ESP32' },
  { label: 'SSD1306 OLED', src: '/images/components/ssd1306-oled-i2c.jpg', q: 'OLED' },
];

const PILLARS = [
  {
    id: 'compatibility',
    title: 'Automated Compatibility',
    copy: 'Verify 5V vs 3.3V logic mismatches, shared I2C/SPI bus pins (with dedicated CS lines), I2C address collisions, and per-rail current limits before you wire a circuit.',
    cta: 'Launch Kit Builder',
    to: '/kit-builder',
    mainImg: '/images/components/esp32-devkit-v1.jpg',
    thumbImg: '/images/components/bmp280-pressure.jpg',
  },
  {
    id: 'rentals',
    title: 'Flexible Student Rentals',
    copy: 'Borrow boards and sensors for a single semester lab instead of buying everything new. Overlapping dates are blocked automatically and refundable deposits are tracked separately.',
    cta: 'Browse Rental Parts',
    to: '/catalog?type=rent',
    mainImg: '/images/components/raspberry-pi-pico.jpg',
    thumbImg: '/images/components/dht22-am2302.jpg',
  },
  {
    id: 'datasheets',
    title: 'Verified Datasheet Specs',
    copy: 'Every listing links to an Admin-curated hardware specification record with authentic pin counts, rail limits, and safety screening prohibiting mains-voltage modules.',
    cta: 'Explore Catalog',
    to: '/catalog',
    mainImg: '/images/components/arduino-nano-v3.jpg',
    thumbImg: '/images/components/mpu6050-imu.jpg',
  },
  {
    id: 'escrow',
    title: 'Protected Handover Escrow',
    copy: 'Payments are verified server-side via eSewa ePay v2 or Khalti sandbox. Seller payouts remain held until receipt confirmation or dispute resolution with full audit logs.',
    cta: 'Read Rental Policy',
    to: '/legal/rental-policy',
    mainImg: '/images/components/nodemcu-esp8266.jpg',
    thumbImg: '/images/components/lcd-16x2-i2c.jpg',
  },
];

export default function HomePage() {
  usePageTitle('Student Electronics Exchange & Kit Builder');
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [activePillar, setActivePillar] = useState(0);
  const initialCachedRef = useRef(null);
  if (initialCachedRef.current === null) {
    initialCachedRef.current = readFeaturedCache() || [];
  }
  const [featured, setFeatured] = useState(initialCachedRef.current);
  const [loading, setLoading] = useState(initialCachedRef.current.length === 0);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [galleryFilter, setGalleryFilter] = useState('all');

  const fetchIdRef = useRef(0);
  const retryTimerRef = useRef(null);
  const mountedRef = useRef(true);
  const hasItemsRef = useRef(featured.length > 0);
  hasItemsRef.current = featured.length > 0;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (heroPaused) return undefined;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_COLLECTIONS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  const loadFeatured = useCallback((attempt = 0) => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    const reqId = ++fetchIdRef.current;
    if (attempt === 0) {
      setError(null);
      if (hasItemsRef.current) setRefreshing(true);
      else setLoading(true);
    }

    listingsApi
      .search({ sort: 'rating', limit: 12 })
      .then((res) => {
        if (!mountedRef.current || reqId !== fetchIdRef.current) return;
        const items = Array.isArray(res.data?.data) ? res.data.data : [];
        setFeatured(items);
        setError(null);
        setLoading(false);
        setRefreshing(false);
        if (items.length > 0) writeFeaturedCache(items);
      })
      .catch((err) => {
        if (!mountedRef.current || reqId !== fetchIdRef.current) return;
        if (attempt < RETRY_DELAYS_MS.length) {
          retryTimerRef.current = window.setTimeout(() => {
            if (mountedRef.current && reqId === fetchIdRef.current) {
              loadFeatured(attempt + 1);
            }
          }, RETRY_DELAYS_MS[attempt]);
          return;
        }
        setError(getErrorMessage(err, 'Unable to reach the marketplace right now.'));
        setLoading(false);
        setRefreshing(false);
      });
  }, []);

  useEffect(() => {
    loadFeatured(0);
  }, [loadFeatured]);

  useEffect(() => {
    const handleOnline = () => {
      if (error || featured.length === 0) {
        loadFeatured(0);
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [error, featured.length, loadFeatured]);

  const visibleFeatured = featured.filter((item) => {
    if (galleryFilter === 'sale') return item.listingType === 'sale' || item.listingType === 'both';
    if (galleryFilter === 'rent') return item.listingType === 'rent' || item.listingType === 'both';
    return true;
  });

  const currentHero = HERO_COLLECTIONS[heroIdx];
  const pillar = PILLARS[activePillar];

  return (
    <div className="bg-base-100">
      {/* === SCULPTED ORGANIC HERO === */}
      <section
        className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-10 space-y-8"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Index Rail */}
          <aside className="hidden lg:flex lg:col-span-2 flex-col justify-between self-stretch py-4">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-base-200/80 px-3 py-1 font-mono text-xs tracking-widest text-base-content/80 w-fit">
                / {currentHero.index}
              </div>
              <div className="h-1 w-24 rounded-full bg-base-200 relative overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${((heroIdx + 1) / HERO_COLLECTIONS.length) * 100}%` }}
                />
              </div>
              <ul className="space-y-2 text-xs">
                {HERO_COLLECTIONS.map((col, idx) => (
                  <li key={col.index}>
                    <button
                      type="button"
                      onClick={() => setHeroIdx(idx)}
                      className={`text-left rounded-full px-3 py-1.5 transition-all duration-200 cursor-pointer ${
                        idx === heroIdx
                          ? 'bg-primary text-primary-content font-medium shadow-sm'
                          : 'text-base-content/55 hover:text-base-content hover:bg-base-200/70'
                      }`}
                    >
                      {col.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-base-content/45 [writing-mode:vertical-rl] rotate-180 self-start">
              NPR · C2C Exchange
            </div>
          </aside>

          {/* Center Copy + Circular Floating Thumbnails */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-primary">
                Student Electronics · Nepal
              </span>
              <h1 className="font-display text-4xl sm:text-5xl font-medium leading-[1.06] tracking-tight text-balance">
                Build Circuits With Quiet Precision.
              </h1>
              <p className="text-sm text-base-content/70 max-w-sm leading-relaxed text-pretty">
                {currentHero.caption}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/kit-builder" className="btn-arch-solid">
                  <span>Open Kit Builder</span>
                  <ArrowRight className="size-3.5" />
                </Link>
                <Link to="/catalog" className="btn-arch">
                  <span>Catalog</span>
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>

            {/* 3 circular floating featured tokens */}
            <div className="flex items-center gap-5 pt-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-base-content/55 shrink-0 hidden sm:inline">
                Featured
              </span>
              <div className="flex items-center gap-3.5">
                {FEATURED_THUMBS.map((t) => (
                  <Link
                    key={t.q}
                    to={`/catalog?q=${encodeURIComponent(t.q)}`}
                    className="group relative size-16 sm:size-20 rounded-full overflow-hidden bg-base-200 ring-2 ring-base-100 hover:ring-primary shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                    title={t.label}
                  >
                    <img
                      src={t.src}
                      alt={t.label}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sculpted 3D Cursor-Tilt Hero Photograph */}
          <div className="lg:col-span-5 relative group">
            <TiltCard className="rounded-[2rem] bg-base-200 shadow-lg overflow-hidden aspect-[4/3] sm:aspect-auto sm:h-[400px]">
              <img
                key={currentHero.image}
                src={currentHero.image}
                alt={currentHero.label}
                className="w-full h-full object-cover animate-page-enter transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute bottom-4 left-4 rounded-full surface-glass px-4 py-1.5 font-mono text-[11px] tracking-wide text-base-content/90 inline-flex items-center gap-2">
                <span className="relative flex size-2" aria-hidden="true">
                  <span className="animate-led-ring absolute inline-flex h-full w-full rounded-full bg-success" />
                  <span className="relative inline-flex rounded-full size-2 bg-success" />
                </span>
                <span>25+ Verified Parts · NPR</span>
              </div>
            </TiltCard>
          </div>
        </div>

        {/* 3 Floating Bento Highlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
          <ScrollReveal delay={0} className="md:col-span-5 flex">
            <div className="w-full rounded-3xl bg-base-200/70 hover:bg-base-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col justify-between gap-4">
              <span className="rounded-full bg-base-100 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-base-content/65 w-fit shadow-sm">
                Compatibility Engine
              </span>
              <p className="text-xs text-base-content/75 leading-relaxed">
                Flags 5V/3.3V mismatches, shared I2C/SPI CS pins, address collisions, and rail limits automatically.
              </p>
              <Link to="/kit-builder" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline w-fit tactile">
                Run a check <ArrowRight className="size-3" />
              </Link>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={80} className="hidden md:flex md:col-span-2">
            <div className="w-full flex items-center justify-center rounded-3xl bg-base-200/70 hover:bg-base-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-4">
              <div className="size-24 rounded-full overflow-hidden shadow-md ring-4 ring-base-100">
                <img
                  src="/images/components/esp32-devkit-v1.jpg"
                  alt="ESP32 DevKit V1"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={160} className="md:col-span-5 flex">
            <div className="w-full rounded-3xl bg-base-200/70 hover:bg-base-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 p-6 flex flex-col justify-between gap-4">
              <span className="rounded-full bg-base-100 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-base-content/65 w-fit shadow-sm">
                Verified Marketplace
              </span>
              <p className="text-xs text-base-content/75 leading-relaxed">
                Buy or rent components from verified students with eSewa, Khalti, or Cash on Delivery and simulated escrow protection.
              </p>
              <Link to="/catalog" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline w-fit tactile">
                Explore Parts <ArrowRight className="size-3" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* === SECTION 2: PRODUCT GALLERY === */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-base-300/40 pb-5">
          <div className="space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.15rem] font-medium leading-tight tracking-tight">
              Hardware Ready for Your Build.
            </h2>
            {featured.length > 0 && (
              <div className="inline-flex items-center gap-1 rounded-full bg-base-200/80 p-1">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'sale', label: 'Buy' },
                  { id: 'rent', label: 'Rent' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGalleryFilter(opt.id)}
                    className={`rounded-full px-3.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                      galleryFilter === opt.id
                        ? 'bg-primary text-primary-content shadow-sm'
                        : 'text-base-content/65 hover:text-base-content'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {error && featured.length > 0 && (
              <button
                type="button"
                onClick={() => loadFeatured(0)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 rounded-full bg-warning/15 text-base-content/85 px-3 py-1.5 text-xs font-medium hover:bg-warning/25 transition-colors cursor-pointer"
              >
                <RefreshCw className={`size-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Showing cached listings · Retry</span>
              </button>
            )}
            <Link to="/catalog" className="btn-arch">
              <span>See All Products</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>

        {loading && featured.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="space-y-3">
                <div className="skeleton rounded-2xl aspect-square w-full" />
                <div className="space-y-2 px-1">
                  <div className="skeleton h-4 w-3/4 rounded-full" />
                  <div className="skeleton h-3 w-1/2 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : error && featured.length === 0 ? (
          <div className="rounded-3xl bg-base-200/70 p-8 sm:p-10 text-center space-y-4">
            <AlertCircle className="size-8 text-warning mx-auto" />
            <div className="space-y-1">
              <h3 className="font-display text-lg font-medium">
                Couldn&apos;t load featured hardware right now.
              </h3>
              <p className="text-xs text-base-content/65 max-w-md mx-auto">
                {error}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => loadFeatured(0)}
                disabled={refreshing}
                className="btn-arch-solid cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>Try Again</span>
              </button>
              <Link to="/catalog" className="btn-arch">
                <span>Browse Catalog</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        ) : visibleFeatured.length === 0 ? (
          <div className="rounded-3xl bg-base-200/70 p-8 sm:p-10 text-center space-y-4">
            <PackageOpen className="size-8 text-base-content/50 mx-auto" />
            <div className="space-y-1">
              <h3 className="font-display text-lg font-medium">
                {galleryFilter !== 'all'
                  ? `No featured listings available to ${galleryFilter === 'sale' ? 'buy' : 'rent'}.`
                  : 'No active listings available right now.'}
              </h3>
              <p className="text-xs text-base-content/65 max-w-md mx-auto">
                {galleryFilter !== 'all'
                  ? 'Switch back to All or explore the full catalog to see every available component.'
                  : 'Check back in a moment, refresh, or list a spare component for fellow students.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {galleryFilter !== 'all' ? (
                <>
                  <button
                    type="button"
                    onClick={() => setGalleryFilter('all')}
                    className="btn-arch-solid cursor-pointer"
                  >
                    <span>Show All</span>
                  </button>
                  <Link to="/catalog" className="btn-arch">
                    <span>Browse Full Catalog</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => loadFeatured(0)}
                    disabled={refreshing}
                    className="btn-arch-solid cursor-pointer"
                  >
                    <RefreshCw className={`size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                  <Link to="/seller" className="btn-arch">
                    <span>List a Component</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {visibleFeatured.map((listing) => (
              <ListingCard key={listing._id} listing={listing} view="grid" />
            ))}
          </div>
        )}
      </section>

      {/* === SECTION 3: INTERACTIVE 4-PILLAR SPLIT SHOWCASE === */}
      <ScrollReveal>
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-8">
          <div className="rounded-[2rem] bg-base-200/60 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-8 gap-8">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                <ul className="space-y-4">
                  {PILLARS.map((p, idx) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => setActivePillar(idx)}
                        className={`text-left font-display text-xl transition-all duration-200 cursor-pointer tactile ${
                          idx === activePillar
                            ? 'text-base-content font-medium translate-x-1'
                            : 'text-base-content/30 hover:text-base-content/65'
                        }`}
                      >
                        {idx === activePillar ? `· ${p.title}` : p.title}
                      </button>
                    </li>
                  ))}
                </ul>

                <p className="text-xs text-base-content/70 leading-relaxed text-pretty sm:pt-1">
                  {pillar.copy}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                <Link to={pillar.to} className="btn-arch-solid !py-3 !px-6">
                  <span>{pillar.cta}</span>
                  <ArrowRight className="size-3.5" />
                </Link>
                <div className="flex items-center gap-3">
                  <div className="size-14 rounded-full overflow-hidden shadow-md ring-2 ring-base-100 bg-base-100 shrink-0">
                    <img src={pillar.thumbImg} alt="" className="w-full h-full object-cover" />
                  </div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-base-content/60">
                    {pillar.title}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 p-4 lg:p-6 flex items-stretch">
              <div className="rounded-3xl bg-base-200 min-h-[280px] lg:min-h-[380px] w-full overflow-hidden shadow-md">
                <img
                  key={pillar.mainImg}
                  src={pillar.mainImg}
                  alt={pillar.title}
                  className="w-full h-full object-cover animate-page-enter"
                />
              </div>
            </div>
          </div>

          <SafetyDisclaimer compact />
        </section>
      </ScrollReveal>
    </div>
  );
}
