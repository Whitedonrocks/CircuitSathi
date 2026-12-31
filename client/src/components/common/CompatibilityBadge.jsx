import { CheckCircle2, AlertTriangle, XCircle, HelpCircle } from 'lucide-react';

/**
 * SRS Section 3.1: Always display BOTH icon and text label — never color alone.
 */
export default function CompatibilityBadge({ status, size = 'md' }) {
  const sizeClass = size === 'sm' ? 'badge-sm text-xs' : size === 'lg' ? 'badge-lg text-sm font-semibold' : 'text-xs font-medium';

  const meta = {
    compatible: { label: 'Compatible', cls: 'badge-success', Icon: CheckCircle2 },
    warning: { label: 'Warning', cls: 'badge-warning', Icon: AlertTriangle },
    incompatible: { label: 'Incompatible', cls: 'badge-error', Icon: XCircle },
    unverified: { label: 'Unverified', cls: 'badge-info', Icon: HelpCircle },
  }[status] || { label: 'Unverified', cls: 'badge-ghost', Icon: HelpCircle };

  const Icon = meta.Icon;
  return (
    <span className={`badge ${meta.cls} ${sizeClass} gap-1.5 whitespace-nowrap`}>
      <Icon className={size === 'sm' ? 'w-3 h-3' : 'w-3.5 h-3.5'} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
