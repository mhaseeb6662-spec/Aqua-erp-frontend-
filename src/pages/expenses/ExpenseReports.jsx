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
  History,
  List,
  RotateCcw,
  Search,
  Tag,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import expenseService from '../../services/expenseService';
import portalService from '../../services/portalService';
import { formatAED } from '../../utils/currency';

const REPORT_TABS = [
  { id: 'daily', label: 'Daily Report', icon: Calendar },
  { id: 'monthly', label: 'Monthly Report', icon: BarChart3 },
  { id: 'yearly', label: 'Yearly Report', icon: Calendar },
  { id: 'category', label: 'Category-wise', icon: Tag },
  { id: 'branch', label: 'Branch-wise', icon: Building },
  { id: 'detailed', label: 'Detailed Transactions', icon: List },
];

const STATUS_BADGE = {
  Recorded: 'bg-sky-50 text-sky-700 border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Void: 'bg-rose-50 text-rose-700 border-rose-200',
};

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

export default function ExpenseReports() {
  const [activeTab, setActiveTab] = useState('daily');
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [categories, setCategories] = useState([]);
  const [branches, setBranches] = useState([]);
  const [exportingKey, setExportingKey] = useState('');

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

  const buildParams = useCallback((f) => {
    const params = {};
    if (f.startDate) params.startDate = f.startDate;
    if (f.endDate) params.endDate = f.endDate;
    if (f.category && f.category !== 'all') params.category = f.category;
    if (f.branchId) params.branchId = f.branchId;
    if (f.status && f.status !== 'all') params.status = f.status;
    if (f.expenseReference.trim()) params.expenseReference = f.expenseReference.trim();
    return params;
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await expenseService.getExpenseAnalytics(buildParams(appliedFilters));
      setData(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load expense reports');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, buildParams]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setAppliedFilters(filters);
  };

  const handleResetFilters = () => {
    setFilters(initialFilters);
    setAppliedFilters(initialFilters);
  };

  const handleExportExcel = async () => {
    if (exportingKey) return;
    setExportingKey('excel');
    try {
      const res = await expenseService.exportExpenseReportExcel({
        ...buildParams(appliedFilters),
        reportType: activeTab,
      });
      triggerBlobDownload(
        res.data,
        `expense-report-${activeTab}-${new Date().toISOString().slice(0, 10)}.xls`,
        'application/vnd.ms-excel'
      );
      toast.success(`Exported ${activeTab} report to Excel.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Excel export failed.');
    } finally {
      setExportingKey('');
    }
  };

  const handleExportPdf = async () => {
    if (exportingKey) return;
    setExportingKey('pdf');
    try {
      const res = await expenseService.exportExpenseReportPdf({
        ...buildParams(appliedFilters),
        reportType: activeTab,
      });
      triggerBlobDownload(
        res.data,
        `expense-report-${activeTab}-${new Date().toISOString().slice(0, 10)}.pdf`,
        'application/pdf'
      );
      toast.success(`Exported ${activeTab} report to PDF.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'PDF export failed.');
    } finally {
      setExportingKey('');
    }
  };

  const handleDownloadHistory = async (format = 'csv') => {
    if (exportingKey) return;
    setExportingKey(`history-${format}`);
    try {
      const res = await expenseService.downloadDetailedExpenseHistory({
        ...buildParams(appliedFilters),
        format,
      });
      triggerBlobDownload(
        res.data,
        `detailed-expense-history-${new Date().toISOString().slice(0, 10)}.${
          format === 'excel' ? 'xls' : 'csv'
        }`,
        format === 'excel' ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8;'
      );
      toast.success('Detailed expense history downloaded.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'History download failed.');
    } finally {
      setExportingKey('');
    }
  };

  const summary = data?.summary || {};
  const reports = data?.reports || {
    dailyReport: [],
    monthlyReport: [],
    yearlyReport: [],
    categoryReport: [],
    branchReport: [],
    detailedReport: [],
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <Link
              to="/expenses/dashboard"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Expense Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <FileText className="w-6 h-6 text-primary-600" />
              Dedicated Expense Reports &amp; Exports
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Daily, Monthly, Yearly, Category-wise, Branch-wise, and Detailed Expense Reports synchronized with database records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={Boolean(exportingKey)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              {exportingKey === 'excel' ? 'Exporting...' : 'Export Excel'}
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={Boolean(exportingKey)}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-rose-600" />
              {exportingKey === 'pdf' ? 'Exporting...' : 'Export PDF'}
            </button>
            <button
              type="button"
              onClick={() => handleDownloadHistory('csv')}
              disabled={Boolean(exportingKey)}
              className="btn-primary text-sm inline-flex items-center gap-1.5"
            >
              <History className="w-4 h-4" />
              {exportingKey === 'history-csv' ? 'Downloading...' : 'Download History (CSV)'}
            </button>
          </div>
        </div>

        {/* Shared Filter Bar */}
        <form onSubmit={handleApplyFilters} className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-primary-600" />
              Report Filters
            </span>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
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
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Expense Status
              </label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                className="input-field text-sm"
              >
                <option value="all">Posted (Recorded + Paid)</option>
                <option value="Recorded">Recorded</option>
                <option value="Paid">Paid</option>
                <option value="Void">Voided (Audit View)</option>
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

          <div className="flex items-center justify-between pt-1">
            <p className="text-xs text-slate-500">
              Posted Total:{' '}
              <span className="font-semibold text-slate-900">
                {formatAED(summary.totalExpenses || 0)}
              </span>{' '}
              ({summary.expenseTransactionCount || 0} posted transactions • Excluded Voided:{' '}
              {summary.excludedVoidCount || 0})
            </p>
            <button type="submit" className="btn-primary text-sm px-4 py-2">
              Generate Reports
            </button>
          </div>
        </form>

        {/* 6 Separate Report Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Active Report Table */}
        <div className="card overflow-hidden">
          {loading ? (
            <div className="py-12">
              <Loader />
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* 1. Daily Expense Report */}
              {activeTab === 'daily' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Date</th>
                      <th className="px-4 py-3 text-center font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-right font-semibold">Recorded</th>
                      <th className="px-4 py-3 text-right font-semibold">Paid</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.dailyReport.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No daily expense records found.
                        </td>
                      </tr>
                    ) : (
                      reports.dailyReport.map((row) => (
                        <tr key={row.date} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                            {row.date}
                          </td>
                          <td className="px-4 py-3 text-center">{row.transactionCount}</td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatAED(row.recordedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            {formatAED(row.paidAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatAED(row.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 2. Monthly Expense Report */}
              {activeTab === 'monthly' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Month</th>
                      <th className="px-4 py-3 text-center font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-right font-semibold">Recorded</th>
                      <th className="px-4 py-3 text-right font-semibold">Paid</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.monthlyReport.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No monthly expense records found.
                        </td>
                      </tr>
                    ) : (
                      reports.monthlyReport.map((row) => (
                        <tr key={row.month} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {row.label} <span className="text-xs text-slate-400">({row.month})</span>
                          </td>
                          <td className="px-4 py-3 text-center">{row.transactionCount}</td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatAED(row.recordedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            {formatAED(row.paidAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatAED(row.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 3. Yearly Expense Report */}
              {activeTab === 'yearly' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Year</th>
                      <th className="px-4 py-3 text-center font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-right font-semibold">Recorded</th>
                      <th className="px-4 py-3 text-right font-semibold">Paid</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.yearlyReport.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No yearly expense records found.
                        </td>
                      </tr>
                    ) : (
                      reports.yearlyReport.map((row) => (
                        <tr key={row.year} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-semibold text-slate-900">{row.year}</td>
                          <td className="px-4 py-3 text-center">{row.transactionCount}</td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatAED(row.recordedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-emerald-700">
                            {formatAED(row.paidAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatAED(row.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 4. Category-wise Expense Report */}
              {activeTab === 'category' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Category ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Category Name</th>
                      <th className="px-4 py-3 text-center font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-right font-semibold">Average</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.categoryReport.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No category expense records found.
                        </td>
                      </tr>
                    ) : (
                      reports.categoryReport.map((row) => (
                        <tr key={row.category} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {row.categoryId || '—'}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{row.category}</td>
                          <td className="px-4 py-3 text-center">{row.transactionCount}</td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {formatAED(row.averageAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatAED(row.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">{row.percentage}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 5. Branch-wise Expense Report */}
              {activeTab === 'branch' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Branch Code</th>
                      <th className="px-4 py-3 text-left font-semibold">Branch Name</th>
                      <th className="px-4 py-3 text-left font-semibold">City</th>
                      <th className="px-4 py-3 text-center font-semibold">Transactions</th>
                      <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                      <th className="px-4 py-3 text-right font-semibold">Share of Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.branchReport.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-slate-500">
                          No branch-assigned expenses matched the selected criteria.
                        </td>
                      </tr>
                    ) : (
                      reports.branchReport.map((row) => (
                        <tr key={row.branchId} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs text-slate-600">
                            {row.branchCode || '—'}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">
                            {row.branchName}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{row.city || '—'}</td>
                          <td className="px-4 py-3 text-center">{row.transactionCount}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {formatAED(row.totalAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-600">
                            {row.percentageOfTotal}%
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* 6. Detailed Expense Transaction Report */}
              {activeTab === 'detailed' && (
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold">Expense ID</th>
                      <th className="px-4 py-3 text-left font-semibold">Reference</th>
                      <th className="px-4 py-3 text-left font-semibold">Date</th>
                      <th className="px-4 py-3 text-left font-semibold">Title</th>
                      <th className="px-4 py-3 text-left font-semibold">Category</th>
                      <th className="px-4 py-3 text-left font-semibold">Branch</th>
                      <th className="px-4 py-3 text-left font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 text-left font-semibold">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {reports.detailedReport.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-slate-500">
                          No detailed expense transactions matched the selected filters.
                        </td>
                      </tr>
                    ) : (
                      reports.detailedReport.map((row) => (
                        <tr key={row._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            <Link to={`/expenses/${row._id}`} className="hover:text-primary-600 hover:underline">
                              {row.expenseId}
                            </Link>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                            {row.expenseReference || '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {row.expenseDateKey}
                          </td>
                          <td className="px-4 py-3 font-medium text-slate-900">{row.title}</td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                            {row.category}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {row.branchName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${
                                STATUS_BADGE[row.status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                            {formatAED(row.amount)}
                          </td>
                          <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                            {row.recordedByName}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              )}

              {/* Footer Reconciliation Strip */}
              <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Reconciled Grand Total (Posted):{' '}
                  <strong className="text-slate-900">
                    {formatAED(summary.totalExpenses || 0)}
                  </strong>{' '}
                  across <strong>{summary.expenseTransactionCount || 0}</strong> posted transactions
                </span>
                <button
                  type="button"
                  onClick={() => handleDownloadHistory('excel')}
                  disabled={Boolean(exportingKey)}
                  className="text-primary-600 hover:text-primary-700 font-medium"
                >
                  Download Detailed History (Excel .xls)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
