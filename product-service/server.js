// product-service/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// === Middleware dasar ===
app.use(cors());
app.use(express.json());

// === Logger agar kelihatan request yang masuk ===
app.use((req, _res, next) => {
    console.log(`[PRODUCT] ${req.method} ${req.url}`);
    next();
});

// === Data produk in-memory (simulasi database) ===
let products = [
    { id: 1, name: 'Pulpen', price: 5000 },
    { id: 2, name: 'Buku Tulis', price: 12000 },
];

// === Health check ===
app.get('/', (_req, res) => {
    res.send('✅ Product Service OK');
});

// === GET semua produk ===
app.get('/products', (_req, res) => {
    res.status(200).json(products);
});

// === GET produk berdasarkan ID ===
app.get('/products/:id', (req, res) => {
    const id = Number(req.params.id);
    const product = products.find((p) => p.id === id);

    if (!product) {
        return res.status(404).json({ message: 'Produk tidak ditemukan' });
    }

    res.status(200).json(product);
});

// === POST produk baru ===
app.post('/products', (req, res) => {
    const { name, price } = req.body || {};

    if (!name || price == null || isNaN(Number(price))) {
        return res
            .status(400)
            .json({ message: 'Field name dan price (angka) wajib diisi' });
    }

    const id = products.length > 0 ? products[products.length - 1].id + 1 : 1;
    const newProduct = { id, name, price: Number(price) };
    products.push(newProduct);

    console.log(`[PRODUCT] Produk baru dibuat:`, newProduct);

    res.status(201).json({
        message: 'Produk berhasil dibuat',
        product: newProduct,
    });
});

// === Jalankan server ===
const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
    console.log(`🚀 Product Service running at http://localhost:${PORT}`);
});