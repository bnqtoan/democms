import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AuthGuard from '@/components/AuthGuard';
import Layout from '@/components/Layout';

const ContentTypeList = lazy(() => import('@/features/content-types/ContentTypeList'));
const ContentTypeBuilder = lazy(() => import('@/features/content-types/ContentTypeBuilder'));
const EntryList = lazy(() => import('@/features/entries/EntryList'));
const EntryEditor = lazy(() => import('@/features/entries/EntryEditor'));
const AssetManager = lazy(() => import('@/features/assets/AssetManager'));
const WebhookManager = lazy(() => import('@/features/webhooks/WebhookManager'));
const ApiKeyManager = lazy(() => import('@/features/api-keys/ApiKeyManager'));
const MembersPage = lazy(() => import('@/features/settings/MembersPage'));
const AuditLogPage = lazy(() => import('@/features/audit/AuditLogPage'));
const SearchPage = lazy(() => import('@/features/search/SearchPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));
const LoginPage = lazy(() => import('@/features/auth/LoginPage'));

const Loading = () => (
  <div className="flex items-center justify-center h-64">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
  </div>
);

const App: React.FC = () => (
  <Suspense fallback={<Loading />}>
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<AuthGuard><Layout /></AuthGuard>}>
        <Route index element={<Navigate to="/entries" replace />} />
        <Route path="content-types" element={<ContentTypeList />} />
        <Route path="content-types/new" element={<ContentTypeBuilder />} />
        <Route path="content-types/:id" element={<ContentTypeBuilder />} />
        <Route path="entries" element={<EntryList />} />
        <Route path="entries/new" element={<EntryEditor />} />
        <Route path="entries/:id" element={<EntryEditor />} />
        <Route path="assets" element={<AssetManager />} />
        <Route path="webhooks" element={<WebhookManager />} />
        <Route path="api-keys" element={<ApiKeyManager />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="audit" element={<AuditLogPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  </Suspense>
);

export default App;
