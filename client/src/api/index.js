import { api } from './client';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  verifyOtp: (payload) => api.post('/auth/verify-otp', payload),
  resendOtp: (payload) => api.post('/auth/resend-otp', payload),
  login: (payload) => api.post('/auth/login', payload),
  refresh: () => api.post('/auth/refresh'),
  logout: () => api.post('/auth/logout'),
  forgotPassword: (payload) => api.post('/auth/forgot-password', payload),
  resetPassword: (payload) => api.post('/auth/reset-password', payload),
  me: () => api.get('/auth/me'),
  updateMe: (payload) => api.patch('/auth/me', payload),
};

export const componentsApi = {
  list: (params) => api.get('/components', { params }),
  get: (idOrSlug) => api.get(`/components/${idOrSlug}`),
  request: (payload) => api.post('/components/requests', payload),
};

export const listingsApi = {
  search: (params) => api.get('/listings', { params }),
  mine: () => api.get('/listings/mine'),
  get: (id) => api.get(`/listings/${id}`),
  recommendations: (id) => api.get(`/listings/${id}/recommendations`),
  availability: (id, params) => api.get(`/listings/${id}/availability`, { params }),
  create: (payload) => api.post('/listings', payload),
  update: (id, payload) => api.patch(`/listings/${id}`, payload),
  togglePause: (id) => api.patch(`/listings/${id}/pause`),
  remove: (id) => api.delete(`/listings/${id}`),
};

export const kitsApi = {
  checkCompatibility: (payload) => api.post('/kits/check-compatibility', payload),
  list: () => api.get('/kits'),
  create: (payload) => api.post('/kits', payload),
  get: (id) => api.get(`/kits/${id}`),
  update: (id, payload) => api.patch(`/kits/${id}`, payload),
  remove: (id) => api.delete(`/kits/${id}`),
  resolveListings: (id) => api.post(`/kits/${id}/resolve-listings`),
  addToCart: (id, selections) => api.post(`/kits/${id}/add-to-cart`, { selections }),
};

export const cartApi = {
  get: () => api.get('/cart'),
  addItem: (payload) => api.post('/cart/items', payload),
  updateItem: (itemId, payload) => api.patch(`/cart/items/${itemId}`, payload),
  removeItem: (itemId) => api.delete(`/cart/items/${itemId}`),
  clear: () => api.delete('/cart'),
};

export const ordersApi = {
  checkout: (payload = {}) => api.post('/orders/checkout', payload),
  list: (params) => api.get('/orders', { params }),
  get: (id) => api.get(`/orders/${id}`),
  cancel: (id) => api.patch(`/orders/${id}/cancel`),
  accept: (id) => api.patch(`/orders/${id}/accept`),
  reject: (id, reason) => api.patch(`/orders/${id}/reject`, { reason }),
  markOutForDelivery: (id, payload) => api.patch(`/orders/${id}/out-for-delivery`, payload),
  handover: (id, payload) => api.patch(`/orders/${id}/handover`, payload),
  confirmReceipt: (id) => api.patch(`/orders/${id}/confirm-receipt`),
};

export const rentalsApi = {
  list: (params) => api.get('/rentals', { params }),
  get: (id) => api.get(`/rentals/${id}`),
  submitReturn: (id, payload) => api.patch(`/rentals/${id}/return`, payload),
  extend: (id, payload) => api.patch(`/rentals/${id}/extend`, payload),
  buyout: (id, payload) => api.patch(`/rentals/${id}/buyout`, payload),
  inspect: (id, payload) => api.patch(`/rentals/${id}/inspect`, payload),
};

export const paymentsApi = {
  initiate: (payload) => api.post('/payments/initiate', payload),
  verifyEsewa: (data) => api.post('/payments/verify/esewa', { data }),
  verifyKhalti: (payload) => api.post('/payments/verify/khalti', payload),
  get: (transactionUuid) => api.get(`/payments/${transactionUuid}`),
};

export const reviewsApi = {
  create: (payload) => api.post('/reviews', payload),
  forListing: (id) => api.get(`/reviews/listing/${id}`),
  forSeller: (id) => api.get(`/reviews/seller/${id}`),
};

export const disputesApi = {
  create: (payload) => api.post('/disputes', payload),
  mine: () => api.get('/disputes/mine'),
  get: (id) => api.get(`/disputes/${id}`),
};

export const uploadsApi = {
  images: (files) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('images', f));
    return api.post('/uploads/images', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const publicSettingsApi = {
  get: () => api.get('/settings/public'),
};

export const adminApi = {
  pendingListings: () => api.get('/admin/listings/pending'),
  moderateListing: (id, payload) => api.patch(`/admin/listings/${id}/moderate`, payload),
  createComponent: (payload) => api.post('/admin/components', payload),
  updateComponent: (id, payload) => api.patch(`/admin/components/${id}`, payload),
  deleteComponent: (id) => api.delete(`/admin/components/${id}`),
  componentRequests: () => api.get('/admin/component-requests'),
  moderateComponentRequest: (id, payload) => api.patch(`/admin/component-requests/${id}`, payload),
  users: (params) => api.get('/admin/users', { params }),
  suspendUser: (id, payload) => api.patch(`/admin/users/${id}/suspend`, payload),
  disputes: (params) => api.get('/admin/disputes', { params }),
  resolveDispute: (id, payload) => api.patch(`/admin/disputes/${id}/resolve`, payload),
  settings: () => api.get('/admin/settings'),
  updateSettings: (payload) => api.patch('/admin/settings', payload),
  reports: () => api.get('/admin/reports/summary'),
  auditLogs: () => api.get('/admin/audit-logs'),
};
