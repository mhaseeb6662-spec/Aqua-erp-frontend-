import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Loader2,
  Plus,
  Search,
  Save,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import portalService from '../../services/portalService';
import customerService from '../../services/customerService';
import membershipService from '../../services/membershipService';
import { formatAED } from '../../utils/currency';

const STATUS_OPTIONS = ['Active', 'Draft', 'Inactive', 'Archived'];

export default function MembershipForm({ mode = 'create', initialData = null }) {
  const navigate = useNavigate();
  const isEdit = mode === 'edit';

  const [membershipCode, setMembershipCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Active');
  const [price, setPrice] = useState('0');
  const [durationDays, setDurationDays] = useState('365');

  // Programs catalog (read-only from existing API)
  const [allPrograms, setAllPrograms] = useState([]);
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [programSearch, setProgramSearch] = useState('');
  const [selectedPrograms, setSelectedPrograms] = useState([]); // [{ programId, title, code, category, price, sessionsIncluded }]

  // Students picker (read-only from existing Customers API)
  const [studentSearch, setStudentSearch] = useState('');
  const [studentResults, setStudentResults] = useState([]);
  const [searchingStudents, setSearchingStudents] = useState(false);
  const [selectedStudents, setSelectedStudents] = useState([]); // [{ _id, fullName, email, phone }]

  const [submitting, setSubmitting] = useState(false);

  // Hydrate initial values in edit mode
  useEffect(() => {
    if (!initialData) return;
    setMembershipCode(initialData.membershipCode || '');
    setName(initialData.name || '');
    setDescription(initialData.description || '');
    setStatus(initialData.status || 'Active');
    setPrice(String(initialData.price ?? 0));
    setDurationDays(String(initialData.durationDays ?? 365));

    const mappedPrograms = (initialData.includedPrograms || [])
      .filter((item) => item.program)
      .map((item) => {
        const prog = item.program;
        return {
          programId: String(prog._id || prog),
          title: prog.title || 'Program',
          code: prog.code || '',
          category: prog.category || '',
          price: prog.price || 0,
          sessionsIncluded: item.sessionsIncluded || 1,
        };
      });
    setSelectedPrograms(mappedPrograms);

    const mappedStudents = (initialData.assignedStudents || [])
      .filter((a) => a.student)
      .map((a) => ({
        _id: String(a.student._id),
        fullName: a.student.fullName,
        email: a.student.email || '',
        phone: a.student.phone || '',
      }));
    setSelectedStudents(mappedStudents);
  }, [initialData]);

  // Load existing programs
  useEffect(() => {
    let mounted = true;
    const loadPrograms = async () => {
      setLoadingPrograms(true);
      try {
        const res = await portalService.getPrograms({ summary: 'true' });
        if (mounted) {
          setAllPrograms(res.data?.data || []);
        }
      } catch (err) {
        toast.error('Failed to load academy programs.');
      } finally {
        if (mounted) setLoadingPrograms(false);
      }
    };
    loadPrograms();
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced student search
  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setSearchingStudents(true);
      try {
        const res = await customerService.getCustomers({
          search: studentSearch.trim() || undefined,
          limit: 20,
        });
        if (active) {
          setStudentResults(res.data?.data || []);
        }
      } catch (err) {
        // silent fallback
      } finally {
        if (active) setSearchingStudents(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [studentSearch]);

  const toggleProgram = (prog) => {
    const progId = String(prog._id);
    const exists = selectedPrograms.some((p) => p.programId === progId);
    if (exists) {
      setSelectedPrograms((prev) => prev.filter((p) => p.programId !== progId));
    } else {
      setSelectedPrograms((prev) => [
        ...prev,
        {
          programId: progId,
          title: prog.title,
          code: prog.code || '',
          category: prog.category || '',
          price: prog.price || 0,
          sessionsIncluded: prog.sessionsCount || 1,
        },
      ]);
    }
  };

  const updateProgramSessions = (programId, value) => {
    const num = Math.max(1, Number(value) || 1);
    setSelectedPrograms((prev) =>
      prev.map((p) => (p.programId === programId ? { ...p, sessionsIncluded: num } : p))
    );
  };

  const toggleStudent = (student) => {
    const id = String(student._id);
    const exists = selectedStudents.some((s) => s._id === id);
    if (exists) {
      setSelectedStudents((prev) => prev.filter((s) => s._id !== id));
    } else {
      setSelectedStudents((prev) => [
        ...prev,
        {
          _id: id,
          fullName: student.fullName,
          email: student.email || '',
          phone: student.phone || '',
        },
      ]);
    }
  };

  const filteredPrograms = allPrograms.filter((p) => {
    const q = programSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.title || '').toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      return toast.error('Membership Name is required.');
    }

    const payload = {
      membershipCode: membershipCode.trim() ? membershipCode.trim().toUpperCase() : undefined,
      name: name.trim(),
      description: description.trim(),
      status,
      price: Math.max(0, Number(price) || 0),
      durationDays: Math.max(1, Number(durationDays) || 365),
      includedPrograms: selectedPrograms.map((p) => ({
        program: p.programId,
        sessionsIncluded: p.sessionsIncluded || 1,
      })),
      assignedStudentIds: selectedStudents.map((s) => s._id),
    };

    setSubmitting(true);
    try {
      if (isEdit && initialData?._id) {
        const res = await membershipService.updateMembership(initialData._id, payload);
        toast.success('Membership updated successfully.');
        navigate(`/memberships/${res.data?.data?._id || initialData._id}`);
      } else {
        const res = await membershipService.createMembership(payload);
        toast.success('Membership created successfully.');
        navigate(`/memberships/${res.data?.data?._id || ''}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${isEdit ? 'update' : 'create'} membership.`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(isEdit && initialData?._id ? `/memberships/${initialData._id}` : '/memberships')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-tide transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {isEdit ? 'Membership Details' : 'Memberships'}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/memberships')}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isEdit ? 'Saving Changes...' : 'Creating Membership...'}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {isEdit ? 'Save Membership' : 'Create Membership'}
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* LEFT COLUMN: Core Metadata & Programs */}
        <div className="space-y-6 lg:col-span-2">
          {/* Basic Details Card */}
          <div className="card space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">Membership Details</h2>
                <p className="text-xs text-slate-500">Define membership identity, status, and package details.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="label-field">Membership Name *</label>
                <input
                  type="text"
                  required
                  className="input-field"
                  placeholder="e.g. Gold Annual Angling Membership"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div>
                <label className="label-field">
                  Membership ID <span className="font-normal normal-case text-slate-400">(auto-generated if blank)</span>
                </label>
                <input
                  type="text"
                  className="input-field font-mono uppercase"
                  placeholder="e.g. MEM-1001"
                  value={membershipCode}
                  onChange={(e) => setMembershipCode(e.target.value.toUpperCase())}
                />
              </div>

              <div>
                <label className="label-field">Membership Status</label>
                <select
                  className="input-field"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-field">Fee (AED)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input-field"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>
                <div>
                  <label className="label-field">Validity (Days)</label>
                  <input
                    type="number"
                    min="1"
                    className="input-field"
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="label-field">Description</label>
              <textarea
                rows={3}
                className="input-field resize-none"
                placeholder="Describe what benefits, access, and academy programs this membership includes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {/* Included Programs Selector Card */}
          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marine/10 text-marine">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-marine">Included Programs</h2>
                  <p className="text-xs text-slate-500">Select existing academy programs included in this membership.</p>
                </div>
              </div>
              <span className="badge bg-tide/10 text-tide-dark font-bold">
                Total Programs: {selectedPrograms.length}
              </span>
            </div>

            {/* Selected Programs Summary Chips */}
            {selectedPrograms.length > 0 && (
              <div className="space-y-2 rounded-xl border border-tide/20 bg-tide/5 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-tide-dark">
                  Selected Programs ({selectedPrograms.length})
                </p>
                <div className="divide-y divide-tide/10">
                  {selectedPrograms.map((sp) => (
                    <div key={sp.programId} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-marine truncate">{sp.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {sp.code ? `${sp.code} · ` : ''}{sp.category || 'Program'} · {formatAED(sp.price)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] font-semibold text-slate-600">Sessions:</label>
                        <input
                          type="number"
                          min="1"
                          value={sp.sessionsIncluded}
                          onChange={(e) => updateProgramSessions(sp.programId, e.target.value)}
                          className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-center"
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedPrograms((prev) => prev.filter((p) => p.programId !== sp.programId))}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-coral transition"
                          title="Remove program"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Search Available Programs */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search existing programs by title, code, or category..."
                value={programSearch}
                onChange={(e) => setProgramSearch(e.target.value)}
              />
            </div>

            {loadingPrograms ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500 gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-tide" /> Loading academy programs...
              </div>
            ) : filteredPrograms.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                No matching programs found.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2 max-h-72 overflow-y-auto pr-1 sm:grid-cols-2">
                {filteredPrograms.map((prog) => {
                  const isSelected = selectedPrograms.some((p) => p.programId === String(prog._id));
                  return (
                    <button
                      key={prog._id}
                      type="button"
                      onClick={() => toggleProgram(prog)}
                      className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? 'border-tide bg-tide/5 ring-1 ring-tide/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-marine truncate">{prog.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                          {prog.code ? `${prog.code} · ` : ''}{prog.category || 'Program'} · {formatAED(prog.price)}
                        </p>
                      </div>
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          isSelected
                            ? 'border-tide bg-tide text-white'
                            : 'border-slate-300 bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Assign Students */}
        <div className="space-y-6 lg:col-span-1">
          <div className="card space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sandbar/20 text-sandbar-dark">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-marine">Assigned Students</h2>
                  <p className="text-xs text-slate-500">Select students to assign this membership.</p>
                </div>
              </div>
              <span className="badge bg-slate-100 text-marine font-bold">{selectedStudents.length}</span>
            </div>

            {/* Selected Student Chips */}
            {selectedStudents.length > 0 && (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 max-h-40 overflow-y-auto">
                {selectedStudents.map((st) => (
                  <span
                    key={st._id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-marine shadow-2xs"
                  >
                    <span className="max-w-[140px] truncate">{st.fullName}</span>
                    <button
                      type="button"
                      onClick={() => toggleStudent(st)}
                      className="text-slate-400 hover:text-coral transition"
                      title="Remove student"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Search Students */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9 pr-9"
                placeholder="Search students by name, email, phone..."
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
              />
              {searchingStudents && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-tide" />
              )}
            </div>

            {/* Students List */}
            <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto rounded-xl border border-slate-200">
              {studentResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  {searchingStudents ? 'Searching students...' : 'No students matched your search.'}
                </div>
              ) : (
                studentResults.map((st) => {
                  const isAssigned = selectedStudents.some((s) => s._id === String(st._id));
                  return (
                    <button
                      key={st._id}
                      type="button"
                      onClick={() => toggleStudent(st)}
                      className={`flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition ${
                        isAssigned ? 'bg-tide/5' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-marine truncate">{st.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {st.phone || '—'}{st.email ? ` · ${st.email}` : ''}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold shrink-0 ${
                          isAssigned
                            ? 'bg-tide text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isAssigned ? (
                          <>
                            <Check className="h-3 w-3" /> Assigned
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" /> Assign
                          </>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
