import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { init, query } from './db.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({ origin: true }));
app.use(express.json());

// Health
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Register
app.post('/api/register', async (req, res) => {
  try {
    const {
      fullName,
      username,
      email,
      phone,
      birthDate,
      gender,
      address,
      password
    } = req.body || {};

    if (!fullName || !username || !email || !phone || !birthDate || !gender || !password) {
      return res.status(400).json({ error: 'Champs requis manquants' });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Insert user
    const insertSQL = `
      insert into users (id, email, username, password_hash, full_name, phone, birth_date, gender, address)
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      returning id, email, username, full_name, created_at;
    `;
    const id = uuidv4();
    const values = [id, email, username, passwordHash, fullName, phone, birthDate, gender, address || null];

    const { rows } = await query(insertSQL, values);
    return res.status(201).json({ user: rows[0] });
  } catch (err) {
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Email ou nom d\'utilisateur déjà utilisé' });
    }
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

// Login (by email or username)
app.post('/api/login', async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identifiant et mot de passe requis' });
    }

    const { rows } = await query(
      `select id, email, username, full_name, password_hash from users where email=$1 or username=$1 limit 1`,
      [identifier]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Identifiants invalides' });
    }

    // Return a minimal session object (no JWT for now)
    return res.json({ user: { id: user.id, email: user.email, username: user.username, fullName: user.full_name } });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
});

(async () => {
  try {
    await init();
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (e) {
    console.error('Failed to init DB:', e);
    process.exit(1);
  }
})();
