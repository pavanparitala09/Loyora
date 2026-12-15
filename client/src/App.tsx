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

import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupWizardPage } from '@/pages/auth/SignupWizardPage';
import {
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '@/pages/auth/AuthRecoveryPages';

import { OnboardingPage } from '@/pages/dashboard/OnboardingPage';
import { DashboardOverviewPage } from '@/pages/dashboard/DashboardOverviewPage';
import { CardDesignerPage } from '@/pages/dashboard/CardDesignerPage';
import { ProgramsPage } from '@/pages/dashboard/ProgramsPage';
import { CustomersPage } from '@/pages/dashboard/CustomersPage';
import { CustomerDetailPage } from '@/pages/dashboard/CustomerDetailPage';
import { CounterKitPage } from '@/pages/dashboard/CounterKitPage';
import { CampaignsPage } from '@/pages/dashboard/CampaignsPage';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { LocationsPage } from '@/pages/dashboard/LocationsPage';
import { StaffPage } from '@/pages/dashboard/StaffPage';
import { BillingPage } from '@/pages/dashboard/BillingPage';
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

        {/* Public Customer Guest Onboarding & Card */}
        <Route path="/join/:businessSlug" element={<CustomerJoinPage />} />
        <Route path="/card/:publicToken" element={<CustomerCardPage />} />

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

        {/* Protected Merchant Dashboard */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardOverviewPage /></ProtectedRoute>} />
        <Route path="/dashboard/designer" element={<ProtectedRoute><CardDesignerPage /></ProtectedRoute>} />
        <Route path="/dashboard/programs" element={<ProtectedRoute><ProgramsPage /></ProtectedRoute>} />
        <Route path="/dashboard/customers" element={<ProtectedRoute><CustomersPage /></ProtectedRoute>} />
        <Route path="/dashboard/customers/:id" element={<ProtectedRoute><CustomerDetailPage /></ProtectedRoute>} />
        <Route path="/dashboard/counter-kit" element={<ProtectedRoute><CounterKitPage /></ProtectedRoute>} />
        <Route path="/dashboard/campaigns" element={<ProtectedRoute><CampaignsPage /></ProtectedRoute>} />
        <Route path="/dashboard/analytics" element={<ProtectedRoute><AnalyticsPage /></ProtectedRoute>} />
        <Route path="/dashboard/locations" element={<ProtectedRoute><LocationsPage /></ProtectedRoute>} />
        <Route path="/dashboard/staff" element={<ProtectedRoute><StaffPage /></ProtectedRoute>} />
        <Route path="/dashboard/billing" element={<ProtectedRoute><BillingPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
