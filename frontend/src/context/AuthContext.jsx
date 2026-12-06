import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axiosClient from '../api/axiosClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem('cuidarte_access_token');
    sessionStorage.removeItem('cuidarte_refresh_token');
    setUser(null);
  }, []);

  const loadProfile = useCallback(async () => {
    const token = sessionStorage.getItem('cuidarte_access_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await axiosClient.get('/auth/me');
      setUser(data.user);
    } catch (_err) {
      clearSession();
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    loadProfile();
    const onExpired = () => clearSession();
    window.addEventListener('cuidarte:session-expired', onExpired);
    return () => window.removeEventListener('cuidarte:session-expired', onExpired);
  }, [loadProfile, clearSession]);

  const login = async (nombre_usuario, contrasena) => {
    const { data } = await axiosClient.post('/auth/login', {
      nombre_usuario,
      contrasena,
    });
    sessionStorage.setItem('cuidarte_access_token', data.accessToken);
    if (data.refreshToken) {
      sessionStorage.setItem('cuidarte_refresh_token', data.refreshToken);
    }
    setUser(data.user);
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await axiosClient.post('/auth/register', payload);
    sessionStorage.setItem('cuidarte_access_token', data.accessToken);
    if (data.refreshToken) {
      sessionStorage.setItem('cuidarte_refresh_token', data.refreshToken);
    }
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      const refreshToken = sessionStorage.getItem('cuidarte_refresh_token');
      await axiosClient.post('/auth/logout', { refreshToken });
    } catch (err) {
      console.warn('Cierre de sesión remoto omitido:', err?.message || 'sesión expirada');
    } finally {
      clearSession();
    }
  };

  const value = useMemo(
    () => ({
      user,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      refreshProfile: loadProfile,
    }),
    [user, loading, loadProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
};
