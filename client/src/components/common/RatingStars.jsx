import { Star } from 'lucide-react';

export default function RatingStars({ rating = 0, count = null, size = 'sm' }) {
  const num = Number(rating || 0);
  const iconCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <Star className={`${iconCls} fill-warning text-warning`} aria-hidden="true" />
      <span className="font-medium">{num > 0 ? num.toFixed(1) : 'New'}</span>
      {count != null && count > 0 && <span className="text-base-content/60">({count})</span>}
    </span>
  );
}
