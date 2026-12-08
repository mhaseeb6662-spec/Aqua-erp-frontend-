import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  History,
  Loader2,
  ShieldCheck,
  TrendingUp,
  User,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import membershipService from '../../services/membershipService';
import { useAuth } from '../../context/AuthContext';

export default function AssignmentProgressDetail() {
  const { assignmentId } = useParams();
  const { hasPermission } = useAuth();

  const [data, setData] = useState(null);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'Completed' | 'Pending'

  // Update completion modal state
  const [modalTarget, setModalTarget] = useState(null); // { program, targetStatus }
  const [completionDate, setCompletionDate] = useState('');
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [progressRes, statsRes] = await Promise.all([
        membershipService.getAssignmentProgress(assignmentId),
        membershipService.getDashboardStats().catch(() => null),
      ]);
      setData(progressRes.data?.data || null);
      if (statsRes?.data?.data) setDashboardStats(statsRes.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load assignment progress.');
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openUpdateModal = (programItem, targetStatus) => {
    setModalTarget({ programItem, targetStatus });
    setCompletionDate(
      targetStatus === 'Completed' ? new Date().toISOString().split('T')[0] : ''
    );
    setNotes('');
  };

  const handleConfirmUpdate = async (e) => {
    e.preventDefault();
    if (!modalTarget) return;

    const { programItem, targetStatus } = modalTarget;
    setUpdating(true);
    try {
      const res = await membershipService.updateIndividualProgramProgress(
        assignmentId,
        programItem.program._id,
        {
          status: targetStatus,
          completedAt: targetStatus === 'Completed' && completionDate ? completionDate : undefined,
          notes: notes.trim(),
        }
      );

      if (res.data?.data?.progress) {
        setData(res.data.data.progress);
      }
      if (res.data?.data?.dashboardStats) {
        setDashboardStats(res.data.data.dashboardStats);
      }

      toast.success(
        `"${programItem.program.title}" marked as ${targetStatus}. Membership progress and dashboard metrics refreshed.`
      );
      setModalTarget(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update program completion status.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Individual Program Progress">
        <Loader label="Loading individual program progress..." />
      </DashboardLayout>
    );
  }

  if (!data) {
    return (
      <DashboardLayout title="Individual Program Progress">
        <div className="card py-12 text-center space-y-3">
          <p className="text-sm text-slate-500">Assigned membership record not found.</p>
          <Link to="/memberships/progress" className="btn-secondary inline-flex">
            <ArrowLeft className="h-4 w-4" /> Back to Progress Tracking
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const { assignment, membership, student, totalPrograms, completedCount, pendingCount, progressPercentage } = data;
  const visiblePrograms =
    activeTab === 'Completed'
      ? data.completedPrograms
      : activeTab === 'Pending'
      ? data.pendingPrograms
      : data.programs;

  return (
    <DashboardLayout title={`Progress · ${student.fullName}`}>
      <div className="space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/memberships/progress"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-tide transition"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Progress Tracking
            </Link>
            <span className="text-slate-300">|</span>
            <Link
              to={`/memberships/${membership._id}`}
              className="text-xs font-semibold text-tide hover:underline"
            >
              View Membership ({membership.membershipCode})
            </Link>
          </div>

          <Link to="/memberships/dashboard" className="btn-secondary !py-2 !px-3.5 text-xs">
            <TrendingUp className="h-4 w-4 text-tide" /> Open Membership Dashboard
          </Link>
        </div>

        {/* 1. Assigned Membership & Overall Progress Card */}
        <div className="card space-y-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine">
                  {membership.membershipCode}
                </span>
                <span className="badge bg-tide/10 text-tide-dark font-bold">
                  {membership.status}
                </span>
                <span className="badge bg-slate-100 text-slate-700">
                  Assignment: {assignment.status}
                </span>
              </div>
              <h1 className="font-display text-2xl font-bold text-marine">{membership.name}</h1>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-marine">
                  <User className="h-4 w-4 text-tide" /> {student.fullName}
                </span>
                {student.phone && <span>{student.phone}</span>}
                {student.email && <span>{student.email}</span>}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" /> Assigned:{' '}
                  {assignment.assignedDate
                    ? new Date(assignment.assignedDate).toLocaleDateString('en-AE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Total Programs
                </p>
                <p className="mt-1 font-display text-xl font-bold text-marine">{totalPrograms}</p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Completed
                </p>
                <p className="mt-1 font-display text-xl font-bold text-emerald-700">
                  {completedCount}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Pending
                </p>
                <p className="mt-1 font-display text-xl font-bold text-amber-800">{pendingCount}</p>
              </div>
            </div>
          </div>

          {/* Individual Program Progress Bar */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="text-marine">
                Individual Membership Progress ({completedCount} of {totalPrograms} programs completed)
              </span>
              <span className="text-tide-dark">{progressPercentage}%</span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>

            {dashboardStats && (
              <p className="text-[11px] text-slate-500 pt-1">
                Live Membership Dashboard Sync: {dashboardStats.completedPrograms} completed /{' '}
                {dashboardStats.remainingPrograms} remaining across{' '}
                {dashboardStats.totalProgramsIncluded} unique included programs (
                {dashboardStats.overallCompletionRate}% overall).
              </p>
            )}
          </div>
        </div>

        {/* 2. Individual Programs List (All / Completed / Pending) */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Programs Included in Membership
                </h2>
                <p className="text-xs text-slate-500">
                  Each program is tracked independently. Completing one program does not affect other programs.
                </p>
              </div>
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
              {[
                { key: 'all', label: `All (${totalPrograms})` },
                { key: 'Completed', label: `Completed (${completedCount})` },
                { key: 'Pending', label: `Pending (${pendingCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-lg px-3 py-1.5 transition ${
                    activeTab === tab.key
                      ? 'bg-white text-marine shadow-xs'
                      : 'text-slate-600 hover:text-marine'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {visiblePrograms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-sm text-slate-500">
              No {activeTab === 'all' ? '' : activeTab.toLowerCase()} programs found for this membership.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4">Program</th>
                    <th className="py-3 px-4">Category &amp; Level</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Completion Date</th>
                    <th className="py-3 px-4">Administrator Responsible</th>
                    <th className="py-3 px-4">Notes</th>
                    {hasPermission('memberships:update') && (
                      <th className="py-3 pl-4 text-right">Update Completion</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visiblePrograms.map((item) => {
                    const isCompleted = item.status === 'Completed';
                    return (
                      <tr key={item.program._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-marine">{item.program.title}</p>
                          {item.program.code && (
                            <span className="font-mono text-[11px] text-slate-500">
                              {item.program.code}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          {item.program.category || '—'} · {item.program.level || '—'}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {isCompleted ? (
                            <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                            </span>
                          ) : (
                            <span className="badge bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock className="h-3.5 w-3.5" /> Pending
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {item.completedAt
                            ? new Date(item.completedAt).toLocaleDateString('en-AE', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-700">
                          {item.completedBy ? (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-marine">
                              <ShieldCheck className="h-3.5 w-3.5 text-tide" />
                              {item.completedBy.fullName}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>

                        <td className="py-3.5 px-4 text-xs text-slate-500 max-w-[180px] truncate">
                          {item.notes || '—'}
                        </td>

                        {hasPermission('memberships:update') && (
                          <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                            {isCompleted ? (
                              <button
                                type="button"
                                onClick={() => openUpdateModal(item, 'Pending')}
                                className="btn-secondary !py-1.5 !px-3 text-xs text-amber-800 border-amber-200 hover:bg-amber-50"
                              >
                                Mark Pending
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openUpdateModal(item, 'Completed')}
                                className="btn-primary !py-1.5 !px-3 text-xs"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Mark Completed
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 3. Completion History Audit Log */}
        <div className="card space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-marine">
                Completion History ({data.completionHistory?.length || 0})
              </h2>
              <p className="text-xs text-slate-500">
                Immutable audit trail of program completion updates and responsible administrators.
              </p>
            </div>
          </div>

          {!data.completionHistory || data.completionHistory.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              No completion history recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.completionHistory.map((h, idx) => (
                <div
                  key={idx}
                  className="py-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-marine">{h.programTitle}</span>
                      <span
                        className={`badge text-[10px] ${
                          h.newStatus === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {h.previousStatus ? `${h.previousStatus} → ${h.newStatus}` : h.newStatus}
                      </span>
                    </div>
                    <p className="text-slate-500">
                      Updated by:{' '}
                      <span className="font-semibold text-slate-700">
                        {h.changedBy?.fullName || 'System'}
                      </span>
                      {h.notes ? ` · Note: ${h.notes}` : ''}
                    </p>
                  </div>
                  <div className="text-slate-400 whitespace-nowrap">
                    {h.changedAt ? new Date(h.changedAt).toLocaleString() : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Historical Remaining Balance Snapshots */}
        {data.balanceSnapshots && data.balanceSnapshots.length > 0 && (
          <div className="card space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
                <TrendingUp className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Remaining Balance History ({data.balanceSnapshots.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Recorded balance snapshots as programs are completed or reassigned.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-2.5 pr-4">Event</th>
                    <th className="py-2.5 px-4 text-center">Total</th>
                    <th className="py-2.5 px-4 text-center">Completed</th>
                    <th className="py-2.5 px-4 text-center">Remaining</th>
                    <th className="py-2.5 px-4 text-center">Completion %</th>
                    <th className="py-2.5 px-4">Calculated At</th>
                    <th className="py-2.5 pl-4">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.balanceSnapshots.map((snap) => (
                    <tr key={snap._id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-semibold text-marine">
                        {snap.triggerEvent}
                        {snap.triggeredByProgram?.title ? ` (${snap.triggeredByProgram.title})` : ''}
                      </td>
                      <td className="py-2.5 px-4 text-center font-bold">{snap.totalPrograms}</td>
                      <td className="py-2.5 px-4 text-center font-bold text-emerald-700">{snap.completedPrograms}</td>
                      <td className="py-2.5 px-4 text-center font-bold text-amber-700">{snap.remainingPrograms}</td>
                      <td className="py-2.5 px-4 text-center font-bold text-tide-dark">{snap.completionPercentage}%</td>
                      <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                        {snap.calculatedAt ? new Date(snap.calculatedAt).toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 pl-4 text-slate-600">{snap.performedBy?.fullName || 'System'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Update Completion Modal */}
      {modalTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marine-dark/50 backdrop-blur-sm p-4"
          onClick={() => !updating && setModalTarget(null)}
        >
          <form
            onSubmit={handleConfirmUpdate}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-tide" />
                <h3 className="font-display text-base font-bold text-marine">
                  Update Program Completion
                </h3>
              </div>
              <button
                type="button"
                disabled={updating}
                onClick={() => setModalTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
              <p className="font-bold text-marine">{modalTarget.programItem.program.title}</p>
              <p className="text-slate-600">
                Student: <span className="font-semibold">{student.fullName}</span>
              </p>
              <p className="text-slate-600">
                New Status:{' '}
                <span className="font-bold text-tide-dark">{modalTarget.targetStatus}</span>
              </p>
            </div>

            {modalTarget.targetStatus === 'Completed' && (
              <div>
                <label className="label-field">Completion Date</label>
                <input
                  type="date"
                  className="input-field"
                  value={completionDate}
                  onChange={(e) => setCompletionDate(e.target.value)}
                />
              </div>
            )}

            <div>
              <label className="label-field">Administrator Notes (Optional)</label>
              <textarea
                rows={3}
                className="input-field resize-none"
                placeholder="Record any remarks or assessment notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                disabled={updating}
                onClick={() => setModalTarget(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={updating} className="btn-primary">
                {updating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Updating...
                  </>
                ) : (
                  <>Confirm {modalTarget.targetStatus}</>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
