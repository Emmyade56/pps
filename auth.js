/* PPS Pro — accounts.
   Accounts are stored on THIS device (IndexedDB). Passwords are never stored: only a salted
   PBKDF2-SHA256 hash. A one-time recovery key lets a player reset a forgotten password,
   because there is no server to email a reset link. */
(function (P) {
  const enc = new TextEncoder();
  const ITERS = 150000;
  const SESSION_KEY = 'pps.session';

  const b64 = b => { let s = ''; new Uint8Array(b).forEach(x => (s += String.fromCharCode(x))); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

  function newRecoveryKey() {
    const r = rnd(16); let s = '';
    for (let i = 0; i < 16; i++) { s += ALPHA[r[i] % ALPHA.length]; if (i % 4 === 3 && i < 15) s += '-'; }
    return s;
  }
  const normKey = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

  async function kdf(secret, saltB64, iters = ITERS) {
    if (!(window.crypto && crypto.subtle)) throw new Error('Secure crypto is unavailable. Open the app over https:// or localhost.');
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(saltB64), iterations: iters }, key, 256);
    return b64(bits);
  }
  function safeEq(a, b) {
    if (a.length !== b.length) return false;
    let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
  }

  function defaultSeason(now = new Date()) {
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const start = m >= 8 ? y : y - 1;
    return { id: P.uid(), name: `${start}/${String(start + 1).slice(2)}`, start: `${start}-08-01`, end: `${start + 1}-07-31` };
  }

  async function register({ name, username, password, number, position }) {
    username = String(username || '').trim().toLowerCase();
    name = String(name || '').trim();
    if (!name) throw new Error('Please enter your name.');
    if (!/^[a-z0-9_.]{3,24}$/.test(username)) throw new Error('Username must be 3–24 characters: letters, numbers, dot or underscore.');
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters.');
    const users = await P.db.all('users');
    if (users.some(u => u.username === username)) throw new Error('That username is already taken on this device.');
    const salt = b64(rnd(16)), recSalt = b64(rnd(16));
    const recoveryKey = newRecoveryKey();
    const user = {
      id: P.uid(), username, name, createdAt: Date.now(),
      salt, iters: ITERS, hash: await kdf(password, salt),
      recSalt, recHash: await kdf(normKey(recoveryKey), recSalt),
      fails: 0, lockUntil: 0,
      profile: { displayName: name, number: number || '', position: position || '', team: '', league: '', heightCm: '', weightKg: '', foot: '', country: '' },
      seasons: [defaultSeason()],
      customStats: [], customTests: [],
      settings: { theme: 'dark', autoBackup: true, autoReport: true, lastReportMonth: '' },
    };
    await P.db.put('users', user);
    return { user, recoveryKey };
  }

  async function login(username, password) {
    username = String(username || '').trim().toLowerCase();
    const users = await P.db.all('users');
    const user = users.find(u => u.username === username);
    const bad = new Error('Incorrect username or password.');
    if (!user) { await kdf(String(password || ''), b64(rnd(16))); throw bad; }
    if (user.lockUntil && user.lockUntil > Date.now()) {
      throw new Error(`Too many attempts. Try again in ${Math.ceil((user.lockUntil - Date.now()) / 1000)}s.`);
    }
    const h = await kdf(String(password || ''), user.salt, user.iters || ITERS);
    if (!safeEq(h, user.hash)) {
      user.fails = (user.fails || 0) + 1;
      if (user.fails >= 5) { user.lockUntil = Date.now() + 30000; user.fails = 0; }
      await P.db.put('users', user);
      throw bad;
    }
    user.fails = 0; user.lockUntil = 0;
    await P.db.put('users', user);
    return user;
  }

  async function resetPassword(username, recoveryKey, newPassword) {
    username = String(username || '').trim().toLowerCase();
    if (String(newPassword || '').length < 8) throw new Error('New password must be at least 8 characters.');
    const users = await P.db.all('users');
    const user = users.find(u => u.username === username);
    const bad = new Error('Username or recovery key is not correct.');
    if (!user) throw bad;
    const h = await kdf(normKey(recoveryKey), user.recSalt);
    if (!safeEq(h, user.recHash)) throw bad;
    return rotate(user, newPassword);
  }

  async function rotate(user, newPassword) {
    user.salt = b64(rnd(16)); user.iters = ITERS; user.hash = await kdf(newPassword, user.salt);
    const recoveryKey = newRecoveryKey();
    user.recSalt = b64(rnd(16)); user.recHash = await kdf(normKey(recoveryKey), user.recSalt);
    user.fails = 0; user.lockUntil = 0;
    await P.db.put('users', user);
    return { user, recoveryKey };
  }

  async function changePassword(user, oldPw, newPw) {
    if (String(newPw || '').length < 8) throw new Error('New password must be at least 8 characters.');
    const h = await kdf(String(oldPw || ''), user.salt, user.iters || ITERS);
    if (!safeEq(h, user.hash)) throw new Error('Current password is not correct.');
    return rotate(user, newPw);
  }

  async function verifyPassword(user, pw) {
    return safeEq(await kdf(String(pw || ''), user.salt, user.iters || ITERS), user.hash);
  }

  function setSession(uid, remember) {
    localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, uid);
  }
  const getSession = () => localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
  const clearSession = () => { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); };

  P.auth = { register, login, resetPassword, changePassword, verifyPassword, setSession, getSession, clearSession, defaultSeason };
})(window.PPS);
