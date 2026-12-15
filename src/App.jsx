import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Core eager routes & wrappers
import Login from './pages/Login';
import Unauthorized from './pages/Unauthorized';
import NotFound from './pages/NotFound';
import ProtectedRoute from './components/common/ProtectedRoute';

// Auth & Core (Lazy)
const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Users = lazy(() => import('./pages/Users'));
const Roles = lazy(() => import('./pages/Roles'));
const Integrations = lazy(() => import('./pages/Integrations'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));

// CRM (Lazy)
const Leads = lazy(() => import('./pages/crm/Leads'));
const LeadDetail = lazy(() => import('./pages/crm/LeadDetail'));
const Pipeline = lazy(() => import('./pages/crm/Pipeline'));
const Customers = lazy(() => import('./pages/crm/Customers'));
const CustomerDetail = lazy(() => import('./pages/crm/CustomerDetail'));
const SalesTeam = lazy(() => import('./pages/crm/SalesTeam'));
const SalesPerformance = lazy(() => import('./pages/crm/SalesPerformance'));
const CalendarPage = lazy(() => import('./pages/crm/Calendar'));

// Coach (Lazy)
const CoachDashboard = lazy(() => import('./pages/coach/CoachDashboard'));
const CoachMyCertifications = lazy(() => import('./pages/coach/CoachMyCertifications'));
const CoachSessionDetail = lazy(() => import('./pages/coach/CoachSessionDetail'));
const CoachSessions = lazy(() => import('./pages/coach/CoachSessions'));
const CoachStudents = lazy(() => import('./pages/coach/CoachStudents'));

// Finance (Lazy)
const FinanceDashboard = lazy(() => import('./pages/finance/FinanceDashboard'));
const FinancialReports = lazy(() => import('./pages/finance/FinancialReports'));
const Invoices = lazy(() => import('./pages/finance/Invoices'));
const ManualInvoiceCreate = lazy(() => import('./pages/finance/ManualInvoiceCreate'));
const InvoiceEdit = lazy(() => import('./pages/finance/InvoiceEdit'));
const TaxManagement = lazy(() => import('./pages/finance/TaxManagement'));
const PaymentMethodSelection = lazy(() => import('./pages/finance/PaymentMethodSelection'));
const PaymentLinkSharing = lazy(() => import('./pages/finance/PaymentLinkSharing'));
const LeadPaymentAutomation = lazy(() => import('./pages/finance/LeadPaymentAutomation'));
const MultiProgramRevenueReports = lazy(() => import('./pages/finance/MultiProgramRevenueReports'));
const OutstandingPayments = lazy(() => import('./pages/finance/OutstandingPayments'));
const PaymentsTracking = lazy(() => import('./pages/finance/PaymentsTracking'));
const ReceiptsManagement = lazy(() => import('./pages/finance/ReceiptsManagement'));
const RefundsManagement = lazy(() => import('./pages/finance/RefundsManagement'));
const RefundPdfDocuments = lazy(() => import('./pages/finance/RefundPdfDocuments'));
const TransactionReferenceDetail = lazy(() => import('./pages/finance/TransactionReferenceDetail'));
const TransactionTraceability = lazy(() => import('./pages/finance/TransactionTraceability'));

// Operations (Lazy)
const OperationsDashboard = lazy(() => import('./pages/operations/OperationsDashboard'));
const FleetManagement = lazy(() => import('./pages/operations/FleetManagement'));
const IncidentReports = lazy(() => import('./pages/operations/IncidentReports'));
const EquipmentInventory = lazy(() => import('./pages/operations/EquipmentInventory'));

// Management Command Center (Lazy)
const ManagementDashboard = lazy(() => import('./pages/management/ManagementDashboard'));
const RevenueAnalytics = lazy(() => import('./pages/management/RevenueAnalytics'));
const SalesAnalytics = lazy(() => import('./pages/management/SalesAnalytics'));
const OperationsAnalytics = lazy(() => import('./pages/management/OperationsAnalytics'));
const StaffCoachPerformance = lazy(() => import('./pages/management/StaffCoachPerformance'));
const BranchPerformance = lazy(() => import('./pages/management/BranchPerformance'));
const ProgramAnalytics = lazy(() => import('./pages/management/ProgramAnalytics'));
const BusinessKpis = lazy(() => import('./pages/management/BusinessKpis'));
const ManagementReports = lazy(() => import('./pages/management/ManagementReports'));
const AuditExplorer = lazy(() => import('./pages/management/AuditExplorer'));

// Phase 9 - Reports & Notifications Monitoring (Lazy)
const NotificationMonitor = lazy(() => import('./pages/admin/NotificationMonitor'));
const ReportsHub = lazy(() => import('./pages/reports/ReportsHub'));

// Portal (Lazy)
const Bookings = lazy(() => import('./pages/portal/Bookings'));
const BranchSelection = lazy(() => import('./pages/portal/BranchSelection'));
const Documents = lazy(() => import('./pages/portal/Documents'));
const Notifications = lazy(() => import('./pages/portal/Notifications'));
const ParentChildren = lazy(() => import('./pages/portal/ParentChildren'));
const ParentDashboard = lazy(() => import('./pages/portal/ParentDashboard'));
const ParentPortal = lazy(() => import('./pages/portal/ParentPortal'));
const ProgramCatalogue = lazy(() => import('./pages/portal/ProgramCatalogue'));
const Schedule = lazy(() => import('./pages/portal/Schedule'));
const StudentDashboard = lazy(() => import('./pages/portal/StudentDashboard'));
const StudentProfile = lazy(() => import('./pages/portal/StudentProfile'));
const PublicPaymentLinkPage = lazy(() => import('./pages/portal/PublicPaymentLinkPage'));

// Memberships (Lazy)
const MembershipDashboard = lazy(() => import('./pages/memberships/MembershipDashboard'));
const MembershipsList = lazy(() => import('./pages/memberships/MembershipsList'));
const AddMembership = lazy(() => import('./pages/memberships/AddMembership'));
const EditMembership = lazy(() => import('./pages/memberships/EditMembership'));
const MembershipDetails = lazy(() => import('./pages/memberships/MembershipDetails'));
const MembershipPackagesList = lazy(() => import('./pages/memberships/MembershipPackagesList'));
const AddMembershipPackage = lazy(() => import('./pages/memberships/AddMembershipPackage'));
const EditMembershipPackage = lazy(() => import('./pages/memberships/EditMembershipPackage'));
const MembershipPackageDetails = lazy(() => import('./pages/memberships/MembershipPackageDetails'));
const MembershipProgress = lazy(() => import('./pages/memberships/MembershipProgress'));
const AssignmentProgressDetail = lazy(() => import('./pages/memberships/AssignmentProgressDetail'));
const AssignMembershipPackage = lazy(() => import('./pages/memberships/AssignMembershipPackage'));
const StudentMembershipView = lazy(() => import('./pages/memberships/StudentMembershipView'));

// Student Credit Wallet (Lazy)
const CreditWalletsList = lazy(() => import('./pages/creditWallets/CreditWalletsList'));
const CreditWalletDetails = lazy(() => import('./pages/creditWallets/CreditWalletDetails'));
const AddCreditToWallet = lazy(() => import('./pages/creditWallets/AddCreditToWallet'));
const CreditTransactionHistory = lazy(() => import('./pages/creditWallets/CreditTransactionHistory'));
const CreditTransactionDetails = lazy(() => import('./pages/creditWallets/CreditTransactionDetails'));
const ApplyCreditToInvoice = lazy(() => import('./pages/creditWallets/ApplyCreditToInvoice'));
const CreditWalletReports = lazy(() => import('./pages/creditWallets/CreditWalletReports'));

// Dedicated Expenses Management (Lazy)
const ExpensesList = lazy(() => import('./pages/expenses/ExpensesList'));
const ExpenseForm = lazy(() => import('./pages/expenses/ExpenseForm'));
const ExpenseDetails = lazy(() => import('./pages/expenses/ExpenseDetails'));
const ExpenseCategories = lazy(() => import('./pages/expenses/ExpenseCategories'));
const ExpenseHistory = lazy(() => import('./pages/expenses/ExpenseHistory'));
const ExpenseDashboard = lazy(() => import('./pages/expenses/ExpenseDashboard'));
const ExpenseReports = lazy(() => import('./pages/expenses/ExpenseReports'));

import { useAuth } from './context/AuthContext';
import { ImagePreviewProvider } from './context/ImagePreviewContext';
import { TransactionModalProvider } from './context/TransactionModalContext';
import Loader from './components/common/Loader';

function RootRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <Loader fullScreen label="Resolving your portal..." />;
  if (!user) return <Navigate to="/login" replace />;

  const roleSlug = user.role?.slug;
  if (roleSlug === 'student') return <Navigate to="/student/dashboard" replace />;
  if (roleSlug === 'parent') return <Navigate to="/parent/dashboard" replace />;
  if (roleSlug === 'coach' || roleSlug === 'instructor' || roleSlug === 'head-coach') return <Navigate to="/coach/dashboard" replace />;
  if (roleSlug === 'operations-manager') return <Navigate to="/operations/dashboard" replace />;
  if (roleSlug === 'sales-agent') return <Navigate to="/leads" replace />;
  if (roleSlug === 'finance-officer') return <Navigate to="/finance/invoices" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <ImagePreviewProvider>
      <TransactionModalProvider>
        <Toaster position="top-right" />
        <Suspense fallback={<Loader fullScreen label="Loading page..." />}>
      <Routes>
        <Route path="/" element={<RootRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
        <Route path="/unauthorized" element={<Unauthorized />} />

        {/* Public Payment Link Checkout */}
        <Route path="/l/:token" element={<PublicPaymentLinkPage />} />
        <Route path="/pay/:token" element={<PublicPaymentLinkPage />} />

        {/* 1. Super Admin & Core Management Portal */}
        <Route path="/dashboard" element={<ProtectedRoute forbidRoles={['student', 'parent']}><Dashboard /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute permission="core:users:view"><Users /></ProtectedRoute>} />
        <Route path="/roles" element={<ProtectedRoute permission="core:roles:view"><Roles /></ProtectedRoute>} />
        <Route path="/integrations" element={<ProtectedRoute permission="core:settings:manage"><Integrations /></ProtectedRoute>} />
        <Route path="/admin/notifications/monitor" element={<ProtectedRoute permission="core:settings:manage"><NotificationMonitor /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute permission="core:reports:view"><ReportsHub /></ProtectedRoute>} />

        {/* 2. Sales CRM */}
        <Route path="/leads" element={<ProtectedRoute permission="crm:leads:view"><Leads /></ProtectedRoute>} />
        <Route path="/leads/:id" element={<ProtectedRoute permission="crm:leads:view"><LeadDetail /></ProtectedRoute>} />
        <Route path="/pipeline" element={<ProtectedRoute permission="crm:pipeline:view"><Pipeline /></ProtectedRoute>} />
        <Route path="/customers" element={<ProtectedRoute permission="crm:customers:view"><Customers /></ProtectedRoute>} />
        <Route path="/customers/:id" element={<ProtectedRoute permission="crm:customers:view"><CustomerDetail /></ProtectedRoute>} />
        <Route path="/sales-team" element={<ProtectedRoute permission={['crm:sales-team:view', 'crm:leads:assign', 'crm:leads:view']}><SalesTeam /></ProtectedRoute>} />
        <Route path="/sales-performance" element={<Navigate to="/management/sales" replace />} />
        <Route path="/calendar" element={<ProtectedRoute permission={['crm:calendar:view', 'portal:schedule:view']}><CalendarPage /></ProtectedRoute>} />

        {/* 3. Coach Portal */}
        <Route path="/coach/dashboard" element={<ProtectedRoute portalType="coach"><CoachDashboard /></ProtectedRoute>} />
        <Route path="/coach/certifications" element={<ProtectedRoute portalType="coach"><CoachMyCertifications /></ProtectedRoute>} />
        <Route path="/coach/my-certifications" element={<ProtectedRoute portalType="coach"><CoachMyCertifications /></ProtectedRoute>} />
        <Route path="/coach/sessions" element={<ProtectedRoute portalType="coach"><CoachSessions /></ProtectedRoute>} />
        <Route path="/coach/reports" element={<ProtectedRoute portalType="coach"><CoachSessions /></ProtectedRoute>} />
        <Route path="/coach/sessions/:id" element={<ProtectedRoute portalType="coach"><CoachSessionDetail /></ProtectedRoute>} />
        <Route path="/coach/students" element={<ProtectedRoute portalType="coach"><CoachStudents /></ProtectedRoute>} />

        {/* 4. Finance & Billing */}
        <Route path="/finance/dashboard" element={<ProtectedRoute permission={['finance:reports:view', 'finance:invoices:view']}><FinanceDashboard /></ProtectedRoute>} />
        <Route path="/finance/reports" element={<ProtectedRoute permission="finance:reports:view"><FinancialReports /></ProtectedRoute>} />
        <Route path="/finance/reports/multi-program" element={<ProtectedRoute permission="finance:reports:view"><MultiProgramRevenueReports /></ProtectedRoute>} />
        <Route path="/finance/invoices" element={<ProtectedRoute permission="finance:invoices:view"><Invoices /></ProtectedRoute>} />
        <Route path="/finance/invoices/manual-create" element={<ProtectedRoute permission="finance:invoices:create"><ManualInvoiceCreate /></ProtectedRoute>} />
        <Route path="/finance/invoices/edit" element={<ProtectedRoute permission="finance:invoices:update"><InvoiceEdit /></ProtectedRoute>} />
        <Route path="/finance/invoices/:id/edit" element={<ProtectedRoute permission="finance:invoices:update"><InvoiceEdit /></ProtectedRoute>} />
        <Route path="/finance/tax-management" element={<ProtectedRoute permission="core:settings:manage"><TaxManagement /></ProtectedRoute>} />
        <Route path="/finance/payment-methods" element={<ProtectedRoute permission={['finance:payments:view', 'core:settings:manage']}><PaymentMethodSelection /></ProtectedRoute>} />
        <Route path="/finance/payment-link-sharing" element={<ProtectedRoute permission={['finance:payments:process', 'finance:invoices:view']}><PaymentLinkSharing /></ProtectedRoute>} />
        <Route path="/finance/lead-payment-automation" element={<ProtectedRoute permission={['core:settings:manage', 'crm:leads:view']}><LeadPaymentAutomation /></ProtectedRoute>} />
        <Route path="/finance/outstanding" element={<ProtectedRoute permission="finance:invoices:view"><OutstandingPayments /></ProtectedRoute>} />
        <Route path="/finance/payments" element={<ProtectedRoute permission="finance:payments:view"><PaymentsTracking /></ProtectedRoute>} />
        <Route path="/finance/receipts" element={<ProtectedRoute permission="finance:receipts:view"><ReceiptsManagement /></ProtectedRoute>} />
        <Route path="/finance/refunds" element={<ProtectedRoute permission={['finance:refunds:manage', 'finance:payments:view']}><RefundsManagement /></ProtectedRoute>} />
        <Route path="/finance/refund-documents" element={<ProtectedRoute permission={['finance:refunds:manage', 'finance:payments:view', 'finance:receipts:view']}><RefundPdfDocuments /></ProtectedRoute>} />
        <Route path="/finance/transactions/:type/:ref" element={<ProtectedRoute permission={['finance:invoices:view', 'finance:payments:view', 'finance:refunds:manage', 'finance:receipts:view']}><TransactionReferenceDetail /></ProtectedRoute>} />
        <Route path="/finance/transactions/:ref" element={<ProtectedRoute permission={['finance:invoices:view', 'finance:payments:view', 'finance:refunds:manage', 'finance:receipts:view']}><TransactionReferenceDetail /></ProtectedRoute>} />
        <Route path="/finance/traceability" element={<ProtectedRoute permission={['finance:invoices:view', 'finance:payments:view', 'finance:refunds:manage']}><TransactionTraceability /></ProtectedRoute>} />
        <Route path="/finance/traceability/:type/:ref" element={<ProtectedRoute permission={['finance:invoices:view', 'finance:payments:view', 'finance:refunds:manage']}><TransactionTraceability /></ProtectedRoute>} />

        {/* 5. Operations & Fleet */}
        <Route path="/operations/dashboard" element={<ProtectedRoute permission={['operations:dashboard:view', 'portal:schedule:view']}><OperationsDashboard /></ProtectedRoute>} />
        <Route path="/operations/fleet" element={<ProtectedRoute permission="operations:fleet:view"><FleetManagement /></ProtectedRoute>} />
        <Route path="/operations/incidents" element={<ProtectedRoute permission="operations:incidents:view"><IncidentReports /></ProtectedRoute>} />
        <Route path="/operations/equipment" element={<ProtectedRoute permission="operations:equipment:view"><EquipmentInventory /></ProtectedRoute>} />

        {/* 6. Management Command Center */}
        <Route path="/management/dashboard" element={<ProtectedRoute permission="core:reports:view"><ManagementDashboard /></ProtectedRoute>} />
        <Route path="/management/revenue" element={<ProtectedRoute permission="core:reports:view"><RevenueAnalytics /></ProtectedRoute>} />
        <Route path="/management/sales" element={<ProtectedRoute permission={['core:reports:view', 'crm:performance:view']}><SalesAnalytics /></ProtectedRoute>} />
        <Route path="/management/operations" element={<ProtectedRoute permission="core:reports:view"><OperationsAnalytics /></ProtectedRoute>} />
        <Route path="/management/staff" element={<ProtectedRoute permission="core:reports:view"><StaffCoachPerformance /></ProtectedRoute>} />
        <Route path="/management/branches" element={<ProtectedRoute permission="core:reports:view"><BranchPerformance /></ProtectedRoute>} />
        <Route path="/management/programs" element={<ProtectedRoute permission="core:reports:view"><ProgramAnalytics /></ProtectedRoute>} />
        <Route path="/management/kpis" element={<ProtectedRoute permission="core:reports:view"><BusinessKpis /></ProtectedRoute>} />
        <Route path="/management/reports" element={<ProtectedRoute permission="core:reports:view"><ManagementReports /></ProtectedRoute>} />
        <Route path="/management/audit" element={<ProtectedRoute permission="core:reports:view"><AuditExplorer /></ProtectedRoute>} />

        {/* 7. Student Portal */}
        <Route path="/student/dashboard" element={<ProtectedRoute portalType="student"><StudentDashboard /></ProtectedRoute>} />
        <Route path="/student/profile" element={<ProtectedRoute portalType="student"><StudentProfile /></ProtectedRoute>} />
        <Route path="/student/programs" element={<ProtectedRoute permission="portal:programs:view"><ProgramCatalogue /></ProtectedRoute>} />
        <Route path="/student/schedule" element={<ProtectedRoute permission="portal:schedule:view"><Schedule /></ProtectedRoute>} />
        <Route path="/student/bookings" element={<ProtectedRoute permission="portal:bookings:view"><Bookings /></ProtectedRoute>} />

        {/* 8. Parent Portal */}
        <Route path="/parent/dashboard" element={<ProtectedRoute portalType="parent"><ParentDashboard /></ProtectedRoute>} />
        <Route path="/parent/children" element={<ProtectedRoute portalType="parent"><ParentChildren /></ProtectedRoute>} />
        <Route path="/parent/portal" element={<ProtectedRoute portalType="parent"><ParentPortal /></ProtectedRoute>} />
        <Route path="/parent/programs" element={<ProtectedRoute permission="portal:programs:view"><ProgramCatalogue /></ProtectedRoute>} />
        <Route path="/parent/schedule" element={<ProtectedRoute permission="portal:schedule:view"><Schedule /></ProtectedRoute>} />
        <Route path="/parent/bookings" element={<ProtectedRoute permission="portal:bookings:view"><Bookings /></ProtectedRoute>} />

        {/* 9. Shared Portal Features */}
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/portal/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/programs" element={<ProtectedRoute permission="portal:programs:view"><ProgramCatalogue /></ProtectedRoute>} />
        <Route path="/schedule" element={<ProtectedRoute permission="portal:schedule:view"><Schedule /></ProtectedRoute>} />
        <Route path="/bookings" element={<ProtectedRoute permission="portal:bookings:view"><Bookings /></ProtectedRoute>} />
        <Route path="/branch-selection" element={<ProtectedRoute><BranchSelection /></ProtectedRoute>} />
        <Route path="/documents" element={<ProtectedRoute><Documents /></ProtectedRoute>} />

        {/* 10. Membership Management Module (Addition-Only) */}
        <Route path="/memberships/dashboard" element={<ProtectedRoute permission="memberships:view"><MembershipDashboard /></ProtectedRoute>} />
        <Route path="/memberships/assign" element={<ProtectedRoute permission="memberships:update"><AssignMembershipPackage /></ProtectedRoute>} />
        <Route path="/memberships/student-view" element={<ProtectedRoute permission="memberships:view"><StudentMembershipView /></ProtectedRoute>} />
        <Route path="/memberships/student-view/:studentId" element={<ProtectedRoute permission="memberships:view"><StudentMembershipView /></ProtectedRoute>} />
        <Route path="/memberships/progress" element={<ProtectedRoute permission="memberships:view"><MembershipProgress /></ProtectedRoute>} />
        <Route path="/memberships/assignments/:assignmentId/progress" element={<ProtectedRoute permission="memberships:view"><AssignmentProgressDetail /></ProtectedRoute>} />
        <Route path="/memberships/packages" element={<ProtectedRoute permission="memberships:view"><MembershipPackagesList /></ProtectedRoute>} />
        <Route path="/memberships/packages/new" element={<ProtectedRoute permission="memberships:create"><AddMembershipPackage /></ProtectedRoute>} />
        <Route path="/memberships/packages/:id/edit" element={<ProtectedRoute permission="memberships:update"><EditMembershipPackage /></ProtectedRoute>} />
        <Route path="/memberships/packages/:id" element={<ProtectedRoute permission="memberships:view"><MembershipPackageDetails /></ProtectedRoute>} />
        <Route path="/memberships" element={<ProtectedRoute permission="memberships:view"><MembershipsList /></ProtectedRoute>} />
        <Route path="/memberships/new" element={<ProtectedRoute permission="memberships:create"><AddMembership /></ProtectedRoute>} />
        <Route path="/memberships/:id" element={<ProtectedRoute permission="memberships:view"><MembershipDetails /></ProtectedRoute>} />
        <Route path="/memberships/:id/edit" element={<ProtectedRoute permission="memberships:update"><EditMembership /></ProtectedRoute>} />

        {/* 11. Student Credit Wallet Module (Addition-Only) */}
        <Route path="/credit-wallets" element={<ProtectedRoute permission="credit-wallets:view"><CreditWalletsList /></ProtectedRoute>} />
        <Route path="/credit-wallets/add-credit" element={<ProtectedRoute permission="credit-wallets:add-credit"><AddCreditToWallet /></ProtectedRoute>} />
        <Route path="/credit-wallets/apply-credit" element={<ProtectedRoute permission="credit-wallets:add-credit"><ApplyCreditToInvoice /></ProtectedRoute>} />
        <Route path="/credit-wallets/reports" element={<ProtectedRoute permission="credit-wallets:view"><CreditWalletReports /></ProtectedRoute>} />
        <Route path="/credit-wallets/history" element={<ProtectedRoute permission="credit-wallets:view"><CreditTransactionHistory /></ProtectedRoute>} />
        <Route path="/credit-wallets/transactions/:id" element={<ProtectedRoute permission="credit-wallets:view"><CreditTransactionDetails /></ProtectedRoute>} />
        <Route path="/credit-wallets/:id" element={<ProtectedRoute permission="credit-wallets:view"><CreditWalletDetails /></ProtectedRoute>} />

        {/* 12. Dedicated Expenses Management Module (Addition-Only) */}
        <Route path="/expenses" element={<ProtectedRoute permission="expenses:view"><ExpensesList /></ProtectedRoute>} />
        <Route path="/expenses/dashboard" element={<ProtectedRoute permission="expenses:view"><ExpenseDashboard /></ProtectedRoute>} />
        <Route path="/expenses/reports" element={<ProtectedRoute permission="expenses:view"><ExpenseReports /></ProtectedRoute>} />
        <Route path="/expenses/categories" element={<ProtectedRoute permission="expenses:view"><ExpenseCategories /></ProtectedRoute>} />
        <Route path="/expenses/history" element={<ProtectedRoute permission="expenses:view"><ExpenseHistory /></ProtectedRoute>} />
        <Route path="/expenses/new" element={<ProtectedRoute permission="expenses:create"><ExpenseForm /></ProtectedRoute>} />
        <Route path="/expenses/:id" element={<ProtectedRoute permission="expenses:view"><ExpenseDetails /></ProtectedRoute>} />
        <Route path="/expenses/:id/edit" element={<ProtectedRoute permission="expenses:update"><ExpenseForm /></ProtectedRoute>} />

        <Route path="*" element={<NotFound />} />
      </Routes>
        </Suspense>
      </TransactionModalProvider>
    </ImagePreviewProvider>
  );
}