import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import App from './App';
import { TooltipProvider } from './components/ui/tooltip';
import { Toaster } from './components/ui/sonner';
import { AuthProvider } from './lib/auth/AuthProvider';
import { LanguageProvider, useLanguage } from './lib/language';
import { ActivatePage } from './features/auth/ActivatePage';
import { LoginPage } from './features/auth/LoginPage';
import { AccountPage } from './features/auth/AccountPage';
import { AdminPage } from './features/admin/AdminPage';
import { ResetPage } from './features/auth/ResetPage';
import './index.css';

/**
 * Real paths rather than a view flag, because `/activate` is printed on the back of a card and a
 * QR code carries `?code=` into it. A deep link that fills the code in is the difference between
 * a person typing sixteen characters and a person pressing one button.
 */
function AppRoutes() {
  const { copy, language } = useLanguage();
  return (
    <Routes>
      <Route path="/" element={<App />} />
      <Route path="/activate" element={<ActivatePage copy={copy} language={language} />} />
      <Route path="/login" element={<LoginPage copy={copy} language={language} />} />
      <Route path="/reset" element={<ResetPage copy={copy} />} />
      <Route path="/account" element={<AccountPage copy={copy} language={language} />} />
      <Route path="/admin" element={<AdminPage copy={copy} language={language} />} />
      <Route path="*" element={<App />} />
    </Routes>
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
