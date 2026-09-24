import React, { Component, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { MessageProvider } from './context/MessageContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import UserLayout from './layouts/UserLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import UserLoginPage from './pages/user/UserLoginPage.jsx';
import UserRegisterPage from './pages/user/UserRegisterPage.jsx';
import ForgotPasswordPage from './pages/user/ForgotPasswordPage.jsx';
import UserDashboardPage from './pages/user/UserDashboardPage.jsx';
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [pathname, hash]);

  return null;
}

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('BookMyArena ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '80px 20px', textAlign: 'center', color: '#f4f7fb', fontFamily: 'sans-serif' }}>
          <h2 style={{ color: '#f87171', fontSize: '1.8rem', marginBottom: '12px' }}>Something went wrong.</h2>
          <p style={{ color: '#94a3b8', maxWidth: '500px', margin: '0 auto 24px' }}>
            {this.state.error?.message || 'An unexpected error occurred.'}
          </p>
          <button
            type="button"
            onClick={() => {
              localStorage.clear();
              window.location.href = '/login';
            }}
            style={{
              padding: '12px 24px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, #00d4aa, #6366f1)',
              color: '#030508',
              fontWeight: '700',
              cursor: 'pointer',
              border: 'none',
            }}
          >
            Reset Session & Reload
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <MessageProvider>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<HomePage />} />
                <Route path="login" element={<UserLoginPage />} />
                <Route path="register" element={<UserRegisterPage />} />
                <Route path="forgot-password" element={<ForgotPasswordPage />} />
              </Route>

              <Route element={<ProtectedRoute type="user" />}>
                <Route element={<UserLayout />}>
                  <Route path="dashboard" element={<UserDashboardPage />} />
                </Route>
              </Route>

              <Route path="admin" element={<AdminLayout />}>
                <Route path="login" element={<AdminLoginPage />} />
                <Route element={<ProtectedRoute type="admin" />}>
                  <Route index element={<AdminDashboardPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </MessageProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
