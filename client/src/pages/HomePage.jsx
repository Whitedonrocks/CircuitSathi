import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { listingsApi } from '../api';
import ListingCard from '../components/catalog/ListingCard';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import { usePageTitle } from '../hooks/usePageTitle';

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
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (heroPaused) return undefined;
    const timer = window.setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % HERO_COLLECTIONS.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused]);

  useEffect(() => {
    listingsApi
      .search({ sort: 'rating', limit: 8 })
      .then((res) => setFeatured(res.data.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const currentHero = HERO_COLLECTIONS[heroIdx];
  const pillar = PILLARS[activePillar];

  return (
    <div className="bg-base-100">
      {/* === EDITORIAL HERO (Adapts to Light Inhubs & Dark Aer) === */}
      <section
        className="border-b border-base-300"
        onMouseEnter={() => setHeroPaused(true)}
        onMouseLeave={() => setHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left Index Rail (Aer aesthetic on desktop) */}
          <aside className="hidden lg:flex lg:col-span-2 flex-col justify-between border-r border-base-300 px-6 py-10">
            <div className="space-y-6">
              <div className="font-mono text-xs tracking-widest text-base-content/75">
                / {currentHero.index}
              </div>
              <div className="h-px w-full bg-base-300 relative overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${((heroIdx + 1) / HERO_COLLECTIONS.length) * 100}%` }}
                />
              </div>
              <ul className="space-y-2.5 text-xs">
                {HERO_COLLECTIONS.map((col, idx) => (
                  <li key={col.index}>
                    <button
                      type="button"
                      onClick={() => setHeroIdx(idx)}
                      className={`text-left transition-colors ${
                        idx === heroIdx
                          ? 'text-base-content font-semibold'
                          : 'text-base-content/45 hover:text-base-content/80'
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

          {/* Center Editorial Copy + 3 Quick Thumbnails */}
          <div className="lg:col-span-5 px-4 sm:px-6 lg:px-10 py-10 lg:py-14 flex flex-col justify-between gap-10">
            <div className="space-y-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">
                Student Electronics · Nepal
              </p>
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

            {/* 3 crisp square featured thumbnails (Inhubs.) */}
            <div className="flex items-end gap-5 pt-4 border-t border-base-300">
              <span className="text-[11px] font-mono uppercase tracking-wider text-base-content/55 shrink-0 pb-1 hidden sm:inline">
                Featured
              </span>
              <div className="grid grid-cols-3 gap-3 flex-1 max-w-xs">
                {FEATURED_THUMBS.map((t) => (
                  <Link
                    key={t.q}
                    to={`/catalog?q=${encodeURIComponent(t.q)}`}
                    className="group block border border-base-300 hover:border-primary overflow-hidden aspect-square bg-base-200 transition-colors"
                    title={t.label}
                  >
                    <img
                      src={t.src}
                      alt={t.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Right Large Editorial Photograph */}
          <div className="lg:col-span-5 bg-base-200 border-t lg:border-t-0 lg:border-l border-base-300 min-h-[280px] sm:min-h-[380px] overflow-hidden">
            <img
              key={currentHero.image}
              src={currentHero.image}
              alt={currentHero.label}
              className="w-full h-full object-cover animate-page-enter"
            />
          </div>
        </div>

        {/* Bottom Architectural Strip (Aer style) */}
        <div className="border-t border-base-300 bg-base-200">
          <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 px-4 sm:px-6 py-6 border-b md:border-b-0 md:border-r border-base-300 space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-base-content/55">
                Compatibility Engine
              </div>
              <p className="text-xs text-base-content/75 leading-relaxed">
                Flags 5V/3.3V mismatches, shared I2C/SPI CS pins, address collisions, and rail limits automatically.
              </p>
              <Link to="/kit-builder" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary pt-1 hover:underline">
                Run a check <ArrowRight className="size-3" />
              </Link>
            </div>

            <div className="hidden md:block md:col-span-2 overflow-hidden border-r border-base-300 bg-base-100">
              <img
                src="/images/components/esp32-devkit-v1.jpg"
                alt="ESP32 DevKit V1"
                className="w-full h-full object-cover max-h-32"
              />
            </div>

            <div className="md:col-span-5 px-4 sm:px-6 py-6 flex flex-col justify-between space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-base-content/55">
                Verified Marketplace
              </div>
              <p className="text-xs text-base-content/75 leading-relaxed">
                Buy or rent components from verified students with eSewa ePay v2 sandbox verification and simulated escrow protection.
              </p>
              <Link to="/catalog" className="inline-flex items-center gap-1.5 text-xs font-medium text-primary pt-1 hover:underline">
                Explore Parts <ArrowRight className="size-3" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* === SECTION 2: PRODUCT GALLERY (Inhubs.) === */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-base-300 pb-5">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-medium leading-tight tracking-tight">
              Where Hardware<br />Meets Purpose.
            </h2>
          </div>
          <Link to="/catalog" className="btn-arch">
            <span>See All Products</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton aspect-square w-full" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featured.map((listing) => (
              <ListingCard key={listing._id} listing={listing} view="grid" />
            ))}
          </div>
        )}
      </section>

      {/* === SECTION 3: INTERACTIVE 4-PILLAR SPLIT SHOWCASE (Inhubs.) === */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 space-y-8">
        <div className="border border-base-300 bg-base-100 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-base-300">
            <div className="p-6 sm:p-10 grid grid-cols-1 sm:grid-cols-2 gap-8">
              <ul className="space-y-3">
                {PILLARS.map((p, idx) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setActivePillar(idx)}
                      className={`text-left font-display text-xl transition-colors ${
                        idx === activePillar
                          ? 'text-base-content font-medium'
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

            <div className="space-y-0">
              <Link
                to={pillar.to}
                className="w-full bg-primary text-primary-content px-6 py-3.5 text-xs font-medium tracking-wider uppercase flex items-center justify-between hover:opacity-90 transition-opacity"
              >
                <span>{pillar.cta}</span>
                <ArrowRight className="size-3.5" />
              </Link>
              <div className="p-4 flex items-center gap-4 border-t border-base-300 bg-base-200/60">
                <div className="w-28 h-20 overflow-hidden border border-base-300 bg-base-100 shrink-0">
                  <img src={pillar.thumbImg} alt="" className="w-full h-full object-cover" />
                </div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-base-content/60">
                  {pillar.title} · CircuitSathi v1.1
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-base-200 min-h-[300px] lg:min-h-[420px] overflow-hidden">
            <img
              key={pillar.mainImg}
              src={pillar.mainImg}
              alt={pillar.title}
              className="w-full h-full object-cover animate-page-enter"
            />
          </div>
        </div>

        <SafetyDisclaimer compact />
      </section>
    </div>
  );
}
