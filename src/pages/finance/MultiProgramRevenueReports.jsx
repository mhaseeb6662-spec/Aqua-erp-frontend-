import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  Building,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Filter,
  GraduationCap,
  List,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import financialReportFilterService from '../../services/financialReportFilterService';
import { formatAED } from '../../utils/currency';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function buildCalendarCells(year, monthIndex) {
  const firstDayOfWeek = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, iso });
  }
  return cells;
}

export default function MultiProgramRevenueReports() {
  const [programs, setPrograms] = useState([]);
  const [branches, setBranches] = useState([]);
  const [dateBounds, setDateBounds] = useState({ minDate: null, maxDate: null });

  // Draft Filter Controls (Multi-select Programs + Custom Calendar Range + Branch)
  const [selectedProgramIds, setSelectedProgramIds] = useState([]);
  const [programDropdownOpen, setProgramDropdownOpen] = useState(false);
  const [programSearch, setProgramSearch] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [branchId, setBranchId] = useState('');

  // Calendar Picker Popover State
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calendarCursor, setCalendarCursor] = useState(() => {
    const now = new Date();
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() };
  });
  const [pickingStage, setPickingStage] = useState('start'); // 'start' | 'end'

  // Applied Filters & Report Data
  const [applied, setApplied] = useState({
    programIds: [],
    startDate: '',
    endDate: '',
    branchId: '',
  });
  const [activeTab, setActiveTab] = useState('programs'); // 'programs' | 'branches' | 'monthly' | 'transactions'
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [report, setReport] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    financialReportFilterService
      .getProgramsAndBounds()
      .then((res) => {
        const d = res.data?.data || {};
        setPrograms(d.programs || []);
        setBranches(d.branches || []);
        setDateBounds(d.dateBounds || { minDate: null, maxDate: null });
      })
      .catch(() => {
        toast.error('Could not load programs catalog for filtering');
      });
  }, []);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const params = {};
      if (applied.programIds.length > 0) {
        params.programIds = applied.programIds.join(',');
      }
      if (applied.startDate) params.startDate = applied.startDate;
      if (applied.endDate) params.endDate = applied.endDate;
      if (applied.branchId) params.branchId = applied.branchId;

      const res = await financialReportFilterService.getFilteredReport(params);
      setReport(res.data?.data || null);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to generate filtered financial report';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [applied]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const programMap = useMemo(
    () => new Map(programs.map((p) => [String(p._id), p])),
    [programs]
  );

  const filteredPrograms = useMemo(() => {
    const q = programSearch.trim().toLowerCase();
    if (!q) return programs;
    return programs.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.code || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [programs, programSearch]);

  const toggleProgramSelection = (progId) => {
    const strId = String(progId);
    setSelectedProgramIds((prev) =>
      prev.includes(strId) ? prev.filter((id) => id !== strId) : [...prev, strId]
    );
  };

  const removeProgram = (progId) => {
    const strId = String(progId);
    setSelectedProgramIds((prev) => prev.filter((id) => id !== strId));
  };

  const handleSelectAllVisiblePrograms = () => {
    setSelectedProgramIds((prev) => {
      const merged = new Set(prev);
      filteredPrograms.forEach((p) => merged.add(String(p._id)));
      return Array.from(merged);
    });
  };

  const handleClearPrograms = () => {
    setSelectedProgramIds([]);
  };

  const handleCalendarDayClick = (isoDate) => {
    if (pickingStage === 'start' || !startDate || isoDate < startDate) {
      setStartDate(isoDate);
      setEndDate('');
      setPickingStage('end');
    } else {
      setEndDate(isoDate);
      setPickingStage('start');
    }
  };

  const applyDatePreset = (preset) => {
    const now = new Date();
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const todayIso = now.toISOString().slice(0, 10);

    if (preset === 'this_month') {
      setStartDate(new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10));
      setEndDate(new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10));
    } else if (preset === 'last_30') {
      const d = new Date(now.getTime() - 30 * 86400000);
      setStartDate(d.toISOString().slice(0, 10));
      setEndDate(todayIso);
    } else if (preset === 'ytd') {
      setStartDate(`${y}-01-01`);
      setEndDate(todayIso);
    }
    setCalendarOpen(false);
  };

  const handleApplyFilter = () => {
    if (startDate && endDate && startDate > endDate) {
      toast.error('Start Date cannot be later than End Date.');
      return;
    }
    setProgramDropdownOpen(false);
    setCalendarOpen(false);
    setApplied({
      programIds: [...new Set(selectedProgramIds)],
      startDate,
      endDate,
      branchId,
    });
  };

  const handleClearFilter = () => {
    setSelectedProgramIds([]);
    setProgramSearch('');
    setStartDate('');
    setEndDate('');
    setBranchId('');
    setProgramDropdownOpen(false);
    setCalendarOpen(false);
    setApplied({ programIds: [], startDate: '', endDate: '', branchId: '' });
  };

  const handleExportCsv = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const params = {};
      if (applied.programIds.length > 0) params.programIds = applied.programIds.join(',');
      if (applied.startDate) params.startDate = applied.startDate;
      if (applied.endDate) params.endDate = applied.endDate;
      if (applied.branchId) params.branchId = applied.branchId;

      const res = await financialReportFilterService.exportFilteredCsv(params);
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.setAttribute('download', `multi-program-revenue-${new Date().toISOString().slice(0, 10)}.csv`);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Filtered report exported to CSV.');
    } catch {
      toast.error('Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  const summary = report?.summary || {
    invoicesCount: 0,
    paymentsCount: 0,
    totalInvoicedAmount: 0,
    totalCollectedRevenue: 0,
    totalRefunds: 0,
    netRevenue: 0,
  };
  const calendarCells = buildCalendarCells(calendarCursor.year, calendarCursor.month);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/finance/reports"
              className="inline-flex items-center gap-1.5 text-sm text-primary-600 hover:text-primary-700 font-medium mb-1"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Financial Reports
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
              <Filter className="w-6 h-6 text-primary-600" />
              Multi-Program &amp; Calendar Date Financial Reports
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Select one or multiple academy programs simultaneously with custom calendar date filtering across Program-wise, Branch-wise, Monthly, and Transaction revenue reports.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting || loading}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <Download className="w-4 h-4 text-primary-600" />
            {exporting ? 'Exporting...' : 'Export Filtered CSV'}
          </button>
        </div>

        {/* Filter Controls Card */}
        <div className="card p-5 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Multi-Select Searchable Program Dropdown */}
            <div className="lg:col-span-5 relative">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Programs (Multi-Select)
              </label>
              <button
                type="button"
                onClick={() => setProgramDropdownOpen((o) => !o)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-800 hover:border-primary-500"
              >
                <span className="truncate flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-primary-600 shrink-0" />
                  {selectedProgramIds.length === 0
                    ? 'All Academy Programs'
                    : `${selectedProgramIds.length} Program(s) Selected`}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {programDropdownOpen && (
                <div className="absolute z-30 mt-1 w-full bg-white rounded-xl shadow-xl border border-slate-200 p-3 space-y-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={programSearch}
                      onChange={(e) => setProgramSearch(e.target.value)}
                      placeholder="Search programs by title or code..."
                      className="input-field pl-8 text-xs py-1.5"
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={handleSelectAllVisiblePrograms}
                      className="text-primary-600 hover:underline font-medium"
                    >
                      Select Visible ({filteredPrograms.length})
                    </button>
                    <button
                      type="button"
                      onClick={handleClearPrograms}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      Clear Programs
                    </button>
                  </div>

                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
                    {filteredPrograms.length === 0 ? (
                      <p className="p-3 text-xs text-slate-500 text-center">No programs matched.</p>
                    ) : (
                      filteredPrograms.map((prog) => {
                        const checked = selectedProgramIds.includes(String(prog._id));
                        return (
                          <button
                            key={prog._id}
                            type="button"
                            onClick={() => toggleProgramSelection(prog._id)}
                            className={`w-full text-left px-3 py-2 flex items-center justify-between text-xs hover:bg-slate-50 ${
                              checked ? 'bg-primary-50/60' : ''
                            }`}
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-semibold text-slate-800 truncate">{prog.title}</p>
                              <p className="text-[11px] text-slate-500">
                                {prog.code ? `${prog.code} • ` : ''}
                                {formatAED(prog.price)}
                              </p>
                            </div>
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-primary-600 border-primary-600 text-white'
                                  : 'border-slate-300'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Calendar-Based Custom Date Range */}
            <div className="lg:col-span-5 relative">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Custom Calendar Date Range
                {dateBounds.minDate && dateBounds.maxDate
                  ? ` (Records: ${dateBounds.minDate} to ${dateBounds.maxDate})`
                  : ''}
              </label>
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="input-field text-xs py-2"
                  aria-label="Start Date"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="input-field text-xs py-2"
                  aria-label="End Date"
                />
                <button
                  type="button"
                  onClick={() => setCalendarOpen((o) => !o)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-medium inline-flex items-center gap-1 shrink-0"
                  title="Open Calendar Picker"
                >
                  <CalendarIcon className="w-4 h-4 text-primary-600" />
                  Picker
                </button>
              </div>

              {calendarOpen && (
                <div className="absolute z-30 right-0 mt-1 w-80 bg-white rounded-xl shadow-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarCursor((c) =>
                          c.month === 0
                            ? { year: c.year - 1, month: 11 }
                            : { year: c.year, month: c.month - 1 }
                        )
                      }
                      className="p-1 rounded hover:bg-slate-100"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-semibold text-slate-900">
                      {MONTH_NAMES[calendarCursor.month]} {calendarCursor.year}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCalendarCursor((c) =>
                          c.month === 11
                            ? { year: c.year + 1, month: 0 }
                            : { year: c.year, month: c.month + 1 }
                        )
                      }
                      className="p-1 rounded hover:bg-slate-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
                    {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                      <div key={d}>{d}</div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center text-xs">
                    {calendarCells.map((cell, idx) => {
                      if (!cell) return <div key={`blank-${idx}`} />;
                      const isEdge = cell.iso === startDate || cell.iso === endDate;
                      const inRange =
                        startDate && endDate && cell.iso >= startDate && cell.iso <= endDate;
                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          onClick={() => handleCalendarDayClick(cell.iso)}
                          className={`py-1.5 rounded text-xs font-medium ${
                            isEdge
                              ? 'bg-primary-600 text-white'
                              : inRange
                              ? 'bg-primary-100 text-primary-800'
                              : 'hover:bg-slate-100 text-slate-700'
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
                    <button
                      type="button"
                      onClick={() => applyDatePreset('this_month')}
                      className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      This Month
                    </button>
                    <button
                      type="button"
                      onClick={() => applyDatePreset('last_30')}
                      className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      Last 30 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => applyDatePreset('ytd')}
                      className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
                    >
                      YTD
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Branch Optional Filter */}
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Branch
              </label>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="input-field text-xs py-2.5"
              >
                <option value="">All Branches</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Selected Program Pills + Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedProgramIds.length === 0 ? (
                <span className="text-xs text-slate-500">
                  Active Programs Filter: <strong>All Programs</strong>
                </span>
              ) : (
                selectedProgramIds.map((pid) => {
                  const prog = programMap.get(pid);
                  return (
                    <span
                      key={pid}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-50 border border-primary-200 text-xs font-medium text-primary-800"
                    >
                      {prog?.title || pid}
                      <button
                        type="button"
                        onClick={() => removeProgram(pid)}
                        className="text-primary-600 hover:text-primary-900"
                        title="Remove program"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })
              )}

              {(applied.startDate || applied.endDate) && (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-slate-100 text-xs font-medium text-slate-700">
                  Dates: {applied.startDate || 'Start'} → {applied.endDate || 'Present'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearFilter}
                className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Filter
              </button>
              <button
                type="button"
                onClick={handleApplyFilter}
                className="btn-primary text-xs px-4 py-2"
              >
                Apply Filter
              </button>
            </div>
          </div>
        </div>

        {/* Summary Metrics */}
        {loading ? (
          <div className="card py-14">
            <Loader />
          </div>
        ) : errorMsg ? (
          <div className="card p-6 bg-rose-50 border-rose-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-rose-800 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={fetchReport}
              className="px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-xs font-semibold text-rose-700"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card p-4">
                <p className="text-xs font-medium text-slate-500 uppercase">Total Invoiced</p>
                <p className="text-xl font-bold text-slate-900 mt-1">
                  {formatAED(summary.totalInvoicedAmount)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {summary.invoicesCount} filtered invoice(s)
                </p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-medium text-slate-500 uppercase">Collected Revenue</p>
                <p className="text-xl font-bold text-emerald-700 mt-1">
                  {formatAED(summary.totalCollectedRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {summary.paymentsCount} completed payment(s)
                </p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-medium text-slate-500 uppercase">Processed Refunds</p>
                <p className="text-xl font-bold text-rose-600 mt-1">
                  {formatAED(summary.totalRefunds)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">Net collected adjusted</p>
              </div>
              <div className="card p-4">
                <p className="text-xs font-medium text-slate-500 uppercase">Net Filtered Revenue</p>
                <p className="text-xl font-bold text-primary-700 mt-1">
                  {formatAED(summary.netRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {applied.programIds.length === 0
                    ? 'All programs'
                    : `${applied.programIds.length} selected program(s)`}
                </p>
              </div>
            </div>

            {/* Report Tabs */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
              {[
                { id: 'programs', label: 'Program-wise Revenue', icon: GraduationCap },
                { id: 'branches', label: 'Branch-wise Revenue', icon: Building },
                { id: 'monthly', label: 'Monthly Revenue', icon: BarChart3 },
                { id: 'transactions', label: 'Financial Transactions', icon: List },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`px-3.5 py-2.5 text-sm font-medium border-b-2 inline-flex items-center gap-1.5 ${
                      activeTab === t.id
                        ? 'border-primary-600 text-primary-700'
                        : 'border-transparent text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Report Table */}
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                {activeTab === 'programs' && (
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left">Program</th>
                        <th className="px-4 py-3 text-center">Invoices</th>
                        <th className="px-4 py-3 text-right">Invoiced</th>
                        <th className="px-4 py-3 text-right">Collected</th>
                        <th className="px-4 py-3 text-right">Refunds</th>
                        <th className="px-4 py-3 text-right">Net Revenue</th>
                        <th className="px-4 py-3 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(report?.programWiseRevenue || []).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-slate-500">
                            No program revenue records matched your selected programs and dates.
                          </td>
                        </tr>
                      ) : (
                        report.programWiseRevenue.map((r) => (
                          <tr key={r.programId} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {r.programName}{' '}
                              {r.programCode && (
                                <span className="text-xs font-mono text-slate-400">
                                  ({r.programCode})
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">{r.invoicesCount}</td>
                            <td className="px-4 py-3 text-right">{formatAED(r.invoicedAmount)}</td>
                            <td className="px-4 py-3 text-right text-emerald-700">
                              {formatAED(r.collectedAmount)}
                            </td>
                            <td className="px-4 py-3 text-right text-rose-600">
                              {formatAED(r.refundedAmount)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold">
                              {formatAED(r.netRevenue)}
                            </td>
                            <td className="px-4 py-3 text-right text-slate-600">
                              {r.sharePercentage}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {activeTab === 'branches' && (
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left">Branch</th>
                        <th className="px-4 py-3 text-center">Invoices</th>
                        <th className="px-4 py-3 text-right">Invoiced</th>
                        <th className="px-4 py-3 text-right">Collected</th>
                        <th className="px-4 py-3 text-right">Net Revenue</th>
                        <th className="px-4 py-3 text-right">Share</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(report?.branchWiseRevenue || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-500">
                            No branch-assigned revenue matched these filters.
                          </td>
                        </tr>
                      ) : (
                        report.branchWiseRevenue.map((r) => (
                          <tr key={r.branchId} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {r.branchName}
                            </td>
                            <td className="px-4 py-3 text-center">{r.invoicesCount}</td>
                            <td className="px-4 py-3 text-right">{formatAED(r.invoicedAmount)}</td>
                            <td className="px-4 py-3 text-right text-emerald-700">
                              {formatAED(r.collectedAmount)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold">
                              {formatAED(r.netRevenue)}
                            </td>
                            <td className="px-4 py-3 text-right text-slate-600">
                              {r.sharePercentage}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {activeTab === 'monthly' && (
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left">Month</th>
                        <th className="px-4 py-3 text-center">Payments</th>
                        <th className="px-4 py-3 text-right">Collected Revenue</th>
                        <th className="px-4 py-3 text-right">Refunds</th>
                        <th className="px-4 py-3 text-right">Net Monthly Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(report?.monthlyRevenue || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-500">
                            No monthly payment revenue matched these filters.
                          </td>
                        </tr>
                      ) : (
                        report.monthlyRevenue.map((r) => (
                          <tr key={r.period} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-semibold text-slate-900">
                              {r.monthName}
                            </td>
                            <td className="px-4 py-3 text-center">{r.transactionCount}</td>
                            <td className="px-4 py-3 text-right text-emerald-700">
                              {formatAED(r.collectedRevenue)}
                            </td>
                            <td className="px-4 py-3 text-right text-rose-600">
                              {formatAED(r.refunds)}
                            </td>
                            <td className="px-4 py-3 text-right font-bold">
                              {formatAED(r.netRevenue)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}

                {activeTab === 'transactions' && (
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-3 text-left">Invoice #</th>
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Student</th>
                        <th className="px-4 py-3 text-left">Program(s)</th>
                        <th className="px-4 py-3 text-left">Branch</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3 text-right">Paid</th>
                        <th className="px-4 py-3 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {(report?.transactions || []).length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-10 text-center text-slate-500">
                            No financial transactions matched these filters.
                          </td>
                        </tr>
                      ) : (
                        report.transactions.map((t) => (
                          <tr key={t._id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">
                              {t.invoiceNumber}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">
                              {new Date(t.transactionDate).toLocaleDateString()}
                            </td>
                            <td className="px-4 py-3">{t.studentName}</td>
                            <td className="px-4 py-3 text-xs text-slate-700">{t.programName}</td>
                            <td className="px-4 py-3 text-xs text-slate-600">{t.branchName}</td>
                            <td className="px-4 py-3 text-right font-semibold">
                              {formatAED(t.totalAmount)}
                            </td>
                            <td className="px-4 py-3 text-right text-emerald-700">
                              {formatAED(t.amountPaid)}
                            </td>
                            <td className="px-4 py-3 text-xs font-medium">{t.status}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
