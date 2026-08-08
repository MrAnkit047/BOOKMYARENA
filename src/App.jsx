import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { MessageProvider } from './context/MessageContext.jsx';
import PublicLayout from './layouts/PublicLayout.jsx';
import UserLayout from './layouts/UserLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import HomePage from './pages/HomePage.jsx';
import UserLoginPage from './pages/user/UserLoginPage.jsx';
import UserRegisterPage from './pages/user/UserRegisterPage.jsx';
import UserDashboardPage from './pages/user/UserDashboardPage.jsx';
import AdminLoginPage from './pages/admin/AdminLoginPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MessageProvider>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<HomePage />} />
              <Route path="login" element={<UserLoginPage />} />
              <Route path="register" element={<UserRegisterPage />} />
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
  );
}
