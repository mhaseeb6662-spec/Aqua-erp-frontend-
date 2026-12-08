import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Layers,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import membershipPackageService from '../../services/membershipPackageService';
import customerService from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';

const STATUS_BADGE = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Completed: 'bg-sky-50 text-sky-700 border border-sky-200',
  Expired: 'bg-amber-50 text-amber-800 border border-amber-200',
  Suspended: 'bg-rose-50 text-rose-700 border border-rose-200',
  Archived: 'bg-slate-100 text-slate-600 border border-slate-200',
};

function formatDateDisplay(value) {
  if (!value) return '—';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-AE', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function AssignMembershipPackage() {
  const { hasPermission } = useAuth();
  const canAssign =
    hasPermission('memberships:create') || hasPermission('memberships:update');

  // Form state: student & package selection
  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [packages, setPackages] = useState([]);
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [assignmentDate, setAssignmentDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState('Active');
  const [notes, setNotes] = useState('');

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Assignment history listing & filters
  const [assignments, setAssignments] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [limit] = useState(12);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ total: 0, Active: 0, Completed: 0 });

  // Search existing students
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await customerService.getCustomers({
          search: studentSearch.trim() || undefined,
          limit: 50,
        });
        setStudents(res.data?.data || []);
      } catch {
        // ignore transient search error
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  // Load existing membership packages
  useEffect(() => {
    membershipPackageService
      .getPackages({ includeArchived: 'false', limit: 100 })
      .then((res) => {
        const list = res.data?.data || [];
        setPackages(list);
      })
      .catch(() => {});
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await membershipPackageService.listPackageAssignments({
        search: historySearch.trim() || undefined,
        status: historyStatus,
        page,
        limit,
      });
      const payload = res.data?.data || {};
      setAssignments(payload.assignments || []);
      if (payload.summary) setSummary(payload.summary);
      setMeta(res.data?.meta || { total: 0, totalPages: 1 });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load membership assignment history.');
    } finally {
      setLoadingHistory(false);
    }
  }, [historySearch, historyStatus, page, limit]);

  useEffect(() => {
    const timer = setTimeout(() => loadHistory(), 200);
    return () => clearTimeout(timer);
  }, [loadHistory]);

  const selectedStudent = useMemo(
    () => students.find((s) => s._id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const selectedPackage = useMemo(
    () => packages.find((p) => p._id === selectedPackageId) || null,
    [packages, selectedPackageId]
  );

  const packagePrograms = selectedPackage?.includedPrograms || [];

  const handleOpenConfirm = (e) => {
    e.preventDefault();
    if (!selectedStudentId) {
      toast.error('Please select an existing student.');
      return;
    }
    if (!selectedPackageId) {
      toast.error('Please select a membership package.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleConfirmAssign = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await membershipPackageService.assignPackageToStudent({
        studentId: selectedStudentId,
        packageId: selectedPackageId,
        assignmentDate,
        status,
        notes: notes.trim(),
      });
      const created = res.data?.data?.assignment;
      toast.success(
        `Assigned ${created?.packageCode || 'package'} (${created?.assignmentId || ''}) to student.`
      );
      setConfirmOpen(false);
      setNotes('');
      setPage(1);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not assign membership package.');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (assignmentId, nextStatus) => {
    try {
      await membershipPackageService.updatePackageAssignmentStatus(assignmentId, {
        status: nextStatus,
      });
      toast.success('Membership status updated.');
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status.');
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/memberships"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Memberships
            </Link>
            <div className="flex items-center gap-2">
              <UserCheck className="w-6 h-6 text-ocean-600" />
              <h1 className="text-2xl font-bold text-slate-900">Assign Membership Package</h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Assign existing multi-program membership packages to existing students without modifying invoices, payments, or enrollments.
            </p>
          </div>
          <Link
            to="/memberships/student-view"
            className="btn-secondary inline-flex items-center gap-2 self-start"
          >
            <Users className="w-4 h-4" />
            Student Membership View
          </Link>
        </div>

        {/* Assignment Form */}
        {canAssign && (
          <form onSubmit={handleOpenConfirm} className="card p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left: Search & Select Student */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  1. Search &amp; Select Student
                </h2>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search existing student by name, email, phone..."
                    className="input-field pl-9"
                  />
                </div>
                <div>
                  <label className="label-field">
                    Select Student <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">-- Choose an existing student --</option>
                    {students.map((st) => (
                      <option key={st._id} value={st._id}>
                        {st.fullName} · {st.email || st.phone}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedStudent && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">
                        {selectedStudent.fullName}
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {selectedStudent.email || selectedStudent.phone}
                      </div>
                    </div>
                    <Link
                      to={`/memberships/student-view/${selectedStudent._id}`}
                      className="text-ocean-600 font-semibold hover:underline"
                    >
                      View Student Memberships
                    </Link>
                  </div>
                )}
              </div>

              {/* Right: Select Membership Package */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  2. Select Membership Package &amp; Details
                </h2>
                <div>
                  <label className="label-field">
                    Membership Package <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedPackageId}
                    onChange={(e) => setSelectedPackageId(e.target.value)}
                    className="input-field"
                    required
                  >
                    <option value="">-- Choose a membership package --</option>
                    {packages.map((pkg) => (
                      <option key={pkg._id} value={pkg._id}>
                        {pkg.packageCode} — {pkg.name} ({pkg.totalPrograms || 0} programs · {pkg.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="label-field">Assignment Date</label>
                    <input
                      type="date"
                      value={assignmentDate}
                      onChange={(e) => setAssignmentDate(e.target.value)}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="label-field">Membership Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="input-field"
                    >
                      <option value="Active">Active</option>
                      <option value="Suspended">Suspended</option>
                      <option value="Completed">Completed</option>
                      <option value="Expired">Expired</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            {/* Package Details & Included Programs Preview */}
            {selectedPackage && (
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Layers className="w-4 h-4 text-ocean-600" />
                      <span className="font-mono text-xs font-bold text-ocean-700">
                        {selectedPackage.packageCode}
                      </span>
                      <h3 className="text-base font-bold text-slate-900">{selectedPackage.name}</h3>
                    </div>
                    {selectedPackage.description && (
                      <p className="text-xs text-slate-600 mt-1">{selectedPackage.description}</p>
                    )}
                  </div>
                  <div className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shrink-0">
                    Total Included Programs: {selectedPackage.totalPrograms || packagePrograms.length}
                  </div>
                </div>

                {packagePrograms.length === 0 ? (
                  <p className="text-xs text-slate-500">No programs linked to this package.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {packagePrograms.map((prog, idx) => (
                      <div
                        key={prog._id || idx}
                        className="p-3 rounded-xl bg-white border border-slate-200 flex items-start gap-2.5 text-xs"
                      >
                        <BookOpen className="w-4 h-4 text-ocean-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-semibold text-slate-900">{prog.title}</div>
                          <div className="text-slate-500">
                            {prog.code ? `${prog.code} · ` : ''}
                            {prog.category || 'Program'}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="label-field">Notes (Optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional administrative assignment note..."
                className="input-field"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Assigning a package records the membership relationship only; no automatic invoices, payments, or enrollments are created.
                </span>
              </div>
              <button
                type="submit"
                disabled={!selectedStudentId || !selectedPackageId}
                className="btn-primary inline-flex items-center gap-2 self-end disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirm Membership Assignment
              </button>
            </div>
          </form>
        )}

        {/* Assignment History Table */}
        <div className="card overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-ocean-600" />
                Membership Assignment History ({summary.total || 0})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {summary.Active || 0} active · {summary.Completed || 0} completed
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => {
                    setHistorySearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search assignment, student, package..."
                  className="input-field pl-9 text-xs"
                />
              </div>
              <select
                value={historyStatus}
                onChange={(e) => {
                  setHistoryStatus(e.target.value);
                  setPage(1);
                }}
                className="input-field w-auto text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
                <option value="Suspended">Suspended</option>
                <option value="Expired">Expired</option>
                <option value="Archived">Archived</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setHistorySearch('');
                  setHistoryStatus('all');
                  setPage(1);
                }}
                className="btn-secondary text-xs inline-flex items-center gap-1"
              >
                <Filter className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          </div>

          {loadingHistory ? (
            <div className="p-10">
              <Loader label="Loading assignment history..." />
            </div>
          ) : assignments.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No membership package assignments match your filter.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 uppercase text-slate-500 font-semibold">
                    <tr>
                      <th className="px-4 py-3">Assignment ID</th>
                      <th className="px-4 py-3">Student ID</th>
                      <th className="px-4 py-3">Student Name</th>
                      <th className="px-4 py-3">Membership ID</th>
                      <th className="px-4 py-3">Package Name</th>
                      <th className="px-4 py-3">Included Programs</th>
                      <th className="px-4 py-3">Assignment Date</th>
                      <th className="px-4 py-3">Assigned By</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {assignments.map((a) => (
                      <tr key={a._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-ocean-700 whitespace-nowrap">
                          {a.assignmentId}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                          {a.studentCode || `${String(a.studentId).slice(0, 6)}...`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Link
                            to={`/memberships/student-view/${a.studentId}`}
                            className="font-semibold text-slate-900 hover:text-ocean-600 hover:underline inline-flex items-center gap-1"
                          >
                            {a.studentName}
                            <Eye className="w-3.5 h-3.5 opacity-60" />
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold whitespace-nowrap">
                          <Link
                            to={`/memberships/packages/${a.package?._id || a.package}`}
                            className="text-slate-700 hover:text-ocean-600 hover:underline"
                          >
                            {a.membershipId}
                          </Link>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-800">{a.packageName}</td>
                        <td className="px-4 py-3 text-xs">
                          <span className="font-semibold text-slate-700">
                            {a.totalPrograms} program{a.totalPrograms === 1 ? '' : 's'}
                          </span>
                          <div className="text-[11px] text-slate-500 max-w-xs truncate">
                            {(a.includedPrograms || []).map((p) => p.title).join(', ') || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {formatDateDisplay(a.assignmentDate)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {a.assignedByName}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {canAssign ? (
                            <select
                              value={a.status}
                              onChange={(e) => handleStatusChange(a._id, e.target.value)}
                              className={`text-xs font-semibold rounded-lg px-2 py-1 ${
                                STATUS_BADGE[a.status] || 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <option value="Active">Active</option>
                              <option value="Completed">Completed</option>
                              <option value="Suspended">Suspended</option>
                              <option value="Expired">Expired</option>
                              <option value="Archived">Archived</option>
                            </select>
                          ) : (
                            <span className={`badge ${STATUS_BADGE[a.status] || ''}`}>
                              {a.status}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
                <span>
                  Showing {assignments.length} of {meta.total || 0} assignments
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="btn-secondary px-2 py-1 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    Previous
                  </button>
                  <span>
                    Page {page} of {Math.max(1, meta.totalPages || 1)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= (meta.totalPages || 1)}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-secondary px-2 py-1 disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && selectedStudent && selectedPackage && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Confirm Membership Assignment</h2>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Student</span>
                  <span className="font-bold text-slate-900">{selectedStudent.fullName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Membership Package</span>
                  <span className="font-bold text-ocean-700">
                    {selectedPackage.packageCode} — {selectedPackage.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Included Programs</span>
                  <span className="font-bold">{packagePrograms.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Assignment Date</span>
                  <span>{assignmentDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="font-semibold">{status}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="btn-secondary"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAssign}
                  disabled={submitting}
                  className="btn-primary"
                >
                  {submitting ? 'Assigning...' : 'Save Assignment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
