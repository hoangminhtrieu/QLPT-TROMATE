import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { Theme } from '@astryxdesign/core/theme'
import { ToastViewport } from '@astryxdesign/core/Toast'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { AuthProvider } from './services/authContext'
import { ProtectedRoute } from './components/ProtectedRoute'
import HomePage from './pages/HomePage'
import FindRoomsPage from './pages/FindRoomsPage'
import OwnerRoomsPage from './pages/OwnerRoomsPage'
import OwnerContractsPage, { TenantContractsPage } from './pages/ContractsPage'
import SignInPage from './pages/SignInPage'
import SignUpPage from './pages/SignUpPage'
import DashboardPage from './pages/DashboardPage'
import HousesPage from './pages/HousesPage'
import UtilityRatePage from './pages/UtilityRatePage'
import HouseFeesPage from './pages/HouseFeesPage'
import HouseStaffPage from './pages/HouseStaffPage'
import AssignedRoomsPage from './pages/AssignedRoomsPage'
import HouseOverviewPage from './pages/HouseOverviewPage'
import UtilitiesPage from './pages/UtilitiesPage'
import InvoicesPage from './pages/InvoicesPage'
import PublicInvoicePage from './pages/PublicInvoicePage'
import PaymentsPage from './pages/PaymentsPage'
import PostDetailPage from './pages/PostDetailPage'
import MarketplaceManagePage from './pages/MarketplaceManagePage'
import ChatPage from './pages/ChatPage'
import ModerationPage from './pages/ModerationPage'
import AdminListingImportsPage from './pages/AdminListingImportsPage'
import NotificationsPage from './pages/NotificationsPage'
import MaintenancePage from './pages/MaintenancePage'
import AppointmentsPage from './pages/AppointmentsPage'
import AnnouncementsPage from './pages/AnnouncementsPage'
import AccountProfilePage from './pages/AccountProfilePage'
import AccountSupportPage from './pages/AccountSupportPage'
import AccountPostWizardPage from './pages/AccountPostWizardPage'
import AccountPostsPage from './pages/AccountPostsPage'
import AccountReferralsPage from './pages/AccountReferralsPage'
import AccountMembershipPage from './pages/AccountMembershipPage'
import AccountWalletPage from './pages/AccountWalletPage'
import AdminUsersPage from './pages/AdminUsersPage'
import AdminAuditLogsPage from './pages/AdminAuditLogsPage'
import AdminTrustPassportPage from './pages/AdminTrustPassportPage'
import Layout from './components/Layout'
import './App.css'

function App() {
  return (
    <Theme theme={neutralTheme} mode="light">
      <ToastViewport />
      <BrowserRouter>
        <AuthProvider>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/tim-phong" element={<FindRoomsPage />} />
          <Route path="/posts/:id" element={<PostDetailPage />} />
          <Route
            path="/marketplace"
            element={
              <ProtectedRoute>
                <MarketplaceManagePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/chat"
            element={
              <ProtectedRoute>
                <ChatPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/moderation"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <ModerationPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/trust-passport"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <AdminTrustPassportPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/listing-imports"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <AdminListingImportsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <AdminUsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute requiredRole="ADMIN">
                <AdminAuditLogsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/account/profile" element={<ProtectedRoute><AccountProfilePage /></ProtectedRoute>} />
          <Route path="/account/support" element={<ProtectedRoute><AccountSupportPage /></ProtectedRoute>} />
          <Route path="/account/post-new" element={<ProtectedRoute><AccountPostWizardPage /></ProtectedRoute>} />
          <Route path="/account/posts/:id/edit" element={<ProtectedRoute><AccountPostWizardPage /></ProtectedRoute>} />
          <Route path="/account/posts" element={<ProtectedRoute><AccountPostsPage /></ProtectedRoute>} />
          <Route
            path="/account/referrals"
            element={
              <ProtectedRoute requiredRole={['LANDLORD', 'COLLABORATOR']}>
                <AccountReferralsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/membership"
            element={
              <ProtectedRoute requiredRole={['LANDLORD', 'COLLABORATOR']}>
                <AccountMembershipPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/account/wallet"
            element={
              <ProtectedRoute requiredRole={['LANDLORD', 'COLLABORATOR']}>
                <AccountWalletPage />
              </ProtectedRoute>
            }
          />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
          <Route path="/maintenance" element={<ProtectedRoute><MaintenancePage /></ProtectedRoute>} />
          <Route path="/appointments" element={<ProtectedRoute><AppointmentsPage /></ProtectedRoute>} />
          <Route path="/announcements" element={<ProtectedRoute><AnnouncementsPage /></ProtectedRoute>} />
          <Route path="/login" element={<SignInPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/contracts" element={<ProtectedRoute requiredRole="LANDLORD"><OwnerContractsPage /></ProtectedRoute>} />
          <Route path="/my-contracts" element={<ProtectedRoute requiredRole="TENANT"><TenantContractsPage /></ProtectedRoute>} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/houses"
            element={
              <ProtectedRoute requiredRole="LANDLORD">
                <HousesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/houses/:id/electric"
            element={<ProtectedRoute requiredRole="LANDLORD"><UtilityRatePage key="electric" /></ProtectedRoute>}
          />
          <Route
            path="/houses/:id/water"
            element={<ProtectedRoute requiredRole="LANDLORD"><UtilityRatePage key="water" kind="water" /></ProtectedRoute>}
          />
          <Route
            path="/houses/:id/service-fees"
            element={<ProtectedRoute requiredRole="LANDLORD"><HouseFeesPage /></ProtectedRoute>}
          />
          <Route
            path="/houses/:id/staff"
            element={<ProtectedRoute requiredRole="LANDLORD"><HouseStaffPage /></ProtectedRoute>}
          />
          <Route
            path="/houses/:id/rooms"
            element={<ProtectedRoute requiredRole="LANDLORD"><OwnerRoomsPage /></ProtectedRoute>}
          />
          <Route
            path="/rooms"
            element={<ProtectedRoute requiredRole="COLLABORATOR"><AssignedRoomsPage /></ProtectedRoute>}
          />
          <Route
            path="/utilities"
            element={<ProtectedRoute><UtilitiesPage /></ProtectedRoute>}
          />
          <Route
            path="/invoices"
            element={<ProtectedRoute><InvoicesPage /></ProtectedRoute>}
          />
          <Route
            path="/payments"
            element={<ProtectedRoute><PaymentsPage /></ProtectedRoute>}
          />
          <Route path="/invoices/share/:token" element={<PublicInvoicePage />} />
          <Route
            path="/houses/overview"
            element={<ProtectedRoute requiredRole="LANDLORD"><HouseOverviewPage /></ProtectedRoute>}
          />
          <Route path="*" element={
            <Layout>
              <section className="page-container section space-y-3">
                <h1 className="text-2xl font-bold">Không tìm thấy trang</h1>
                <Link className="text-primary-700 underline" to="/">Về trang chủ</Link>
              </section>
            </Layout>
          } />
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </Theme>
  )
}

export default App
