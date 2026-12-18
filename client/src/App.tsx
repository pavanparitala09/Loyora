import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { MarketingLayout } from '@/components/layout/MarketingLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

import { HomePage } from '@/pages/public/HomePage';
import { FeaturesPage } from '@/pages/public/FeaturesPage';
import { CardsPage } from '@/pages/public/CardsPage';
import { PricingPage } from '@/pages/public/PricingPage';
import { FaqPage } from '@/pages/public/FaqPage';
import { GuidePage, VideosPage } from '@/pages/public/GuidePage';
import { DesignRequestPage } from '@/pages/public/DesignRequestPage';
import {
  PrivacyPage,
  RefundsPage,
  SupportPage,
  TermsPage,
} from '@/pages/public/LegalPages';
import { CustomerJoinPage } from '@/pages/public/CustomerJoinPage';
import { CustomerCardPage } from '@/pages/public/CustomerCardPage';
import { EventCheckinPage } from '@/pages/public/EventCheckinPage';

import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupWizardPage } from '@/pages/auth/SignupWizardPage';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/auth/AuthRecoveryPages';

import { OnboardingPage } from '@/pages/dashboard/OnboardingPage';
import { DashboardOverviewPage } from '@/pages/dashboard/DashboardOverviewPage';
import { CardHubPage } from '@/pages/dashboard/CardHubPage';
import { CustomersPage } from '@/pages/dashboard/CustomersPage';
import { CustomerDetailPage } from '@/pages/dashboard/CustomerDetailPage';
import { EventsPage } from '@/pages/dashboard/EventsPage';
import { EventDetailPage } from '@/pages/dashboard/EventDetailPage';
import { RewardsPage } from '@/pages/dashboard/RewardsPage';
import { QrScannerHubPage } from '@/pages/dashboard/QrScannerHubPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { ReferralsPage } from '@/pages/dashboard/ReferralsPage';
import { StaffPage } from '@/pages/dashboard/StaffPage';
import { NotificationsPage } from '@/pages/dashboard/NotificationsPage';
import { BillingPage } from '@/pages/dashboard/BillingPage';
import { SettingsPage } from '@/pages/dashboard/SettingsPage';
import { CounterStationPage } from '@/pages/counter/CounterStationPage';

export function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Public Marketing Website (exact reference header/footer shell) */}
        <Route path="/" element={<MarketingLayout><HomePage /></MarketingLayout>} />
        <Route path="/features" element={<MarketingLayout><FeaturesPage /></MarketingLayout>} />
        <Route path="/cards" element={<MarketingLayout><CardsPage /></MarketingLayout>} />
        <Route path="/pricing" element={<MarketingLayout><PricingPage /></MarketingLayout>} />
        <Route path="/faq" element={<MarketingLayout><FaqPage /></MarketingLayout>} />
        <Route path="/guide" element={<MarketingLayout><GuidePage /></MarketingLayout>} />
        <Route path="/guide/:topic" element={<MarketingLayout><GuidePage /></MarketingLayout>} />
        <Route path="/videos" element={<MarketingLayout><VideosPage /></MarketingLayout>} />
        <Route path="/videos/:lang" element={<MarketingLayout><VideosPage /></MarketingLayout>} />
        <Route path="/terms" element={<MarketingLayout><TermsPage /></MarketingLayout>} />
        <Route path="/privacy" element={<MarketingLayout><PrivacyPage /></MarketingLayout>} />
        <Route path="/refunds" element={<MarketingLayout><RefundsPage /></MarketingLayout>} />
        <Route path="/support" element={<MarketingLayout><SupportPage /></MarketingLayout>} />

        {/* Split-screen / Wizard Public Auth & Design Routes (no marketing navbar/footer) */}
        <Route path="/design" element={<DesignRequestPage />} />
        <Route path="/signup" element={<SignupWizardPage />} />
        <Route path="/register" element={<SignupWizardPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot" element={<ForgotPasswordPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<MarketingLayout><VerifyEmailPage /></MarketingLayout>} />

        {/* Public Customer Guest Onboarding, Card & Event Check-In */}
        <Route path="/join/:businessSlug" element={<CustomerJoinPage />} />
        <Route path="/card/:publicToken" element={<CustomerCardPage />} />
        <Route path="/event/:eventToken" element={<EventCheckinPage />} />

        {/* Protected Onboarding & Counter Station */}
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute withDashboardLayout={false}>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/counter"
          element={
            <ProtectedRoute withDashboardLayout={false}>
              <CounterStationPage />
            </ProtectedRoute>
          }
        />

        {/* Protected Merchant Dashboard (All 15 Sidebar Modules) */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardOverviewPage /></ProtectedRoute>} />
        <Route path="/dashboard/program" element={<ProtectedRoute><CardHubPage defaultTab="design" /></ProtectedRoute>} />
        <Route path="/dashboard/card" element={<ProtectedRoute><CardHubPage defaultTab="design" /></ProtectedRoute>} />
        <Route path="/dashboard/designer" element={<ProtectedRoute><CardHubPage defaultTab="design" /></ProtectedRoute>} />
        <Route path="/dashboard/programs" element={<ProtectedRoute><CardHubPage defaultTab="programs" /></ProtectedRoute>} />
        <Route path="/dashboard/counter-kit" element={<ProtectedRoute><CardHubPage defaultTab="kit" /></ProtectedRoute>} />
        <Route path="/dashboard/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
        <Route path="/dashboard/customers/:id" element={<ProtectedRoute><CustomerDetailPage /></ProtectedRoute>} />
        <Route path="/dashboard/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
        <Route path="/dashboard/events/:id" element={<ProtectedRoute><EventDetailPage /></ProtectedRoute>} />
        <Route path="/dashboard/rewards" element={<ProtectedRoute><RewardsPage /></ProtectedRoute>} />
        <Route path="/dashboard/qr" element={<ProtectedRoute><QrScannerHubPage /></ProtectedRoute>} />
        <Route path="/dashboard/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
        <Route path="/dashboard/referrals" element={<ProtectedRoute><ReferralsPage /></ProtectedRoute>} />
        <Route path="/dashboard/staff" element={<ProtectedRoute><StaffPage /></ProtectedRoute>} />
        <Route path="/dashboard/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        <Route path="/dashboard/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />
        <Route path="/dashboard/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/dashboard/shop" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
