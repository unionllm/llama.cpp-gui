import { create } from 'zustand';
import { login as apiLogin, getProfile, type UserProfile } from '../services/auth';

const TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
const STORAGE_KEY = 'auth_token_v2';

async function encryptToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyData = new TextEncoder().encode('uniollm-secret-key-v1');
  const key = await crypto.subtle.importKey(
    'raw',
    keyData,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(token)
  );
  // Combine iv and encrypted data: iv + encrypted
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), iv.length);
  return btoa(String.fromCharCode(...combined));
}

async function decryptToken(encryptedToken: string): Promise<string | null> {
  try {
    const combined = Uint8Array.from(atob(encryptedToken), (c) => c.charCodeAt(0));
    const iv = combined.slice(0, 12);
    const encrypted = combined.slice(12);
    const keyData = new TextEncoder().encode('uniollm-secret-key-v1');
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'AES-GCM' },
      false,
      ['decrypt']
    );
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      encrypted
    );
    return new TextDecoder().decode(decrypted);
  } catch {
    return null;
  }
}

interface UserState {
  isLoggedIn: boolean;
  token: string | null;
  user: UserProfile | null;
  loading: boolean;
  error: string | null;

  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  restoreSession: () => Promise<void>;
}

export const useUserStore = create<UserState>((set) => ({
  isLoggedIn: false,
  token: null,
  user: null,
  loading: false,
  error: null,

  login: async (email, password) => {
    set({ loading: true, error: null });
    try {
      const res = await apiLogin(email, password);
      if (res.requires_2fa) {
        set({ loading: false, error: '暂不支持 2FA 认证' });
        return;
      }
      // Store token with expiry timestamp for session management
      const encryptedToken = await encryptToken(res.token);
      localStorage.setItem(STORAGE_KEY, encryptedToken);
      localStorage.setItem('token_expiry', String(Date.now() + TOKEN_EXPIRY_MS));
      set({
        isLoggedIn: true,
        token: res.token,
        user: res.user,
        loading: false,
      });
    } catch (e: any) {
      set({ loading: false, error: e.message || '登录失败' });
      throw e;
    }
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem('token_expiry');
    set({ isLoggedIn: false, token: null, user: null });
  },

  restoreSession: async () => {
    const encryptedToken = localStorage.getItem(STORAGE_KEY);
    if (!encryptedToken) return;

    // Check token expiry
    const expiryStr = localStorage.getItem('token_expiry');
    if (expiryStr && Date.now() > Number(expiryStr)) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('token_expiry');
      return;
    }

    // Decrypt token
    const token = await decryptToken(encryptedToken);
    if (!token) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('token_expiry');
      return;
    }

    try {
      const user = await getProfile(token);
      set({ isLoggedIn: true, token, user });
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('token_expiry');
    }
  },
}));
