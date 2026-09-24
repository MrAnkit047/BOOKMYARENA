import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [userToken, setUserToken] = useState(() => localStorage.getItem('bookmyarena_user_token') || '');
  const [adminToken, setAdminToken] = useState(() => localStorage.getItem('bookmyarena_admin_token') || '');
  const [user, setUser] = useState(null);
  const [userLoading, setUserLoading] = useState(() => Boolean(localStorage.getItem('bookmyarena_user_token')));

  useEffect(() => {
    if (!userToken) {
      setUser(null);
      setUserLoading(false);
      return;
    }

    if (user) {
      setUserLoading(false);
      return;
    }

    setUserLoading(true);
    const fetchUser = async () => {
      try {
        const response = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${userToken}` },
        });

        if (!response.ok) {
          localStorage.removeItem('bookmyarena_user_token');
          setUserToken('');
          setUser(null);
          return;
        }

        const data = await response.json();
        setUser(data.user);
      } catch {
        localStorage.removeItem('bookmyarena_user_token');
        setUserToken('');
        setUser(null);
      } finally {
        setUserLoading(false);
      }
    };

    fetchUser();
  }, [userToken]);

  const loginUser = (token, userData) => {
    localStorage.setItem('bookmyarena_user_token', token);
    setUserToken(token);
    setUser(userData);
    setUserLoading(false);
  };

  const logoutUser = async () => {
    try {
      if (userToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${userToken}` },
        });
      }
    } finally {
      localStorage.removeItem('bookmyarena_user_token');
      setUserToken('');
      setUser(null);
      setUserLoading(false);
    }
  };

  const loginAdmin = (token) => {
    localStorage.setItem('bookmyarena_admin_token', token);
    setAdminToken(token);
  };

  const logoutAdmin = async () => {
    try {
      if (adminToken) {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    } finally {
      localStorage.removeItem('bookmyarena_admin_token');
      setAdminToken('');
    }
  };

  const value = useMemo(
    () => ({
      user,
      userToken,
      adminToken,
      userLoading,
      isUserAuthenticated: Boolean(userToken && user),
      isAdminAuthenticated: Boolean(adminToken),
      loginUser,
      logoutUser,
      loginAdmin,
      logoutAdmin,
    }),
    [user, userToken, adminToken, userLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
