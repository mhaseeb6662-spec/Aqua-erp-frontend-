import { useState, useEffect, useRef } from 'react';
import { Calendar, RefreshCw, Building, Layers, Check, ChevronDown, Search, X } from 'lucide-react';
import api from '../../services/api';

let filterDropdownCache = {
  branches: null,
  branchesAt: 0,
  programs: null,
  programsAt: 0,
};
const FILTER_CACHE_TTL_MS = 60000;

export default function ManagementFilterBar({
  filters,
  onFilterChange,
  onRefresh,
  isLoading,
  showBranch = true,
  showProgram = true,
}) {
  const [branches, setBranches] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [customStart, setCustomStart] = useState(filters.startDate || '');
  const [customEnd, setCustomEnd] = useState(filters.endDate || '');
  const [errorMsg, setErrorMsg] = useState('');
  const [programMenuOpen, setProgramMenuOpen] = useState(false);
  const [programSearch, setProgramSearch] = useState('');
  const menuRef = useRef(null);

  const selectedProgramIds = Array.isArray(filters.programIds)
    ? filters.programIds
    : filters.programIds
    ? String(filters.programIds).split(',').filter(Boolean)
    : filters.programId
    ? [String(filters.programId)]
    : [];

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProgramMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const toggleProgramSelection = (progId) => {
    const idStr = String(progId);
    const exists = selectedProgramIds.includes(idStr);
    const next = exists
      ? selectedProgramIds.filter((x) => x !== idStr)
      : [...selectedProgramIds, idStr];
    onFilterChange({
      ...filters,
      programIds: next.join(','),
      programId: next.length === 1 ? next[0] : '',
    });
  };

  const clearProgramSelection = () => {
    onFilterChange({
      ...filters,
      programIds: '',
      programId: '',
    });
  };

  const applyCustomDates = () => {
    if (!customStart || !customEnd) {
      setErrorMsg('Both From and To dates are required.');
      return;
    }
    if (new Date(customEnd) < new Date(customStart)) {
      setErrorMsg('To Date cannot be earlier than From Date.');
      return;
    }
    setErrorMsg('');
    onFilterChange({ ...filters, range: 'custom', startDate: customStart, endDate: customEnd });
  };

  const resetCustomDates = () => {
    setCustomStart('');
    setCustomEnd('');
    setErrorMsg('');
    onFilterChange({ ...filters, range: 'all', startDate: '', endDate: '' });
  };

  const handlePeriodChange = (val) => {
    setErrorMsg('');
    if (val !== 'custom') {
      onFilterChange({ ...filters, range: val, startDate: '', endDate: '' });
    } else {
      onFilterChange({ ...filters, range: val });
    }
  };

  useEffect(() => {
    let active = true;
    const fetchOptions = async () => {
      try {
        const now = Date.now();
        const needBranches = showBranch && (!filterDropdownCache.branches || now - filterDropdownCache.branchesAt > FILTER_CACHE_TTL_MS);
        const needPrograms = showProgram && (!filterDropdownCache.programs || now - filterDropdownCache.programsAt > FILTER_CACHE_TTL_MS);

        if (showBranch && !needBranches && active) {
          setBranches(filterDropdownCache.branches);
        }
        if (showProgram && !needPrograms && active) {
          setPrograms(filterDropdownCache.programs);
        }

        const reqs = [];
        if (needBranches) reqs.push(api.get('/branches').then((r) => ({ type: 'branches', data: r?.data?.data || [] })));
        if (needPrograms) reqs.push(api.get('/programs?summary=true').then((r) => ({ type: 'programs', data: r?.data?.data || [] })));

        if (reqs.length > 0) {
          const results = await Promise.all(reqs);
          for (const item of results) {
            if (item.type === 'branches') {
              filterDropdownCache.branches = item.data;
              filterDropdownCache.branchesAt = Date.now();
              if (active) setBranches(item.data);
            } else if (item.type === 'programs') {
              filterDropdownCache.programs = item.data;
              filterDropdownCache.programsAt = Date.now();
              if (active) setPrograms(item.data);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load filter dropdowns', err);
      }
    };
    fetchOptions();
    return () => { active = false; };
  }, [showBranch, showProgram]);

  const periodOptions = [
    { label: 'All Time', value: 'all' },
    { label: 'Last 7 Days', value: '7d' },
    { label: 'Last 30 Days', value: '30d' },
    { label: 'Last Quarter', value: 'quarter' },
    { label: 'This Year', value: 'this_year' },
    { label: 'Custom Date Range', value: 'custom' },
  ];

  const filteredPrograms = programs.filter((p) =>
    !programSearch.trim() ||
    (p.title || '').toLowerCase().includes(programSearch.trim().toLowerCase()) ||
    (p.code || '').toLowerCase().includes(programSearch.trim().toLowerCase())
  );

  return (
    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Quick Period Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
          <span className="text-xs font-bold text-slate-600 uppercase tracking-wider mr-1 flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> Period:
          </span>
          {periodOptions.map((p) => {
            let label = p.label;
            if (p.value === 'custom' && filters.range === 'custom' && filters.startDate && filters.endDate) {
              const startFmt = new Date(filters.startDate).toLocaleDateString('en-AE', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
              const endFmt = new Date(filters.endDate).toLocaleDateString('en-AE', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
              label = `${startFmt} – ${endFmt}`;
            }
            return (
              <button
                key={p.value}
                onClick={() => handlePeriodChange(p.value)}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition ${
                  filters.range === p.value
                    ? 'bg-marine text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 transition disabled:opacity-50"
            title="Refresh All Analytics"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-marine' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Secondary Dropdown Row (Branch, Multi-Select Program with Tick Marks, Custom Dates) */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-slate-100 text-xs">
        {showBranch && (
          <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-300">
            <Building className="h-4 w-4 text-slate-500 shrink-0" />
            <span className="text-slate-700 font-bold">Branch:</span>
            <select
              value={filters.branchId || ''}
              onChange={(e) => onFilterChange({ ...filters, branchId: e.target.value })}
              className="bg-transparent font-bold text-marine focus:outline-none w-full"
            >
              <option value="">All Branches</option>
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Section 6: Searchable Multiple Program Selection with Tick Marks */}
        {showProgram && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setProgramMenuOpen((o) => !o)}
              className="w-full flex items-center justify-between gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-300 hover:bg-slate-100 transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="h-4 w-4 text-slate-500 shrink-0" />
                <span className="text-slate-700 font-bold shrink-0">Programs:</span>
                <span className="font-bold text-marine truncate">
                  {selectedProgramIds.length === 0
                    ? 'All Programs'
                    : selectedProgramIds.length === 1
                    ? programs.find((p) => String(p._id) === selectedProgramIds[0])?.title || '1 Selected'
                    : `${selectedProgramIds.length} Selected`}
                </span>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
            </button>

            {programMenuOpen && (
              <div className="absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-xl space-y-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search programs..."
                    value={programSearch}
                    onChange={(e) => setProgramSearch(e.target.value)}
                    className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 focus:border-tide focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between px-1 text-[11px]">
                  <span className="text-slate-500">{selectedProgramIds.length} selected</span>
                  {selectedProgramIds.length > 0 && (
                    <button
                      type="button"
                      onClick={clearProgramSelection}
                      className="font-semibold text-rose-600 hover:underline"
                    >
                      Clear selection
                    </button>
                  )}
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {filteredPrograms.length === 0 ? (
                    <p className="p-2 text-center text-slate-400">No matching programs</p>
                  ) : (
                    filteredPrograms.map((prg) => {
                      const isChecked = selectedProgramIds.includes(String(prg._id));
                      return (
                        <button
                          key={prg._id}
                          type="button"
                          onClick={() => toggleProgramSelection(prg._id)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left text-xs rounded-lg transition ${
                            isChecked ? 'bg-tide/10 text-marine font-bold' : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="truncate">{prg.title}</span>
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              isChecked
                                ? 'bg-tide border-tide text-white'
                                : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {filters.range === 'custom' && (
          <div className="col-span-full flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 font-medium">From Date:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="bg-transparent font-semibold text-marine focus:outline-none w-auto"
              />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
              <span className="text-slate-500 font-medium">To Date:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="bg-transparent font-semibold text-marine focus:outline-none w-auto"
              />
            </div>

            <button
              onClick={applyCustomDates}
              className="px-3 py-1.5 bg-marine text-white text-xs font-bold rounded-xl hover:bg-marine-dark transition"
            >
              Apply
            </button>
            <button
              onClick={resetCustomDates}
              className="px-3 py-1.5 bg-slate-100 text-slate-600 text-xs font-bold rounded-xl border border-slate-300 hover:bg-slate-200 transition"
            >
              Reset
            </button>

            {errorMsg && <span className="text-red-500 font-bold ml-2">{errorMsg}</span>}
          </div>
        )}
      </div>

      {/* Selected Program Chips */}
      {showProgram && selectedProgramIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
          <span className="text-slate-500 font-semibold">Filtered Programs:</span>
          {selectedProgramIds.map((id) => {
            const p = programs.find((x) => String(x._id) === id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full bg-tide/10 border border-tide/30 px-2.5 py-0.5 font-semibold text-marine"
              >
                <Check className="h-3 w-3 text-tide" />
                {p?.title || id}
                <button
                  type="button"
                  onClick={() => toggleProgramSelection(id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
