import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Check,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import ConfirmModal from '../../components/common/ConfirmModal';
import membershipService from '../../services/membershipService';
import customerService from '../../services/customerService';
import { useAuth } from '../../context/AuthContext';
import { formatAED } from '../../utils/currency';

const STATUS_BADGE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Draft: 'bg-amber-50 text-amber-800 border border-amber-200',
  Inactive: 'bg-slate-100 text-slate-700 border border-slate-200',
  Archived: 'bg-rose-50 text-rose-700 border border-rose-200',
};

export default function MembershipDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(true);

  // Assign student modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [studentQuery, setStudentQuery] = useState('');
  const [studentResults, setStudentResults] = useState([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [pickedStudentIds, setPickedStudentIds] = useState([]);
  const [assigning, setAssigning] = useState(false);

  // Confirm archive/delete or unassign
  const [deleteTarget, setDeleteTarget] = useState(null); // { permanent: boolean }
  const [unassignTarget, setUnassignTarget] = useState(null);

  const loadMembership = useCallback(async () => {
    setLoading(true);
    try {
      const res = await membershipService.getMembership(id);
      setMembership(res.data?.data || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load membership details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadMembership();
  }, [loadMembership]);

  // Search students for Assign modal
  useEffect(() => {
    if (!assignModalOpen) return;
    let active = true;
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const res = await customerService.getCustomers({
          search: studentQuery.trim() || undefined,
          limit: 25,
        });
        if (active) setStudentResults(res.data?.data || []);
      } catch (err) {
        // silent
      } finally {
        if (active) setSearchingStudents(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [studentQuery, assignModalOpen]);

  const handleAssignSubmit = async () => {
    if (pickedStudentIds.length === 0) {
      return toast.error('Select at least one student to assign.');
    }
    setAssigning(true);
    try {
      const res = await membershipService.assignStudents(id, pickedStudentIds);
      setMembership(res.data?.data);
      setAssignModalOpen(false);
      setPickedStudentIds([]);
      setStudentQuery('');
      toast.success('Students assigned successfully.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to assign students.');
    } finally {
      setAssigning(false);
    }
  };

  const handleConfirmUnassign = async () => {
    if (!unassignTarget) return;
    try {
      const res = await membershipService.unassignStudent(id, unassignTarget._id);
      setMembership(res.data?.data);
      setUnassignTarget(null);
      toast.success('Student removed from membership.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove student assignment.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await membershipService.deleteMembership(id, deleteTarget.permanent);
      toast.success(deleteTarget.permanent ? 'Membership permanently deleted.' : 'Membership archived.');
      setDeleteTarget(null);
      if (deleteTarget.permanent) {
        navigate('/memberships');
      } else {
        loadMembership();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    }
  };

  const handleToggleProgramCompletion = async (studentId, programId, currentlyCompleted) => {
    try {
      const res = await membershipService.updateStudentProgramProgress(id, studentId, programId, {
        completed: !currentlyCompleted,
      });
      setMembership(res.data?.data);
      toast.success(!currentlyCompleted ? 'Program marked completed.' : 'Program marked remaining.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update program progress.');
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Membership Details">
        <Loader label="Loading membership details..." />
      </DashboardLayout>
    );
  }

  if (!membership) {
    return (
      <DashboardLayout title="Membership Details">
        <div className="card py-12 text-center space-y-3">
          <p className="text-sm text-slate-500">Membership not found.</p>
          <Link to="/memberships" className="btn-secondary inline-flex">
            <ArrowLeft className="h-4 w-4" /> Back to Memberships
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const includedPrograms = (membership.includedPrograms || []).filter((ip) => ip.program);
  const assignedStudents = membership.assignedStudents || [];
  const alreadyAssignedSet = new Set(assignedStudents.map((a) => String(a.student?._id)));

  return (
    <DashboardLayout title={`Membership · ${membership.membershipCode}`}>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/memberships"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-tide transition"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Memberships
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            {hasPermission('memberships:update') && (
              <Link to={`/memberships/${membership._id}/edit`} className="btn-secondary">
                <Pencil className="h-4 w-4 text-tide" /> Edit Membership
              </Link>
            )}
            {hasPermission('memberships:delete') && membership.status !== 'Archived' && (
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

        {/* Summary Header Card */}
        <div className="card">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-marine">
                  {membership.membershipCode}
                </span>
                <span className={`badge ${STATUS_BADGE_MAP[membership.status] || STATUS_BADGE_MAP.Active}`}>
                  {membership.status}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Calendar className="h-3.5 w-3.5" /> Created{' '}
                  {membership.createdAt
                    ? new Date(membership.createdAt).toLocaleDateString('en-AE', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </span>
              </div>

              <h1 className="font-display text-2xl font-bold text-marine">{membership.name}</h1>
              <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                {membership.description || 'No description provided for this membership.'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 shrink-0">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Programs</p>
                <p className="mt-1 font-display text-xl font-bold text-marine">
                  {membership.totalPrograms ?? includedPrograms.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Students</p>
                <p className="mt-1 font-display text-xl font-bold text-tide-dark">
                  {membership.assignedStudentsCount ?? assignedStudents.length}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Fee</p>
                <p className="mt-1 font-display text-xl font-bold text-marine">
                  {Number(membership.price) > 0 ? formatAED(membership.price) : 'Free'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-4">
            <div>
              <span className="block font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Membership ID</span>
              <span className="font-mono font-bold text-marine">{membership.membershipCode}</span>
            </div>
            <div>
              <span className="block font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Validity</span>
              <span className="font-semibold text-marine">{membership.durationDays || 365} Days</span>
            </div>
            <div>
              <span className="block font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Created By</span>
              <span className="font-semibold text-marine">{membership.createdBy?.fullName || 'System Admin'}</span>
            </div>
            <div>
              <span className="block font-semibold text-slate-400 uppercase tracking-wider text-[10px]">Last Updated</span>
              <span className="font-semibold text-marine">
                {membership.updatedAt
                  ? new Date(membership.updatedAt).toLocaleDateString('en-AE', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* Included Programs Section */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Included Programs ({includedPrograms.length})
                </h2>
                <p className="text-xs text-slate-500">Academy programs linked to this membership package.</p>
              </div>
            </div>
          </div>

          {includedPrograms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
              No programs are currently included in this membership.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4">Program</th>
                    <th className="py-3 px-4">Code</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Level</th>
                    <th className="py-3 px-4 text-center">Included Sessions</th>
                    <th className="py-3 px-4">Standard Price</th>
                    <th className="py-3 pl-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {includedPrograms.map((ip, idx) => {
                    const p = ip.program;
                    return (
                      <tr key={p._id || idx} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4 font-semibold text-marine">{p.title}</td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600">{p.code || '—'}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{p.category || '—'}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{p.level || '—'}</td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="badge bg-tide/10 text-tide-dark font-bold">
                            {ip.sessionsIncluded || 1}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-slate-700">
                          {formatAED(p.price || 0)}
                        </td>
                        <td className="py-3.5 pl-4">
                          <span className="badge bg-slate-100 text-slate-700 capitalize">{p.status || 'active'}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Assigned Students Section */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sandbar/20 text-sandbar-dark">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Assigned Students ({assignedStudents.length})
                </h2>
                <p className="text-xs text-slate-500">Students currently enrolled under this membership.</p>
              </div>
            </div>

            {hasPermission('memberships:update') && (
              <button
                type="button"
                onClick={() => setAssignModalOpen(true)}
                className="btn-primary !py-2 !px-3.5 text-xs"
              >
                <Plus className="h-4 w-4" /> Assign Students
              </button>
            )}
          </div>

          {assignedStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-sm text-slate-500">
              No students assigned yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-bold uppercase tracking-wide text-slate-500">
                    <th className="py-3 pr-4">Student Name</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Assigned Date</th>
                    <th className="py-3 px-4">Expiry Date</th>
                    <th className="py-3 px-4">Remaining Balance</th>
                    <th className="py-3 px-4">Program Progress</th>
                    <th className="py-3 px-4">Status</th>
                    {hasPermission('memberships:update') && <th className="py-3 pl-4 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {assignedStudents.map((assignment) => {
                    const st = assignment.student;
                    return (
                      <tr key={assignment._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 pr-4">
                          <Link
                            to={`/customers/${st._id}`}
                            className="font-semibold text-marine hover:text-tide transition"
                          >
                            {st.fullName}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{st.phone || '—'}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">{st.email || '—'}</td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          {assignment.assignedDate
                            ? new Date(assignment.assignedDate).toLocaleDateString('en-AE', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          {assignment.expiryDate
                            ? new Date(assignment.expiryDate).toLocaleDateString('en-AE', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </td>
                        <td className="py-3.5 px-4 min-w-[175px]">
                          {(() => {
                            const bal = assignment.balance || {
                              totalPrograms: includedPrograms.length,
                              completedPrograms: 0,
                              remainingPrograms: includedPrograms.length,
                              completionPercentage: 0,
                            };
                            return (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-bold">
                                  <span className="text-emerald-700">{bal.completedPrograms} Done</span>
                                  <span className="text-amber-700">{bal.remainingPrograms} Remaining</span>
                                  <span className="text-marine">{bal.completionPercentage}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                                    style={{ width: `${bal.completionPercentage}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-3.5 px-4">
                          {includedPrograms.length === 0 ? (
                            <span className="text-xs text-slate-400">No programs</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {includedPrograms.map((ip) => {
                                const pId = String(ip.program._id);
                                const progEntry = (assignment.programProgress || []).find(
                                  (pp) => String(pp.program) === pId
                                );
                                const isDone = Boolean(progEntry?.completed);
                                return (
                                  <button
                                    key={pId}
                                    type="button"
                                    disabled={!hasPermission('memberships:update')}
                                    onClick={() => handleToggleProgramCompletion(st._id, pId, isDone)}
                                    title={
                                      hasPermission('memberships:update')
                                        ? 'Click to toggle program completion'
                                        : undefined
                                    }
                                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                                      isDone
                                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                        : 'bg-slate-100 text-slate-600 border border-slate-200 hover:border-tide/50'
                                    }`}
                                  >
                                    {isDone && <Check className="h-3 w-3" />}
                                    <span className="max-w-[110px] truncate">{ip.program.title}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`badge ${STATUS_BADGE_MAP[assignment.status] || STATUS_BADGE_MAP.Active}`}>
                            {assignment.status}
                          </span>
                        </td>
                        {hasPermission('memberships:update') && (
                          <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                to={`/memberships/assignments/${assignment._id}/progress`}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-tide hover:bg-tide/10 transition"
                              >
                                Track Progress
                              </Link>
                              <button
                                type="button"
                                onClick={() => setUnassignTarget(st)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-coral/10 hover:text-coral transition"
                                title="Unassign student"
                              >
                                <UserMinus className="h-3.5 w-3.5" /> Remove
                              </button>
                            </div>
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
      </div>

      {/* Assign Students Modal */}
      {assignModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-marine-dark/50 backdrop-blur-sm p-4"
          onClick={() => setAssignModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-tide" />
                <h3 className="font-display text-base font-bold text-marine">
                  Assign Students to {membership.membershipCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                autoFocus
                className="input-field pl-9 pr-9"
                placeholder="Search students by name, email, or phone..."
                value={studentQuery}
                onChange={(e) => setStudentQuery(e.target.value)}
              />
              {searchingStudents && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-tide" />
              )}
            </div>

            <div className="mt-3 flex-1 overflow-y-auto divide-y divide-slate-100 max-h-72 border border-slate-200 rounded-xl">
              {studentResults.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {searchingStudents ? 'Searching students...' : 'No students found.'}
                </div>
              ) : (
                studentResults.map((st) => {
                  const idStr = String(st._id);
                  const alreadyIn = alreadyAssignedSet.has(idStr);
                  const isPicked = pickedStudentIds.includes(idStr);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      disabled={alreadyIn}
                      onClick={() => {
                        setPickedStudentIds((prev) =>
                          prev.includes(idStr) ? prev.filter((x) => x !== idStr) : [...prev, idStr]
                        );
                      }}
                      className={`flex w-full items-center justify-between px-4 py-3 text-left transition ${
                        alreadyIn
                          ? 'bg-slate-50 opacity-60 cursor-not-allowed'
                          : isPicked
                          ? 'bg-tide/5'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-marine truncate">{st.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {st.phone || '—'}{st.email ? ` · ${st.email}` : ''}
                        </p>
                      </div>
                      {alreadyIn ? (
                        <span className="badge bg-slate-200 text-slate-600 text-[10px]">Already Assigned</span>
                      ) : isPicked ? (
                        <span className="badge bg-tide text-white">
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-tide">Select</span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="btn-secondary"
                disabled={assigning}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAssignSubmit}
                disabled={assigning || pickedStudentIds.length === 0}
                className="btn-primary"
              >
                {assigning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Assigning...
                  </>
                ) : (
                  <>Assign ({pickedStudentIds.length})</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive / Delete Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        danger={Boolean(deleteTarget?.permanent)}
        title={deleteTarget?.permanent ? 'Permanently delete membership?' : 'Archive membership?'}
        message={
          deleteTarget?.permanent
            ? `This will permanently delete "${membership.name}" (${membership.membershipCode}) and its student assignments.`
            : `Archiving "${membership.name}" sets its status to Archived while keeping existing history.`
        }
        confirmLabel={deleteTarget?.permanent ? 'Delete Permanently' : 'Archive Membership'}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Unassign Student Confirm Modal */}
      <ConfirmModal
        open={Boolean(unassignTarget)}
        danger
        title="Remove student from membership?"
        message={`This will remove "${unassignTarget?.fullName}" from "${membership.name}". The student profile itself will not be deleted.`}
        confirmLabel="Remove Student"
        onConfirm={handleConfirmUnassign}
        onCancel={() => setUnassignTarget(null)}
      />
    </DashboardLayout>
  );
}
