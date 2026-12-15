import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';
import membershipPackageService from '../../services/membershipPackageService';
import portalService from '../../services/portalService';
import { useAuth } from '../../context/AuthContext';

const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Draft: 'bg-amber-50 text-amber-800 border border-amber-200',
  Inactive: 'bg-slate-100 text-slate-700 border border-slate-200',
  Archived: 'bg-rose-50 text-rose-700 border border-rose-200',
};

export default function MembershipPackagesList() {
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [packages, setPackages] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [programFilter, setProgramFilter] = useState('');
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  const [actionTarget, setActionTarget] = useState(null);

  useEffect(() => {
    portalService
      .getPrograms({ summary: 'true' })
      .then((res) => setPrograms(res.data?.data || []))
      .catch(() => {});
  }, []);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const res = await membershipPackageService.getPackages({
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        includeArchived: statusFilter === 'Archived' ? 'true' : 'false',
        programId: programFilter || undefined,
        sortBy,
        sortOrder,
        page,
        limit,
      });
      setPackages(res.data?.data || []);
      if (res.data?.meta) setMeta(res.data.meta);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load membership packages.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, programFilter, sortOption, page, limit]);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const handleConfirmAction = async () => {
    if (!actionTarget?.pkg) return;
    try {
      const { pkg, permanent } = actionTarget;
      await membershipPackageService.deletePackage(pkg._id, permanent);
      toast.success(
        permanent
          ? `Package "${pkg.name}" permanently deleted.`
          : `Package "${pkg.name}" archived.`
      );
      setActionTarget(null);
      loadPackages();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    }
  };

  return (
    <DashboardLayout title="Membership Packages">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Membership Packages
            </h1>
            <p className="text-sm text-slate-500">
              Combine multiple existing academy programs into structured packages.
            </p>
          </div>
          {hasPermission('memberships:create') && (
            <Link to="/memberships/packages/new" className="btn-primary">
              <Plus className="h-4 w-4" /> Create Package
            </Link>
          )}
        </div>

        {/* Search & Filters */}
        <div className="card !p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search packages by Package ID, name, or description..."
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
                <option value="packageCode:asc">ID (A-Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Packages Table */}
        <div className="card overflow-hidden !p-0">
          {loading ? (
            <Loader label="Loading membership packages..." />
          ) : packages.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Layers className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-3 font-display text-base font-bold text-slate-700">
                No Membership Packages Found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {search || statusFilter !== 'all' || programFilter
                  ? 'Try adjusting your search or filter selections.'
                  : 'Create your first package by combining multiple existing programs.'}
              </p>
              {hasPermission('memberships:create') && !search && statusFilter === 'all' && !programFilter && (
                <Link to="/memberships/packages/new" className="btn-primary mt-4 inline-flex">
                  <Plus className="h-4 w-4" /> Create Package
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-marine/[0.06] bg-marine/[0.02] text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3.5">Package ID</th>
                    <th className="px-5 py-3.5">Package Name &amp; Description</th>
                    <th className="px-5 py-3.5">Selected Programs</th>
                    <th className="px-5 py-3.5 text-center">Total Programs</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Created Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {packages.map((pkg) => {
                    const pkgPrograms = pkg.programs || [];
                    return (
                      <tr
                        key={pkg._id}
                        className="border-b border-marine/[0.04] last:border-0 hover:bg-marine/[0.015] transition"
                      >
                        <td className="px-5 py-4 whitespace-nowrap">
                          <Link
                            to={`/memberships/packages/${pkg._id}`}
                            className="inline-flex rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine hover:bg-tide/10 hover:text-tide transition"
                          >
                            {pkg.packageCode}
                          </Link>
                        </td>

                        <td className="px-5 py-4 max-w-xs">
                          <Link
                            to={`/memberships/packages/${pkg._id}`}
                            className="font-bold text-marine hover:text-tide transition block truncate"
                          >
                            {pkg.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">
                            {pkg.description || 'No description provided'}
                          </p>
                        </td>

                        <td className="px-5 py-4 max-w-xs">
                          <div className="flex flex-wrap gap-1">
                            {pkgPrograms.slice(0, 3).map((p) => (
                              <span
                                key={p._id}
                                className="inline-flex items-center rounded-md bg-tide/10 px-2 py-0.5 text-[11px] font-semibold text-tide-dark"
                              >
                                {p.title}
                              </span>
                            ))}
                            {pkgPrograms.length > 3 && (
                              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                +{pkgPrograms.length - 3} more
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-center">
                          <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-full bg-marine/10 px-2 text-xs font-bold text-marine">
                            {pkg.totalPrograms ?? pkgPrograms.length}
                          </span>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className={`badge ${STATUS_BADGE_MAP[pkg.status] || STATUS_BADGE_MAP.Active}`}>
                            {pkg.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600">
                          {pkg.createdAt
                            ? new Date(pkg.createdAt).toLocaleDateString('en-AE', {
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
                              onClick={() => navigate(`/memberships/packages/${pkg._id}`)}
                              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-marine transition"
                              title="View Package Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {hasPermission('memberships:update') && (
                              <button
                                type="button"
                                onClick={() => navigate(`/memberships/packages/${pkg._id}/edit`)}
                                className="rounded-lg p-2 text-slate-500 hover:bg-tide/10 hover:text-tide transition"
                                title="Edit Package"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}

                            {hasPermission('memberships:delete') && pkg.status !== 'Archived' && (
                              <button
                                type="button"
                                onClick={() => setActionTarget({ pkg, permanent: false })}
                                className="rounded-lg p-2 text-slate-500 hover:bg-amber-50 hover:text-amber-700 transition"
                                title="Archive Package"
                              >
                                <Archive className="h-4 w-4" />
                              </button>
                            )}

                            {hasPermission('memberships:delete') && (
                              <button
                                type="button"
                                onClick={() => setActionTarget({ pkg, permanent: true })}
                                className="rounded-lg p-2 text-slate-500 hover:bg-coral/10 hover:text-coral transition"
                                title="Delete Package"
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
              <span className="font-bold text-marine">{meta.totalPages || 1}</span> ({meta.total} package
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

      <ConfirmModal
        open={Boolean(actionTarget)}
        danger={Boolean(actionTarget?.permanent)}
        title={actionTarget?.permanent ? 'Permanently delete package?' : 'Archive package?'}
        message={
          actionTarget?.permanent
            ? `This will permanently delete "${actionTarget?.pkg?.name}" (${actionTarget?.pkg?.packageCode}). Existing Program records will NOT be changed.`
            : `Archiving "${actionTarget?.pkg?.name}" sets its status to Archived while preserving history.`
        }
        confirmLabel={actionTarget?.permanent ? 'Delete Permanently' : 'Archive Package'}
        onConfirm={handleConfirmAction}
        onCancel={() => setActionTarget(null)}
      />
    </DashboardLayout>
  );
}
