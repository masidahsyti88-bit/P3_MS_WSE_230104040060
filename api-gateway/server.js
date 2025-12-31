// server.js (API Gateway - FIXED & TESTED)
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const axios = require('axios');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
app.use(cors());
app.use(express.json());

// ===== Logger =====
app.use((req, _res, next) => {
    console.log(`[GW] ${req.method} ${req.url}`);
    next();
});

const keepAliveAgent = new http.Agent({ keepAlive: true });

// ===== Target Service URLs =====
const AUTH_URL = process.env.AUTH_URL || 'http://localhost:4001';
const PRODUCT_URL = process.env.PRODUCT_URL || 'http://localhost:5001';
const ORDER_URL = process.env.ORDER_URL || 'http://localhost:5002';
const NOTIF_URL = process.env.NOTIF_URL || 'http://localhost:5003';

// ===== Axios Instances =====
const axiosAuth = axios.create({ baseURL: AUTH_URL, timeout: 12000, httpAgent: keepAliveAgent });
const axiosProd = axios.create({ baseURL: PRODUCT_URL, timeout: 12000, httpAgent: keepAliveAgent });
const axiosOrder = axios.create({ baseURL: ORDER_URL, timeout: 12000, httpAgent: keepAliveAgent });
const axiosNotif = axios.create({ baseURL: NOTIF_URL, timeout: 12000, httpAgent: keepAliveAgent });

// ===== Health Check =====
app.get('/', (_req, res) => res.send('API Gateway OK (MS1–MS7)'));

// ===== Auth Endpoints =====
app.post('/auth/login', async(req, res) => {
    try {
        const r = await axiosAuth.post('/login', req.body, { headers: { 'Content-Type': 'application/json' } });
        res.status(r.status).json(r.data);
    } catch (e) {
        res.status(502).json({ message: 'Login via gateway gagal', error: e.message });
    }
});

app.get('/auth/verify', async(req, res) => {
    try {
        const auth = req.headers.authorization || '';
        const r = await axiosAuth.get('/verify', { headers: { Authorization: auth } });
        res.status(r.status).json(r.data);
    } catch (e) {
        res.status(502).json({ message: 'Verify via gateway gagal', error: e.message });
    }
});

// ===== Auth Middleware =====
async function authVerify(req, res, next) {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Authorization Bearer <token> wajib' });
    }
    try {
        const r = await axiosAuth.get('/verify', { headers: { Authorization: auth } });
        if (r.status >= 200 && r.status < 300) {
            const user = r.data.user || {};
            req.user = user;
            req.headers['x-user-id'] = user.id || '';
            req.headers['x-user-username'] = user.username || '';
            req.headers['x-user-role'] = user.role || '';
            return next();
        }
        return res.status(401).json({ message: 'Token tidak valid', detail: r.data });
    } catch (e) {
        return res.status(502).json({ message: 'Verifikasi token gagal', error: e.message });
    }
}

// ===== Helper Proxy Builder =====
function buildProxyOptions(target, pathRewrite) {
    return {
        target,
        changeOrigin: true,
        xfwd: true,
        agent: keepAliveAgent,
        pathRewrite,
        onError(err, req, res) {
            console.error('[GW Proxy Error]', err.message);
            res.status(502).json({ message: 'Proxy error', error: err.message });
        },
    };
}

/* ==================== PRODUCTS (MS5) ==================== */
app.get(
    '/api/products',
    authVerify,
    createProxyMiddleware(buildProxyOptions(PRODUCT_URL, { '^/api': '' }))
);

app.post('/api/products', authVerify, async(req, res) => {
    try {
        const r = await axiosProd.post('/products', req.body, {
            headers: { 'Content-Type': 'application/json' },
        });
        res.status(r.status).json(r.data);
    } catch (e) {
        const status = (e.response && e.response.status) || 502;
        const errorData = (e.response && e.response.data) || e.message;
        res.status(status).json({ message: 'Create product via gateway gagal', error: errorData });
    }
});

/* ==================== ORDERS (MS6) ==================== */
app.post('/api/orders', authVerify, async(req, res) => {
    try {
        const r = await axiosOrder.post('/orders', req.body, {
            headers: {
                'Content-Type': 'application/json',
                Authorization: req.headers.authorization,
                'x-user-id': req.headers['x-user-id'],
                'x-user-role': req.headers['x-user-role'],
                'x-user-username': req.headers['x-user-username'],
            },
        });
        res.status(r.status).json(r.data);
    } catch (e) {
        const status = (e.response && e.response.status) || 502;
        const errorData = (e.response && e.response.data) || e.message;
        res.status(status).json({ message: 'Create order via gateway gagal', error: errorData });
    }
});

/* ==================== NOTIFICATIONS (MS7) ==================== */
app.get(
    '/api/notifications',
    authVerify,
    createProxyMiddleware(buildProxyOptions(NOTIF_URL, { '^/api': '' }))
);

app.post('/api/notifications/notify', authVerify, async(req, res) => {
    try {
        const r = await axiosNotif.post('/notify', req.body, {
            headers: {
                'Content-Type': 'application/json',
                Authorization: req.headers.authorization,
            },
        });
        res.status(r.status).json(r.data);
    } catch (e) {
        res.status(502).json({ message: 'Send notification gagal', error: e.message });
    }
});

// ===== Start Server =====
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`✅ API Gateway jalan di http://localhost:${PORT}`)); 