import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  BookOpen,
  Calendar,
  History,
  Layers,
  Pencil,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';
import membershipPackageService from '../../services/membershipPackageService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Draft: 'bg-amber-50 text-amber-800 border border-amber-200',
  Inactive: 'bg-slate-100 text-slate-700 border border-slate-200',
  Archived: 'bg-rose-50 text-rose-700 border border-rose-200',
};

export default function MembershipPackageDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadPackage = useCallback(async () => {
    setLoading(true);
    try {
      const res = await membershipPackageService.getPackage(id);
      setPkg(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load package details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadPackage();
  }, [loadPackage]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await membershipPackageService.deletePackage(id, deleteTarget.permanent);
      toast.success(
        deleteTarget.permanent
          ? 'Membership package permanently deleted.'
          : 'Membership package archived.'
      );
      setDeleteTarget(null);
      if (deleteTarget.permanent) {
        navigate('/memberships/packages');
      } else {
        loadPackage();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Package Details">
        <Loader label="Loading package details..." />
      </DashboardLayout>
    );
  }

  if (!pkg) {
    return (
      <DashboardLayout title="Package Details">
        <div className="card py-12 text-center space-y-3">
          <p className="text-sm text-slate-500">Membership package not found.</p>
          <Link to="/memberships/packages" className="btn-secondary inline-flex">
            <ArrowLeft className="h-4 w-4" /> Back to Packages
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const programs = pkg.programs || [];
  const revisions = pkg.revisionHistory || [];

  return (
    <DashboardLayout title={`Package · ${pkg.packageCode}`}>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/memberships/packages"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-tide transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Packages
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('memberships:update') && (
              <Link to={`/memberships/packages/${pkg._id}/edit`} className="btn-secondary">
                <Pencil className="h-4 w-4 text-tide" /> Edit Package
              </Link>
            )}
            {hasPermission('memberships:delete') && pkg.status !== 'Archived' && (
              <button
                type="button"
                onClick={() => setDeleteTarget({ permanent: false })}
                className="btn-secondary text-amber-700 border-amber-200 hover:bg-amber-50"
              >
                <Archive className="h-4 w-4" /> Archive
              </button>
            )}
            {hasPermission('memberships:delete') && (
              <button
                type="button"
                onClick={() => setDeleteTarget({ permanent: true })}
                className="btn-danger"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        </div>

        {/* Summary Card */}
        <div className="card space-y-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine">
                  {pkg.packageCode}
                </span>
                <span className={`badge ${STATUS_BADGE_MAP[pkg.status] || STATUS_BADGE_MAP.Active}`}>
                  {pkg.status}
                </span>
                <span className="badge bg-tide/10 text-tide-dark font-bold">
                  v{pkg.version || 1}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Created{' '}
                  {pkg.createdAt
                    ? new Date(pkg.createdAt).toLocaleDateString('en-AE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold text-marine">{pkg.name}</h1>
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                {pkg.description || 'No description provided for this package.'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-center shrink-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Selected Programs
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-marine">
                {pkg.totalPrograms ?? programs.length}
              </p>
            </div>
          </div>
        </div>

        {/* Linked Programs Table (Actual Program Info) */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Included Programs ({programs.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Actual academy programs linked to this package via read-only foreign keys.
                </p>
              </div>
            </div>
          </div>

          {programs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
              No programs linked to this package.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4">Program Title</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Level / Age</th>
                    <th className="py-3 px-4 text-center">Sessions</th>
                    <th className="py-3 px-4">Standard Price</th>
                    <th className="py-3 pl-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {programs.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-4 font-semibold text-marine">{p.title}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{p.code || '—'}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{p.category || '—'}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        {p.level || '—'}{p.ageGroup ? ` · ${p.ageGroup}` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-center font-bold text-marine">
                        {p.sessionsCount || 1}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                        {formatAED(p.price || 0)}
                      </td>
                      <td className="py-3.5 pl-4">
                        <span className="badge bg-slate-100 text-slate-700 capitalize">
                          {p.status || 'active'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Revision History (Preserves Prior Definitions) */}
        {revisions.length > 0 && (
          <div className="card space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <History className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Revision History ({revisions.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Preserved historical snapshots prior to package updates.
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {[...revisions].reverse().map((rev, idx) => (
                <div key={idx} className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-marine mr-2">v{rev.version}</span>
                    <span className="font-semibold text-slate-800">{rev.name}</span>
                    <span className="mx-2 text-slate-300">·</span>
                    <span className="text-slate-500">
                      {rev.programIds?.length || 0} program(s) · Status: {rev.status}
                    </span>
                  </div>
                  <span className="text-slate-400">
                    Archived snapshot {rev.savedAt ? new Date(rev.savedAt).toLocaleString() : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        danger={Boolean(deleteTarget?.permanent)}
        title={deleteTarget?.permanent ? 'Permanently delete package?' : 'Archive package?'}
        message={
          deleteTarget?.permanent
            ? `This will permanently delete "${pkg.name}" (${pkg.packageCode}). Existing Program records remain untouched.`
            : `Archiving "${pkg.name}" sets its status to Archived while preserving history.`
        }
        confirmLabel={deleteTarget?.permanent ? 'Delete Permanently' : 'Archive Package'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </DashboardLayout>
  );
}
