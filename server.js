const express = require('express');
const bodyParser = require('body-parser');
const jwt = require('jsonwebtoken');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'evemumbus_jwt_secret_2026_9837a2f1c0';

// Configure body parser to handle base64 image/video uploads (up to 10MB)
app.use(bodyParser.json({ limit: '10mb' }));
app.use(bodyParser.urlencoded({ limit: '10mb', extended: true }));

// Database initialization
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'evemumbus.db');
const db = new sqlite3.Database(dbPath);

// Helper functions to wrap SQLite in Promises
const dbRun = (query, params = []) => new Promise((resolve, reject) => {
  db.run(query, params, function(err) {
    if (err) reject(err);
    else resolve({ lastID: this.lastID, changes: this.changes });
  });
});

const dbAll = (query, params = []) => new Promise((resolve, reject) => {
  db.all(query, params, (err, rows) => {
    if (err) reject(err);
    else resolve(rows);
  });
});

const dbGet = (query, params = []) => new Promise((resolve, reject) => {
  db.get(query, params, (err, row) => {
    if (err) reject(err);
    else resolve(row);
  });
});

// Seed default data if database is empty
async function initDB() {
  await dbRun(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      cat TEXT,
      price TEXT,
      desc TEXT,
      image TEXT,
      bg TEXT,
      tag TEXT,
      sizes TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS reels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      price TEXT,
      views TEXT,
      image TEXT,
      video TEXT,
      bg TEXT,
      desc TEXT,
      sizes TEXT
    )
  `);

  await dbRun(`
    CREATE TABLE IF NOT EXISTS order_clicks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      product_name TEXT,
      price TEXT,
      timestamp TEXT
    )
  `);

  const settingsCount = await dbGet('SELECT COUNT(*) as count FROM settings');
  if (settingsCount.count === 0) {
    console.log('Seeding initial database...');
    
    // Seed default settings
    const defaultSettings = {
      password: 'evemumbus2026',
      storeName: 'Evemumbus Urban Fashions',
      tagline: 'Dress Sharp. Stay Urban.',
      sub: 'Casual wear · Official wear · Sneakers',
      location: 'Royal Palm Mall, First Floor BM 53',
      wa: '254743737270',
      hero: "Men's Wear",
      social1: '@evemumbus',
      social2: 'evapierra',
      cats: 'Casual, Official, Sneakers, Sale',
      colour: '#111827',
      activeState: 'true',
      waOrders: 'true',
      showBadge: 'true',
      showReels: 'true',
      showSizes: 'true',
      showHero: 'true'
    };

    for (const [key, val] of Object.entries(defaultSettings)) {
      await dbRun('INSERT INTO settings (key, value) VALUES (?, ?)', [key, val]);
    }

    // Seed default products with KSh prices
    const defaultProducts = [
      {name:'Classic Oxford Shirt',cat:'Official',price:'KSh 650',desc:'Crisp cotton, slim-fit collar. Available in white, navy and light blue.',bg:'#f3f4f6',tag:'NEW',sizes:['S','M','L','XL','2XL'],image:''},
      {name:'Urban Cargo Pants',cat:'Casual',price:'KSh 780',desc:'Relaxed fit with 6 pockets. Dark olive and black available.',bg:'#f3f4f6',tag:'',sizes:['S','M','L','XL','2XL'],image:''},
      {name:'Air Force 1 Lows',cat:'Sneakers',price:'KSh 1,400',desc:'Clean white leather upper. Triple-stitched sole. Sizes 7–12.',bg:'#f3f4f6',tag:'HOT',sizes:['7','8','9','10','11','12'],image:''},
      {name:'Slim Chino Trousers',cat:'Official',price:'KSh 590',desc:'Stretch twill fabric, tapered leg. Khaki, navy, grey.',bg:'#f3f4f6',tag:'',sizes:['S','M','L','XL'],image:''},
      {name:'Oversized Graphic Tee',cat:'Casual',price:'KSh 320',desc:'100% cotton drop-shoulder. 5 print options.',bg:'#f3f4f6',tag:'SALE',sizes:['S','M','L','XL','2XL'],image:''},
      {name:'Suede Chelsea Boots',cat:'Official',price:'KSh 1,200',desc:'Pull-on suede, rubber sole. Brown and black.',bg:'#f3f4f6',tag:'NEW',sizes:['7','8','9','10','11'],image:''},
      {name:'Linen Blazer',cat:'Official',price:'KSh 1,100',desc:'Unstructured linen, breathable for any occasion.',bg:'#f3f4f6',tag:'',sizes:['S','M','L','XL'],image:''},
      {name:'Jogger Set',cat:'Casual',price:'KSh 850',desc:'Matching hoodie + joggers. Heavyweight fleece.',bg:'#f3f4f6',tag:'HOT',sizes:['S','M','L','XL','2XL'],image:''}
    ];

    for (const p of defaultProducts) {
      await dbRun(
        'INSERT INTO products (name, cat, price, desc, image, bg, tag, sizes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [p.name, p.cat, p.price, p.desc, JSON.stringify([]), p.bg, p.tag, JSON.stringify(p.sizes)]
      );
    }

    // Seed default reels with KSh prices
    const defaultReels = [
      {name:'Oxford Shirt',price:'KSh 650',bg:'#f3f4f6',views:'14K',desc:'Oxford Shirt — styled for the office and beyond.',sizes:['S','M','L','XL','2XL'],image:'',video:''},
      {name:'Cargo Pants',price:'KSh 780',bg:'#f3f4f6',views:'22K',desc:'Urban Cargo Pants — how to wear them 3 ways.',sizes:['S','M','L','XL','2XL'],image:'',video:''},
      {name:'Air Force 1s',price:'KSh 1,400',bg:'#f3f4f6',views:'38K',desc:'Air Force 1 Lows — every outfit they work with.',sizes:['7','8','9','10','11','12'],image:'',video:''},
      {name:'Linen Blazer',price:'KSh 1,100',bg:'#f3f4f6',views:'9K',desc:'Linen Blazer — casual Friday to date night.',sizes:['S','M','L','XL'],image:'',video:''},
      {name:'Jogger Set',price:'KSh 850',bg:'#f3f4f6',views:'17K',desc:'Jogger Set — the full fit in motion.',sizes:['S','M','L','XL','2XL'],image:'',video:''}
    ];

    for (const r of defaultReels) {
      await dbRun(
        'INSERT INTO reels (name, price, views, image, video, bg, desc, sizes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [r.name, r.price, r.views, r.image, r.video, r.bg, r.desc, JSON.stringify(r.sizes)]
      );
    }
    console.log('Seeding completed successfully.');
  }
}

initDB().catch(console.error);

// JWT verification middleware
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token missing' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

// ── PAGES ──
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'evemumbus-feed.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'evemumbus-admin.html'));
});

app.get('/product/:id', async (req, res) => {
  try {
    const product = await dbGet('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) {
      return res.redirect('/');
    }
    const title = product.name;
    const desc = product.desc || 'Eve Mumbus Urban Fashions';
    const imageUrl = `${req.protocol}://${req.get('host')}/api/products/${product.id}/image`;
    const redirectUrl = `/?product=${product.id}`;
    
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <!-- Open Graph Metadata for WhatsApp / Social Previews -->
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="${imageUrl}" />
  <meta property="og:url" content="${req.protocol}://${req.get('host')}/product/${product.id}" />
  <meta property="og:type" content="product" />
  <meta name="twitter:card" content="summary_large_image" />
  
  <!-- JS Redirection to SPA Storefront -->
  <script>
    window.location.href = "${redirectUrl}";
  </script>
</head>
<body>
  <p>Redirecting to <a href="${redirectUrl}">${title}</a>...</p>
</body>
</html>
    `;
    res.send(html);
  } catch (err) {
    res.redirect('/');
  }
});

// ── API ENDPOINTS ──

// Public Store Data API
app.get('/api/data', async (req, res) => {
  try {
    const settingsRows = await dbAll('SELECT key, value FROM settings');
    const settings = {};
    settingsRows.forEach(r => {
      // Cast boolean strings
      if (r.value === 'true') settings[r.key] = true;
      else if (r.value === 'false') settings[r.key] = false;
      else settings[r.key] = r.value;
    });
    
    // Hide password hash
    delete settings.password;

    const productsRows = await dbAll('SELECT * FROM products');
    const products = productsRows.map(p => ({
      ...p,
      sizes: p.sizes ? JSON.parse(p.sizes) : []
    }));

    const reelsRows = await dbAll('SELECT * FROM reels');
    const reels = reelsRows.map(r => ({
      ...r,
      sizes: r.sizes ? JSON.parse(r.sizes) : []
    }));

    res.json({ settings, products, reels });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin Login API
app.post('/api/login', async (req, res) => {
  const { password } = req.body;
  try {
    const row = await dbGet('SELECT value FROM settings WHERE key = "password"');
    if (row && row.value === password) {
      const token = jwt.sign({ admin: true }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ success: true, token });
    } else {
      res.json({ success: false, error: 'Incorrect password' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Save Settings API
app.post('/api/settings', authenticateToken, async (req, res) => {
  const settings = req.body;
  try {
    for (const [key, val] of Object.entries(settings)) {
      if (key === 'password') continue; // Don't allow password modifications here
      await dbRun('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = ?', [key, String(val), String(val)]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Change Password API
app.post('/api/change-password', authenticateToken, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  try {
    const row = await dbGet('SELECT value FROM settings WHERE key = "password"');
    if (row && row.value === currentPassword) {
      await dbRun('UPDATE settings SET value = ? WHERE key = "password"', [newPassword]);
      res.json({ success: true });
    } else {
      res.json({ success: false, error: 'Current password is incorrect' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Products CRUD API
app.post('/api/products', authenticateToken, async (req, res) => {
  const { name, cat, price, desc, image, bg, tag, sizes } = req.body;
  try {
    const result = await dbRun(
      'INSERT INTO products (name, cat, price, desc, image, bg, tag, sizes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [name, cat, price, desc, image, bg, tag, JSON.stringify(sizes || [])]
    );
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', authenticateToken, async (req, res) => {
  const { name, cat, price, desc, image, bg, tag, sizes } = req.body;
  try {
    await dbRun(
      'UPDATE products SET name = ?, cat = ?, price = ?, desc = ?, image = ?, bg = ?, tag = ?, sizes = ? WHERE id = ?',
      [name, cat, price, desc, image, bg, tag, JSON.stringify(sizes || []), req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/products/:id', authenticateToken, async (req, res) => {
  try {
    await dbRun('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reels CRUD API
app.post('/api/reels', authenticateToken, async (req, res) => {
  const { name, price, views, image, video, bg, desc, sizes } = req.body;
  try {
    const result = await dbRun(
      'INSERT INTO reels (name, price, views, image, video, bg, desc, sizes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [name, price, views, image, video, bg, desc, JSON.stringify(sizes || [])]
    );
    res.json({ success: true, id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/reels/:id', authenticateToken, async (req, res) => {
  const { name, price, views, image, video, bg, desc, sizes } = req.body;
  try {
    await dbRun(
      'UPDATE reels SET name = ?, price = ?, views = ?, image = ?, video = ?, bg = ?, desc = ?, sizes = ? WHERE id = ?',
      [name, price, views, image, video, bg, desc, JSON.stringify(sizes || []), req.params.id]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/reels/:id', authenticateToken, async (req, res) => {
  try {
    await dbRun('DELETE FROM reels WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── WHATSAPP ORDER CLICKS LOGGING ──
app.post('/api/order-click', async (req, res) => {
  const { product_id, product_name, price } = req.body;
  try {
    await dbRun(
      "INSERT INTO order_clicks (product_id, product_name, price, timestamp) VALUES (?, ?, ?, datetime('now', 'localtime'))",
      [product_id, product_name, price]
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/order-clicks', authenticateToken, async (req, res) => {
  try {
    const clicks = await dbAll('SELECT * FROM order_clicks ORDER BY timestamp DESC');
    res.json(clicks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:id/image', async (req, res) => {
  try {
    const row = await dbGet('SELECT image FROM products WHERE id = ?', [req.params.id]);
    if (!row || !row.image) {
      return res.status(404).send('Image not found');
    }
    let images = [];
    const imageField = row.image;
    if (imageField.trim().startsWith('[')) {
      try {
        images = JSON.parse(imageField);
      } catch (e) {
        images = [imageField];
      }
    } else {
      images = [imageField];
    }
    if (images.length === 0 || !images[0]) {
      return res.status(404).send('Image empty');
    }
    const firstImage = images[0];
    if (firstImage.startsWith('data:')) {
      const matches = firstImage.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return res.status(400).send('Invalid base64 image format');
      }
      const contentType = matches[1];
      const buffer = Buffer.from(matches[2], 'base64');
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': buffer.length
      });
      res.end(buffer);
    } else {
      res.redirect(firstImage);
    }
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get('/api/reels/:id/image', async (req, res) => {
  try {
    const row = await dbGet('SELECT image FROM reels WHERE id = ?', [req.params.id]);
    if (!row || !row.image) {
      return res.status(404).send('Image not found');
    }
    const firstImage = row.image;
    if (firstImage.startsWith('data:')) {
      const matches = firstImage.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return res.status(400).send('Invalid base64 image format');
      }
      const contentType = matches[1];
      const buffer = Buffer.from(matches[2], 'base64');
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': buffer.length
      });
      res.end(buffer);
    } else {
      res.redirect(firstImage);
    }
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running at http://0.0.0.0:${PORT}`);
});
