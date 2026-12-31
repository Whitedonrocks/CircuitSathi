import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { publicSettingsApi } from '../api';
import SafetyDisclaimer from '../components/common/SafetyDisclaimer';
import CompatibilityBadge from '../components/common/CompatibilityBadge';
import { usePageTitle } from '../hooks/usePageTitle';

export function TermsPage() {
  usePageTitle('Terms of Use');
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-3xl font-bold">Terms of Use</h1>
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
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-3xl font-bold">Privacy Policy</h1>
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
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-3xl font-bold">Rental &amp; Refund Policy</h1>
      <div className="card bg-base-100 border border-base-300 p-5 text-sm space-y-2">
        <p><strong>Platform Commission:</strong> {comm}% on completed sales and rental fees only — <em>never</em> on refundable deposits or refunded orders.</p>
        <p><strong>Overdue Late Fee:</strong> {mult}× daily rate per overdue day, capped at {cap}% of the rental deposit.</p>
        <p><strong>Dispute &amp; Auto-Confirm Window:</strong> {win} day(s) after recorded handover.</p>
        <p><strong>Lost / Unreturned Escalation:</strong> After {lost} overdue day(s), lenders may escalate to an <code>unreturned_lost</code> dispute where Admin may forfeit up to 100% of deposit and suspend the borrower.</p>
        <p><strong>Reservation TTL:</strong> Unpaid checkouts release stock automatically after {settings?.reservationTimeoutMinutes ?? 15} minutes.</p>
      </div>
    </div>
  );
}

export function CompatibilityHelpPage() {
  usePageTitle('Compatibility Checker Guide');
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-5">
      <h1 className="text-3xl font-bold">Compatibility Warning Guide</h1>
      <SafetyDisclaimer />
      <div className="space-y-3 text-sm">
        <div className="card bg-base-100 border border-base-300 p-4 flex items-start gap-3">
          <CompatibilityBadge status="compatible" />
          <p>Verified match across logic voltage, supported interfaces, pin budget, I2C addresses, and per-rail current limits.</p>
        </div>
        <div className="card bg-base-100 border border-base-300 p-4 flex items-start gap-3">
          <CompatibilityBadge status="warning" />
          <p>Works with precautions — for example, reassigning an alternate I2C jumper address (e.g., <code>0x68</code> → <code>0x69</code>) or powering high-current parts externally.</p>
        </div>
        <div className="card bg-base-100 border border-base-300 p-4 flex items-start gap-3">
          <CompatibilityBadge status="incompatible" />
          <p>Unsafe or unsupported configuration such as connecting a 5V sensor directly to a 3.3V-only ESP32 pin without a logic level shifter, or exceeding available pins.</p>
        </div>
        <div className="card bg-base-100 border border-base-300 p-4 flex items-start gap-3">
          <CompatibilityBadge status="unverified" />
          <p>One or more required electrical attributes are missing. Verify the official datasheet manually before connecting power.</p>
        </div>
      </div>
      <Link to="/kit-builder" className="btn btn-primary btn-sm">Open Kit Builder</Link>
    </div>
  );
}

export function NotFoundPage() {
  usePageTitle('Page Not Found');
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
      <h1 className="text-5xl font-bold text-primary">404</h1>
      <p className="text-base-content/70">The page you are looking for does not exist.</p>
      <Link to="/" className="btn btn-primary btn-sm">Return Home</Link>
    </div>
  );
}
