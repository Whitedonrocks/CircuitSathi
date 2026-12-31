import { ShieldAlert } from 'lucide-react';

export default function SafetyDisclaimer({ compact = false }) {
  return (
    <div role="note" className={`alert alert-warning ${compact ? 'py-2.5 text-xs' : 'text-sm'}`}>
      <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>
        <strong>Datasheet Notice (REQ-53):</strong> Compatibility results are automated guidance only. Always verify official manufacturer datasheets, pinouts, logic voltage, and power ratings before powering any circuit.
      </span>
    </div>
  );
}
