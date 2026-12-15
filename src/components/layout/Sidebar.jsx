import { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, ShieldCheck, Waves, X, Anchor,
  Contact2, KanbanSquare, UserSquare2, Users2, BarChart3, Zap, CalendarDays,
  CreditCard, FileText, Banknote, Receipt, DollarSign, Wallet, GraduationCap, Ship, ShieldAlert, HardHat,
  TrendingUp, Activity, Award, Building, Layers, Bell, UserCircle, PlusCircle, History, Search
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import AcademyLogo from '../common/AcademyLogo';

const SIDEBAR_SCROLL_STORAGE_KEY = 'aqua_erp_sidebar_scroll_top';
let savedSidebarScrollTop = (() => {
  try {
    const raw = window.sessionStorage.getItem(SIDEBAR_SCROLL_STORAGE_KEY);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
})();

let pendingScrollIntoActive = false;

function persistSidebarScroll(scrollTop) {
  const safeTop = Math.max(0, Number(scrollTop) || 0);
  savedSidebarScrollTop = safeTop;
  try {
    window.sessionStorage.setItem(SIDEBAR_SCROLL_STORAGE_KEY, String(safeTop));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

// 1. STUDENT PORTAL NAVIGATION
const STUDENT_SECTIONS = [
  {
    title: 'Student Portal',
    items: [
      { to: '/student/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
      { to: '/student/profile', label: 'My Profile', icon: UserCircle },
      { to: '/programs', label: 'Academy Programs', icon: GraduationCap },
      { to: '/schedule', label: 'My Schedule', icon: CalendarDays },
      { to: '/bookings', label: 'My Bookings', icon: FileText },
      { to: '/documents', label: 'My Documents', icon: FileText },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
];

// 2. PARENT PORTAL NAVIGATION
const PARENT_SECTIONS = [
  {
    title: 'Parent Portal',
    items: [
      { to: '/parent/dashboard', label: 'Parent Dashboard', icon: LayoutDashboard },
      { to: '/parent/children', label: 'Linked Children', icon: Users },
      { to: '/parent/portal', label: 'Family Overview', icon: Contact2 },
      { to: '/programs', label: 'Program Catalogue', icon: GraduationCap },
      { to: '/schedule', label: 'Class Schedules', icon: CalendarDays },
      { to: '/bookings', label: 'Enrollments & Bookings', icon: FileText },
      { to: '/documents', label: 'Family Documents', icon: FileText },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
];

// 3. COACH PORTAL NAVIGATION
const COACH_SECTIONS = [
  {
    title: 'Coach Portal',
    items: [
      { to: '/coach/dashboard', label: 'Coach Dashboard', icon: LayoutDashboard },
      { to: '/coach/sessions', label: 'Assigned Sessions', icon: CalendarDays },
      { to: '/coach/students', label: 'My Students & Progress', icon: Users },
      { to: '/coach/certifications', label: 'My Certifications', icon: Award },
      { to: '/notifications', label: 'Notifications', icon: Bell },
    ],
  },
];

// 4. SUPER ADMIN & STAFF NAVIGATION
const ADMIN_STAFF_SECTIONS = [
  {
    title: null,
    items: [
      { to: '/dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, permission: 'core:users:view' },
    ],
  },
  {
    title: 'Management Command Center',
    items: [
      { to: '/management/dashboard', label: 'Executive Overview', icon: LayoutDashboard, permission: 'core:reports:view' },
      { to: '/management/revenue', label: 'Revenue Reconciliation', icon: DollarSign, permission: 'core:reports:view' },
      { to: '/management/sales', label: 'Sales Analytics', icon: TrendingUp, permission: ['core:reports:view', 'crm:performance:view'] },
      { to: '/management/operations', label: 'Operations & Fleet', icon: Ship, permission: 'core:reports:view' },
      { to: '/management/staff', label: 'Coach & Staff Scorecard', icon: Award, permission: 'core:reports:view' },
      { to: '/management/branches', label: 'Branch Performance', icon: Building, permission: 'core:reports:view' },
      { to: '/management/programs', label: 'Program Rankings', icon: Layers, permission: 'core:reports:view' },
      { to: '/management/kpis', label: 'KPI Catalog & Versioning', icon: BarChart3, permission: 'core:reports:view' },
      { to: '/management/reports', label: 'Executive Reports', icon: FileText, permission: 'core:reports:view' },
      { to: '/management/audit', label: 'Audit Explorer', icon: ShieldCheck, permission: 'core:reports:view' },
    ],
  },
  {
    title: 'Sales CRM',
    items: [
      { to: '/leads', label: 'Leads', icon: Contact2, permission: 'crm:leads:view' },
      { to: '/pipeline', label: 'Pipeline', icon: KanbanSquare, permission: 'crm:pipeline:view' },
      { to: '/customers', label: 'Students', icon: UserSquare2, permission: 'crm:customers:view' },
      { to: '/calendar', label: 'Calendar', icon: CalendarDays, permission: 'crm:calendar:view' },
      { to: '/sales-team', label: 'Sales Team', icon: Users2, permission: 'crm:sales-team:view' },
    ],
  },
  {
    title: 'Operations',
    items: [
      { to: '/operations/dashboard', label: 'Operations Dashboard', icon: LayoutDashboard, permission: 'operations:dashboard:view' },
      { to: '/operations/fleet', label: 'Boat Management', icon: Ship, permission: 'operations:fleet:view' },
      { to: '/operations/incidents', label: 'Incidents', icon: ShieldAlert, permission: 'operations:incidents:view' },
      { to: '/operations/equipment', label: 'Equipment & Inventory', icon: HardHat, permission: 'operations:equipment:view' },
    ],
  },
  {
    title: 'Finance & Billing',
    items: [
      { to: '/finance/dashboard', label: 'Finance Dashboard', icon: Wallet, permission: 'finance:reports:view' },
      { to: '/finance/invoices', label: 'Invoices', icon: FileText, permission: 'finance:invoices:view' },
      { to: '/finance/invoices/manual-create', label: 'Manual Invoice', icon: PlusCircle, permission: 'finance:invoices:create' },
      { to: '/finance/invoices/edit', label: 'Edit Invoices', icon: FileText, permission: 'finance:invoices:update' },
      { to: '/finance/outstanding', label: 'Outstanding Payments', icon: CreditCard, permission: 'finance:invoices:view' },
      { to: '/finance/payments', label: 'Payment Tracking', icon: Banknote, permission: 'finance:payments:view' },
      { to: '/finance/payment-methods', label: 'Payment Methods', icon: CreditCard, permission: ['finance:payments:view', 'core:settings:manage'] },
      { to: '/finance/payment-link-sharing', label: 'Payment Link Sharing', icon: Receipt, permission: ['finance:payments:process', 'finance:invoices:view'] },
      { to: '/finance/lead-payment-automation', label: 'Lead Payment Automation', icon: Zap, permission: ['core:settings:manage', 'crm:leads:view'] },
      { to: '/finance/receipts', label: 'Receipts', icon: Receipt, permission: 'finance:receipts:view' },
      { to: '/finance/refunds', label: 'Refunds', icon: DollarSign, permission: 'finance:refunds:manage' },
      { to: '/finance/refund-documents', label: 'Refund PDF Documents', icon: FileText, permission: ['finance:refunds:manage', 'finance:payments:view'] },
      { to: '/finance/traceability', label: 'Transaction Traceability', icon: Activity, permission: 'finance:invoices:view' },
      { to: '/finance/tax-management', label: 'Tax Management', icon: Layers, permission: 'core:settings:manage' },
      { to: '/finance/reports', label: 'Financial Reports', icon: BarChart3, permission: 'finance:reports:view' },
      { to: '/finance/reports/multi-program', label: 'Program & Date Reports', icon: BarChart3, permission: 'finance:reports:view' },
    ],
  },
  {
    title: 'Academy Management',
    items: [
      { to: '/programs', label: 'Programs Catalogue', icon: GraduationCap, permission: 'portal:programs:view' },
      { to: '/memberships/dashboard', label: 'Membership Dashboard', icon: BarChart3, permission: 'memberships:view' },
      { to: '/memberships', label: 'Memberships', icon: Award, permission: 'memberships:view' },
      { to: '/memberships/packages', label: 'Membership Packages', icon: Layers, permission: 'memberships:view' },
      { to: '/memberships/assign', label: 'Assign Membership', icon: Users, permission: 'memberships:update' },
      { to: '/memberships/student-view', label: 'Student Memberships', icon: UserCircle, permission: 'memberships:view' },
      { to: '/memberships/progress', label: 'Program Progress', icon: TrendingUp, permission: 'memberships:view' },
      { to: '/schedule', label: 'Academy Schedule', icon: CalendarDays, permission: 'portal:schedule:view' },
      { to: '/bookings', label: 'All Bookings', icon: FileText, permission: 'portal:bookings:view' },
    ],
  },
  {
    title: 'Student Credit Wallet',
    items: [
      { to: '/credit-wallets', label: 'Credit Wallets', icon: Wallet, permission: 'credit-wallets:view' },
      { to: '/credit-wallets/add-credit', label: 'Add Wallet Credit', icon: PlusCircle, permission: 'credit-wallets:add-credit' },
      { to: '/credit-wallets/apply-credit', label: 'Apply Credit to Invoice', icon: CreditCard, permission: 'credit-wallets:add-credit' },
      { to: '/credit-wallets/history', label: 'Credit History', icon: History, permission: 'credit-wallets:view' },
      { to: '/credit-wallets/reports', label: 'Credit Reports & Statements', icon: BarChart3, permission: 'credit-wallets:view' },
    ],
  },
  {
    title: 'Expenses Management',
    items: [
      { to: '/expenses/dashboard', label: 'Expense Dashboard', icon: BarChart3, permission: 'expenses:view' },
      { to: '/expenses/reports', label: 'Expense Reports', icon: FileText, permission: 'expenses:view' },
      { to: '/expenses', label: 'Expenses', icon: Receipt, permission: 'expenses:view' },
      { to: '/expenses/new', label: 'Add Expense', icon: PlusCircle, permission: 'expenses:create' },
      { to: '/expenses/categories', label: 'Expense Categories', icon: Layers, permission: 'expenses:view' },
      { to: '/expenses/history', label: 'Expense History', icon: History, permission: 'expenses:view' },
    ],
  },
  {
    title: 'Administration',
    items: [
      { to: '/users', label: 'Users', icon: Users, permission: 'core:users:view' },
      { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, permission: 'core:roles:view' },
      { to: '/integrations', label: 'Integrations', icon: Zap, permission: 'core:settings:manage' },
      { to: '/admin/notifications/monitor', label: 'Notification Monitor', icon: Bell, permission: 'core:settings:manage' },
      { to: '/reports', label: 'Reports & Analytics', icon: FileText, permission: 'core:reports:view' },
    ],
  },
];

export default function Sidebar({ open, onClose }) {
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const navRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const roleSlug = user?.role?.slug;

  // Resolve role-specific navigation sections
  let activeSections = ADMIN_STAFF_SECTIONS;
  let portalBadge = 'Enterprise ERP';

  if (roleSlug === 'student') {
    activeSections = STUDENT_SECTIONS;
    portalBadge = 'Student Portal';
  } else if (roleSlug === 'parent') {
    activeSections = PARENT_SECTIONS;
    portalBadge = 'Parent Portal';
  } else if (roleSlug === 'coach' || roleSlug === 'instructor' || roleSlug === 'head-coach') {
    activeSections = COACH_SECTIONS;
    portalBadge = 'Coach Portal';
  } else if (roleSlug === 'super-admin') {
    portalBadge = 'Super Admin Command';
  }

  // Filter sections by user permissions once per render
  const permittedSections = useMemo(() => {
    return activeSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => !item.permission || hasPermission(item.permission)),
      }))
      .filter((section) => section.items.length > 0);
  }, [activeSections, hasPermission]);

  // Filter sections by sidebar search input
  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return permittedSections;
    return permittedSections
      .map((section) => {
        const sectionMatches = (section.title || '').toLowerCase().includes(q);
        const matchedItems = section.items.filter(
          (item) =>
            sectionMatches ||
            (item.label || '').toLowerCase().includes(q) ||
            (item.to || '').toLowerCase().includes(q)
        );
        return { ...section, items: matchedItems };
      })
      .filter((section) => section.items.length > 0);
  }, [permittedSections, searchQuery]);

  // Longest-prefix active route resolution so parent items don't stay highlighted on sibling child routes
  const activeItemTo = useMemo(() => {
    const pathname = location.pathname || '/';
    let bestMatch = '';
    for (const section of permittedSections) {
      for (const item of section.items) {
        const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`);
        if (isMatch && item.to.length > bestMatch.length) {
          bestMatch = item.to;
        }
      }
    }
    return bestMatch;
  }, [permittedSections, location.pathname]);

  // Preserve sidebar scroll position synchronously across route transitions (DashboardLayout remounts Sidebar per page)
  useLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;

    if (pendingScrollIntoActive) {
      pendingScrollIntoActive = false;
      const activeEl = navEl.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'center', behavior: 'auto' });
        persistSidebarScroll(navEl.scrollTop);
        return;
      }
    }

    if (savedSidebarScrollTop > 0) {
      navEl.scrollTop = savedSidebarScrollTop;
    } else {
      const activeEl = navEl.querySelector('[data-active="true"]');
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest', behavior: 'auto' });
      }
    }
  }, [location.pathname]);

  const handleNavScroll = (e) => {
    if (!searchQuery.trim()) {
      persistSidebarScroll(e.currentTarget.scrollTop);
    }
  };

  const handleItemClick = () => {
    if (navRef.current && !searchQuery.trim()) {
      persistSidebarScroll(navRef.current.scrollTop);
    }
    if (onClose) onClose();
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === 'Escape') {
      setSearchQuery('');
      return;
    }
    if (e.key === 'Enter') {
      const firstMatch = filteredSections[0]?.items?.[0];
      if (firstMatch) {
        e.preventDefault();
        pendingScrollIntoActive = true;
        setSearchQuery('');
        if (onClose) onClose();
        navigate(firstMatch.to);
      }
    }
  };

  return (
    <>
      {/* Mobile overlay */}
      {open && (
        <div className="fixed inset-0 z-40 bg-marine-dark/50 backdrop-blur-xs lg:hidden" onClick={onClose} />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed z-50 inset-y-0 left-0 w-64 transform bg-marine text-white transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0
        ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-full max-h-screen flex-col overflow-hidden">
          {/* Top Brand Logo */}
          <div className="flex items-center justify-between px-4 py-4 border-b border-white/10 shrink-0">
            <Link to="/dashboard" className="flex-1 pr-2">
              <AcademyLogo variant="sidebar" />
            </Link>
            <button className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 lg:hidden transition" onClick={onClose}>
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Role / Portal Context Badge */}
          <div className="mx-4 mt-3 mb-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 flex items-center justify-between shadow-2xs shrink-0">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-tide-light">{portalBadge}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          </div>

          {/* Top Sidebar Quick Search */}
          <div className="px-3 pb-2.5 shrink-0">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-300" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Search sidebar menu..."
                aria-label="Search sidebar menu"
                className="w-full rounded-lg border border-white/15 bg-white/10 py-1.5 pl-8 pr-7 text-xs text-white placeholder:text-slate-300/80 focus:border-tide-light focus:bg-white/15 focus:outline-none transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                  className="absolute right-2 rounded p-0.5 text-slate-300 hover:bg-white/10 hover:text-white transition"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Nav: Scrollable Navigation with min-h-0 and custom scrollbar */}
          <nav
            ref={navRef}
            onScroll={handleNavScroll}
            className="flex-1 min-h-0 space-y-4 overflow-y-auto px-3 py-2 sidebar-scroll"
          >
            {filteredSections.length === 0 ? (
              <div className="rounded-lg border border-white/10 bg-white/5 px-3 py-4 text-center">
                <p className="text-xs font-medium text-slate-200">No menu items match "{searchQuery}"</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="mt-2 text-[11px] font-bold text-tide-light hover:underline"
                >
                  Clear filter
                </button>
              </div>
            ) : (
              filteredSections.map((section) => (
                <div key={section.title || 'main'}>
                  {section.title && (
                    <p className="mb-1.5 px-3.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white/75">
                      {section.title}
                    </p>
                  )}
                  <div className="space-y-1">
                    {section.items.map((item) => {
                      const isItemActive = item.to === activeItemTo;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => {
                            if (searchQuery.trim()) {
                              pendingScrollIntoActive = true;
                              setSearchQuery('');
                            }
                            handleItemClick();
                          }}
                          data-active={isItemActive ? 'true' : undefined}
                          className={() =>
                            `group relative flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors
                            ${isItemActive ? 'bg-white/15 text-white font-bold shadow-xs' : 'text-slate-200 hover:bg-white/10 hover:text-white'}`
                          }
                        >
                          <>
                            {/* Hook-shaped active indicator */}
                            {isItemActive && (
                              <span className="absolute -left-3 top-1/2 h-4 w-4 -translate-y-1/2 rounded-tr-full border-t-2 border-r-2 border-sandbar" />
                            )}
                            <item.icon className="h-4.5 w-4.5 shrink-0" strokeWidth={2} />
                            <span className="truncate">{item.label}</span>
                          </>
                        </NavLink>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </nav>

          {/* Original Footer */}
          <div className="mx-3 mb-5 mt-auto rounded-xl bg-white/5 p-3.5 border border-white/5 shrink-0">
            <div className="flex items-center gap-2 text-tide-light">
              <Waves className="h-4 w-4 animate-drift" />
              <p className="text-xs font-bold uppercase tracking-wide">Aqua ERP 2.0</p>
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-300">
              Role-Isolated Portal Architecture
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
