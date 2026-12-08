import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Search,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import creditWalletService from '../../services/creditWalletService';
import customerService from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

function formatDate(val) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-AE', { year: 'numeric', month: 'short', day: 'numeric' });
}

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

export default function CreditWalletReports() {
  const { hasPermission } = useAuth();
  const canExport = hasPermission('credit-wallets:export');

  const [activeTab, setActiveTab] = useState('summary'); // 'summary' | 'statement' | 'audits'

  // Summary Filters
  const [studentSearch, setStudentSearch] = useState('');
  const [walletCode, setWalletCode] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [transactionType, setTransactionType] = useState('all');
  const [minBalance, setMinBalance] = useState('');
  const [maxBalance, setMaxBalance] = useState('');

  const [summaryData, setSummaryData] = useState({
    summary: {
      totalWallets: 0,
      totalCreditAdded: 0,
      totalCreditUtilized: 0,
      totalAvailableCredit: 0,
      studentsWithCredit: 0,
      walletsWithZeroBalance: 0,
    },
    wallets: [],
  });
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [exportingKey, setExportingKey] = useState('');

  // Statement State
  const [students, setStudents] = useState([]);
  const [statementStudentId, setStatementStudentId] = useState('');
  const [stmtDateFrom, setStmtDateFrom] = useState('');
  const [stmtDateTo, setStmtDateTo] = useState('');
  const [stmtTxnType, setStmtTxnType] = useState('all');
  const [statement, setStatement] = useState(null);
  const [loadingStatement, setLoadingStatement] = useState(false);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState([]);

  const loadSummary = useCallback(async () => {
    setLoadingSummary(true);
    try {
      const res = await creditWalletService.getCreditSummaryReport({
        studentSearch: studentSearch.trim() || undefined,
        walletCode: walletCode.trim() || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        transactionType: transactionType !== 'all' ? transactionType : undefined,
        minBalance: minBalance !== '' ? minBalance : undefined,
        maxBalance: maxBalance !== '' ? maxBalance : undefined,
      });
      setSummaryData(res.data?.data || { summary: {}, wallets: [] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load credit wallet summary report.');
    } finally {
      setLoadingSummary(false);
    }
  }, [studentSearch, walletCode, dateFrom, dateTo, transactionType, minBalance, maxBalance]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const res = await creditWalletService.getReportAuditLogs();
      setAuditLogs(res.data?.data?.auditLogs || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadSummary(), 200);
    return () => clearTimeout(timer);
  }, [loadSummary]);

  useEffect(() => {
    loadAuditLogs();
    customerService
      .getCustomers({ limit: 100 })
      .then((res) => setStudents(res.data?.data || []))
      .catch(() => {});
  }, [loadAuditLogs]);

  const loadStatement = useCallback(async () => {
    if (!statementStudentId) {
      setStatement(null);
      return;
    }
    setLoadingStatement(true);
    try {
      const res = await creditWalletService.getStudentCreditStatement(statementStudentId, {
        dateFrom: stmtDateFrom || undefined,
        dateTo: stmtDateTo || undefined,
        transactionType: stmtTxnType !== 'all' ? stmtTxnType : undefined,
      });
      setStatement(res.data?.data || null);
    } catch (err) {
      setStatement(null);
      toast.error(err.response?.data?.message || 'Could not load student credit statement.');
    } finally {
      setLoadingStatement(false);
    }
  }, [statementStudentId, stmtDateFrom, stmtDateTo, stmtTxnType]);

  useEffect(() => {
    loadStatement();
  }, [loadStatement]);

  const handleExportSummaryExcel = async () => {
    setExportingKey('summary');
    try {
      const res = await creditWalletService.exportCreditSummaryExcel({
        studentSearch: studentSearch.trim() || undefined,
        walletCode: walletCode.trim() || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        transactionType: transactionType !== 'all' ? transactionType : undefined,
        minBalance: minBalance !== '' ? minBalance : undefined,
        maxBalance: maxBalance !== '' ? maxBalance : undefined,
      });
      triggerBlobDownload(
        res.data,
        `credit-wallet-summary-${new Date().toISOString().slice(0, 10)}.xls`,
        'application/vnd.ms-excel'
      );
      toast.success('Credit wallet summary exported to Excel.');
      loadAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed.');
    } finally {
      setExportingKey('');
    }
  };

  const handleExportHistoryExcel = async () => {
    setExportingKey('history');
    try {
      const res = await creditWalletService.exportCreditHistoryExcel({
        studentSearch: studentSearch.trim() || undefined,
        walletCode: walletCode.trim() || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        transactionType: transactionType !== 'all' ? transactionType : undefined,
      });
      triggerBlobDownload(
        res.data,
        `credit-history-report-${new Date().toISOString().slice(0, 10)}.xls`,
        'application/vnd.ms-excel'
      );
      toast.success('Credit transaction history exported to Excel.');
      loadAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed.');
    } finally {
      setExportingKey('');
    }
  };

  const handleDownloadStatementPdf = async () => {
    if (!statementStudentId || !statement) return;
    setExportingKey('pdf');
    try {
      const res = await creditWalletService.exportStudentStatementPdf(statementStudentId, {
        dateFrom: stmtDateFrom || undefined,
        dateTo: stmtDateTo || undefined,
        transactionType: stmtTxnType !== 'all' ? stmtTxnType : undefined,
      });
      triggerBlobDownload(
        res.data,
        `credit-statement-${statement.wallet.walletCode}-${new Date().toISOString().slice(0, 10)}.pdf`,
        'application/pdf'
      );
      toast.success('Student credit statement PDF downloaded.');
      loadAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || 'PDF generation failed.');
    } finally {
      setExportingKey('');
    }
  };

  const s = summaryData.summary || {};

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/credit-wallets"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Credit Wallets
            </Link>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-ocean-600" />
              <h1 className="text-2xl font-bold text-slate-900">
                Credit Wallet Reports &amp; Student Statements
              </h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Independent credit wallet analytics, reconciled student statements, Excel/PDF exports, and export audit logs.
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === 'summary'
                ? 'bg-ocean-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Credit Wallet Summary
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('statement')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === 'statement'
                ? 'bg-ocean-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Student Credit Statements
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('audits');
              loadAuditLogs();
            }}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
              activeTab === 'audits'
                ? 'bg-ocean-600 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Export Audit Logs ({auditLogs.length})
          </button>
        </div>

        {/* TAB 1: CREDIT WALLET SUMMARY */}
        {activeTab === 'summary' && (
          <div className="space-y-6">
            {/* Filters & Export Bar */}
            <div className="card p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Student filter (name, email, ID)..."
                    className="input-field pl-9"
                  />
                </div>
                <input
                  type="text"
                  value={walletCode}
                  onChange={(e) => setWalletCode(e.target.value.toUpperCase())}
                  placeholder="Wallet filter (e.g. WLT-1001)..."
                  className="input-field font-mono uppercase"
                />
                <select
                  value={transactionType}
                  onChange={(e) => setTransactionType(e.target.value)}
                  className="input-field"
                >
                  <option value="all">All Transaction Types</option>
                  <option value="CREDIT_ADDED">Credit Added</option>
                  <option value="CREDIT_USED">Credit Used</option>
                  <option value="CREDIT_ADJUSTMENT">Credit Adjustment</option>
                  <option value="REVERSAL">Reversal</option>
                </select>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={minBalance}
                    onChange={(e) => setMinBalance(e.target.value)}
                    placeholder="Min Bal"
                    className="input-field"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={maxBalance}
                    onChange={(e) => setMaxBalance(e.target.value)}
                    placeholder="Max Bal"
                    className="input-field"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="input-field w-auto text-xs"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="input-field w-auto text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setStudentSearch('');
                      setWalletCode('');
                      setDateFrom('');
                      setDateTo('');
                      setTransactionType('all');
                      setMinBalance('');
                      setMaxBalance('');
                    }}
                    className="btn-secondary text-xs inline-flex items-center gap-1"
                  >
                    <Filter className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>

                {canExport && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportSummaryExcel}
                      disabled={Boolean(exportingKey)}
                      className="btn-secondary text-xs inline-flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                      {exportingKey === 'summary' ? 'Exporting...' : 'Export Summary to Excel'}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportHistoryExcel}
                      disabled={Boolean(exportingKey)}
                      className="btn-primary text-xs inline-flex items-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      {exportingKey === 'history' ? 'Exporting...' : 'Export History to Excel'}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 6 Summary KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Total Wallets</span>
                  <Wallet className="w-4 h-4 text-ocean-600" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-2">{s.totalWallets || 0}</p>
              </div>
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Total Credit Added</span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-emerald-700 mt-2">
                  {formatAED(s.totalCreditAdded || 0)}
                </p>
              </div>
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Total Credit Utilized</span>
                  <TrendingDown className="w-4 h-4 text-amber-600" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-2">
                  {formatAED(s.totalCreditUtilized || 0)}
                </p>
              </div>
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Total Available Credit</span>
                  <Wallet className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold text-emerald-700 mt-2">
                  {formatAED(s.totalAvailableCredit || 0)}
                </p>
              </div>
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Students with Credit</span>
                  <UserCheck className="w-4 h-4 text-indigo-600" />
                </div>
                <p className="text-2xl font-bold text-slate-900 mt-2">{s.studentsWithCredit || 0}</p>
              </div>
              <div className="card p-5">
                <div className="flex justify-between text-xs uppercase font-semibold text-slate-500">
                  <span>Wallets with Zero Balance</span>
                  <Wallet className="w-4 h-4 text-slate-400" />
                </div>
                <p className="text-2xl font-bold text-slate-700 mt-2">
                  {s.walletsWithZeroBalance || 0}
                </p>
              </div>
            </div>

            {/* Wallets Summary Breakdown */}
            <div className="card overflow-hidden">
              {loadingSummary ? (
                <div className="p-10">
                  <Loader label="Calculating summary report..." />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                      <tr>
                        <th className="px-4 py-3">Wallet ID</th>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Credit Added</th>
                        <th className="px-4 py-3 text-right">Credit Utilized</th>
                        <th className="px-4 py-3 text-right">Available Credit</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {summaryData.wallets.map((w) => (
                        <tr key={w._id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-ocean-700">
                            <Link to={`/credit-wallets/${w._id}`} className="hover:underline">
                              {w.walletCode}
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900">{w.studentName}</div>
                            <div className="text-xs text-slate-500">
                              {w.studentCode || w.studentEmail}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">{w.status}</td>
                          <td className="px-4 py-3 text-right">{formatAED(w.creditAdded)}</td>
                          <td className="px-4 py-3 text-right">{formatAED(w.creditUtilized)}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">
                            {formatAED(w.availableCredit)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setStatementStudentId(w.studentId);
                                setActiveTab('statement');
                              }}
                              className="text-xs font-semibold text-ocean-600 hover:underline"
                            >
                              View Statement
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: STUDENT CREDIT STATEMENTS */}
        {activeTab === 'statement' && (
          <div className="space-y-6">
            <div className="card p-4 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="label-field text-xs">Select Student</label>
                <select
                  value={statementStudentId}
                  onChange={(e) => setStatementStudentId(e.target.value)}
                  className="input-field"
                >
                  <option value="">-- Choose a student --</option>
                  {students.map((st) => (
                    <option key={st._id} value={st._id}>
                      {st.fullName} · {st.email || st.phone}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label-field text-xs">From Date</label>
                <input
                  type="date"
                  value={stmtDateFrom}
                  onChange={(e) => setStmtDateFrom(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field text-xs">To Date</label>
                <input
                  type="date"
                  value={stmtDateTo}
                  onChange={(e) => setStmtDateTo(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="label-field text-xs">Type</label>
                <select
                  value={stmtTxnType}
                  onChange={(e) => setStmtTxnType(e.target.value)}
                  className="input-field"
                >
                  <option value="all">All Types</option>
                  <option value="CREDIT_ADDED">Credit Added</option>
                  <option value="CREDIT_USED">Credit Used</option>
                  <option value="REVERSAL">Reversal</option>
                </select>
              </div>
            </div>

            {loadingStatement ? (
              <div className="card p-10">
                <Loader label="Generating reconciled student credit statement..." />
              </div>
            ) : statement ? (
              <div className="space-y-6">
                <div className="card p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {statement.student.studentName} — Credit Statement
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Student ID: <span className="font-mono">{statement.student.studentCode || statement.student.studentId}</span>{' '}
                        · Wallet ID: <span className="font-mono font-bold text-ocean-700">{statement.wallet.walletCode}</span>{' '}
                        · Period: {statement.period.dateFrom ? formatDate(statement.period.dateFrom) : 'Inception'} to{' '}
                        {statement.period.dateTo ? formatDate(statement.period.dateTo) : 'Present'}
                      </p>
                    </div>
                    {canExport && (
                      <button
                        type="button"
                        onClick={handleDownloadStatementPdf}
                        disabled={exportingKey === 'pdf'}
                        className="btn-primary text-xs inline-flex items-center gap-2 self-start"
                      >
                        <FileText className="w-4 h-4" />
                        {exportingKey === 'pdf' ? 'Generating PDF...' : 'Download Statement PDF'}
                      </button>
                    )}
                  </div>

                  {/* Reconciliation Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div className="text-[11px] uppercase font-semibold text-slate-500">
                        Opening Balance
                      </div>
                      <div className="text-base font-bold text-slate-800 mt-1">
                        {formatAED(statement.summary.openingBalance)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <div className="text-[11px] uppercase font-semibold text-emerald-700">
                        + Credit Added
                      </div>
                      <div className="text-base font-bold text-emerald-800 mt-1">
                        {formatAED(statement.summary.creditAdded)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                      <div className="text-[11px] uppercase font-semibold text-amber-800">
                        - Credit Utilized
                      </div>
                      <div className="text-base font-bold text-amber-900 mt-1">
                        {formatAED(statement.summary.creditUtilized)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200">
                      <div className="text-[11px] uppercase font-semibold text-indigo-700">
                        Reversed Credit
                      </div>
                      <div className="text-base font-bold text-indigo-900 mt-1">
                        {formatAED(statement.summary.reversedCredit)}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-ocean-50 border border-ocean-200">
                      <div className="text-[11px] uppercase font-semibold text-ocean-700">
                        Closing Balance
                      </div>
                      <div className="text-base font-bold text-ocean-900 mt-1">
                        {formatAED(statement.summary.closingBalance)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-emerald-700 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Reconciled Formula: Opening ({formatAED(statement.summary.openingBalance)}) + Added ({formatAED(statement.summary.creditAdded)}) - Utilized ({formatAED(statement.summary.creditUtilized)}) + Reversed ({formatAED(statement.summary.reversedCredit)}) = Closing ({formatAED(statement.summary.closingBalance)})
                    </span>
                  </div>
                </div>

                {/* Statement Transactions */}
                <div className="card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                        <tr>
                          <th className="px-4 py-3">Transaction Date</th>
                          <th className="px-4 py-3">Transaction ID</th>
                          <th className="px-4 py-3">Transaction Type</th>
                          <th className="px-4 py-3">Reference Number</th>
                          <th className="px-4 py-3 text-right">Credit Added</th>
                          <th className="px-4 py-3 text-right">Credit Used</th>
                          <th className="px-4 py-3 text-right">Running Balance</th>
                          <th className="px-4 py-3">Description</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {statement.transactions.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                              No transactions in the selected statement period.
                            </td>
                          </tr>
                        ) : (
                          statement.transactions.map((t) => (
                            <tr key={t._id} className="hover:bg-slate-50">
                              <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                                {formatDate(t.transactionDate)}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-xs font-semibold text-ocean-700">
                                {t.transactionId}
                              </td>
                              <td className="px-4 py-2.5 text-xs">{t.transactionType}</td>
                              <td className="px-4 py-2.5 font-mono text-xs">{t.referenceNumber}</td>
                              <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">
                                {t.creditAdded > 0 ? `+ ${formatAED(t.creditAdded)}` : '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right text-rose-700 font-semibold">
                                {t.creditUsed > 0 ? `- ${formatAED(t.creditUsed)}` : '—'}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold">
                                {formatAED(t.runningBalance)}
                              </td>
                              <td className="px-4 py-2.5 text-xs text-slate-600">
                                {t.description || '—'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : (
              <div className="card p-10 text-center text-sm text-slate-500">
                Select a student above to generate their reconciled Credit Wallet Statement.
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REPORT EXPORT AUDIT LOGS */}
        {activeTab === 'audits' && (
          <div className="card overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Report Export Audit Trail</h2>
            </div>
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No report exports have been logged yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Exported At</th>
                      <th className="px-4 py-3">Report Type</th>
                      <th className="px-4 py-3">Format</th>
                      <th className="px-4 py-3">Records</th>
                      <th className="px-4 py-3">Student / Wallet</th>
                      <th className="px-4 py-3">Exported By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {auditLogs.map((log) => (
                      <tr key={log._id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {new Date(log.exportedAt).toLocaleString('en-AE')}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">
                          {log.reportType}
                        </td>
                        <td className="px-4 py-2.5 uppercase text-xs">{log.format}</td>
                        <td className="px-4 py-2.5 text-xs">{log.recordCount}</td>
                        <td className="px-4 py-2.5 text-xs">
                          {log.student?.fullName || log.wallet?.walletCode || 'All'}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          {log.exportedBy?.fullName || log.exportedBy?.email || 'Admin'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
