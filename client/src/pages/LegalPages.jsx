import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Zap, Cable, Cpu, Activity, ShieldCheck } from 'lucide-react';
import { publicSettingsApi } from '../api';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import CompatibilityBadge from '../components/common/CompatibilityBadge';
import { usePageTitle } from '../hooks/usePageTitle';

const COMPATIBILITY_RULES = [
  {
    index: '01',
    title: 'Logic Voltage Matching',
    Icon: Zap,
    summary: 'Checks every component signal voltage against the selected board logic level and input tolerance.',
    example: 'Example: Pairing a 5V HC-SR04 Echo pin directly with a 3.3V ESP32 DevKit V1 flags Incompatible and suggests adding a 4-channel Bidirectional Logic Level Shifter.',
  },
  {
    index: '02',
    title: 'Interface Support',
    Icon: Cable,
    summary: 'Ensures the main board supports every declared interface: Digital, Analog, PWM, I2C, SPI, and UART.',
    example: 'Example: Analog sensors require ADC pins; SPI devices require an SPI bus.',
  },
  {
    index: '03',
    title: 'Pin Budget (Shared I2C & SPI)',
    Icon: Cpu,
    summary: 'Tallies Digital, Analog, PWM, and UART pins. I2C (SDA/SCL) and SPI (MOSI/MISO/SCK) bus lines are shared across devices, while each SPI device reserves 1 dedicated CS/SS digital pin.',
    example: 'Example: NodeMCU ESP8266 has only 1 analog pin (A0), so adding 2 analog soil sensors triggers a pin shortage.',
  },
  {
    index: '04',
    title: 'I2C Address Collisions',
    Icon: ShieldCheck,
    summary: 'Detects duplicate I2C hex addresses on the shared bus and distinguishes jumper-resolvable collisions from exhausted address pools.',
    example: 'Example: Two BMP280 sensors warn to switch SDO from 0x76 → 0x77. Three BMP280 sensors conflict and suggest a TCA9548A I2C multiplexer.',
  },
  {
    index: '05',
    title: 'Per-Rail Current Draw (5V vs 3.3V)',
    Icon: Activity,
    summary: 'Sums estimated current separately on the 5V and 3.3V rails against each board’s regulator limits.',
    example: 'Example: Arduino Uno R3 supplies only 50 mA on its 3.3V rail and ~450 mA on 5V. Two SG90 servos (500 mA peak) warn to use an external regulated 5V supply.',
  },
];

export function TermsPage() {
  usePageTitle('Terms of Use');
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">/ Legal</div>
      <h1 className="font-display text-3xl font-medium">Terms of Use</h1>
      <p className="text-sm text-base-content/75">
        CircuitSathi is a student-focused C2C marketplace for low-voltage electronic components in Nepal.
      </p>
      <ul className="list-disc ml-5 text-sm space-y-2 text-base-content/80">
        <li>All prices are denominated in Nepalese Rupees (NPR).</li>
        <li>Users may act as both buyers/renters and sellers/lenders, but self-purchase/rental is forbidden (REQ-60).</li>
        <li>Mains-voltage modules (220V/240V AC), damaged lithium batteries, and &quot;damaged&quot; condition listings are prohibited (REQ-52).</li>
        <li>Academic release payments run strictly in eSewa ePay v2 / Khalti v2 sandbox modes with simulated database escrow ledgering.</li>
        <li>Accounts violating policies may be suspended by Admin with immediate session revocation.</li>
      </ul>
    </div>
  );
}

export function PrivacyPage() {
  usePageTitle('Privacy Policy');
  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">/ Legal</div>
      <h1 className="font-display text-3xl font-medium">Privacy Policy</h1>
      <ul className="list-disc ml-5 text-sm space-y-2 text-base-content/80">
        <li>Passwords are stored exclusively as salted bcrypt hashes; OTP codes and refresh tokens are stored as SHA-256 hashes (REQ-55).</li>
        <li>CircuitSathi never stores wallet PINs, OTPs, or payment card numbers (REQ-56).</li>
        <li>Order, payment, and dispute records are preserved via soft deletion for auditability (REQ-54).</li>
        <li>Uploaded photos are restricted to JPEG/PNG/WebP (≤ 5 MB) validated by both MIME header and file magic bytes (REQ-59).</li>
      </ul>
    </div>
  );
}

export function RentalPolicyPage() {
  usePageTitle('Rental & Refund Policy');
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    publicSettingsApi.get().then((res) => setSettings(res.data.data)).catch(() => {});
  }, []);

  const comm = settings?.commissionRatePercent ?? 5;
  const mult = settings?.lateFeeMultiplier ?? 1.5;
  const cap = settings?.maxLateFeePercentOfDeposit ?? 100;
  const win = settings?.disputeWindowDays ?? 3;
  const lost = settings?.lostItemGraceDays ?? 7;

  return (
    <div className="max-w-3xl mx-auto px-4 py-12 space-y-5">
      <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">/ Legal</div>
      <h1 className="font-display text-3xl font-medium">Rental &amp; Refund Policy</h1>
      <div className="border border-base-300 bg-base-100 divide-y divide-base-300 text-sm">
        <p className="p-4"><strong>Platform Commission:</strong> {comm}% on completed sales and rental fees only — <em>never</em> on refundable deposits or refunded orders.</p>
        <p className="p-4"><strong>Overdue Late Fee:</strong> {mult}× daily rate per overdue day, capped at {cap}% of the rental deposit.</p>
        <p className="p-4"><strong>Dispute &amp; Auto-Confirm Window:</strong> {win} day(s) after recorded handover.</p>
        <p className="p-4"><strong>Lost / Unreturned Escalation:</strong> After {lost} overdue day(s), lenders may escalate to an <code>unreturned_lost</code> dispute where Admin may forfeit up to 100% of deposit and suspend the borrower.</p>
        <p className="p-4"><strong>Reservation TTL:</strong> Unpaid checkouts release stock automatically after {settings?.reservationTimeoutMinutes ?? 15} minutes.</p>
      </div>
    </div>
  );
}

export function CompatibilityHelpPage() {
  usePageTitle('Compatibility Rules Reference');
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="border-b border-base-300 pb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
            / Documentation
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight">
            Compatibility Rules Reference
          </h1>
          <p className="text-sm text-base-content/65 max-w-xl">
            How CircuitSathi’s pure zero-DB compatibility engine validates your project kit before you buy or wire hardware.
          </p>
        </div>
        <Link to="/kit-builder" className="btn-arch-solid">
          <span>Open Kit Studio</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>

      {/* Status Legend */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="border border-base-300 bg-base-100 p-4 space-y-2">
          <CompatibilityBadge status="compatible" />
          <p className="text-xs text-base-content/70 leading-relaxed">
            Verified match across logic voltage, interfaces, pin budget, I2C addresses, and per-rail current limits.
          </p>
        </div>
        <div className="border border-base-300 bg-base-100 p-4 space-y-2">
          <CompatibilityBadge status="warning" />
          <p className="text-xs text-base-content/70 leading-relaxed">
            Works with precautions — for example, shifting an alternate I2C jumper address or powering actuators externally.
          </p>
        </div>
        <div className="border border-base-300 bg-base-100 p-4 space-y-2">
          <CompatibilityBadge status="incompatible" />
          <p className="text-xs text-base-content/70 leading-relaxed">
            Hardware conflict such as 5V sensor logic driving a 3.3V-only board pin or exceeding available pin capacity.
          </p>
        </div>
        <div className="border border-base-300 bg-base-100 p-4 space-y-2">
          <CompatibilityBadge status="unverified" />
          <p className="text-xs text-base-content/70 leading-relaxed">
            Missing electrical attributes on a non-passive part. Check the manufacturer datasheet before powering on.
          </p>
        </div>
      </div>

      {/* 5 Rules Breakdown */}
      <div className="border-t border-base-300 divide-y divide-base-300">
        {COMPATIBILITY_RULES.map(({ index, title, Icon, summary, example }) => (
          <div key={index} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
            <div className="sm:col-span-4 flex items-center gap-3">
              <span className="font-mono text-xs text-primary">{index}</span>
              <Icon className="size-4 text-primary shrink-0" aria-hidden="true" />
              <h2 className="font-display font-medium text-base">{title}</h2>
            </div>
            <div className="sm:col-span-8 space-y-1.5 text-sm text-base-content/80">
              <p className="text-pretty">{summary}</p>
              <p className="text-xs font-mono text-base-content/60">{example}</p>
            </div>
          </div>
        ))}
      </div>

      <SafetyDisclaimer />
    </div>
  );
}

export function NotFoundPage() {
  usePageTitle('Page Not Found');
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="font-display text-5xl font-medium text-primary">404</h1>
      <p className="text-base-content/70">The page you are looking for does not exist.</p>
      <Link to="/" className="btn-arch-solid mx-auto">Return Home</Link>
    </div>
  );
}
