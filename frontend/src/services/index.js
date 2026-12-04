import api from "./api";

const d = (p) => p.then((r) => r.data);

export const authApi = {
  login: (email, password) => d(api.post("/auth/login/", { email, password })),
  register: (data) => d(api.post("/auth/register/", data)),
  registerOwner: (data) => d(api.post("/auth/register/owner/", data)),
  logout: (refresh) => d(api.post("/auth/logout/", { refresh })),
  me: () => d(api.get("/auth/me/")),
  updateMe: (data) => d(api.patch("/auth/me/", data)),
  changePassword: (data) => d(api.post("/auth/change-password/", data)),
  forgotPassword: (email) => d(api.post("/auth/forgot-password/", { email })),
  resetPassword: (data) => d(api.post("/auth/reset-password/", data)),
};

export const catalogApi = {
  config: () => d(api.get("/config/")),
  destinations: () => d(api.get("/destinations/")),
  destination: (slug) => d(api.get(`/destinations/${slug}/`)),
  categories: () => d(api.get("/categories/")),
  amenities: () => d(api.get("/amenities/")),
  content: (key) => d(api.get(`/content/${key}/`)),
  contact: (data) => d(api.post("/contact/", data)),
  newsletter: (email) => d(api.post("/newsletter/", { email })),
};

export const propertyApi = {
  search: (params) => d(api.get("/properties/", { params })),
  get: (idOrSlug) => d(api.get(`/properties/${idOrSlug}/`)),
  availability: (id, params) => d(api.get(`/properties/${id}/availability/`, { params })),
  calendar: (id, month) => d(api.get(`/properties/${id}/calendar/`, { params: { month } })),
  reviews: (id) => d(api.get(`/properties/${id}/reviews/`)),
  recentReviews: () => d(api.get("/reviews/recent/")),
  addReview: (id, data) => d(api.post(`/properties/${id}/reviews/`, data)),
};

export const bookingApi = {
  quote: (data) => d(api.post("/bookings/quote/", data)),
  create: (data) => d(api.post("/bookings/", data)),
  list: (params) => d(api.get("/bookings/", { params })),
  get: (id) => d(api.get(`/bookings/${id}/`)),
  cancel: (id, reason) => d(api.post(`/bookings/${id}/cancel/`, { reason })),
};

export const customerApi = {
  dashboard: () => d(api.get("/customer/dashboard/")),
  wishlist: () => d(api.get("/wishlist/")),
  wishlistIds: () => d(api.get("/wishlist/ids/")),
  save: (propertyId) => d(api.post("/wishlist/", { property_id: propertyId })),
  unsave: (propertyId) => d(api.delete(`/wishlist/property/${propertyId}/`)),
  notifications: (params) => d(api.get("/notifications/", { params })),
  markRead: (id) => d(api.patch(`/notifications/${id}/`, { is_read: true })),
  markAllRead: () => d(api.post("/notifications/mark-all-read/")),
  unreadCount: () => d(api.get("/notifications/unread-count/")),
};

export const ownerApi = {
  dashboard: () => d(api.get("/owner/dashboard/")),
  properties: (params) => d(api.get("/owner/properties/", { params: { mine: 1, page_size: 50, ...params } })),
  property: (id) => d(api.get(`/properties/${id}/`)),
  createProperty: (data) => d(api.post("/properties/", data)),
  updateProperty: (id, data) => d(api.patch(`/properties/${id}/`, data)),
  deleteProperty: (id) => d(api.delete(`/properties/${id}/`)),
  submitProperty: (id) => d(api.post(`/properties/${id}/submit/`)),
  uploadImage: (id, formData) => d(api.post(`/properties/${id}/images/`, formData)),
  updateImage: (id, imageId, data) => d(api.patch(`/properties/${id}/images/${imageId}/`, data)),
  deleteImage: (id, imageId) => d(api.delete(`/properties/${id}/images/${imageId}/`)),
  rooms: (propertyId) => d(api.get("/owner/rooms/", { params: { property: propertyId } })),
  createRoom: (data) => d(api.post("/owner/rooms/", data)),
  updateRoom: (id, data) => d(api.patch(`/owner/rooms/${id}/`, data)),
  deleteRoom: (id) => d(api.delete(`/owner/rooms/${id}/`)),
  inventory: (params) => d(api.get("/owner/inventory/", { params })),
  setInventory: (data) => d(api.post("/owner/inventory/", data)),
  bookings: (params) => d(api.get("/owner/bookings/", { params })),
  bookingAction: (id, action, message = "") => d(api.post(`/owner/bookings/${id}/${action}/`, { message })),
};

export const adminApi = {
  dashboard: () => d(api.get("/admin/dashboard/")),
  properties: (params) => d(api.get("/admin/properties/", { params })),
  approve: (id) => d(api.post(`/admin/properties/${id}/approve/`)),
  reject: (id, reason) => d(api.post(`/admin/properties/${id}/reject/`, { reason })),
  suspend: (id) => d(api.post(`/admin/properties/${id}/suspend/`)),
  propertySettings: (id, data) => d(api.post(`/admin/properties/${id}/settings/`, data)),
  bookings: (params) => d(api.get("/admin/bookings/", { params })),
  bookingStatus: (id, status, message) => d(api.post(`/admin/bookings/${id}/status/`, { status, message })),
  users: (params) => d(api.get("/admin/users/", { params })),
  updateUser: (id, data) => d(api.patch(`/admin/users/${id}/`, data)),
  verifyOwner: (id, verified) => d(api.post(`/admin/users/${id}/verify-owner/`, { verified })),
  reviews: (params) => d(api.get("/admin/reviews/", { params })),
  updateReview: (id, data) => d(api.patch(`/admin/reviews/${id}/`, data)),
  enquiries: (params) => d(api.get("/admin/enquiries/", { params })),
  updateEnquiry: (id, data) => d(api.patch(`/admin/enquiries/${id}/`, data)),
  // catalog
  saveDestination: (slug, data) => d(slug ? api.patch(`/destinations/${slug}/`, data) : api.post("/destinations/", data)),
  deleteDestination: (slug) => d(api.delete(`/destinations/${slug}/`)),
  saveCategory: (slug, data) => d(slug ? api.patch(`/categories/${slug}/`, data) : api.post("/categories/", data)),
  deleteCategory: (slug) => d(api.delete(`/categories/${slug}/`)),
  saveAmenity: (id, data) => d(id ? api.patch(`/amenities/${id}/`, data) : api.post("/amenities/", data)),
  deleteAmenity: (id) => d(api.delete(`/amenities/${id}/`)),
  saveContent: (key, data, exists) => d(exists ? api.patch(`/content/${key}/`, data) : api.post("/content/", { key, ...data })),
};
