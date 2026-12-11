import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Mail, Phone, Plus, MessageSquarePlus, Link2, Pencil,
  Award, CheckCircle2, Clock, Wallet, Layers, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import SourceBadge from '../../components/crm/SourceBadge';
import FollowUpFormModal from '../../components/crm/FollowUpFormModal';
import FollowUpList from '../../components/crm/FollowUpList';
import ActivityTimeline from '../../components/crm/ActivityTimeline';
import LogInteractionModal from '../../components/crm/LogInteractionModal';
import PaymentLinkModal from '../../components/crm/PaymentLinkModal';
import PaymentLinksList from '../../components/crm/PaymentLinksList';
import StudentFormModal from '../../components/crm/StudentFormModal';
import customerService from '../../services/customerService';
import followUpService from '../../services/followUpService';
import activityService from '../../services/activityService';
import paymentService from '../../services/paymentService';
import membershipService from '../../services/membershipService';
import membershipPackageService from '../../services/membershipPackageService';
import creditWalletService from '../../services/creditWalletService';
import { formatAED } from '../../utils/currency';
import { useAuth } from '../../context/AuthContext';
import SecureImageThumbnail from '../../components/common/SecureImageThumbnail';

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();

  const [customer, setCustomer] = useState(null);
  const [followUps, setFollowUps] = useState([]);
  const [activities, setActivities] = useState([]);
  const [paymentLinks, setPaymentLinks] = useState([]);
  const [loading, setLoading] = useState(true);

  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState(null);
  const [logOpen, setLogOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // Membership Program Tracking & Balance State (Section 3)
  const [membershipProgressList, setMembershipProgressList] = useState([]);
  const [packageAssignments, setPackageAssignments] = useState([]);
  const [markingProgKey, setMarkingProgKey] = useState('');

  // Credit Note & Wallet State (Section 4)
  const [wallet, setWallet] = useState(null);
  const [walletTxns, setWalletTxns] = useState([]);
  const [creditApplications, setCreditApplications] = useState([]);
  const [showAddCreditForm, setShowAddCreditForm] = useState(false);
  const [creditAmount, setCreditAmount] = useState('');
  const [creditRef, setCreditRef] = useState(() => `CN-${Date.now().toString().slice(-6)}`);
  const [creditNotes, setCreditNotes] = useState('Retained account credit instead of refund');
  const [savingCredit, setSavingCredit] = useState(false);

  const loadFinancialAndMembership = useCallback(async () => {
    try {
      const [memRes, walletCtxRes, appsRes] = await Promise.all([
        membershipPackageService.getStudentMembershipInfo(id).catch(() => ({ data: { data: {} } })),
        creditWalletService.getStudentCreditContext(id).catch(() => ({ data: { data: {} } })),
        creditWalletService.listCreditApplications({ studentId: id, limit: 10 }).catch(() => ({ data: { data: {} } })),
      ]);

      const memData = memRes.data?.data || {};
      setPackageAssignments(memData.packageAssignments || []);

      const directMems = memData.directMemberships || [];
      if (directMems.length > 0) {
        const details = await Promise.all(
          directMems.map((dm) =>
            membershipService
              .getAssignmentProgress(dm._id)
              .then((r) => r.data?.data || null)
              .catch(() => null)
          )
        );
        setMembershipProgressList(details.filter(Boolean));
      } else {
        setMembershipProgressList([]);
      }

      const ctxData = walletCtxRes.data?.data || {};
      setWallet(ctxData.wallet || null);
      setWalletTxns(ctxData.recentTransactions || []);
      setCreditApplications(appsRes.data?.data?.applications || []);
    } catch {
      // ignore if user lacks membership/credit view permission
    }
  }, [id]);

  const handleMarkProgramStatus = async (assignmentId, programId, nextStatus = 'Completed') => {
    const key = `${assignmentId}:${programId}`;
    setMarkingProgKey(key);
    try {
      await membershipService.updateIndividualProgramProgress(assignmentId, programId, {
        status: nextStatus,
        notes: `Marked ${nextStatus} from Student Profile`,
      });
      toast.success(`Program marked as ${nextStatus}! Membership balance updated.`);
      await loadFinancialAndMembership();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update program progress');
    } finally {
      setMarkingProgKey('');
    }
  };

  const handleAddCreditSubmit = async (e) => {
    e.preventDefault();
    const num = Number(creditAmount);
    if (!Number.isFinite(num) || num <= 0) {
      return toast.error('Credit amount must be greater than zero.');
    }
    const refVal = (creditRef || `CN-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
    setSavingCredit(true);
    try {
      if (!wallet) {
        await creditWalletService.createWallet({
          studentId: id,
          initialCredit: num,
          reference: refVal,
          notes: creditNotes.trim() || 'Account credit retained instead of refund',
        });
      } else {
        await creditWalletService.addCredit({
          studentId: id,
          creditAmount: num,
          referenceNumber: refVal,
          reason: 'Credit Retained Instead of Refund',
          description: creditNotes.trim() || 'Credit note added directly on student profile',
        });
      }
      toast.success(`AED ${num.toFixed(2)} added to student's Credit Balance!`);
      setCreditAmount('');
      setCreditRef(`CN-${Date.now().toString().slice(-6)}`);
      setShowAddCreditForm(false);
      await loadFinancialAndMembership();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add account credit');
    } finally {
      setSavingCredit(false);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [custRes, followUpsRes, activitiesRes, paymentsRes] = await Promise.all([
        customerService.getCustomer(id),
        followUpService.getFollowUps('customer', id),
        activityService.getActivities('customer', id),
        paymentService.getPaymentLinks(id),
      ]);
      setCustomer(custRes.data.data);
      setFollowUps(followUpsRes.data.data);
      setActivities(activitiesRes.data.data);
      setPaymentLinks(paymentsRes.data.data);
      await loadFinancialAndMembership();
    } catch (err) {
      toast.error('Failed to load customer.');
    } finally {
      setLoading(false);
    }
  }, [id, loadFinancialAndMembership]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <DashboardLayout title="Customer"><Loader label="Loading customer..." /></DashboardLayout>;
  if (!customer) return <DashboardLayout title="Customer"><p className="text-sm text-ink/50">Customer not found.</p></DashboardLayout>;

  return (
    <DashboardLayout title="Student profile">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button onClick={() => navigate('/customers')} className="flex items-center gap-1.5 text-sm font-medium text-ink/50 hover:text-tide">
          <ArrowLeft className="h-4 w-4" /> Back to students
        </button>
        <button
          onClick={() => setEditOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 transition"
        >
          <Pencil className="h-3.5 w-3.5 text-tide" /> Edit Student Details
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <div className="card">
            <h2 className="font-display text-xl font-bold text-marine">{customer.fullName}</h2>
            <div className="mt-3 space-y-2.5 text-sm">
              <p className="flex items-center gap-2 text-ink/70"><Phone className="h-4 w-4 text-ink/40" /> {customer.phone || '—'}</p>
              <p className="flex items-center gap-2 text-ink/70"><Mail className="h-4 w-4 text-ink/40" /> {customer.email || '—'}</p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink/40">Original source</span>
                <SourceBadge source={customer.source} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink/40">Sales rep</span>
                <span className="font-medium text-marine">{customer.assignedTo?.fullName || '—'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink/40">Student since</span>
                <span className="font-medium text-marine">
                  {customer.convertedAt ? new Date(customer.convertedAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Student Profile & Registration Card */}
          <div className="card space-y-3">
            <h3 className="text-sm font-semibold text-marine border-b border-slate-100 pb-2">Student &amp; Parent Details</h3>
            
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Date of Birth:</span>
                <span className="font-semibold text-slate-800">
                  {customer.dateOfBirth ? new Date(customer.dateOfBirth).toLocaleDateString() : '—'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Gender:</span>
                <span className="font-semibold text-slate-800">{customer.gender || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-medium">Nationality:</span>
                <span className="font-semibold text-slate-800">{customer.nationality || '—'}</span>
              </div>
              {customer.streetAddress && (
                <div className="flex justify-between">
                  <span className="text-slate-400 font-medium">Address:</span>
                  <span className="font-semibold text-slate-800 text-right">{customer.streetAddress}, {customer.city}</span>
                </div>
              )}
              
              <div className="pt-2 border-t border-slate-100">
                <p className="text-[10px] uppercase font-bold text-slate-400 mb-1">Parent / Guardian</p>
                <p className="font-bold text-slate-800">{customer.parentFullName || '—'}</p>
                {customer.parentRelationship && (
                  <span className="inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 mt-0.5">
                    {customer.parentRelationship}
                  </span>
                )}
                {customer.parentPhone && <p className="text-slate-600 mt-1">{customer.parentPhone}</p>}
                {customer.parentEmail && <p className="text-slate-500">{customer.parentEmail}</p>}
              </div>

              {customer.hasBehaviouralNeeds && (
                <div className="rounded-lg bg-amber-50 p-2.5 border border-amber-200 text-amber-900 mt-2">
                  <p className="font-bold text-[11px]">Behavioural / Attention Needs</p>
                  <p className="text-[10px] mt-0.5">{customer.behaviouralNeedsDetails}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <span className="text-slate-400">Media Consent:</span>
                <span className={`font-bold ${customer.socialMediaConsent !== false ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {customer.socialMediaConsent !== false ? 'Granted (Yes)' : 'Withheld (No)'}
                </span>
              </div>

              {customer.emiratesIdUrl && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-[10px] uppercase font-bold text-slate-400 mb-1.5">Emirates ID Attachment</p>
                  <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                    <SecureImageThumbnail
                      src={customer.emiratesIdUrl}
                      alt="Emirates ID Document"
                      title={`${customer.fullName} - Emirates ID`}
                      fileName={customer.emiratesIdMetadata?.fileName || 'Emirates ID'}
                      metadata={customer.emiratesIdMetadata}
                      className="h-12 w-16 flex-shrink-0"
                      allowDownload={true}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-slate-800 truncate">
                        {customer.emiratesIdMetadata?.fileName || 'Emirates ID'}
                      </p>
                      <p className="text-[10px] text-slate-400">Click to preview image</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-marine">
                <Link2 className="h-4 w-4 text-tide" /> Payment links
              </h3>
              {hasPermission('crm:payments:create') && (
                <button className="btn-secondary !py-2 !px-3 text-xs" onClick={() => setPaymentOpen(true)}>
                  <Plus className="h-3.5 w-3.5" /> Generate
                </button>
              )}
            </div>
            <PaymentLinksList links={paymentLinks} onChange={load} canManage={hasPermission('crm:payments:create')} />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          {/* SECTION 3: Membership Program Tracking & Balance */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-marine">
                  <Award className="h-4 w-4 text-tide" />
                  Membership Programs &amp; Progress Tracking
                </h3>
                <p className="text-xs text-ink/50">
                  Track each included program separately, mark completions, and monitor remaining balance.
                </p>
              </div>
              <button
                type="button"
                onClick={loadFinancialAndMembership}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw className="h-3 w-3" /> Refresh
              </button>
            </div>

            {membershipProgressList.length === 0 && packageAssignments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                No membership plans or packages associated with this student yet.
              </div>
            ) : (
              <div className="space-y-4">
                {membershipProgressList.map((mp) => {
                  const asg = mp.assignment || {};
                  const mem = mp.membership || {};
                  const total = mp.totalPrograms ?? (mp.programs?.length || 0);
                  const completedCount = mp.completedCount ?? (mp.completedPrograms?.length || 0);
                  const remainingCount = mp.remainingPrograms ?? Math.max(0, total - completedCount);
                  const pct = mp.progressPercentage ?? (total > 0 ? Math.round((completedCount / total) * 100) : 0);

                  return (
                    <div key={asg._id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                              {mem.membershipCode}
                            </span>
                            <h4 className="font-bold text-sm text-marine">{mem.name}</h4>
                          </div>
                          {mem.description && (
                            <p className="text-xs text-slate-500 mt-0.5">{mem.description}</p>
                          )}
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            remainingCount === 0 && total > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {remainingCount === 0 && total > 0 ? 'Completed' : asg.status || 'Active'}
                        </span>
                      </div>

                      {/* Counts & Remaining Balance Bar */}
                      <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center text-xs border border-slate-100">
                        <div>
                          <p className="text-[10px] uppercase font-semibold text-slate-500">Total Programs</p>
                          <p className="font-bold text-slate-900">{total}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-semibold text-emerald-600">Completed</p>
                          <p className="font-bold text-emerald-700">{completedCount}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-semibold text-amber-600">Remaining Balance</p>
                          <p className="font-bold text-amber-700">{remainingCount}</p>
                        </div>
                      </div>

                      <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                      </div>

                      {/* Pending / In Progress Programs */}
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Pending / In Progress ({(mp.pendingPrograms || []).length})
                        </p>
                        {(mp.pendingPrograms || []).length === 0 ? (
                          <p className="text-xs text-slate-400 italic">All programs completed.</p>
                        ) : (
                          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                            {(mp.pendingPrograms || []).map((item) => {
                              const pId = item.program?._id || item.program;
                              const busy = markingProgKey === `${asg._id}:${pId}`;
                              return (
                                <div
                                  key={String(pId)}
                                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-slate-800">{item.program?.title || 'Program'}</p>
                                    {item.program?.code && (
                                      <p className="text-[10px] font-mono text-slate-400">{item.program.code}</p>
                                    )}
                                  </div>
                                  {hasPermission('crm:memberships:update') || hasPermission('memberships:update') ? (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleMarkProgramStatus(asg._id, pId, 'Completed')}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                      <CheckCircle2 className="h-3 w-3" />
                                      {busy ? 'Updating...' : 'Mark Completed'}
                                    </button>
                                  ) : (
                                    <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                      Pending
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Completed Programs Section */}
                      {(mp.completedPrograms || []).length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Completed Section ({mp.completedPrograms.length})
                          </p>
                          <div className="divide-y divide-emerald-100 rounded-lg border border-emerald-200 bg-emerald-50/40">
                            {mp.completedPrograms.map((item) => {
                              const pId = item.program?._id || item.program;
                              return (
                                <div
                                  key={String(pId)}
                                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                                >
                                  <div>
                                    <p className="font-semibold text-emerald-950">{item.program?.title || 'Program'}</p>
                                    {item.completedAt && (
                                      <p className="text-[10px] text-emerald-700">
                                        Completed on {new Date(item.completedAt).toLocaleDateString()}
                                      </p>
                                    )}
                                  </div>
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                    <CheckCircle2 className="h-3 w-3" /> Completed
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Also list Multi-Program Package Assignments when not duplicated */}
                {packageAssignments
                  .filter((pa) => !membershipProgressList.some((m) => String(m.membership?.package) === String(pa.package?._id || pa.package)))
                  .map((pa) => (
                    <div key={pa._id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Layers className="h-4 w-4 text-tide" />
                          <span className="font-bold text-marine">{pa.packageName}</span>
                          <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border border-slate-200">
                            {pa.packageCode}
                          </span>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          {pa.status} ({pa.totalPrograms || pa.includedPrograms?.length || 0} Programs)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(pa.includedPrograms || []).map((ip, i) => (
                          <span key={i} className="rounded-md bg-white border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700">
                            {ip.title || ip.program?.title || 'Program'}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* SECTION 4: Credit Note Management & Available Wallet Balance */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-marine">
                  <Wallet className="h-4 w-4 text-emerald-600" />
                  Credit Note &amp; Account Credit Balance
                </h3>
                <p className="text-xs text-ink/50">
                  Retain customer value as store/account credit instead of refund and track applied invoice credits.
                </p>
              </div>
              {hasPermission('finance:payments:process') || hasPermission('finance:invoices:update') ? (
                <button
                  type="button"
                  onClick={() => setShowAddCreditForm((s) => !s)}
                  className="btn-secondary !py-2 !px-3 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Credit Note
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Available Credit Balance</p>
                <p className="text-lg font-extrabold text-emerald-900 mt-0.5">
                  {formatAED(wallet?.availableCredit || 0)}
                </p>
                {wallet?.walletCode && (
                  <p className="text-[10px] font-mono text-emerald-700 mt-0.5">Wallet: {wallet.walletCode}</p>
                )}
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-500">Total Credit Added</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">
                  {formatAED(wallet?.totalCreditAdded || 0)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[10px] font-bold uppercase text-slate-500">Total Credit Used</p>
                <p className="text-base font-bold text-slate-900 mt-0.5">
                  {formatAED(wallet?.totalCreditUsed || 0)}
                </p>
              </div>
            </div>

            {showAddCreditForm && (
              <form
                onSubmit={handleAddCreditSubmit}
                className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3 text-xs"
              >
                <p className="font-bold text-emerald-900">Issue Credit Note (Retain Value Instead of Refund)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Credit Amount (AED) *</label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={creditAmount}
                      onChange={(e) => setCreditAmount(e.target.value)}
                      placeholder="e.g. 500.00"
                      className="input-field text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Credit Note Reference *</label>
                    <input
                      type="text"
                      required
                      value={creditRef}
                      onChange={(e) => setCreditRef(e.target.value)}
                      className="input-field text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reason / Notes</label>
                  <input
                    type="text"
                    value={creditNotes}
                    onChange={(e) => setCreditNotes(e.target.value)}
                    placeholder="Reason for retaining credit..."
                    className="input-field text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCreditForm(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingCredit}
                    className="rounded-lg bg-emerald-600 px-4 py-1.5 font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {savingCredit ? 'Saving Credit...' : 'Save Credit Note'}
                  </button>
                </div>
              </form>
            )}

            {(walletTxns.length > 0 || creditApplications.length > 0) && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Recent Credit Activity
                </p>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 text-xs">
                  {walletTxns.map((t) => {
                    const isUsed = t.transactionType === 'CREDIT_USED' || t.creditUsed > 0;
                    return (
                      <div key={t._id || t.transactionId} className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="font-semibold text-slate-800">{t.reason || t.transactionType}</p>
                          <p className="text-[10px] text-slate-500">
                            {t.transactionId} &bull; {new Date(t.transactionDate || t.createdAt).toLocaleDateString()}
                            {t.description ? ` — ${t.description}` : ''}
                          </p>
                        </div>
                        <span className={`font-mono font-bold ${isUsed ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {isUsed ? '-' : '+'}{formatAED(t.creditAmount || t.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-marine">Follow-ups</h3>
              {hasPermission('crm:followups:create') && (
                <button className="btn-secondary !py-2 !px-3 text-xs" onClick={() => { setEditingFollowUp(null); setFollowUpOpen(true); }}>
                  <Plus className="h-3.5 w-3.5" /> Schedule
                </button>
              )}
            </div>
            <FollowUpList
              followUps={followUps}
              onChange={load}
              onEdit={(f) => { setEditingFollowUp(f); setFollowUpOpen(true); }}
              canManage={hasPermission('crm:followups:update')}
            />
          </div>

          <div className="card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-marine">Activity timeline</h3>
                <p className="text-xs text-ink/50">Complete interaction history for this student.</p>
              </div>
              {hasPermission('crm:activities:create') && (
                <button className="btn-secondary !py-2 !px-3 text-xs" onClick={() => setLogOpen(true)}>
                  <MessageSquarePlus className="h-3.5 w-3.5" /> Log interaction
                </button>
              )}
            </div>
            <ActivityTimeline activities={activities} />
          </div>
        </div>
      </div>

      <FollowUpFormModal
        open={followUpOpen}
        onClose={() => setFollowUpOpen(false)}
        onSaved={() => { setFollowUpOpen(false); load(); }}
        entityType="customer"
        entityId={id}
        editingFollowUp={editingFollowUp}
      />
      <LogInteractionModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        onSaved={() => { setLogOpen(false); load(); }}
        entityType="customer"
        entityId={id}
      />
      <PaymentLinkModal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        onSaved={() => { setPaymentOpen(false); load(); }}
        customerId={id}
      />
      <StudentFormModal
        open={editOpen}
        student={customer}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setEditOpen(false);
          setCustomer(updated);
          load();
        }}
      />
    </DashboardLayout>
  );
}
