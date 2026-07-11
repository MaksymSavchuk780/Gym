import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import UiKit from './pages/UiKit';
import Layout from './components/Layout';

// Компоненти панелей, загорнуті в наш новий Layout
const AdminDashboard = () => (
  <Layout title="Огляд Системи (Адмін)">
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
      <h3 className="text-lg font-bold text-emerald-400">Вітаємо в PowerGym CRM!</h3>
      <p className="text-zinc-400 text-sm mt-1">Зв'язок із бекендом успішно встановлено. Інфраструктура готова.</p>
    </div>
  </Layout>
);

const TrainerDashboard = () => (
  <Layout title="Кабінет Тренера">
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
      <h3 className="text-lg font-bold text-emerald-400">Мій розклад занять</h3>
    </div>
  </Layout>
);

const ClientDashboard = () => (
  <Layout title="Особистий кабінет">
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
      <h3 className="text-lg font-bold text-emerald-400">Мої активні абонементи</h3>
    </div>
  </Layout>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-zinc-950 font-sans text-white flex items-center justify-center w-full">
          <Routes>
            {/* Публічні зони */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/ui-kit" element={<UiKit />} />

            {/* Приватні зони з перевіркою ролей (FE-4) */}
            <Route path="/admin/*" element={
              <ProtectedRoute allowedRoles={['admin', 'manager']}>
                <AdminDashboard />
              </ProtectedRoute>
            } />
            <Route path="/trainer/*" element={
              <ProtectedRoute allowedRoles={['trainer']}>
                <TrainerDashboard />
              </ProtectedRoute>
            } />
            <Route path="/client/*" element={
              <ProtectedRoute allowedRoles={['client']}>
                <ClientDashboard />
              </ProtectedRoute>
            } />

            {/* Дефолтний редірект */}
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}