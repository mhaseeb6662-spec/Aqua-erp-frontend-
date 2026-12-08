import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Building,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  PieChart,
  Receipt,
  RotateCcw,
  Search,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import portalService from '../../services/portalService';
import { formatAED } from '../../utils/currency';

const CHART_COLORS = [
  '#0284c7',
  '#0d9488',
  '#4f46e5',
  '#d97706',
  '#e11d48',
  '#7c3aed',
  '#059669',
  '#64748b',
];

const initialFilters = {
  startDate: '',
  endDate: '',
  category: 'all',
  branchId: '',
  status: 'all',
  expenseReference: '',
};

function triggerBlobDownload(blobData, filename, mimeType) {
  const blob = new Blob([blobData], { type: mimeType });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.setAttribute('download', filename);
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}

export default function ExpenseDashboard() {
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);

  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [exporting, setExporting] = useState('');

  useEffect(() => {
    expenseService
      .getCategories({ includeInactive: 'true' })
      .then((res) => setCategories(res.data?.data?.categories || []))
      .catch(() => {});
    portalService
      .getBranches()
      .then((res) => setBranches(res.data?.data || []))
      .catch(() => {});
  }, []);

  const buildQueryParams = useCallback((f) => {
    const params = {};
    if (f.startDate) params.startDate = f.startDate;
    if (f.endDate) params.endDate = f.endDate;
    if (f.category && f.category !== 'all') params.category = f.category;
    if (f.branchId) params.branchId = f.branchId;
    if (f.status && f.status !== 'all') params.status = f.status;
    if (f.expenseReference.trim()) params.expenseReference = f.expenseReference.trim();
    return params;
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseService.getExpenseAnalytics(buildQueryParams(appliedFilters));
      setAnalytics(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expense analytics');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, buildQueryParams]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleApply = (e) => {
    e.preventDefault();
    setAppliedFilters(filters);
  };

  const handleReset = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
  };

  const handleQuickExport = async (type) => {
    if (exporting) return;
    setExporting(type);
    const params = { ...buildQueryParams(appliedFilters), reportType: 'detailed' };
    try {
      if (type === 'excel') {
        const res = await expenseService.exportExpenseReportExcel(params);
        triggerBlobDownload(
          res.data,
          `expense-dashboard-summary-${new Date().toISOString().slice(0, 10)}.xls`,
          'application/vnd.ms-excel'
        );
        toast.success('Expense report exported to Excel.');
      } else {
        const res = await expenseService.exportExpenseReportPdf(params);
        triggerBlobDownload(
          res.data,
          `expense-dashboard-summary-${new Date().toISOString().slice(0, 10)}.pdf`,
          'application/pdf'
        );
        toast.success('Expense report exported to PDF.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed.');
    } finally {
      setExporting('');
    }
  };

  const summary = analytics?.summary || {
    totalExpenses: 0,
    dailyExpenses: 0,
    weeklyExpenses: 0,
    monthlyExpenses: 0,
    yearlyExpenses: 0,
    expenseTransactionCount: 0,
    todayTransactionCount: 0,
    currentMonthTransactionCount: 0,
    currentYearTransactionCount: 0,
    excludedVoidCount: 0,
    averageExpenseAmount: 0,
    unassignedBranchTotal: 0,
    unassignedBranchCount: 0,
  };

  const charts = analytics?.charts || {
    dailyTrend: [],
    monthlyTrend: [],
    categoryDistribution: [],
    branchDistribution: [],
  };

  const monthlyMax = Math.max(
    1,
    ...charts.monthlyTrend.map((m) => Number(m.totalAmount || 0))
  );

  const dailySeries = charts.dailyTrend.slice(-20);
  const dailyMax = Math.max(1, ...dailySeries.map((d) => Number(d.totalAmount || 0)));

  const branchMax = Math.max(
    1,
    ...charts.branchDistribution.map((b) => Number(b.totalAmount || 0))
  );

  // Donut chart segments for Category-wise Expense Distribution
  const categorySlices = (() => {
    const total = charts.categoryDistribution.reduce((s, c) => s + Number(c.totalAmount || 0), 0);
    if (total <= 0) return [];
    let cumulative = 0;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    return charts.categoryDistribution.map((cat, idx) => {
      const fraction = Number(cat.totalAmount || 0) / total;
      const strokeLength = fraction * circumference;
      const dashOffset = -cumulative * circumference;
      cumulative += fraction;
      return {
        ...cat,
        color: CHART_COLORS[idx % CHART_COLORS.length],
        strokeLength,
        circumference,
        dashOffset,
      };
    });
  })();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Expenses
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <BarChart3 className="w-6 h-6 text-primary-600" />
              Expense Analytics &amp; Dashboard
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Real-time expense calculations from posted expense transactions. Voided records are automatically excluded.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/expenses/reports"
              className="btn-primary inline-flex items-center gap-2 text-sm"
            >
              <FileText className="w-4 h-4" />
              Open Full Expense Reports
            </Link>
            <button
              type="button"
              onClick={() => handleQuickExport('excel')}
              disabled={Boolean(exporting)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              {exporting === 'excel' ? 'Exporting...' : 'Excel'}
            </button>
            <button
              type="button"
              onClick={() => handleQuickExport('pdf')}
              disabled={Boolean(exporting)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-rose-600" />
              {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <form onSubmit={handleApply} className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-primary-600" />
              Analytics Filters
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
                className="input-field text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <select
                value={filters.category}
                onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat.label}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Branch</label>
              <select
                value={filters.branchId}
                onChange={(e) => setFilters((p) => ({ ...p, branchId: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="all">Posted (Recorded + Paid)</option>
                <option value="Recorded">Recorded Only</option>
                <option value="Paid">Paid Only</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Expense Reference
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filters.expenseReference}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, expenseReference: e.target.value }))
                  }
                  placeholder="Reference..."
                  className="input-field pl-8 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" className="btn-primary text-sm px-4 py-2">
              Recalculate Dashboard
            </button>
          </div>
        </form>

        {loading ? (
          <div className="card py-14">
            <Loader />
          </div>
        ) : (
          <>
            {/* 4 Primary Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-5 border-l-4 border-l-primary-600">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Expenses
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1.5">
                  {formatAED(summary.totalExpenses)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Avg {formatAED(summary.averageExpenseAmount)} / transaction
                </p>
              </div>

              <div className="card p-5 border-l-4 border-l-teal-600">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Current Month Expenses
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1.5">
                  {formatAED(summary.monthlyExpenses)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {summary.currentMonthTransactionCount} posted transactions this month
                </p>
              </div>

              <div className="card p-5 border-l-4 border-l-indigo-600">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Current Year Expenses
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1.5">
                  {formatAED(summary.yearlyExpenses)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {summary.currentYearTransactionCount} posted transactions this year
                </p>
              </div>

              <div className="card p-5 border-l-4 border-l-amber-500">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Total Expense Transactions
                </p>
                <p className="text-2xl font-bold text-slate-900 mt-1.5">
                  {summary.expenseTransactionCount}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Excluded voided: {summary.excludedVoidCount}
                </p>
              </div>
            </div>

            {/* Secondary Daily / Weekly Period Rollups */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="card p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase">Daily Expenses</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {formatAED(summary.dailyExpenses)}
                  </p>
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {summary.todayTransactionCount} txns ({summary.periodRanges?.daily?.label || 'Day'})
                </span>
              </div>

              <div className="card p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-500 uppercase">Weekly Expenses</p>
                  <p className="text-lg font-bold text-slate-900 mt-0.5">
                    {formatAED(summary.weeklyExpenses)}
                  </p>
                </div>
                <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                  {summary.weeklyTransactionCount} txns (Current Week)
                </span>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Monthly Expense Trend */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-primary-600" />
                    Monthly Expense Trend
                  </h2>
                  <span className="text-xs text-slate-500">
                    {charts.monthlyTrend.length} month(s)
                  </span>
                </div>

                {charts.monthlyTrend.length === 0 ? (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    No monthly expense transactions found for the current filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${Math.max(420, charts.monthlyTrend.length * 76)} 220`}
                      className="w-full h-56"
                      role="img"
                      aria-label="Monthly Expense Trend Chart"
                    >
                      {charts.monthlyTrend.map((m, idx) => {
                        const barWidth = 38;
                        const x = 30 + idx * 72;
                        const barHeight = Math.max(
                          6,
                          Math.round((Number(m.totalAmount || 0) / monthlyMax) * 140)
                        );
                        const y = 175 - barHeight;
                        return (
                          <g key={m.month}>
                            <rect
                              x={x}
                              y={y}
                              width={barWidth}
                              height={barHeight}
                              rx={6}
                              fill="#0284c7"
                            />
                            <text
                              x={x + barWidth / 2}
                              y={y - 6}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#334155"
                              fontWeight="600"
                            >
                              {Number(m.totalAmount || 0).toLocaleString('en-US', {
                                maximumFractionDigits: 0,
                              })}
                            </text>
                            <text
                              x={x + barWidth / 2}
                              y={196}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#475569"
                            >
                              {m.label}
                            </text>
                          </g>
                        );
                      })}
                      <line x1="16" y1="176" x2="100%" y2="176" stroke="#cbd5e1" strokeWidth="1" />
                    </svg>
                  </div>
                )}
              </div>

              {/* Chart 2: Category-wise Expense Distribution */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <PieChart className="w-4 h-4 text-teal-600" />
                    Category-wise Expense Distribution
                  </h2>
                  <span className="text-xs text-slate-500">
                    {charts.categoryDistribution.length} categories
                  </span>
                </div>

                {charts.categoryDistribution.length === 0 ? (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    No categorized expenses recorded for the selected filters.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <svg viewBox="0 0 150 150" className="w-40 h-40 shrink-0">
                      <g transform="rotate(-90 75 75)">
                        {categorySlices.map((slice) => (
                          <circle
                            key={slice.category}
                            cx="75"
                            cy="75"
                            r="56"
                            fill="transparent"
                            stroke={slice.color}
                            strokeWidth="22"
                            strokeDasharray={`${slice.strokeLength} ${slice.circumference}`}
                            strokeDashoffset={slice.dashOffset}
                          />
                        ))}
                      </g>
                      <text
                        x="75"
                        y="72"
                        textAnchor="middle"
                        fontSize="11"
                        fill="#64748b"
                        fontWeight="600"
                      >
                        Total
                      </text>
                      <text
                        x="75"
                        y="87"
                        textAnchor="middle"
                        fontSize="12"
                        fill="#0f172a"
                        fontWeight="700"
                      >
                        {Number(summary.totalExpenses || 0).toLocaleString('en-US', {
                          maximumFractionDigits: 0,
                        })}{' '}
                        AED
                      </text>
                    </svg>

                    <div className="flex-1 w-full space-y-2.5 max-h-48 overflow-y-auto pr-1">
                      {categorySlices.map((cat) => (
                        <div key={cat.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="inline-flex items-center gap-2 font-medium text-slate-800 truncate">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: cat.color }}
                              />
                              {cat.category}
                            </span>
                            <span className="font-semibold text-slate-900 whitespace-nowrap ml-2">
                              {formatAED(cat.totalAmount)} ({cat.percentage}%)
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, cat.percentage)}%`,
                                backgroundColor: cat.color,
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Chart 3: Daily Expense Trend */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-indigo-600" />
                    Daily Expense Trend
                  </h2>
                  <span className="text-xs text-slate-500">
                    Latest {dailySeries.length} active day(s)
                  </span>
                </div>

                {dailySeries.length === 0 ? (
                  <p className="text-sm text-slate-500 py-12 text-center">
                    No daily expense activity found for the selected filters.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <svg
                      viewBox="0 0 520 210"
                      className="w-full h-52"
                      role="img"
                      aria-label="Daily Expense Trend Chart"
                    >
                      {dailySeries.length === 1 ? (
                        <circle cx="260" cy="70" r="6" fill="#4f46e5" />
                      ) : (
                        <polyline
                          fill="none"
                          stroke="#4f46e5"
                          strokeWidth="2.5"
                          points={dailySeries
                            .map((d, idx) => {
                              const x =
                                30 + (idx / (dailySeries.length - 1)) * 460;
                              const y =
                                165 - (Number(d.totalAmount || 0) / dailyMax) * 130;
                              return `${x},${y}`;
                            })
                            .join(' ')}
                        />
                      )}
                      {dailySeries.map((d, idx) => {
                        const x =
                          dailySeries.length === 1
                            ? 260
                            : 30 + (idx / (dailySeries.length - 1)) * 460;
                        const y =
                          165 - (Number(d.totalAmount || 0) / dailyMax) * 130;
                        return (
                          <g key={d.date}>
                            <circle cx={x} cy={y} r="4" fill="#4f46e5" />
                            <text
                              x={x}
                              y={188}
                              textAnchor="middle"
                              fontSize="9"
                              fill="#64748b"
                            >
                              {d.date.slice(5)}
                            </text>
                          </g>
                        );
                      })}
                      <line x1="20" y1="168" x2="500" y2="168" stroke="#cbd5e1" strokeWidth="1" />
                    </svg>
                  </div>
                )}
              </div>

              {/* Chart 4: Branch-wise Expense Distribution */}
              <div className="card p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Building className="w-4 h-4 text-amber-600" />
                    Branch-wise Expense Distribution
                  </h2>
                  <span className="text-xs text-slate-500">
                    {charts.branchDistribution.length} branch(es)
                  </span>
                </div>

                {charts.branchDistribution.length === 0 ? (
                  <div className="py-10 text-center space-y-1">
                    <p className="text-sm text-slate-500">
                      No branch-assigned expenses recorded for the selected criteria.
                    </p>
                    {summary.unassignedBranchCount > 0 && (
                      <p className="text-xs text-slate-400">
                        {summary.unassignedBranchCount} general/unassigned expense(s) totaling{' '}
                        {formatAED(summary.unassignedBranchTotal)}.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {charts.branchDistribution.map((b) => {
                      const pctWidth = Math.max(
                        4,
                        Math.round((Number(b.totalAmount || 0) / branchMax) * 100)
                      );
                      return (
                        <div key={b.branchId} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-800">
                              {b.branchName}{' '}
                              {b.branchCode ? (
                                <span className="text-slate-400 font-mono">({b.branchCode})</span>
                              ) : null}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {formatAED(b.totalAmount)} ({b.percentageOfTotal}% •{' '}
                              {b.transactionCount} txns)
                            </span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500"
                              style={{ width: `${pctWidth}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}

                    {summary.unassignedBranchCount > 0 && (
                      <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                        Note: {summary.unassignedBranchCount} company-wide / unassigned expense(s)
                        totaling {formatAED(summary.unassignedBranchTotal)} are excluded from
                        branch-specific bars.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
