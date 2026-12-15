import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Layers,
  PieChart,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import membershipService from '../../services/membershipService';
import portalService from '../../services/portalService';
import { useAuth } from '../../context/AuthContext';

const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Draft: 'bg-amber-50 text-amber-800 border border-amber-200',
  Inactive: 'bg-slate-100 text-slate-700 border border-slate-200',
  Archived: 'bg-rose-50 text-rose-700 border border-rose-200',
};

const DIST_COLORS = {
  Active: { stroke: '#10b981', bg: 'bg-emerald-500', text: 'text-emerald-700' },
  Draft: { stroke: '#f59e0b', bg: 'bg-amber-500', text: 'text-amber-700' },
  Inactive: { stroke: '#64748b', bg: 'bg-slate-500', text: 'text-slate-700' },
  Archived: { stroke: '#f43f5e', bg: 'bg-rose-500', text: 'text-rose-700' },
};

/**
 * Pure SVG Donut Chart for Membership Status Distribution (no external chart library required).
 */
function StatusDonutChart({ distribution, total }) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  const segments = (distribution || []).filter((d) => d.count > 0);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-36 w-36 -rotate-90">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth="18"
          />
          {total > 0 &&
            segments.map((seg) => {
              const dashLength = (seg.count / total) * circumference;
              const offset = cumulativeOffset;
              cumulativeOffset += dashLength;
              const color = DIST_COLORS[seg.status]?.stroke || '#0FA3A3';
              return (
                <circle
                  key={seg.status}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="transparent"
                  stroke={color}
                  strokeWidth="18"
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={-offset}
                  className="transition-all duration-500"
                />
              );
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-2xl font-bold text-marine">{total}</span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Total
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2.5">
        {(distribution || []).map((item) => {
          const style = DIST_COLORS[item.status] || DIST_COLORS.Inactive;
          return (
            <div key={item.status} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-2 text-slate-700">
                  <span className={`h-2.5 w-2.5 rounded-full ${style.bg}`} />
                  {item.status}
                </span>
                <span className="text-marine">
                  {item.count} ({item.percentage}%)
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${style.bg} transition-all duration-500`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function MembershipDashboard() {
  const { hasPermission } = useAuth();

  // Separate states loaded via separate dashboard APIs
  const [stats, setStats] = useState(null);
  const [overview, setOverview] = useState([]);
  const [charts, setCharts] = useState(null);
  const [studentBalances, setStudentBalances] = useState([]);
  const [programs, setPrograms] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // D. Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [programId, setProgramId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    portalService
      .getPrograms({ summary: 'true' })
      .then((res) => setPrograms(res.data?.data || []))
      .catch(() => {});
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const params = {
        search: search.trim() || undefined,
        status: status || 'all',
        programId: programId || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };

      // Call the separate Membership Dashboard & Balance APIs in parallel
      const [statsRes, overviewRes, chartsRes, dashRes] = await Promise.all([
        membershipService.getDashboardStats(params),
        membershipService.getDashboardOverview(params),
        membershipService.getDashboardCharts(params),
        membershipService.getDashboard(params),
      ]);

      setStats(statsRes.data?.data || null);
      setOverview(overviewRes.data?.data || []);
      setCharts(chartsRes.data?.data || null);
      setStudentBalances(dashRes.data?.data?.studentBalances || []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load Membership Dashboard metrics.';
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [search, status, programId, startDate, endDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDashboardData();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchDashboardData]);

  const handleResetFilters = () => {
    setSearch('');
    setStatus('all');
    setProgramId('');
    setStartDate('');
    setEndDate('');
  };

  const hasActiveFilters = Boolean(
    search.trim() || status !== 'all' || programId || startDate || endDate
  );

  const statCards = [
    {
      label: 'Total Memberships',
      value: stats?.totalMemberships ?? 0,
      sub: 'Distinct membership packages',
      icon: Award,
      iconClass: 'bg-marine/10 text-marine',
      valueClass: 'text-marine',
    },
    {
      label: 'Total Assigned Memberships',
      value: stats?.totalAssignedMemberships ?? 0,
      sub: `Across ${stats?.assignedPackagesCount ?? 0} package${stats?.assignedPackagesCount === 1 ? '' : 's'}`,
      icon: UserCheck,
      iconClass: 'bg-tide/10 text-tide-dark',
      valueClass: 'text-tide-dark',
    },
    {
      label: 'Available Memberships',
      value: stats?.availableMemberships ?? 0,
      sub: 'Active memberships open',
      icon: Layers,
      iconClass: 'bg-emerald-50 text-emerald-600',
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Total Students with Memberships',
      value: stats?.totalStudentsWithMemberships ?? 0,
      sub: 'Unique enrolled students',
      icon: Users,
      iconClass: 'bg-indigo-50 text-indigo-600',
      valueClass: 'text-indigo-700',
    },
    {
      label: 'Total Programs Included',
      value: stats?.totalProgramsIncluded ?? 0,
      sub: 'Unique programs linked',
      icon: BookOpen,
      iconClass: 'bg-sky-50 text-sky-600',
      valueClass: 'text-sky-700',
    },
    {
      label: 'Completed Programs',
      value: stats?.completedPrograms ?? 0,
      sub: `${stats?.overallCompletionRate ?? 0}% completion rate`,
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-600',
      valueClass: 'text-emerald-700',
    },
    {
      label: 'Remaining Programs',
      value: stats?.remainingPrograms ?? 0,
      sub: 'Pending completion',
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600',
      valueClass: 'text-amber-700',
    },
  ];

  const assignmentBars = charts?.membershipAssignments || [];
  const maxAssigned = Math.max(...assignmentBars.map((a) => a.assignedStudents), 1);

  const programCompletionRows = charts?.programCompletion || [];
  const completedVsRemaining = charts?.completedVsRemaining || {
    summary: {
      totalProgramsIncluded: 0,
      completedPrograms: 0,
      remainingPrograms: 0,
      completionPercentage: 0,
    },
    byMembership: [],
  };

  return (
    <DashboardLayout title="Membership Dashboard">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Membership Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              Live membership analytics, student assignments, and program completion tracking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/memberships" className="btn-secondary text-xs">
              <Award className="h-4 w-4 text-tide" /> View All Memberships
            </Link>
            {hasPermission('memberships:create') && (
              <Link to="/memberships/new" className="btn-primary text-xs">
                <Plus className="h-4 w-4" /> Add Membership
              </Link>
            )}
            <button
              type="button"
              onClick={fetchDashboardData}
              className="btn-secondary text-xs"
              disabled={isLoading}
            >
              <RefreshCw className={`h-4 w-4 text-tide ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* D. Filters */}
        <div className="card !p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Filter className="h-3.5 w-3.5 text-tide" /> Dashboard Filters
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-xs font-bold text-tide hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            {/* Membership Search */}
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search membership by name, ID, or description..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {/* Membership Status */}
            <div>
              <select
                className="input-field"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Membership Status Filter"
              >
                <option value="all">Status: Active, Draft &amp; Inactive</option>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Inactive">Inactive</option>
                <option value="Archived">Archived</option>
                <option value="all_including_archived">All (Including Archived)</option>
              </select>
            </div>

            {/* Program Selection */}
            <div>
              <select
                className="input-field"
                value={programId}
                onChange={(e) => setProgramId(e.target.value)}
                aria-label="Program Filter"
              >
                <option value="">All Programs</option>
                {programs.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>

            {/* Date Range */}
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <input
                  type="date"
                  className="input-field text-xs px-2.5"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  title="Start Date"
                  aria-label="Start Date"
                />
              </div>
              <div className="relative">
                <input
                  type="date"
                  className="input-field text-xs px-2.5"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  title="End Date"
                  aria-label="End Date"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Loading / Error / Data States */}
        {isLoading ? (
          <div className="card py-16">
            <Loader label="Calculating live membership statistics..." />
          </div>
        ) : errorMessage ? (
          <div className="card border-rose-200 bg-rose-50/70 py-10 text-center space-y-3">
            <AlertCircle className="mx-auto h-10 w-10 text-coral" />
            <h3 className="font-display text-base font-bold text-rose-900">
              Unable to Load Membership Dashboard
            </h3>
            <p className="text-sm text-rose-700">{errorMessage}</p>
            <button type="button" onClick={fetchDashboardData} className="btn-danger mx-auto">
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
        ) : (
          <>
            {/* A. Membership Statistics (7 Live KPI Cards) */}
            <section aria-label="Membership Statistics">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {statCards.map((card) => (
                  <div
                    key={card.label}
                    className="card !p-5 flex items-center justify-between gap-3 hover:border-tide/30 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {card.label}
                      </p>
                      <p className={`mt-1 font-display text-2xl font-bold ${card.valueClass}`}>
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 truncate">{card.sub}</p>
                    </div>
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${card.iconClass}`}
                    >
                      <card.icon className="h-5 w-5" />
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* C. Charts Section (4 Required Charts) */}
            <section aria-label="Membership Charts" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* 1. Membership Distribution Chart */}
              <div className="card space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-marine flex items-center gap-2">
                      <PieChart className="h-5 w-5 text-tide" />
                      Membership Distribution Chart
                    </h2>
                    <p className="text-xs text-slate-500">Breakdown by membership status</p>
                  </div>
                </div>
                {stats?.totalMemberships === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    No memberships available to display distribution.
                  </div>
                ) : (
                  <StatusDonutChart
                    distribution={charts?.membershipDistribution || []}
                    total={stats?.totalMemberships || 0}
                  />
                )}
              </div>

              {/* 2. Membership Assignment Chart */}
              <div className="card space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-marine flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-tide" />
                      Membership Assignment Chart
                    </h2>
                    <p className="text-xs text-slate-500">Assigned students per membership</p>
                  </div>
                </div>
                {assignmentBars.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    No membership assignments recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {assignmentBars.map((row) => {
                      const widthPct = Math.round((row.assignedStudents / maxAssigned) * 100);
                      return (
                        <div key={row.membershipId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="truncate text-marine max-w-[70%]">
                              <span className="font-mono text-[11px] text-slate-400 mr-1.5">
                                {row.membershipCode}
                              </span>
                              {row.name}
                            </span>
                            <span className="font-bold text-tide-dark shrink-0">
                              {row.assignedStudents} student{row.assignedStudents === 1 ? '' : 's'}
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-tide transition-all duration-500"
                              style={{ width: `${row.assignedStudents > 0 ? Math.max(4, widthPct) : 0}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 3. Program Completion Chart */}
              <div className="card space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-marine flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-emerald-600" />
                      Program Completion Chart
                    </h2>
                    <p className="text-xs text-slate-500">
                      Unique student completion rate per included program
                    </p>
                  </div>
                </div>
                {programCompletionRows.length === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    No included programs found for the selected filters.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                    {programCompletionRows.map((prog) => (
                      <div key={prog.programId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="truncate text-marine max-w-[65%]">
                            {prog.title}
                            {prog.code ? (
                              <span className="ml-1.5 font-mono text-[11px] text-slate-400">
                                ({prog.code})
                              </span>
                            ) : null}
                          </span>
                          <span className="text-slate-600 shrink-0">
                            <span className="font-bold text-emerald-700">{prog.completedCount}</span>
                            /{prog.assignedStudentsCount} completed ({prog.completionRate}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                            style={{ width: `${prog.completionRate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 4. Completed vs Remaining Programs Chart */}
              <div className="card space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-marine flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-marine" />
                      Completed vs Remaining Programs Chart
                    </h2>
                    <p className="text-xs text-slate-500">
                      Overall split and per-membership progress comparison
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="flex items-center gap-1 text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Completed
                    </span>
                    <span className="flex items-center gap-1 text-amber-700">
                      <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" /> Remaining
                    </span>
                  </div>
                </div>

                {completedVsRemaining.summary.totalProgramsIncluded === 0 ? (
                  <div className="py-12 text-center text-sm text-slate-400">
                    No program data available to compare completed vs remaining.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Global split bar */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-marine">Overall Programs Split</span>
                        <span className="text-slate-600">
                          {completedVsRemaining.summary.completedPrograms} Completed ·{' '}
                          {completedVsRemaining.summary.remainingPrograms} Remaining (
                          {completedVsRemaining.summary.totalProgramsIncluded} Total)
                        </span>
                      </div>
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-amber-400">
                        <div
                          className="h-full bg-emerald-500 transition-all duration-500"
                          style={{ width: `${completedVsRemaining.summary.completionPercentage}%` }}
                        />
                      </div>
                    </div>

                    {/* Per-membership stacked bars */}
                    <div className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
                      {completedVsRemaining.byMembership.map((item) => {
                        const completedPct =
                          item.totalPrograms > 0
                            ? Math.round((item.completedPrograms / item.totalPrograms) * 100)
                            : 0;
                        const remainingPct = item.totalPrograms > 0 ? 100 - completedPct : 0;
                        return (
                          <div key={item.membershipId} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-marine truncate max-w-[65%]">
                                {item.name}
                              </span>
                              <span className="text-[11px] text-slate-600 font-semibold">
                                {item.completedPrograms} done / {item.remainingPrograms} left
                              </span>
                            </div>
                            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                              {item.totalPrograms > 0 && (
                                <>
                                  <div
                                    className="h-full bg-emerald-500 transition-all duration-500"
                                    style={{ width: `${completedPct}%` }}
                                    title={`Completed: ${item.completedPrograms}`}
                                  />
                                  <div
                                    className="h-full bg-amber-400 transition-all duration-500"
                                    style={{ width: `${remainingPct}%` }}
                                    title={`Remaining: ${item.remainingPrograms}`}
                                  />
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* B. Membership Overview Table */}
            <section aria-label="Membership Overview" className="card overflow-hidden !p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-marine">
                    Membership Overview
                  </h2>
                  <p className="text-xs text-slate-500">
                    Detailed summary of each membership package, student count, and program progress.
                  </p>
                </div>
                <span className="badge bg-slate-100 text-marine font-bold">
                  {overview.length} Membership{overview.length === 1 ? '' : 's'}
                </span>
              </div>

              {overview.length === 0 ? (
                <div className="py-14 px-4 text-center space-y-2">
                  <Calendar className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="font-display text-sm font-bold text-slate-700">
                    No Memberships Match Your Filters
                  </p>
                  <p className="text-xs text-slate-500">
                    Try clearing filters or adding a new membership package.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-marine/[0.06] bg-marine/[0.02] text-xs font-bold uppercase tracking-wide text-slate-500">
                        <th className="px-6 py-3.5">Membership Name</th>
                        <th className="px-6 py-3.5">Membership ID</th>
                        <th className="px-6 py-3.5 text-center">Total Programs</th>
                        <th className="px-6 py-3.5 text-center">Assigned Students</th>
                        <th className="px-6 py-3.5 text-center">Completed Programs</th>
                        <th className="px-6 py-3.5 text-center">Remaining Programs</th>
                        <th className="px-6 py-3.5">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overview.map((row) => (
                        <tr
                          key={row._id}
                          className="border-b border-marine/[0.04] last:border-0 hover:bg-marine/[0.015] transition"
                        >
                          <td className="px-6 py-3.5">
                            <Link
                              to={`/memberships/${row._id}`}
                              className="font-bold text-marine hover:text-tide transition"
                            >
                              {row.name}
                            </Link>
                          </td>
                          <td className="px-6 py-3.5 whitespace-nowrap">
                            <Link
                              to={`/memberships/${row._id}`}
                              className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine hover:bg-tide/10 hover:text-tide transition"
                            >
                              {row.membershipCode}
                            </Link>
                          </td>
                          <td className="px-6 py-3.5 text-center font-bold text-marine">
                            {row.totalPrograms}
                          </td>
                          <td className="px-6 py-3.5 text-center font-bold text-tide-dark">
                            {row.assignedStudents}
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            <span className="inline-flex min-w-[28px] justify-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                              {row.completedPrograms}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            <span className="inline-flex min-w-[28px] justify-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                              {row.remainingPrograms}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 whitespace-nowrap">
                            <span
                              className={`badge ${
                                STATUS_BADGE_MAP[row.status] || STATUS_BADGE_MAP.Active
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Student Remaining Membership Balances */}
            <section aria-label="Student Membership Balances" className="card overflow-hidden !p-0">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="font-display text-base font-bold text-marine">
                    Student Remaining Membership Balances
                  </h2>
                  <p className="text-xs text-slate-500">
                    Automatically calculated unused program balance per assigned student membership.
                  </p>
                </div>
                <span className="badge bg-tide/10 text-tide-dark font-bold">
                  {studentBalances.length} Assignment{studentBalances.length === 1 ? '' : 's'}
                </span>
              </div>

              {studentBalances.length === 0 ? (
                <div className="py-12 px-4 text-center text-xs text-slate-500">
                  No assigned student membership balances for the active filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-marine/[0.06] bg-marine/[0.02] text-xs font-bold uppercase tracking-wide text-slate-500">
                        <th className="px-6 py-3.5">Student</th>
                        <th className="px-6 py-3.5">Membership</th>
                        <th className="px-6 py-3.5 text-center">Total Programs</th>
                        <th className="px-6 py-3.5 text-center">Completed</th>
                        <th className="px-6 py-3.5 text-center">Remaining</th>
                        <th className="px-6 py-3.5">Completion %</th>
                        <th className="px-6 py-3.5 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentBalances.map((sb) => (
                        <tr
                          key={sb.assignmentId}
                          className="border-b border-marine/[0.04] last:border-0 hover:bg-marine/[0.015] transition"
                        >
                          <td className="px-6 py-3.5">
                            <p className="font-bold text-marine">{sb.student?.fullName}</p>
                            <p className="text-xs text-slate-500">{sb.student?.phone || sb.student?.email || '—'}</p>
                          </td>
                          <td className="px-6 py-3.5">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-marine mr-1.5">
                              {sb.membership?.membershipCode}
                            </span>
                            <span className="font-semibold text-marine">{sb.membership?.name}</span>
                          </td>
                          <td className="px-6 py-3.5 text-center font-bold text-marine">
                            {sb.totalPrograms}
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            <span className="inline-flex min-w-[28px] justify-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                              {sb.completedPrograms}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-center">
                            <span className="inline-flex min-w-[28px] justify-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-700">
                              {sb.remainingPrograms}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 min-w-[150px]">
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                                <div
                                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                                  style={{ width: `${sb.completionPercentage}%` }}
                                />
                              </div>
                              <span className="text-xs font-bold text-marine w-9 text-right">
                                {sb.completionPercentage}%
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-3.5 text-right whitespace-nowrap">
                            <Link
                              to={`/memberships/assignments/${sb.assignmentId}/progress`}
                              className="text-xs font-bold text-tide hover:underline"
                            >
                              View Balance &rarr;
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
