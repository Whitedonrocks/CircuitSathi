import { CheckCircle2, AlertTriangle, XCircle, HelpCircle } from 'lucide-react';

/**
 * SRS Section 3.1: Always display BOTH icon and text label — never color alone.
 */
export default function CompatibilityBadge({ status, size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'text-[11px] px-2 py-0.5'
      : size === 'lg'
        ? 'text-xs px-3 py-1 font-semibold'
        : 'text-xs px-2.5 py-0.5 font-medium';

  const meta = {
    compatible: {
      label: 'Compatible',
      cls: 'bg-success/12 text-success',
      Icon: CheckCircle2,
    },
    warning: {
      label: 'Warning',
      cls: 'bg-warning/15 text-warning',
      Icon: AlertTriangle,
    },
    incompatible: {
      label: 'Incompatible',
      cls: 'bg-error/12 text-error',
      Icon: XCircle,
    },
    unverified: {
      label: 'Unverified',
      cls: 'bg-info/12 text-info',
      Icon: HelpCircle,
    },
  }[status] || {
    label: 'Unverified',
    cls: 'bg-base-200 text-base-content/70',
    Icon: HelpCircle,
  };

  const Icon = meta.Icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full whitespace-nowrap ${meta.cls} ${sizeClass}`}>
      <Icon className={size === 'sm' ? 'size-3' : 'size-3.5'} aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
