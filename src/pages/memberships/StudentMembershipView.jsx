import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  Mail,
  Phone,
  Search,
  User,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Loader from '../../components/common/Loader';
import membershipPackageService from '../../services/membershipPackageService';
import customerService from '../../services/customerService';

const STATUS_BADGE = {
  Active: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  Completed: 'bg-sky-50 text-sky-700 border border-sky-200',
  Expired: 'bg-amber-50 text-amber-800 border border-amber-200',
  Suspended: 'bg-rose-50 text-rose-700 border border-rose-200',
  Archived: 'bg-slate-100 text-slate-600 border border-slate-200',
};

function formatDate(val) {
  if (!val) return '—';
  const dt = new Date(val);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-AE', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function StudentMembershipView() {
  const { studentId: paramStudentId } = useParams();
  const navigate = useNavigate();

  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(paramStudentId || '');

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (paramStudentId) setSelectedStudentId(paramStudentId);
  }, [paramStudentId]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const res = await customerService.getCustomers({
          search: studentSearch.trim() || undefined,
          limit: 50,
        });
        setStudents(res.data?.data || []);
      } catch {
        // ignore
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [studentSearch]);

  const loadStudentMemberships = useCallback(async (targetId) => {
    if (!targetId) {
      setInfo(null);
      return;
    }
    setLoading(true);
    try {
      const res = await membershipPackageService.getStudentMembershipInfo(targetId);
      setInfo(res.data?.data || null);
    } catch (err) {
      setInfo(null);
      toast.error(err.response?.data?.message || 'Could not load student membership information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudentMemberships(selectedStudentId);
  }, [selectedStudentId, loadStudentMemberships]);

  const handleSelectChange = (val) => {
    setSelectedStudentId(val);
    if (val) navigate(`/memberships/student-view/${val}`);
    else navigate('/memberships/student-view');
  };

  return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              to="/memberships/assign"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-ocean-600 mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Assign Membership
            </Link>
            <div className="flex items-center gap-2">
              <Award className="w-6 h-6 text-ocean-600" />
              <h1 className="text-2xl font-bold text-slate-900">
                Student Membership Information
              </h1>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">
              Separate read-only membership view using existing student records without altering Student Profile or Enrollment.
            </p>
          </div>
          <Link to="/memberships/assign" className="btn-primary inline-flex items-center gap-2 self-start">
            <UserCheck className="w-4 h-4" />
            Assign Package
          </Link>
        </div>

        {/* Student Selector */}
        <div className="card p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder="Search student by name, email, phone..."
              className="input-field pl-9"
            />
          </div>
          <select
            value={selectedStudentId}
            onChange={(e) => handleSelectChange(e.target.value)}
            className="input-field"
          >
            <option value="">-- Select a student to inspect memberships --</option>
            {info?.student &&
              !students.some((s) => s._id === info.student.studentId) && (
                <option value={info.student.studentId}>{info.student.fullName}</option>
              )}
            {students.map((st) => (
              <option key={st._id} value={st._id}>
                {st.fullName} · {st.email || st.phone}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="card p-10">
            <Loader label="Loading student membership details..." />
          </div>
        ) : info ? (
          <div className="space-y-6">
            {/* Existing Student Info Card (Read-Only) */}
            <div className="card p-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2 flex items-start gap-3">
                <div className="w-11 h-11 rounded-full bg-ocean-50 text-ocean-700 flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{info.student.fullName}</h2>
                  <p className="text-xs font-mono text-slate-500">
                    Student ID: {info.student.studentCode || info.student.studentId}
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600 mt-1.5">
                    {info.student.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {info.student.email}
                      </span>
                    )}
                    {info.student.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {info.student.phone}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[11px] uppercase font-semibold text-slate-500">
                  Assigned Packages
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {info.summary?.totalPackageAssignments || 0}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] uppercase font-semibold text-emerald-700">
                  Active Packages
                </div>
                <div className="text-2xl font-bold text-emerald-800 mt-1">
                  {info.summary?.activePackageAssignments || 0}
                </div>
              </div>
            </div>

            {/* Assigned Packages List */}
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Assigned Membership Packages ({info.packageAssignments?.length || 0})
              </h3>
              {info.packageAssignments?.length === 0 ? (
                <div className="card p-8 text-center text-sm text-slate-500">
                  No membership packages assigned to this student yet.
                </div>
              ) : (
                info.packageAssignments.map((a) => (
                  <div key={a._id} className="card p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ocean-700">
                            {a.assignmentId}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-xs font-semibold text-slate-700">
                            {a.membershipId}
                          </span>
                          <h4 className="text-base font-bold text-slate-900">{a.packageName}</h4>
                          <span className={`badge ${STATUS_BADGE[a.status] || ''}`}>{a.status}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5" />
                          Assigned on {formatDate(a.assignmentDate)} by {a.assignedByName}
                        </p>
                      </div>
                      <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-slate-100 text-slate-700 self-start">
                        {a.totalPrograms} Included Program{a.totalPrograms === 1 ? '' : 's'}
                      </span>
                    </div>

                    {a.includedPrograms?.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-1">
                        {a.includedPrograms.map((p, idx) => (
                          <div
                            key={p.program?._id || idx}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center gap-2"
                          >
                            <BookOpen className="w-3.5 h-3.5 text-ocean-600 shrink-0" />
                            <div>
                              <div className="font-semibold text-slate-800">{p.title}</div>
                              <div className="text-[11px] text-slate-500">
                                {p.code || p.category || 'Program'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="card p-10 text-center text-sm text-slate-500">
            Select a student above to view their Membership Information.
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
