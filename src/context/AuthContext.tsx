import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiRequest } from '../lib/api';
import { UserProfile } from '../types/nexus';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfile = async (user: User) => {
    const data = await apiRequest<{ user: UserProfile }>(user, '/api/me');
    setProfile(data.user);
    setAuthError(null);
    document.documentElement.setAttribute('data-theme', data.user.themePreference || 'dark');
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user) {
        try {
          await loadProfile(user);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to initialize workspace.');
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    }
  };

  const logout = async () => {
    await signOut(auth);
    setProfile(null);
    setAuthError(null);
  };

  const refreshProfile = async () => {
    if (!firebaseUser) return;
    setAuthError(null);
    try {
      await loadProfile(firebaseUser);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to initialize workspace.');
    }
  };

  const updateProfile = async (patch: Partial<UserProfile>) => {
    if (!firebaseUser) return;
    const data = await apiRequest<{ user: UserProfile }>(firebaseUser, '/api/me', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setProfile(data.user);
    document.documentElement.setAttribute('data-theme', data.user.themePreference || 'dark');
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        authError,
        signInWithGoogle,
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
