// Login with Gmail (Firebase). Nothing of it is loaded before somebody wants to log in, or was logged in the last time: guests never wait for it.
const KIT = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
/** This is the public address of the project, not a secret: every browser has to know it. What may be read and written is decided by the rules of the database. */
const PROJECT = { apiKey: 'AIzaSyBM2SYmRoavXLzZkplbWfx8fwIZGM2GfeI', authDomain: 'goli-gundu-game-2f6f8.firebaseapp.com', projectId: 'goli-gundu-game-2f6f8', storageBucket: 'goli-gundu-game-2f6f8.firebasestorage.app', messagingSenderId: '566705088154', appId: '1:566705088154:web:b2b0e3bf911d15becfa123' };
const MARK = 'goli-gmail', was = { get() { try { return localStorage.getItem(MARK) === '1'; } catch { return false; } }, set(v) { try { v ? localStorage.setItem(MARK, '1') : localStorage.removeItem(MARK); } catch {} } };
let kit = null, tell = () => {};
/** Who is logged in: { id, name }, or null for a guest. `ready`: the login window can open at once (it has to open right at the click, or the browser blocks it). */
export const account = { user: null, ready: false, get before() { return was.get(); } };
export const onAccount = f => { tell = f; };
export function prepare() {
  return kit ||= (async () => {
    const [A, U] = await Promise.all([import(KIT + 'app.js'), import(KIT + 'auth.js')]), app = A.initializeApp(PROJECT), auth = U.getAuth(app);
    U.onAuthStateChanged(auth, u => { const old = account.user?.id; account.user = u && { id: u.uid, name: u.displayName || 'Player' }; was.set(!!u); tell(account.user); if (u && u.uid !== old) greet(app, u).catch(e => console.warn('The player could not be stored:', e.code || e.message)); });
    await auth.authStateReady(); account.ready = true; return { U, auth };
  })().catch(e => { kit = null; throw e; });
}
/** The first login makes a page for the player in the database. */
async function greet(app, u) { const F = await import(KIT + 'firestore.js'), at = F.doc(F.getFirestore(app), 'players', u.uid); if (!(await F.getDoc(at)).exists()) await F.setDoc(at, { name: u.displayName || 'Player', coins: 0, level: 1, wins: 0 }); }
export async function login() { const { U, auth } = await prepare(), by = new U.GoogleAuthProvider(); by.setCustomParameters({ prompt: 'select_account' }); await U.signInWithPopup(auth, by); }
export async function logout() { const { U, auth } = await prepare(); await U.signOut(auth); }
/** What went wrong, in words for the player. */
export const trouble = e => ({ 'auth/popup-closed-by-user': 'The login window was closed. Try again, or play as a guest.', 'auth/cancelled-popup-request': '', 'auth/popup-blocked': 'Your browser blocked the login window. Allow pop-ups for this page and try again.', 'auth/unauthorized-domain': 'Gmail login does not work on this address yet. You can play as a guest.', 'auth/network-request-failed': 'No connection to the login. Check your internet and try again.' }[e?.code] ?? 'Gmail login does not work right now. You can play as a guest.');
