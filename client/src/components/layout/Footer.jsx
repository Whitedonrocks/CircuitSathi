import { Link } from 'react-router-dom';
import { Cpu } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-base-200 border-t border-base-300 mt-12">
      <div className="max-w-7xl mx-auto px-4 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 font-bold text-base mb-2">
            <span className="bg-primary text-primary-content p-1 rounded">
              <Cpu className="w-4 h-4" />
            </span>
            <span>CircuitSathi</span>
          </div>
          <p className="text-sm text-base-content/70 leading-relaxed">
            Nepal&apos;s student electronics parts exchange. Buy, sell, and rent verified components with automated kit compatibility checks.
          </p>
          <p className="text-xs text-base-content/60 mt-3">
            BSc CSIT 6th Sem Project · Himalaya College of Engineering
          </p>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Platform</h3>
          <ul className="space-y-1.5 text-sm text-base-content/75">
            <li><Link to="/catalog" className="hover:text-primary">Browse Marketplace</Link></li>
            <li><Link to="/kit-builder" className="hover:text-primary">Project Kit Builder</Link></li>
            <li><Link to="/seller" className="hover:text-primary">Sell or Rent Parts</Link></li>
            <li><Link to="/help/compatibility" className="hover:text-primary">Compatibility Guide</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Policies & Trust</h3>
          <ul className="space-y-1.5 text-sm text-base-content/75">
            <li><Link to="/legal/terms" className="hover:text-primary">Terms of Use</Link></li>
            <li><Link to="/legal/privacy" className="hover:text-primary">Privacy Policy</Link></li>
            <li><Link to="/legal/rental-policy" className="hover:text-primary">Rental & Refund Policy</Link></li>
            <li><a href="/sitemap.xml" className="hover:text-primary">XML Sitemap</a></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold text-sm mb-3">Sandbox Payments</h3>
          <p className="text-sm text-base-content/75">
            All prices are in <strong>NPR</strong>. Online checkout uses eSewa ePay v2 Sandbox (primary) with an optional Khalti v2 adapter. Fund holding &amp; refunds are simulated in DB escrow ledger.
          </p>
        </div>
      </div>
      <div className="border-t border-base-300 py-4 text-center text-xs text-base-content/60">
        © {new Date().getFullYear()} CircuitSathi · SRS v1.1 Academic Release
      </div>
    </footer>
  );
}
