const PENDING_CART_KEY = 'circuitsathi_pending_cart';
const PENDING_KIT_KEY = 'circuitsathi_pending_kit';
const PENDING_TTL_MS = 30 * 60 * 1000;

function readWithTtl(key) {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      sessionStorage.removeItem(key);
      return null;
    }
    if (!parsed.savedAt || Date.now() - parsed.savedAt > PENDING_TTL_MS) {
      sessionStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeWithTtl(key, payload) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...payload, savedAt: Date.now() }));
  } catch {
    // Ignore storage quota or restricted-browser errors
  }
}

function clearKey(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Ignore restricted-browser errors
  }
}

export function setPendingCartItem(item) {
  if (!item || !item.listingId) return;
  writeWithTtl(PENDING_CART_KEY, {
    listingId: item.listingId,
    title: item.title || 'Selected Item',
    mode: item.mode === 'rent' ? 'rent' : 'sale',
    quantity: Math.max(1, Number(item.quantity) || 1),
    rentalStartDate: item.rentalStartDate || null,
    rentalEndDate: item.rentalEndDate || null,
    returnTo: item.returnTo || `/listings/${item.listingId}`,
  });
}

export function getPendingCartItem() {
  const data = readWithTtl(PENDING_CART_KEY);
  if (!data || !data.listingId) {
    if (data) clearKey(PENDING_CART_KEY);
    return null;
  }
  return data;
}

export function clearPendingCartItem() {
  clearKey(PENDING_CART_KEY);
}

export function setPendingKitDraft(draft) {
  if (!draft) return;
  writeWithTtl(PENDING_KIT_KEY, {
    kitTitle: draft.kitTitle || '',
    boardId: draft.boardId || '',
    selectedParts: Array.isArray(draft.selectedParts) ? draft.selectedParts : [],
  });
}

export function getPendingKitDraft() {
  return readWithTtl(PENDING_KIT_KEY);
}

export function clearPendingKitDraft() {
  clearKey(PENDING_KIT_KEY);
}
