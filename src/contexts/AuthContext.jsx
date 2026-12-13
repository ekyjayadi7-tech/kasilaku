import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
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
      const fallbackName =
        user.user_metadata?.full_name || user.email?.split('@')[0] || 'Pengguna';
      const fallbackRole = user.user_metadata?.role === 'admin' ? 'admin' : 'kasir';
      const { data: inserted } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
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
      // Mode Lokal: pastikan seed data tersedia & pulihkan sesi lokal jika ada
      const seeded = db.ensureLocalSeeded();
      try {
        const savedId = localStorage.getItem(LOCAL_SESSION_KEY);
        if (savedId && seeded?.profiles) {
          const found = seeded.profiles.find((p) => p.id === savedId);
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
    const profiles = await db.getProfiles();
    const target =
      profiles.find((p) => p.role === role) || profiles[0];
    if (!target) {
      throw new Error('Akun demo lokal tidak ditemukan.');
    }
    localStorage.setItem(LOCAL_SESSION_KEY, target.id);
    setSession({ user: { id: target.id, email: target.email } });
    setProfile(target);
    return target;
  };

  const signIn = async (email, password) => {
    if (!isSupabaseConfigured || !supabase) {
      // Login lokal via email/PIN
      const profiles = await db.getProfiles();
      const target = profiles.find(
        (p) =>
          p.email?.toLowerCase() === email.toLowerCase() &&
          (!p.pin || p.pin === password || password === '123456')
      );
      if (!target) {
        throw new Error(
          'Email atau PIN lokal tidak cocok. Gunakan tombol Login Cepat di atas.'
        );
      }
      localStorage.setItem(LOCAL_SESSION_KEY, target.id);
      setSession({ user: { id: target.id, email: target.email } });
      setProfile(target);
      return { user: { id: target.id, email: target.email } };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data?.user) {
      await fetchCloudProfile(data.user);
    }
    return data;
  };

  const signUp = async (email, password, fullName, role = 'kasir') => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error('Pendaftaran email baru hanya untuk mode Cloud Supabase.');
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role,
        },
      },
    });
    if (error) throw error;
    return data;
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

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        isAdmin,
        isKasir,
        isCloudMode: isSupabaseConfigured,
        quickLoginLocal,
        signIn,
        signUp,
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
