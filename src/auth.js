// Simple customer accounts for the assistant (sign up / sign in).
// Passwords are hashed with scrypt and never reach the AI.
// In production, replace this with TradeEthiopia's real login (tradethiopia.com already has /api/auth).
import fs from 'fs';
import crypto from 'crypto';

const USERS = './storage/users.json';
const TOKENS = './storage/tokens.json';
const read = (p, d) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d);
const write = (p, d) => { if (!fs.existsSync('./storage')) fs.mkdirSync('./storage'); fs.writeFileSync(p, JSON.stringify(d, null, 2)); };

const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const publicUser = u => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, company: u.company });
const norm = s => String(s || '').trim().toLowerCase();
const TOKEN_DAYS = 30;

function issueToken(userId) {
  const tokens = read(TOKENS, {});
  const token = crypto.randomBytes(32).toString('hex');
  tokens[token] = { userId, expires: Date.now() + TOKEN_DAYS * 864e5 };
  write(TOKENS, tokens);
  return token;
}

export function register({ name, email, phone, company, password }) {
  name = String(name || '').trim().slice(0, 80);
  email = norm(email).slice(0, 120);
  phone = String(phone || '').replace(/[^\d+]/g, '').slice(0, 20);
  if (!name) return { error: 'Please enter your name.' };
  if (!email && !phone) return { error: 'Please enter an email or phone number.' };
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: 'Please enter a valid email.' };
  if (String(password || '').length < 6) return { error: 'Password must be at least 6 characters.' };
  const users = read(USERS, []);
  if (users.some(u => (email && u.email === email) || (phone && u.phone === phone))) return { error: 'An account with this email or phone already exists. Please sign in.' };
  const salt = crypto.randomBytes(16).toString('hex');
  const user = { id: crypto.randomUUID(), name, email, phone, company: String(company || '').trim().slice(0, 120), salt, hash: hash(password, salt), createdAt: new Date().toISOString() };
  users.push(user);
  write(USERS, users);
  return { token: issueToken(user.id), user: publicUser(user) };
}

export function login({ login, password }) {
  const id = norm(login), phone = String(login || '').replace(/[^\d+]/g, '');
  const user = read(USERS, []).find(u => (u.email && u.email === id) || (u.phone && phone && u.phone === phone));
  if (!user) return { error: 'Wrong email/phone or password.' };
  const ok = crypto.timingSafeEqual(Buffer.from(hash(String(password || ''), user.salt), 'hex'), Buffer.from(user.hash, 'hex'));
  if (!ok) return { error: 'Wrong email/phone or password.' };
  return { token: issueToken(user.id), user: publicUser(user) };
}

export function userFromToken(token) {
  if (!token) return null;
  const t = read(TOKENS, {})[token];
  if (!t || t.expires < Date.now()) return null;
  const u = read(USERS, []).find(x => x.id === t.userId);
  return u ? publicUser(u) : null;
}

export function logout(token) {
  const tokens = read(TOKENS, {});
  delete tokens[token];
  write(TOKENS, tokens);
}

export const countUsers = () => read(USERS, []).length;
