import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  Award,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';
import membershipService from '../../services/membershipService';
import portalService from '../../services/portalService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Draft: 'bg-amber-50 text-amber-800 border border-amber-200',
  Inactive: 'bg-slate-100 text-slate-700 border border-slate-200',
  Archived: 'bg-rose-50 text-rose-700 border border-rose-200',
};

export default function MembershipsList() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [memberships, setMemberships] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search, Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [meta, setMeta] = useState({
    total: 0,
    totalPages: 1,
    summary: { totalNonArchived: 0, Active: 0, Draft: 0, Inactive: 0, Archived: 0 },
  });

  // Delete / Archive state
  const [actionTarget, setActionTarget] = useState(null); // { membership, permanent: boolean }

  useEffect(() => {
    portalService
      .getPrograms({ summary: 'true' })
      .then((res) => setPrograms(res.data?.data || []))
      .catch(() => {});
  }, []);

  const loadMemberships = useCallback(async () => {
    setLoading(true);
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const params = {
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        includeArchived: statusFilter === 'Archived' ? 'true' : 'false',
        programId: programFilter || undefined,
        sortBy,
        sortOrder,
        page,
        limit,
      };
      const res = await membershipService.getMemberships(params);
      setMemberships(res.data?.data || []);
      if (res.data?.meta) setMeta(res.data.meta);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load memberships.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, programFilter, sortOption, page, limit]);

  useEffect(() => {
    loadMemberships();
  }, [loadMemberships]);

  const handleConfirmAction = async () => {
    if (!actionTarget?.membership) return;
    try {
      const { membership, permanent } = actionTarget;
      await membershipService.deleteMembership(membership._id, permanent);
      toast.success(
        permanent
          ? `Membership "${membership.name}" permanently deleted.`
          : `Membership "${membership.name}" archived.`
      );
      setActionTarget(null);
      loadMemberships();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    }
  };

  const summary = meta.summary || {};

  return (
    <DashboardLayout title="Memberships">
      <div className="space-y-6">
        {/* Header Row */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Membership Management
            </h1>
            <p className="text-sm text-slate-500">
              Create multi-program membership packages, assign students, and manage package availability.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/memberships/dashboard" className="btn-secondary">
              <BarChart3 className="h-4 w-4 text-tide" />
              Membership Dashboard
            </Link>
            {hasPermission('memberships:create') && (
              <Link to="/memberships/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                Add Membership
              </Link>
            )}
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="card !p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Memberships</p>
              <p className="mt-1 font-display text-2xl font-bold text-marine">{summary.totalNonArchived ?? 0}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-marine/10 text-marine">
              <Award className="h-5 w-5" />
            </div>
          </div>

          <div className="card !p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Active</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700">{summary.Active ?? 0}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Award className="h-5 w-5" />
            </div>
          </div>

          <div className="card !p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Draft / Inactive</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-700">
                {(summary.Draft ?? 0) + (summary.Inactive ?? 0)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>

          <div className="card !p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Archived</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-600">{summary.Archived ?? 0}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Archive className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="card !p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search by Membership ID, name, or description..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <div className="relative">
              <Filter className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                className="input-field pl-9"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Active &amp; Draft</option>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Inactive">Inactive</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                className="input-field text-xs"
                value={programFilter}
                onChange={(e) => {
                  setProgramFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Programs</option>
                {programs.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>

              <select
                className="input-field text-xs"
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
              >
                <option value="createdAt:desc">Newest First</option>
                <option value="createdAt:asc">Oldest First</option>
                <option value="name:asc">Name (A-Z)</option>
                <option value="membershipCode:asc">ID (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Listing Table */}
        <div className="card overflow-hidden !p-0">
          {loading ? (
            <Loader label="Loading memberships..." />
          ) : memberships.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Award className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-3 font-display text-base font-bold text-slate-700">No Memberships Found</h3>
              <p className="mt-1 text-sm text-slate-500">
                {search || statusFilter !== 'all' || programFilter
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Create your first membership package to combine programs and assign students.'}
              </p>
              {hasPermission('memberships:create') && !search && statusFilter === 'all' && !programFilter && (
                <Link to="/memberships/new" className="btn-primary mt-4 inline-flex">
                  <Plus className="h-4 w-4" /> Add Membership
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-marine/[0.06] bg-marine/[0.02] text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3.5">Membership ID</th>
                    <th className="px-5 py-3.5">Membership Name &amp; Description</th>
                    <th className="px-5 py-3.5">Included Programs</th>
                    <th className="px-5 py-3.5 text-center">Total Programs</th>
                    <th className="px-5 py-3.5">Assigned Students</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Created Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {memberships.map((m) => {
                    const programItems = (m.includedPrograms || []).filter((ip) => ip.program);
                    const studentItems = m.assignedStudents || [];
                    return (
                      <tr
                        key={m._id}
                        className="border-b border-marine/[0.04] last:border-0 hover:bg-marine/[0.015] transition"
                      >
                        <td className="px-5 py-4 whitespace-nowrap">
                          <Link
                            to={`/memberships/${m._id}`}
                            className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine hover:bg-tide/10 hover:text-tide transition"
                          >
                            {m.membershipCode}
                          </Link>
                        </td>

                        <td className="px-5 py-4 max-w-xs">
                          <Link
                            to={`/memberships/${m._id}`}
                            className="font-bold text-marine hover:text-tide transition block truncate"
                          >
                            {m.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                            {m.description || 'No description provided'}
                          </p>
                          {Number(m.price) > 0 && (
                            <span className="mt-1 inline-block text-[11px] font-semibold text-tide-dark">
                              {formatAED(m.price)} · {m.durationDays || 365} days
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4 max-w-[240px]">
                          {programItems.length === 0 ? (
                            <span className="text-xs text-slate-400">None</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {programItems.slice(0, 2).map((ip, idx) => (
                                <span
                                  key={ip.program?._id || idx}
                                  className="inline-flex items-center rounded-md bg-tide/10 px-2 py-0.5 text-[11px] font-semibold text-tide-dark"
                                >
                                  {ip.program?.title}
                                </span>
                              ))}
                              {programItems.length > 2 && (
                                <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  +{programItems.length - 2} more
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-5 py-4 text-center">
                          <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-marine/10 px-2 text-xs font-bold text-marine">
                            {m.totalPrograms ?? programItems.length}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                            <span className="text-xs font-bold text-marine">
                              {m.assignedStudentsCount ?? studentItems.length}
                            </span>
                            {studentItems.length > 0 && (
                              <span className="text-xs text-slate-500 truncate max-w-[140px]">
                                ({studentItems.slice(0, 2).map((s) => s.student?.fullName).filter(Boolean).join(', ')}
                                {studentItems.length > 2 ? ` +${studentItems.length - 2}` : ''})
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className={`badge ${STATUS_BADGE_MAP[m.status] || STATUS_BADGE_MAP.Active}`}>
                            {m.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600">
                          {m.createdAt
                            ? new Date(m.createdAt).toLocaleDateString('en-AE', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => navigate(`/memberships/${m._id}`)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-marine transition"
                              title="View Membership Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {hasPermission('memberships:update') && (
                              <button
                                type="button"
                                onClick={() => navigate(`/memberships/${m._id}/edit`)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-tide/10 hover:text-tide transition"
                                title="Edit Membership"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}

                            {hasPermission('memberships:delete') && m.status !== 'Archived' && (
                              <button
                                type="button"
                                onClick={() => setActionTarget({ membership: m, permanent: false })}
                                className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 transition"
                                title="Archive Membership"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}

                            {hasPermission('memberships:delete') && (
                              <button
                                type="button"
                                onClick={() => setActionTarget({ membership: m, permanent: true })}
                                className="rounded-lg p-2 text-slate-500 hover:bg-coral/10 hover:text-coral transition"
                                title="Delete Membership"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {meta.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
            <p>
              Showing page <span className="font-bold text-marine">{page}</span> of{' '}
              <span className="font-bold text-marine">{meta.totalPages || 1}</span> ({meta.total} total membership
              {meta.total === 1 ? '' : 's'})
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary !px-3 !py-2 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= (meta.totalPages || 1)}
                onClick={() => setPage((p) => p + 1)}
                className="btn-secondary !px-3 !py-2 disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Archive / Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(actionTarget)}
        danger={Boolean(actionTarget?.permanent)}
        title={
          actionTarget?.permanent
            ? 'Permanently delete this membership?'
            : 'Archive this membership?'
        }
        message={
          actionTarget?.permanent
            ? `This will permanently delete "${actionTarget?.membership?.name}" (${actionTarget?.membership?.membershipCode}) and remove all student assignments under it. Existing student and program records will NOT be affected.`
            : `Archiving "${actionTarget?.membership?.name}" (${actionTarget?.membership?.membershipCode}) sets its status to Archived while preserving history. You can restore it anytime by editing its status.`
        }
        confirmLabel={actionTarget?.permanent ? 'Delete Permanently' : 'Archive Membership'}
        onConfirm={handleConfirmAction}
        onCancel={() => setActionTarget(null)}
      />
    </DashboardLayout>
  );
}
