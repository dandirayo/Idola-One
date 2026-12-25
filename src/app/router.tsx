import { lazy, Suspense, type ComponentType, type ReactElement } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell } from '@/app/AppShell'
import { PageSkeleton } from '@/components/PageSkeleton'

// Route-based code splitting: memuat halaman sesuai kebutuhan agar bundel awal ringan di HP Android.
const lazyPage = <T extends Record<string, unknown>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) =>
  lazy(async () => {
    const mod = await loader()
    return { default: mod[exportName] as ComponentType<Record<string, unknown>> }
  })

const withSuspense = (el: ReactElement) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>

const AttendancePage = lazyPage(() => import('@/pages/AttendancePage'), 'AttendancePage')
const AuditPage = lazyPage(() => import('@/pages/AuditPage'), 'AuditPage')
const BackupPage = lazyPage(() => import('@/pages/BackupPage'), 'BackupPage')
const BusinessManagePage = lazyPage(() => import('@/pages/BusinessManagePage'), 'BusinessManagePage')
const BusinessSelectorPage = lazyPage(() => import('@/pages/BusinessSelectorPage'), 'BusinessSelectorPage')
const CashbookPage = lazyPage(() => import('@/pages/CashbookPage'), 'CashbookPage')
const CustomerDetailPage = lazyPage(() => import('@/pages/CustomerDetailPage'), 'CustomerDetailPage')
const CustomerDuplicatesPage = lazyPage(() => import('@/pages/CustomerDuplicatesPage'), 'CustomerDuplicatesPage')
const CustomerImportPage = lazyPage(() => import('@/pages/CustomerImportPage'), 'CustomerImportPage')
const CustomersPage = lazyPage(() => import('@/pages/CustomersPage'), 'CustomersPage')
const DashboardRoute = lazyPage(() => import('@/pages/DashboardRoute'), 'DashboardRoute')
const EmployeesPage = lazyPage(() => import('@/pages/EmployeesPage'), 'EmployeesPage')
const InventoryPage = lazyPage(() => import('@/pages/InventoryPage'), 'InventoryPage')
const LoginPage = lazyPage(() => import('@/pages/LoginPage'), 'LoginPage')
const MyAttendancePage = lazyPage(() => import('@/pages/MyAttendancePage'), 'MyAttendancePage')
const MyRequestsPage = lazyPage(() => import('@/pages/MyRequestsPage'), 'MyRequestsPage')
const MyShiftsPage = lazyPage(() => import('@/pages/MyShiftsPage'), 'MyShiftsPage')
const NotFoundPage = lazyPage(() => import('@/pages/NotFoundPage'), 'NotFoundPage')
const NotificationsPage = lazyPage(() => import('@/pages/NotificationsPage'), 'NotificationsPage')
const OrderDetailPage = lazyPage(() => import('@/pages/OrderDetailPage'), 'OrderDetailPage')
const OrderNewPage = lazyPage(() => import('@/pages/OrderNewPage'), 'OrderNewPage')
const OrdersPage = lazyPage(() => import('@/pages/OrdersPage'), 'OrdersPage')
const PaymentReportPage = lazyPage(() => import('@/pages/PaymentReportPage'), 'PaymentReportPage')
const PayrollPage = lazyPage(() => import('@/pages/PayrollPage'), 'PayrollPage')
const PosCashierPage = lazyPage(() => import('@/pages/PosCashierPage'), 'PosCashierPage')
const PosHomePage = lazyPage(() => import('@/pages/PosHomePage'), 'PosHomePage')
const PosProductsPage = lazyPage(() => import('@/pages/PosProductsPage'), 'PosProductsPage')
const ProfilePage = lazyPage(() => import('@/pages/ProfilePage'), 'ProfilePage')
const ProjectsPage = lazyPage(() => import('@/pages/ProjectsPage'), 'ProjectsPage')
const ReportsPage = lazyPage(() => import('@/pages/ReportsPage'), 'ReportsPage')
const RequestNewPage = lazyPage(() => import('@/pages/RequestNewPage'), 'RequestNewPage')
const RequestsPage = lazyPage(() => import('@/pages/RequestsPage'), 'RequestsPage')
const ServicesPage = lazyPage(() => import('@/pages/ServicesPage'), 'ServicesPage')
const SettingsPage = lazyPage(() => import('@/pages/SettingsPage'), 'SettingsPage')
const ShiftsPage = lazyPage(() => import('@/pages/ShiftsPage'), 'ShiftsPage')
const TrashPage = lazyPage(() => import('@/pages/TrashPage'), 'TrashPage')

export const router = createBrowserRouter([
  { path: '/sign-in', element: withSuspense(<LoginPage />) },
  { path: '/businesses', element: withSuspense(<BusinessSelectorPage />) },
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: withSuspense(<DashboardRoute />) },
      { path: 'orders', element: withSuspense(<OrdersPage />) },
      { path: 'orders/me', element: withSuspense(<OrdersPage mine />) },
      { path: 'orders/new', element: withSuspense(<OrderNewPage />) },
      { path: 'orders/:orderId', element: withSuspense(<OrderDetailPage />) },
      { path: 'customers', element: withSuspense(<CustomersPage />) },
      { path: 'customers/import', element: withSuspense(<CustomerImportPage />) },
      { path: 'customers/duplicates', element: withSuspense(<CustomerDuplicatesPage />) },
      { path: 'customers/:customerId', element: withSuspense(<CustomerDetailPage />) },
      { path: 'services', element: withSuspense(<ServicesPage />) },
      { path: 'inventory', element: withSuspense(<InventoryPage />) },
      { path: 'cashbook', element: withSuspense(<CashbookPage />) },
      { path: 'reports', element: withSuspense(<ReportsPage />) },
      { path: 'reports/payments', element: withSuspense(<PaymentReportPage />) },
      { path: 'requests/review', element: withSuspense(<RequestsPage />) },
      { path: 'requests/new', element: withSuspense(<RequestNewPage />) },
      { path: 'requests/me', element: withSuspense(<MyRequestsPage />) },
      { path: 'employees', element: withSuspense(<EmployeesPage />) },
      { path: 'shifts', element: withSuspense(<ShiftsPage />) },
      { path: 'shifts/me', element: withSuspense(<MyShiftsPage />) },
      { path: 'attendance', element: withSuspense(<AttendancePage />) },
      { path: 'attendance/me', element: withSuspense(<MyAttendancePage />) },
      { path: 'payroll', element: withSuspense(<PayrollPage />) },
      { path: 'projects', element: withSuspense(<ProjectsPage />) },
      { path: 'audit', element: withSuspense(<AuditPage />) },
      { path: 'trash', element: withSuspense(<TrashPage />) },
      { path: 'backup', element: withSuspense(<BackupPage />) },
      { path: 'profile', element: withSuspense(<ProfilePage />) },
      { path: 'notifications', element: withSuspense(<NotificationsPage />) },
      { path: 'businesses/manage', element: withSuspense(<BusinessManagePage />) },
      { path: 'settings/shop', element: withSuspense(<SettingsPage />) },
      { path: 'pos', element: withSuspense(<PosHomePage />) },
      { path: 'pos/cashier', element: withSuspense(<PosCashierPage />) },
      { path: 'pos/products', element: withSuspense(<PosProductsPage />) },
      { path: '*', element: withSuspense(<NotFoundPage />) },
    ],
  },
], { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' })
