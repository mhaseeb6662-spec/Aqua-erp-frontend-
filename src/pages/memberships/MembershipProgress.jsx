import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Filter,
  Search,
  TrendingUp,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import membershipService from '../../services/membershipService';

export default function MembershipProgress() {
  const [rows, setRows] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [membershipFilter, setMembershipFilter] = useState('');
  const [completionState, setCompletionState] = useState('all');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });

  useEffect(() => {
    membershipService
      .getMemberships({ limit: 100 })
      .then((res) => setMemberships(res.data?.data || []))
      .catch(() => {});
  }, []);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const res = await membershipService.listAssignmentProgress({
        search: search.trim() || undefined,
        membershipId: membershipFilter || undefined,
        completionState: completionState !== 'all' ? completionState : undefined,
        page,
        limit,
      });
      setRows(res.data?.data || []);
      if (res.data?.meta) setMeta(res.data.meta);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load program progress.');
    } finally {
      setLoading(false);
    }
  }, [search, membershipFilter, completionState, page, limit]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  return (
    <DashboardLayout title="Program Progress Tracking">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-marine">
              Individual Program Completion Tracking
            </h1>
            <p className="text-sm text-slate-500">
              Track and update individual program completion for each student&apos;s assigned membership.
            </p>
          </div>
          <Link to="/memberships/dashboard" className="btn-secondary text-xs">
            <TrendingUp className="h-4 w-4 text-tide" /> Membership Dashboard
          </Link>
        </div>

        {/* Filters */}
        <div className="card !p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search by student name, email, phone, or membership..."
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
                value={membershipFilter}
                onChange={(e) => {
                  setMembershipFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Memberships</option>
                {memberships.map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.membershipCode} · {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <select
                className="input-field"
                value={completionState}
                onChange={(e) => {
                  setCompletionState(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Progress States</option>
                <option value="completed">Fully Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="pending">All Pending</option>
              </select>
            </div>
          </div>
        </div>

        {/* Assigned Memberships Table */}
        <div className="card overflow-hidden !p-0">
          {loading ? (
            <Loader label="Loading assigned membership progress..." />
          ) : rows.length === 0 ? (
            <div className="py-16 px-4 text-center">
              <Award className="mx-auto h-12 w-12 text-slate-300" />
              <h3 className="mt-3 font-display text-base font-bold text-slate-700">
                No Assigned Memberships Found
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Assign students to a membership to track their individual program completions here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-marine/[0.06] bg-marine/[0.02] text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Assigned Membership</th>
                    <th className="px-5 py-3.5">Programs Breakdown</th>
                    <th className="px-5 py-3.5">Individual Progress</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row.assignmentId}
                      className="border-b border-marine/[0.04] last:border-0 hover:bg-marine/[0.015] transition"
                    >
                      <td className="px-5 py-4">
                        <p className="font-bold text-marine">{row.student?.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {row.student?.phone || '—'}
                          {row.student?.email ? ` · ${row.student.email}` : ''}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-marine mr-1.5">
                          {row.membership?.membershipCode}
                        </span>
                        <span className="font-semibold text-marine">{row.membership?.name}</span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> {row.completedCount} Completed
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 font-bold text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> {row.pendingCount} Pending
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 min-w-[180px]">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-bold">
                            <span className="text-slate-600">
                              {row.completedCount} / {row.totalPrograms}
                            </span>
                            <span className="text-tide-dark">{row.progressPercentage}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                              style={{ width: `${row.progressPercentage}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <Link
                          to={`/memberships/assignments/${row.assignmentId}/progress`}
                          className="btn-secondary !py-1.5 !px-3 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5 text-tide" /> Track Progress
                        </Link>
                      </td>
                    </tr>
                  ))}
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
              <span className="font-bold text-marine">{meta.totalPages || 1}</span> ({meta.total} assignment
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
    </DashboardLayout>
  );
}
