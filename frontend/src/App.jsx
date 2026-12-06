import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AccessibilityProvider } from './context/AccessibilityContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/PatientsPage';
import PatientDetailPage from './pages/PatientDetailPage';
import ExamsPage from './pages/ExamsPage';
import DocumentsPage from './pages/DocumentsPage';
import UsersPage from './pages/UsersPage';
import AuditPage from './pages/AuditPage';

const withLayout = (element, allowedRoles) => (
  <ProtectedRoute allowedRoles={allowedRoles}>
    <Layout>{element}</Layout>
  </ProtectedRoute>
);

export default function App() {
  return (
    <AccessibilityProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/registro" element={<RegisterPage />} />

            <Route path="/" element={withLayout(<DashboardPage />)} />
            <Route
              path="/pacientes"
              element={withLayout(<PatientsPage />, ['administrador', 'medico'])}
            />
            <Route
              path="/pacientes/:id"
              element={withLayout(<PatientDetailPage />, ['administrador', 'medico', 'paciente'])}
            />
            <Route path="/examenes" element={withLayout(<ExamsPage />)} />
            <Route path="/documentos" element={withLayout(<DocumentsPage />)} />
            <Route
              path="/usuarios"
              element={withLayout(<UsersPage />, ['administrador'])}
            />
            <Route
              path="/auditoria"
              element={withLayout(<AuditPage />, ['administrador'])}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </AccessibilityProvider>
  );
}
