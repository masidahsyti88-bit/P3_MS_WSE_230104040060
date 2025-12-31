// notification-service/server.js
require('dotenv').config();

const express = require('express');
const cors = require('cors');

const app = express();

// ===== Middleware dasar =====
app.use(cors());
app.use(express.json());

// ===== In-memory storage =====
let notifications = [];

// ===== Logger (opsional, biar kelihatan request masuk) =====
app.use((req, _res, next) => {
    console.log(`[NOTIF] ${req.method} ${req.url}`);
    next();
});

// ===== Health check =====
app.get('/', (_req, res) => {
    res.send('Notification Service OK');
});

// ===== GET semua notifications =====
app.get('/notifications', (_req, res) => {
    res.json({
        data: notifications,
        total: notifications.length,
    });
});

// ===== GET notifications milik user tertentu (/notifications/my) =====
app.get('/notifications/my', (req, res) => {
    // Ambil user dari header yang dikirim gateway
    const username =
        req.headers['x-user-username'] ||
        req.headers['x-user-id'] ||
        'unknown';

    // Filter notifikasi berdasarkan username / user id
    const myNotif = notifications.filter((n) => n.to === username);

    res.json({
        user: username,
        data: myNotif,
        total: myNotif.length,
    });
});

// ===== POST buat notification baru =====
app.post('/notify', (req, res) => {
    const body = req.body || {};
    const to = body.to;
    const type = body.type;
    const title = body.title || 'New Notification';
    const message = body.message || '';
    const payload = body.payload || {};

    // Validasi sederhana
    if (!to || !type) {
        return res
            .status(400)
            .json({ message: 'Field "to" dan "type" wajib diisi' });
    }

    // Buat objek notifikasi baru
    const notif = {
        id: notifications.length + 1,
        to: to,
        type: type,
        title: title,
        message: message,
        payload: payload,
        createdAt: new Date().toISOString(),
    };

    notifications.push(notif);
    console.log(`[NOTIF] Notifikasi baru untuk ${notif.to} (${notif.type})`);

    res.status(201).json({
        message: 'Notification berhasil dibuat',
        notification: notif,
    });
});

// ===== Jalankan server =====
const PORT = process.env.PORT || 5003;
app.listen(PORT, () => {
    console.log(`✅ Notification Service running at http://localhost:${PORT}`);
});