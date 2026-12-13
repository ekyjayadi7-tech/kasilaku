import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  supabase,
  supabaseSignUpClient,
  isSupabaseConfigured,
  normalizeLoginIdentifier,
  extractUsername,
  formatAuthError,
} from '../lib/supabase';
import { db, LOCAL_SESSION_KEY } from '../services/db';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCloudProfile = useCallback(async (user) => {
    if (!supabase || !user) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Error fetching profile:', error);
      return null;
    }

    if (!data) {
      const fallbackUsername =
        user.user_metadata?.username || extractUsername(user.email) || 'user';
      const fallbackName =
        user.user_metadata?.full_name ||
        (fallbackUsername === 'ikka' ? 'Ikka' : fallbackUsername);
      const fallbackRole =
        user.user_metadata?.role === 'admin' || fallbackUsername === 'ikka'
          ? 'admin'
          : 'kasir';

      const { data: inserted } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            username: fallbackUsername,
            full_name: fallbackName,
            role: fallbackRole,
            email: user.email || '',
          },
          { onConflict: 'id' }
        )
        .select()
        .maybeSingle();

      const resolved = inserted || {
        id: user.id,
        username: fallbackUsername,
        full_name: fallbackName,
        role: fallbackRole,
        email: user.email || '',
      };
      setProfile(resolved);
      return resolved;
    }

    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      // Mode Lokal: pastikan seed data & akun ikka tersedia, lalu pulihkan sesi lokal
      db.ensureLocalSeeded();
      const profiles = db.ensureLocalIkka();
      try {
        const savedId = localStorage.getItem(LOCAL_SESSION_KEY);
        if (savedId && profiles) {
          const found = profiles.find((p) => p.id === savedId);
          if (found) {
            setSession({ user: { id: found.id, email: found.email } });
            setProfile(found);
          } else {
            localStorage.removeItem(LOCAL_SESSION_KEY);
          }
        }
      } catch {
        localStorage.removeItem(LOCAL_SESSION_KEY);
      }
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data: { session: currentSession } }) => {
      if (!mounted) return;
      setSession(currentSession);
      if (currentSession?.user) {
        await fetchCloudProfile(currentSession.user);
      }
      if (mounted) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      if (!mounted) return;
      setSession(newSession);
      if (newSession?.user) {
        await fetchCloudProfile(newSession.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchCloudProfile]);

  const quickLoginLocal = async (role) => {
    const profiles = db.ensureLocalIkka();
    const target =
      role === 'admin'
        ? profiles.find((p) => p.username === 'ikka') || profiles.find((p) => p.role === 'admin')
        : profiles.find((p) => p.role === role) || profiles[0];
    if (!target) {
      throw new Error('Akun demo lokal tidak ditemukan.');
    }
    localStorage.setItem(LOCAL_SESSION_KEY, target.id);
    setSession({ user: { id: target.id, email: target.email } });
    setProfile(target);
    return target;
  };

  const signIn = async (identifier, password) => {
    const cleanInput = String(identifier || '').trim().toLowerCase();
    if (!cleanInput) {
      throw new Error('Username atau email wajib diisi.');
    }
    const normalizedEmail = normalizeLoginIdentifier(cleanInput);
    const cleanUsername = extractUsername(cleanInput);

    if (!isSupabaseConfigured || !supabase) {
      const profiles = db.ensureLocalIkka();
      const target = profiles.find(
        (p) =>
          (p.username?.toLowerCase() === cleanUsername ||
            p.email?.toLowerCase() === normalizedEmail) &&
          (!p.pin || p.pin === password || (p.role === 'kasir' && password === '123456'))
      );
      if (!target) {
        throw new Error('Username/email atau sandi tidak cocok.');
      }
      localStorage.setItem(LOCAL_SESSION_KEY, target.id);
      setSession({ user: { id: target.id, email: target.email } });
      setProfile(target);
      return { user: { id: target.id, email: target.email } };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error) {
      throw new Error(formatAuthError(error));
    }

    if (data?.user) {
      await fetchCloudProfile(data.user);
    }
    return data;
  };

  const signUp = async (identifier, password, fullName, role = 'kasir') => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Pendaftaran mandiri di halaman login hanya untuk mode Cloud Supabase.');
    }
    const email = normalizeLoginIdentifier(identifier);
    const username = extractUsername(identifier);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          username,
          full_name: fullName,
          role,
        },
      },
    });
    if (error) throw new Error(formatAuthError(error));
    return data;
  };

  // Pembuatan akun baru oleh Owner (ikka) menggunakan supabaseSignUpClient terpisah
  // agar sesi login ikka tidak tertimpa atau ter-logout.
  const createUserByAdmin = async ({ username, fullName, password, role = 'kasir' }) => {
    const currentIsOwner =
      profile?.username?.toLowerCase() === 'ikka' ||
      profile?.email?.toLowerCase() === 'ikka@kasilaku.com' ||
      profile?.email?.toLowerCase() === 'ikka@kasilaku.local';
    if (!currentIsOwner) {
      throw new Error('Hanya akun owner (ikka) yang dapat membuat akun baru.');
    }
    const cleanUsername = String(username || '')
      .trim()
      .toLowerCase()
      .replace(/^@+/, '');

    if (!cleanUsername || !/^[a-z0-9._-]+$/.test(cleanUsername)) {
      throw new Error(
        'Username hanya boleh berisi huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-) tanpa spasi.'
      );
    }
    if (!String(fullName || '').trim()) {
      throw new Error('Nama lengkap wajib diisi.');
    }
    if (!password || password.length < 6) {
      throw new Error('Password minimal harus 6 karakter.');
    }

    const targetRole = role === 'admin' ? 'admin' : 'kasir';

    if (!isSupabaseConfigured || !supabase || !supabaseSignUpClient) {
      return db.createLocalUser({
        username: cleanUsername,
        fullName: fullName.trim(),
        password,
        role: targetRole,
      });
    }

    const email = normalizeLoginIdentifier(cleanUsername);
    const { data, error } = await supabaseSignUpClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          username: cleanUsername,
          full_name: fullName.trim(),
          role: targetRole,
        },
      },
    });

    if (error) {
      throw new Error(formatAuthError(error));
    }

    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('Username tersebut sudah terdaftar. Silakan gunakan username lain.');
    }

    if (!data?.user?.id) {
      throw new Error('Gagal membuat akun di Supabase Auth.');
    }

    // Sinkronkan baris ke public.profiles memakai sesi Admin yang sedang aktif (upsert)
    const { data: syncedProfile, error: profileErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: data.user.id,
          username: cleanUsername,
          full_name: fullName.trim(),
          role: targetRole,
          email,
        },
        { onConflict: 'id' }
      )
      .select()
      .maybeSingle();

    if (profileErr) {
      throw new Error(`Akun dibuat, namun gagal sinkron profil: ${profileErr.message}`);
    }

    return (
      syncedProfile || {
        id: data.user.id,
        username: cleanUsername,
        full_name: fullName.trim(),
        role: targetRole,
        email,
      }
    );
  };

  const signOut = async () => {
    if (!isSupabaseConfigured || !supabase) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      setSession(null);
      setProfile(null);
      return;
    }
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!isSupabaseConfigured || !supabase) {
      const profiles = await db.getProfiles();
      const found = profiles.find((p) => p.id === profile?.id);
      if (found) setProfile(found);
      return;
    }
    if (session?.user) {
      await fetchCloudProfile(session.user);
    }
  };

  const isAdmin = profile?.role === 'admin';
  const isKasir = profile?.role === 'kasir';
  const isOwnerIkka =
    profile?.username?.toLowerCase() === 'ikka' ||
    profile?.email?.toLowerCase() === 'ikka@kasilaku.com' ||
    profile?.email?.toLowerCase() === 'ikka@kasilaku.local';

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        isAdmin,
        isKasir,
        isOwnerIkka,
        isCloudMode: isSupabaseConfigured,
        quickLoginLocal,
        signIn,
        createUserByAdmin,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
