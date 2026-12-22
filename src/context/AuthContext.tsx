import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, AppNotification } from '../types';
import {
  apiGetMe,
  apiLogin,
  apiLogout,
  apiUpdateProfile,
  apiChangePassword,
  apiGetNotifications,
  apiMarkNotificationRead,
  apiMarkAllNotificationsRead,
  subscribeToRealtime,
} from '../lib/api';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { supabaseApi } from '../lib/supabaseApi';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (identifier: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: Partial<User>) => Promise<void>;
  changePassword: (currentPass: string, newPass: string) => Promise<{ success: boolean; message: string }>;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const loadNotifications = async () => {
    if (!user) return;
    try {
      const res = await apiGetNotifications();
      setNotifications(res.notifications);
    } catch (e) {
      console.error('Failed to fetch notifications', e);
    }
  };

  useEffect(() => {
    let mounted = true;

    const loadInitial = async () => {
      try {
        const data = await apiGetMe();
        if (mounted) setUser(data.user);
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadInitial();

    if (!isSupabaseConfigured || !supabase) {
      return () => {
        mounted = false;
      };
    }

    const authSubscription = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setNotifications([]);
        return;
      }
      if (session?.user) {
        // Defer outside GoTrue's internal auth lock to prevent deadlocks in supabase-js v2
        const authUser = session.user;
        window.setTimeout(() => {
          if (!mounted) return;
          supabaseApi
            .getProfileForAuthUser(authUser)
            .then((profileUser) => {
              if (mounted && profileUser) setUser(profileUser);
            })
            .catch(() => {
              // Keep existing user state on transient profile fetch failure
            });
        }, 0);
      }
    });

    return () => {
      mounted = false;
      authSubscription?.data?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadNotifications();
      const unsub = subscribeToRealtime(user.id, (evt) => {
        if (
          evt.type === 'SIGNATURE_ADDED' ||
          evt.type === 'DOCUMENT_CREATED' ||
          evt.type === 'USER_UPDATED' ||
          evt.type === 'FIELDS_UPDATED' ||
          evt.type === 'DOCUMENT_UPDATED'
        ) {
          loadNotifications();
        }
      });
      return unsub;
    }
  }, [user?.id]);

  const login = async (identifier: string, pass: string) => {
    const res = await apiLogin(identifier, pass);
    setUser(res.user);
    await loadNotifications();
  };

  const logout = async () => {
    await apiLogout();
    setUser(null);
    setNotifications([]);
  };

  const updateProfile = async (data: Partial<User>) => {
    const res = await apiUpdateProfile(data);
    setUser(res.user);
  };

  const changePassword = async (currentPass: string, newPass: string) => {
    return apiChangePassword(currentPass, newPass);
  };

  const handleMarkNotificationRead = async (id: string) => {
    await apiMarkNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllNotificationsRead = async () => {
    await apiMarkAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        updateProfile,
        changePassword,
        notifications,
        unreadCount,
        markNotificationRead: handleMarkNotificationRead,
        markAllNotificationsRead: handleMarkAllNotificationsRead,
        refreshNotifications: loadNotifications,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
