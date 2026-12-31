import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ToastProvider } from './context/ToastContext';
import { PreferencesProvider } from './context/PreferencesContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/common/ProtectedRoute';
import PreferencesModal from './components/common/PreferencesModal';

import HomePage from './pages/HomePage';
import CatalogPage from './pages/CatalogPage';
import ListingDetailPage from './pages/ListingDetailPage';
import KitBuilderPage from './pages/KitBuilderPage';
import CartCheckoutPage from './pages/CartCheckoutPage';
import PaymentCallbackPage from './pages/PaymentCallbackPage';
import OrdersPage from './pages/OrdersPage';
import OrderDetailPage from './pages/OrderDetailPage';
import SellerDashboardPage from './pages/SellerDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VerifyOtpPage from './pages/VerifyOtpPage';
import ForgotResetPasswordPage from './pages/ForgotResetPasswordPage';
import ProfilePage from './pages/ProfilePage';
import {
  TermsPage,
  PrivacyPage,
  RentalPolicyPage,
  CompatibilityHelpPage,
  NotFoundPage,
} from './pages/LegalPages';

export default function App() {
  return (
    <BrowserRouter>
      <PreferencesProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <div className="min-h-dvh flex flex-col bg-base-100 text-base-content">
                <Navbar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/catalog" element={<CatalogPage />} />
                    <Route path="/listings/:id" element={<ListingDetailPage />} />
                    <Route path="/kit-builder" element={<KitBuilderPage />} />

                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/verify-otp" element={<VerifyOtpPage />} />
                    <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />

                    <Route path="/payment/callback" element={<PaymentCallbackPage />} />

                    <Route
                      path="/cart"
                      element={
                        <ProtectedRoute>
                          <CartCheckoutPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/orders"
                      element={
                        <ProtectedRoute>
                          <OrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/orders/:id"
                      element={
                        <ProtectedRoute>
                          <OrderDetailPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/seller"
                      element={
                        <ProtectedRoute>
                          <SellerDashboardPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/profile"
                      element={
                        <ProtectedRoute>
                          <ProfilePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="/admin"
                      element={
                        <ProtectedRoute adminOnly>
                          <AdminDashboardPage />
                        </ProtectedRoute>
                      }
                    />

                    <Route path="/help/compatibility" element={<CompatibilityHelpPage />} />
                    <Route path="/legal/terms" element={<TermsPage />} />
                    <Route path="/legal/privacy" element={<PrivacyPage />} />
                    <Route path="/legal/rental-policy" element={<RentalPolicyPage />} />

                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </main>
                <Footer />
                <PreferencesModal />
              </div>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </PreferencesProvider>
    </BrowserRouter>
  );
}
