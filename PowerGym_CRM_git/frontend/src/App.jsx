import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

import HomePage from './pages/HomePage';
import Login from './pages/Login';
import Register from './pages/Register';
import UiKit from './pages/UiKit';

import AdminDashboard from './pages/admin/AdminDashboard';
import AdminReception from './pages/admin/AdminReception';
import AdminUsers from './pages/admin/AdminUsers';
import AdminMemberships from './pages/admin/AdminMemberships';
import AdminSchedule from './pages/admin/AdminSchedule';
import AdminEquipment from './pages/admin/AdminEquipment';

import TrainerDashboard from './pages/trainer/TrainerDashboard';
import TrainerClients from './pages/trainer/TrainerClients';
import TrainerPrograms from './pages/trainer/TrainerPrograms';

import ClientDashboard from './pages/client/ClientDashboard';
import ClientBookings from './pages/client/ClientBookings';
import ClientPrograms from './pages/client/ClientPrograms';
import ClientPayments from './pages/client/ClientPayments';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="min-h-screen bg-[#070B08] font-sans text-white w-full">
          <Routes>
            {/* Публічна сторінка для відвідувачів + авторизація */}
            <Route path="/" element={<HomePage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/ui-kit" element={<UiKit />} />

            {/* Панель адміністратора / менеджера */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reception"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminReception />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/memberships"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminMemberships />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/schedule"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminSchedule />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/equipment"
              element={
                <ProtectedRoute allowedRoles={['admin', 'manager']}>
                  <AdminEquipment />
                </ProtectedRoute>
              }
            />

            {/* Панель тренера */}
            <Route
              path="/trainer"
              element={
                <ProtectedRoute allowedRoles={['trainer']}>
                  <TrainerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trainer/clients"
              element={
                <ProtectedRoute allowedRoles={['trainer']}>
                  <TrainerClients />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trainer/programs"
              element={
                <ProtectedRoute allowedRoles={['trainer']}>
                  <TrainerPrograms />
                </ProtectedRoute>
              }
            />

            {/* Особистий кабінет клієнта */}
            <Route
              path="/client"
              element={
                <ProtectedRoute allowedRoles={['client']}>
                  <ClientDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/bookings"
              element={
                <ProtectedRoute allowedRoles={['client']}>
                  <ClientBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/programs"
              element={
                <ProtectedRoute allowedRoles={['client']}>
                  <ClientPrograms />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/payments"
              element={
                <ProtectedRoute allowedRoles={['client']}>
                  <ClientPayments />
                </ProtectedRoute>
              }
            />

            {/* Фолбек на публічну головну сторінку */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
