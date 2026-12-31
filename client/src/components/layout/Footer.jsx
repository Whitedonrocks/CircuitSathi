import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-base-300 bg-base-200 mt-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="space-y-3">
          <div className="font-display text-lg font-bold tracking-tight">
            CircuitSathi<span className="text-primary">.</span>
          </div>
          <p className="text-xs text-base-content/65 leading-relaxed max-w-xs">
            Student-to-student electronics exchange in Nepal. Buy, sell, and rent verified boards &amp; sensors with automated kit compatibility checks.
          </p>
          <p className="font-mono text-[10px] uppercase tracking-wider text-base-content/45">
            BSc CSIT 6th Sem · HCOE
          </p>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/55">
            Platform
          </h3>
          <ul className="space-y-1.5 text-xs text-base-content/80">
            <li><Link to="/catalog" className="hover:text-primary transition-colors">Marketplace Catalog</Link></li>
            <li><Link to="/kit-builder" className="hover:text-primary transition-colors">Project Kit Builder</Link></li>
            <li><Link to="/seller" className="hover:text-primary transition-colors">Sell or Rent Parts</Link></li>
            <li><Link to="/help/compatibility" className="hover:text-primary transition-colors">Compatibility Guide</Link></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/55">
            Policies
          </h3>
          <ul className="space-y-1.5 text-xs text-base-content/80">
            <li><Link to="/legal/terms" className="hover:text-primary transition-colors">Terms of Use</Link></li>
            <li><Link to="/legal/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link></li>
            <li><Link to="/legal/rental-policy" className="hover:text-primary transition-colors">Rental &amp; Refund Policy</Link></li>
            <li><a href="/sitemap.xml" className="hover:text-primary transition-colors">XML Sitemap</a></li>
          </ul>
        </div>

        <div className="space-y-2.5">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-base-content/55">
            Sandbox Ledger
          </h3>
          <p className="text-xs text-base-content/65 leading-relaxed">
            All prices are in <strong>NPR</strong>. Payments use eSewa ePay v2 Sandbox (primary) with an optional Khalti v2 adapter. Escrow holding and refunds are simulated in MongoDB.
          </p>
        </div>
      </div>

      <div className="border-t border-base-300 py-4 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-base-content/50">
          <span>© {new Date().getFullYear()} CircuitSathi</span>
          <span>SRS v1.1 · Academic Release</span>
        </div>
      </div>
    </footer>
  );
}
