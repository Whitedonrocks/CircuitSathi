export function formatNpr(value) {
  const num = Number(value || 0);
  return `NPR ${num.toLocaleString('en-NP', { maximumFractionDigits: 2 })}`;
}

export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-NP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function statusBadgeMeta(status) {
  const map = {
    pending_payment: { label: 'Pending Payment', cls: 'badge-warning' },
    paid_held: { label: 'Paid (Held)', cls: 'badge-info' },
    accepted: { label: 'Accepted', cls: 'badge-secondary' },
    out_for_delivery: { label: 'Out for Delivery', cls: 'badge-primary' },
    handed_over: { label: 'Handed Over', cls: 'badge-accent' },
    rented: { label: 'Rented (Active)', cls: 'badge-accent' },
    returned: { label: 'Returned (Inspect)', cls: 'badge-info' },
    disputed: { label: 'Disputed (Frozen)', cls: 'badge-error' },
    completed: { label: 'Completed', cls: 'badge-success' },
    cancelled: { label: 'Cancelled', cls: 'badge-ghost' },
    refunded: { label: 'Refunded', cls: 'badge-neutral' },
    pending: { label: 'Pending Review', cls: 'badge-warning' },
    approved: { label: 'Approved', cls: 'badge-success' },
    rejected: { label: 'Rejected', cls: 'badge-error' },
    paused: { label: 'Paused', cls: 'badge-ghost' },
    reserved: { label: 'Reserved', cls: 'badge-warning' },
    active: { label: 'Active Rental', cls: 'badge-info' },
    return_submitted: { label: 'Return Submitted', cls: 'badge-secondary' },
    bought_out: { label: 'Bought Out (Kept)', cls: 'badge-success' },
    open: { label: 'Open', cls: 'badge-error' },
    under_review: { label: 'Under Review', cls: 'badge-warning' },
    resolved: { label: 'Resolved', cls: 'badge-success' },
  };
  return map[status] || { label: String(status || 'Unknown'), cls: 'badge-ghost' };
}

export function conditionLabel(condition) {
  const map = {
    new: 'Brand New',
    like_new: 'Used · Like New',
    good: 'Used · Good',
    fair: 'Used · Fair',
  };
  return map[condition] || condition;
}

export function getComponentImage(component) {
  if (!component) return null;
  if (component.imageUrl) return component.imageUrl;
  if (component.slug) return `/images/components/${component.slug}.jpg`;
  return null;
}

export function getListingImage(listing) {
  if (!listing) return null;
  if (listing.photos?.[0]?.url) return listing.photos[0].url;
  return getComponentImage(listing.componentId);
}
