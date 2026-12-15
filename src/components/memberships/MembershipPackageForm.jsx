import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Layers,
  Loader2,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import portalService from '../../services/portalService';
import membershipPackageService from '../../services/membershipPackageService';
import { formatAED } from '../../utils/currency';

const STATUS_OPTIONS = ['Active', 'Draft', 'Inactive', 'Archived'];

export default function MembershipPackageForm({ mode = 'create', initialData = null }) {
  const navigate = useNavigate();
  const isEdit = mode === 'edit';

  const [packageCode, setPackageCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState('Active');

  // Existing Programs fetched read-only from Program Management
  const [allPrograms, setAllPrograms] = useState([]);
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [programSearch, setProgramSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedPrograms, setSelectedPrograms] = useState([]); // Array of actual Program objects

  const [submitting, setSubmitting] = useState(false);

  // Hydrate initial values in edit mode
  useEffect(() => {
    if (!initialData) return;
    setPackageCode(initialData.packageCode || '');
    setName(initialData.name || '');
    setDescription(initialData.description || '');
    setStatus(initialData.status || 'Active');

    const deduped = [];
    const seen = new Set();
    for (const p of initialData.programs || []) {
      const id = String(p._id);
      if (!seen.has(id)) {
        seen.add(id);
        deduped.push(p);
      }
    }
    setSelectedPrograms(deduped);
  }, [initialData]);

  // Load existing programs read-only from Program Management API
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
        toast.error('Failed to fetch existing programs.');
      } finally {
        if (mounted) setLoadingPrograms(false);
      }
    };
    loadPrograms();
    return () => {
      mounted = false;
    };
  }, []);

  const selectedIdSet = new Set(selectedPrograms.map((p) => String(p._id)));

  const handleSelectProgram = (prog) => {
    const id = String(prog._id);
    // Strict duplicate prevention
    if (selectedIdSet.has(id)) {
      toast.error(`"${prog.title}" is already selected in this package.`);
      return;
    }
    setSelectedPrograms((prev) => [...prev, prog]);
  };

  const handleRemoveProgram = (programId) => {
    const targetId = String(programId);
    setSelectedPrograms((prev) => prev.filter((p) => String(p._id) !== targetId));
  };

  const categories = Array.from(
    new Set(allPrograms.map((p) => p.category).filter(Boolean))
  ).sort();

  const filteredPrograms = allPrograms.filter((p) => {
    if (categoryFilter && p.category !== categoryFilter) return false;
    const q = programSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.title || '').toLowerCase().includes(q) ||
      (p.code || '').toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q) ||
      (p.level || '').toLowerCase().includes(q)
    );
  });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      return toast.error('Package Name is required.');
    }
    if (selectedPrograms.length === 0) {
      return toast.error('Please select at least one program to create this package.');
    }

    const programIds = selectedPrograms.map((p) => String(p._id));
    if (new Set(programIds).size !== programIds.length) {
      return toast.error('Duplicate programs cannot be added to the same package.');
    }

    const payload = {
      packageCode: packageCode.trim() ? packageCode.trim().toUpperCase() : undefined,
      name: name.trim(),
      description: description.trim(),
      status,
      programIds,
    };

    setSubmitting(true);
    try {
      if (isEdit && initialData?._id) {
        const res = await membershipPackageService.updatePackage(initialData._id, payload);
        toast.success('Membership package updated successfully.');
        navigate(`/memberships/packages/${res.data?.data?._id || initialData._id}`);
      } else {
        const res = await membershipPackageService.createPackage(payload);
        toast.success('Membership package saved successfully.');
        navigate(`/memberships/packages/${res.data?.data?._id || ''}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${isEdit ? 'update' : 'save'} package.`);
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
          onClick={() =>
            navigate(
              isEdit && initialData?._id
                ? `/memberships/packages/${initialData._id}`
                : '/memberships/packages'
            )
          }
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-tide transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {isEdit ? 'Package Details' : 'Packages'}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/memberships/packages')}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {isEdit ? 'Updating Package...' : 'Saving Package...'}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                {isEdit ? 'Update Package' : 'Save Package'}
              </>
            )}
          </button>
        </div>
      </div>

      {/* Package Metadata Card */}
      <div className="card space-y-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-tide/10 text-tide">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-marine">Package Information</h2>
            <p className="text-xs text-slate-500">
              Combine multiple existing academy programs into a reusable package.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="label-field">Package Name *</label>
            <input
              type="text"
              required
              className="input-field"
              placeholder="e.g. Complete Coastal & Deep Sea Bundle"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div>
            <label className="label-field">
              Package ID <span className="font-normal normal-case text-slate-400">(auto-generated if blank)</span>
            </label>
            <input
              type="text"
              className="input-field font-mono uppercase"
              placeholder="e.g. PKG-1001"
              value={packageCode}
              onChange={(e) => setPackageCode(e.target.value.toUpperCase())}
            />
          </div>

          <div>
            <label className="label-field">Package Status</label>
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
        </div>

        <div>
          <label className="label-field">Package Description</label>
          <textarea
            rows={3}
            className="input-field resize-none"
            placeholder="Describe the combined programs and learning scope of this package..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* LEFT: Search & Select Existing Programs */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-marine/10 text-marine">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-marine">
                  Search Existing Programs
                </h2>
                <p className="text-xs text-slate-500">
                  Select multiple programs from the existing Program Management catalog.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="input-field pl-9"
                placeholder="Search programs by title, code, level..."
                value={programSearch}
                onChange={(e) => setProgramSearch(e.target.value)}
              />
            </div>

            <select
              className="input-field text-xs"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {loadingPrograms ? (
            <div className="flex items-center justify-center py-10 gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-tide" /> Loading existing programs...
            </div>
          ) : filteredPrograms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
              No existing programs matched your search.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto rounded-xl border border-slate-200">
              {filteredPrograms.map((prog) => {
                const isSelected = selectedIdSet.has(String(prog._id));
                return (
                  <div
                    key={prog._id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 transition ${
                      isSelected ? 'bg-tide/5' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-marine truncate">{prog.title}</p>
                        {prog.code && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                            {prog.code}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                        {prog.category || 'Program'} · {prog.level || 'All Levels'} ·{' '}
                        {prog.sessionsCount || 1} sessions · {formatAED(prog.price || 0)}
                      </p>
                    </div>

                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800 shrink-0">
                        <Check className="h-3.5 w-3.5" /> Selected
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSelectProgram(prog)}
                        className="inline-flex items-center gap-1 rounded-lg bg-tide px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-tide-dark transition shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" /> Select
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Display Selected Programs + Remove Before Saving + Total Selected Programs */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-display text-base font-bold text-marine">Selected Programs</h2>
              <p className="text-xs text-slate-500">
                Review or remove programs before saving this package.
              </p>
            </div>
            <span className="badge bg-tide/10 text-tide-dark font-bold">
              Total Selected Programs: {selectedPrograms.length}
            </span>
          </div>

          {selectedPrograms.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-14 text-center space-y-1">
              <Layers className="mx-auto h-9 w-9 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">No programs selected yet</p>
              <p className="text-xs text-slate-400">
                Choose programs from the left panel to add them to this package.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto rounded-xl border border-slate-200">
              {selectedPrograms.map((prog, index) => (
                <div
                  key={prog._id}
                  className="flex items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-marine/10 text-[10px] font-bold text-marine shrink-0">
                        {index + 1}
                      </span>
                      <p className="text-xs font-bold text-marine truncate">{prog.title}</p>
                      {prog.code && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                          {prog.code}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 pl-7 text-[11px] text-slate-500">
                      Category: <span className="font-medium text-slate-700">{prog.category || '—'}</span> · Level:{' '}
                      <span className="font-medium text-slate-700">{prog.level || '—'}</span> · Sessions:{' '}
                      <span className="font-medium text-slate-700">{prog.sessionsCount || 1}</span> · Price:{' '}
                      <span className="font-medium text-slate-700">{formatAED(prog.price || 0)}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveProgram(prog._id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-coral/10 hover:text-coral transition shrink-0"
                    title="Remove selected program"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
