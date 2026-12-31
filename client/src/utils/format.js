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
    open: { label: 'Open', cls: 'badge-error' },
    under_review: { label: 'Under Review', cls: 'badge-warning' },
    resolved: { label: 'Resolved', cls: 'badge-success' },
  };
  return map[status] || { label: String(status || 'Unknown'), cls: 'badge-ghost' };
}

export function conditionLabel(condition) {
  const map = {
    new: 'New',
    like_new: 'Like New',
    good: 'Good',
    fair: 'Fair',
  };
  return map[condition] || condition;
}

export function listingPlaceholderImg(category = 'Component') {
  return `https://placehold.co/600x400/e6f2f4/0f4c5c?text=${encodeURIComponent(category)}`;
}
