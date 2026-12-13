import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-key')
);

// Client utama untuk sesi pengguna yang sedang login
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// Client kedua khusus pendaftaran akun oleh Admin agar sesi Admin aktif tidak tertimpa/ter-logout
export const supabaseSignUpClient = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'kasilaku-signup-ephemeral',
      },
    })
  : null;

export function normalizeLoginIdentifier(input) {
  const clean = String(input || '').trim().toLowerCase();
  if (!clean) return '';
  if (clean.includes('@')) return clean;
  return `${clean}@kasilaku.local`;
}

export function extractUsername(input) {
  const clean = String(input || '').trim().toLowerCase();
  if (!clean) return '';
  return clean.includes('@') ? clean.split('@')[0] : clean;
}

export function formatAuthError(err) {
  const msg = String(err?.message || err || '');
  const lower = msg.toLowerCase();

  if (
    lower.includes('already registered') ||
    lower.includes('already been registered') ||
    lower.includes('duplicate key')
  ) {
    return 'Username atau email tersebut sudah terdaftar. Silakan gunakan username lain.';
  }
  if (lower.includes('at least 6') || lower.includes('weak_password')) {
    return 'Password minimal harus 6 karakter.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Username/email atau password salah.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Nonaktifkan "Confirm email" di Supabase Dashboard (Authentication > Providers > Email) agar login username langsung aktif.';
  }
  if (lower.includes('signups not allowed') || lower.includes('signup_disabled')) {
    return 'Pendaftaran akun baru dinonaktifkan di pengaturan Supabase Auth.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Format username tidak valid. Gunakan huruf, angka, titik (.), atau garis bawah (_) tanpa spasi.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Terlalu banyak percobaan. Silakan tunggu beberapa saat lalu coba lagi.';
  }

  return msg || 'Terjadi kesalahan autentikasi.';
}
