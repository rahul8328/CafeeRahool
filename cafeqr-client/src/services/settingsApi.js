
import axios from 'axios';

const api = axios.create({
    baseURL: 'https://localhost:63400/api',
    headers: { 'Content-Type': 'application/json' }
});

api.interceptors.request.use(
    config => {
        const token = localStorage.getItem('cafeqr_owner_token');
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
    },
    error => Promise.reject(error)
);
// THis is a change

api.interceptors.response.use(
    response => response,
    error => {
        if (error.response?.status === 401) {
            localStorage.removeItem('cafeqr_owner_token');

            if (
                window.location.pathname.startsWith('/admin') &&
                window.location.pathname !== '/admin/login'
            ) {
                window.location.href = '/admin/login';
            }
        }

        return Promise.reject(error);
    }
);

export const authApi = {
    login: payload => api.post('/auth/login', payload)
};

export const ordersApi = {
    getLive: (status = 'All') =>
        api.get('/orders/live', { params: { status } }),

    updateStatus: (id, status, markPaid = false) =>
        api.patch(`/orders/${id}/status`, { status, markPaid }),

    createCounter: payload => api.post('/orders/counter', payload),

    updatePayment: (id, paymentStatus) =>
        api.patch(`/orders/${id}/payment`, { paymentStatus })
};

export const menuApi = {
    getAll: () => api.get('/menu'),
    getAllAdmin: () => api.get('/menu/admin'),
    create: payload => api.post('/menu', payload),
    update: (id, payload) => api.put(`/menu/${id}`, payload),
    delete: id => api.delete(`/menu/${id}`)
};

export const tablesApi = {
    getAll: () => api.get('/tables'),
    create: payload => api.post('/tables', payload),
    update: (id, payload) => api.put(`/tables/${id}`, payload),
    delete: id => api.delete(`/tables/${id}`)
};

export const reportsApi = {
    getSummary: (from, to) =>
        api.get('/reports/summary', { params: { from, to } }),

    getOrders: (from, to) =>
        api.get('/reports/orders', { params: { from, to } })
};

export const settingsApi = {
    get: () => api.get('/settings'),
    update: payload => api.put('/settings', payload)
};

export default api;
