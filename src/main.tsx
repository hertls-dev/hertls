import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';
import { AuthProvider } from './lib/auth/AuthProvider';
import { LanguageProvider, useLanguage } from './lib/language';
import { Seo } from './components/Seo';
import './index.css';

const App = lazy(() => import('./App'));
const LandingPage = lazy(() => import('./features/landing/LandingPage').then((module) => ({ default: module.LandingPage })));
const SeoLandingPage = lazy(() => import('./features/landing/SeoLandingPage').then((module) => ({ default: module.SeoLandingPage })));
const ImportPage = lazy(() => import('./features/import-export/ImportPage').then((module) => ({ default: module.ImportPage })));
const ActivatePage = lazy(() => import('./features/auth/ActivatePage').then((module) => ({ default: module.ActivatePage })));
const LoginPage = lazy(() => import('./features/auth/LoginPage').then((module) => ({ default: module.LoginPage })));
const ResetPage = lazy(() => import('./features/auth/ResetPage').then((module) => ({ default: module.ResetPage })));
const AccountPage = lazy(() => import('./features/auth/AccountPage').then((module) => ({ default: module.AccountPage })));
const AdminPage = lazy(() => import('./features/admin/AdminPage').then((module) => ({ default: module.AdminPage })));
const PaymentPage = lazy(() => import('./features/payment/PaymentPage').then((module) => ({ default: module.PaymentPage })));
const AlipayReturnPage = lazy(() => import('./features/payment/PaymentPage').then((module) => ({ default: module.AlipayReturnPage })));

/**
 * Real paths rather than a view flag, because `/activate` is printed on the back of a card and a
 * QR code carries `?code=` into it. A deep link that fills the code in is the difference between
 * a person typing sixteen characters and a person pressing one button.
 *
 * "/" is the home page, not the workspace: creating a system and importing one back from Figma
 * are separate intentions, so they are separate destinations — `/create` and `/import`.
 */
function AppRoutes() {
  const { copy, language } = useLanguage();
  return (
    <Suspense fallback={null}>
      <Seo copy={copy} />
      <Routes>
        <Route path="/" element={<LandingPage copy={copy} />} />
        <Route path="/design-system" element={<SeoLandingPage copy={copy} />} />
        <Route path="/create" element={<App />} />
        <Route path="/import" element={<ImportPage copy={copy} />} />
        <Route path="/activate" element={<ActivatePage copy={copy} language={language} />} />
        <Route path="/login" element={<LoginPage copy={copy} language={language} />} />
        <Route path="/reset" element={<ResetPage copy={copy} />} />
        <Route path="/account" element={<AccountPage copy={copy} language={language} />} />
        <Route path="/admin" element={<AdminPage copy={copy} language={language} />} />
        <Route path="/billing" element={<PaymentPage copy={copy} language={language} />} />
        <Route path="/billing/alipay/return" element={<AlipayReturnPage copy={copy} language={language} />} />
        <Route path="*" element={<LandingPage copy={copy} />} />
      </Routes>
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <TooltipProvider>
            <AppRoutes />
            <Toaster />
          </TooltipProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>
);
