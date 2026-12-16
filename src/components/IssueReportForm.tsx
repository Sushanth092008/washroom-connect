import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  PRIORITY_LEVELS,
  TEN_OBSERVATIONS,
  type Complaint,
  type PriorityLevel,
  type Washroom,
} from '../types/washroom';
import { formatLocalDateTime, OperationalStatusText, PriorityText } from './BrandMark';
import { Banner, Button, Skeleton } from './ui';

interface IssueReportFormProps {
  preselectedWashroom?: Washroom | null;
  preselectedCategory?: string;
  onComplaintCreated: (complaint: Complaint) => void;
  onTrackComplaint: (complaintId: string) => void;
}

interface FieldErrors {
  reporterName?: string;
  washroomId?: string;
  category?: string;
  description?: string;
}

export function IssueReportForm({
  preselectedWashroom,
  preselectedCategory = '',
  onComplaintCreated,
  onTrackComplaint,
}: IssueReportFormProps) {
  const [washrooms, setWashrooms] = useState<Washroom[]>([]);
  const [loadingWashrooms, setLoadingWashrooms] = useState(true);
  const [loadWashroomsError, setLoadWashroomsError] = useState<string | null>(null);

  const [reporterName, setReporterName] = useState('');
  const [selectedBuilding, setSelectedBuilding] = useState(preselectedWashroom?.building ?? '');
  const [selectedFloor, setSelectedFloor] = useState(preselectedWashroom?.floor ?? '');
  const [washroomId, setWashroomId] = useState<string>(
    preselectedWashroom ? String(preselectedWashroom.id) : ''
  );
  const [category, setCategory] = useState(preselectedCategory);
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('Medium');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submittedComplaint, setSubmittedComplaint] = useState<Complaint | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const submittingRef = useRef(false);
  const categoryRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const loadWashrooms = useCallback(async () => {
    setLoadingWashrooms(true);
    setLoadWashroomsError(null);
    try {
      const res = await api.getWashrooms();
      setWashrooms(res.washrooms);
    } catch (err) {
      setLoadWashroomsError(
        err instanceof Error
          ? err.message
          : 'Unable to load campus washrooms from the backend server.'
      );
    } finally {
      setLoadingWashrooms(false);
    }
  }, []);

  useEffect(() => {
    void loadWashrooms();
  }, [loadWashrooms]);

  useEffect(() => {
    if (preselectedWashroom) {
      setSelectedBuilding(preselectedWashroom.building);
      setSelectedFloor(preselectedWashroom.floor);
      setWashroomId(String(preselectedWashroom.id));
      setFieldErrors((prev) => ({ ...prev, washroomId: undefined }));
    }
  }, [preselectedWashroom]);

  useEffect(() => {
    if (preselectedCategory) {
      handleSelectCategory(preselectedCategory);
    }
  }, [preselectedCategory]);

  const buildings = useMemo(
    () => Array.from(new Set(washrooms.map((w) => w.building))).sort(),
    [washrooms]
  );

  const floorsForBuilding = useMemo(() => {
    const filtered = selectedBuilding
      ? washrooms.filter((w) => w.building === selectedBuilding)
      : washrooms;
    return Array.from(new Set(filtered.map((w) => w.floor))).sort();
  }, [washrooms, selectedBuilding]);

  const matchingWashrooms = useMemo(() => {
    return washrooms.filter((w) => {
      if (selectedBuilding && w.building !== selectedBuilding) return false;
      if (selectedFloor && w.floor !== selectedFloor) return false;
      return true;
    });
  }, [washrooms, selectedBuilding, selectedFloor]);

  const selectedObservation = useMemo(
    () => TEN_OBSERVATIONS.find((o) => o.name === category) ?? null,
    [category]
  );

  const selectedWashroom = useMemo(
    () => matchingWashrooms.find((w) => String(w.id) === washroomId) ?? null,
    [matchingWashrooms, washroomId]
  );

  const handleSelectCategory = (catName: string) => {
    setCategory(catName);
    setFieldErrors((prev) => ({ ...prev, category: undefined }));
    const obs = TEN_OBSERVATIONS.find((o) => o.name === catName);
    if (obs) {
      setPriority(obs.suggestedPriority);
    }
  };

  const handleCategoryKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const total = TEN_OBSERVATIONS.length;
    let nextIndex: number | null = null;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (index - 1 + total) % total;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const target = TEN_OBSERVATIONS[nextIndex];
      handleSelectCategory(target.name);
      categoryRefs.current[nextIndex]?.focus();
    }
  };

  const handleBuildingChange = (building: string) => {
    setSelectedBuilding(building);
    const nextFloors = building
      ? Array.from(new Set(washrooms.filter((w) => w.building === building).map((w) => w.floor)))
      : Array.from(new Set(washrooms.map((w) => w.floor)));

    if (selectedFloor && !nextFloors.includes(selectedFloor)) {
      setSelectedFloor('');
    }

    const currentWashroom = washrooms.find((w) => String(w.id) === washroomId);
    if (currentWashroom && building && currentWashroom.building !== building) {
      setWashroomId('');
    }
  };

  const handleFloorChange = (floor: string) => {
    setSelectedFloor(floor);
    const currentWashroom = washrooms.find((w) => String(w.id) === washroomId);
    if (currentWashroom && floor && currentWashroom.floor !== floor) {
      setWashroomId('');
    }
  };

  const handleWashroomChange = (idStr: string) => {
    setWashroomId(idStr);
    setFieldErrors((prev) => ({ ...prev, washroomId: undefined }));
    const found = washrooms.find((w) => String(w.id) === idStr);
    if (found) {
      setSelectedBuilding(found.building);
      setSelectedFloor(found.floor);
    }
  };

  const validateForm = (): FieldErrors => {
    const nextErrors: FieldErrors = {};
    const trimmedName = reporterName.trim();
    const trimmedDesc = description.trim();

    if (trimmedName.length < 2) {
      nextErrors.reporterName = 'Enter your name or display name (at least 2 characters).';
    } else if (trimmedName.length > 80) {
      nextErrors.reporterName = 'Name must be 80 characters or fewer.';
    }

    if (!washroomId || !selectedWashroom) {
      nextErrors.washroomId = 'Select a valid washroom before submitting.';
    }

    if (!category || !selectedObservation) {
      nextErrors.category = 'Select one issue category that best matches the problem.';
    }

    if (trimmedDesc.length < 10) {
      nextErrors.description = 'Enter a brief description of at least 10 characters.';
    } else if (trimmedDesc.length > 1000) {
      nextErrors.description = 'Description must be 1000 characters or fewer.';
    }

    return nextErrors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;

    setError(null);
    const validationErrors = validateForm();
    setFieldErrors(validationErrors);

    const firstError = Object.values(validationErrors).find(Boolean);
    if (firstError) {
      setError(firstError);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await api.submitComplaint({
        reporter_name: reporterName.trim(),
        washroom_id: Number(washroomId),
        category,
        description: description.trim(),
        priority,
      });
      setSubmittedComplaint(res.complaint);
      setFieldErrors({});
      setCopiedId(false);
      onComplaintCreated(res.complaint);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to submit report right now. Your entered details have been kept.'
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const clearFormFields = () => {
    setReporterName('');
    setSelectedBuilding('');
    setSelectedFloor('');
    setWashroomId('');
    setCategory('');
    setDescription('');
    setPriority('Medium');
    setFieldErrors({});
    setError(null);
  };

  const startAnotherReport = (keepLocation = true) => {
    setSubmittedComplaint(null);
    if (!keepLocation) {
      setSelectedBuilding('');
      setSelectedFloor('');
      setWashroomId('');
    }
    setDescription('');
    setCategory('');
    setPriority('Medium');
    setFieldErrors({});
    setError(null);
    setCopiedId(false);
  };

  if (submittedComplaint) {
    return (
      <div className="max-w-2xl wc-card p-6 sm:p-8 wc-view-enter" role="status" aria-live="polite">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-md bg-[#F1F8F4] border border-[#157347]/25 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-[#157347]" aria-hidden="true" />
          </div>
          <div>
            <h1 className="font-display text-[21px] font-bold tracking-[-0.02em] text-[#1C2026]">
              Report Submitted
            </h1>
            <p className="mt-1 text-[14px] text-[#4B5260]">
              Save this report ID to check repair progress and updates from campus staff.
            </p>
          </div>
        </div>

        <div className="mt-6 p-5 bg-[#FAF9F7] border border-[#E5E2DC] rounded-lg space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E2DC]">
            <div>
              <span className="text-[12px] font-medium text-[#666E7A] block">
                Report Tracking ID
              </span>
              <span className="mt-0.5 font-mono text-[22px] font-semibold text-[#C4550C] tracking-tight block tabular-nums">
                {submittedComplaint.complaint_id}
              </span>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleCopyId(submittedComplaint.complaint_id)}
            >
              {copiedId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#157347]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy ID
                </>
              )}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
            <div>
              <span className="text-[12px] font-medium text-[#666E7A] block">Washroom Location</span>
              <span className="mt-0.5 font-semibold text-[#1C2026] block">
                {submittedComplaint.washroom_name}
              </span>
              <span className="text-[12.5px] text-[#666E7A] block">
                {submittedComplaint.washroom_code ? `${submittedComplaint.washroom_code} · ` : ''}
                {submittedComplaint.building} &middot; {submittedComplaint.floor}
              </span>
            </div>
            <div>
              <span className="text-[12px] font-medium text-[#666E7A] block">Issue &amp; Priority</span>
              <span className="mt-0.5 font-semibold text-[#1C2026] block">
                {submittedComplaint.category}
              </span>
              <div className="mt-0.5">
                <PriorityText priority={submittedComplaint.priority} />
              </div>
            </div>
            <div className="sm:col-span-2 pt-3 border-t border-[#E5E2DC]">
              <span className="text-[12px] font-medium text-[#666E7A] block">Submitted</span>
              <span className="mt-0.5 font-mono text-[13px] text-[#1C2026] tabular-nums">
                {formatLocalDateTime(submittedComplaint.created_at)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="md"
            onClick={() => onTrackComplaint(submittedComplaint.complaint_id)}
            className="group"
          >
            Track This Report
            <ArrowRight
              className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Button>
          <Button variant="secondary" size="md" onClick={() => startAnotherReport(true)}>
            Report Another (Same Washroom)
          </Button>
          <Button variant="tertiary" size="md" onClick={() => startAnotherReport(false)}>
            New Location
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
          Report an Issue
        </h1>
        <p className="mt-1 text-[14px] text-[#666E7A]">
          Select the washroom and issue category below. Safety issues are automatically flagged for faster review.
        </p>
      </div>

      {loadingWashrooms ? (
        <div className="wc-card p-6 sm:p-7 space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-5 w-52" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#E5E2DC]">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        </div>
      ) : loadWashroomsError ? (
        <div className="space-y-4">
          <Banner tone="error" title="Unable to load campus washrooms">
            <div className="space-y-3">
              <p>{loadWashroomsError}</p>
              <Button variant="primary" size="sm" onClick={() => void loadWashrooms()}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Retry Loading Washrooms
              </Button>
            </div>
          </Banner>
        </div>
      ) : washrooms.length === 0 ? (
        <div className="wc-card p-8 text-center space-y-3">
          <h2 className="font-display text-[17px] font-bold text-[#1C2026]">
            No active washrooms configured
          </h2>
          <p className="text-[14px] text-[#666E7A] max-w-md mx-auto">
            There are currently no active campus washrooms registered in the database. Please ask an administrator to add washrooms or try refreshing.
          </p>
          <div>
            <Button variant="secondary" size="sm" onClick={() => void loadWashrooms()}>
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Refresh Locations
            </Button>
          </div>
        </div>
      ) : (
      <form onSubmit={handleSubmit} noValidate className="wc-card p-6 sm:p-7 space-y-7">
        {error && (
          <Banner tone="error" onDismiss={() => setError(null)}>
            {error}
          </Banner>
        )}

        {/* Section 1: Reporter & Location */}
        <div className="space-y-4">
          <div>
            <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
              1. Reporter &amp; Washroom Location
            </h2>
            <p className="text-[12.5px] text-[#666E7A] mt-0.5">
              Your name is only shown to facility staff, not on public tracking pages.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="reporter-name"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Your Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="reporter-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={reporterName}
                onChange={(e) => {
                  setReporterName(e.target.value);
                  if (fieldErrors.reporterName) {
                    setFieldErrors((prev) => ({ ...prev, reporterName: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.reporterName)}
                aria-describedby={fieldErrors.reporterName ? 'reporter-name-error' : undefined}
                placeholder="e.g., Sushanth R."
                className={`wc-input px-3.5 py-2 text-[14px] ${
                  fieldErrors.reporterName ? '!border-[#B91C1C]' : ''
                }`}
              />
              {fieldErrors.reporterName && (
                <p id="reporter-name-error" className="mt-1 text-[12px] text-[#B91C1C]">
                  {fieldErrors.reporterName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="report-building"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Building
              </label>
              <select
                id="report-building"
                value={selectedBuilding}
                onChange={(e) => handleBuildingChange(e.target.value)}
                disabled={loadingWashrooms || submitting}
                className="wc-input px-3.5 py-2 text-[14px]"
              >
                <option value="">All campus buildings</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-floor"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Floor
              </label>
              <select
                id="report-floor"
                value={selectedFloor}
                onChange={(e) => handleFloorChange(e.target.value)}
                disabled={loadingWashrooms || submitting}
                className="wc-input px-3.5 py-2 text-[14px]"
              >
                <option value="">
                  {selectedBuilding
                    ? `All floors in ${selectedBuilding}`
                    : 'All floors'}
                </option>
                {floorsForBuilding.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-washroom"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Washroom <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="report-washroom"
                required
                value={washroomId}
                onChange={(e) => handleWashroomChange(e.target.value)}
                disabled={loadingWashrooms || submitting || matchingWashrooms.length === 0}
                aria-invalid={Boolean(fieldErrors.washroomId)}
                aria-describedby={fieldErrors.washroomId ? 'report-washroom-error' : undefined}
                className={`wc-input px-3.5 py-2 text-[14px] ${
                  fieldErrors.washroomId ? '!border-[#B91C1C]' : ''
                }`}
              >
                <option value="">
                  {loadingWashrooms
                    ? 'Loading washrooms...'
                    : matchingWashrooms.length === 0
                    ? 'No washrooms available for this selection'
                    : `Select washroom (${matchingWashrooms.length} available)...`}
                </option>
                {matchingWashrooms.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.washroom_code} — {w.washroom_name} ({w.floor})
                  </option>
                ))}
              </select>
              {fieldErrors.washroomId && (
                <p id="report-washroom-error" className="mt-1 text-[12px] text-[#B91C1C]">
                  {fieldErrors.washroomId}
                </p>
              )}
              {selectedWashroom && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#4B5260]">
                  <OperationalStatusText status={selectedWashroom.operational_status} />
                  <span>
                    {selectedWashroom.unresolved_count && selectedWashroom.unresolved_count > 0
                      ? `${selectedWashroom.unresolved_count} open ${
                          selectedWashroom.unresolved_count === 1 ? 'report' : 'reports'
                        } already logged`
                      : 'No open reports'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Select Issue Category */}
        <div className="pt-6 border-t border-[#E5E2DC]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3.5">
            <div>
              <h2
                id="issue-category-heading"
                className="font-display text-[15px] font-bold text-[#1C2026]"
              >
                2. Select Issue Category <span className="text-[#B91C1C]">*</span>
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[#666E7A]">
                Choose the category that best describes what you found.
              </p>
            </div>
            {category && (
              <span className="text-[12.5px] font-medium text-[#C4550C]">
                Selected: {category}
              </span>
            )}
          </div>

          <div
            role="radiogroup"
            aria-labelledby="issue-category-heading"
            aria-required="true"
            className="grid grid-cols-1 md:grid-cols-2 gap-3"
          >
            {TEN_OBSERVATIONS.map((cat, idx) => {
              const selected = category === cat.name;
              return (
                <button
                  key={cat.id}
                  ref={(el) => {
                    categoryRefs.current[idx] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={submitting}
                  onClick={() => handleSelectCategory(cat.name)}
                  onKeyDown={(e) => handleCategoryKeyDown(e, idx)}
                  className={`text-left p-4 rounded-lg border transition-[background-color,border-color,box-shadow] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1 ${
                    selected
                      ? 'bg-[#FFF8F3] border-[#F47721] ring-1 ring-[#F47721]/60'
                      : 'bg-[#FFFFFF] border-[#E5E2DC] hover:border-[#CFCBC2] hover:bg-[#FAF9F7]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-[11.5px] text-[#666E7A]">
                          Issue Category {String(cat.id).padStart(2, '0')}
                          {cat.isSafetyConcern ? (
                            <span className="text-[#B91C1C] font-medium"> &middot; Safety</span>
                          ) : null}
                        </span>
                        <span className="text-[11.5px] font-medium text-[#666E7A]">
                          &middot; Recommended Priority: {cat.suggestedPriority}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[14px] font-semibold text-[#1C2026]">
                        {cat.name}
                      </p>
                    </div>

                    {/* Explicit Selection Indicator */}
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      {selected && (
                        <span className="text-[11.5px] font-semibold text-[#C4550C]">
                          Selected
                        </span>
                      )}
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-full flex items-center justify-center border transition-colors duration-150 ${
                          selected
                            ? 'bg-[#F47721] border-[#DC6412] text-white'
                            : 'bg-[#FFFFFF] border-[#CFCBC2]'
                        }`}
                      >
                        {selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 text-[12.5px] leading-[1.5] text-[#4B5260] line-clamp-2">
                    {cat.description}
                  </p>
                </button>
              );
            })}
          </div>
          {fieldErrors.category && (
            <p className="mt-2 text-[12px] text-[#B91C1C]">{fieldErrors.category}</p>
          )}
        </div>

        {/* Safety Auto-Flag Notice (Strictly Categories 04 & 08) */}
        {selectedObservation?.isSafetyConcern && (
          <div
            role="status"
            aria-live="polite"
            className="p-4 rounded-lg bg-[#FEF3F3] border border-[#B91C1C]/25 flex items-start gap-3 text-[13.5px] text-[#1C2026]"
          >
            <ShieldAlert className="w-4 h-4 text-[#B91C1C] mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#B91C1C]">Safety Priority Notice</p>
              <p className="text-[#4B5260] mt-0.5">{selectedObservation.safetyNote}</p>
            </div>
          </div>
        )}

        {/* Section 3: Priority & Description */}
        <div className="pt-6 border-t border-[#E5E2DC] space-y-4">
          <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
            3. Priority &amp; Details
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            <div className="md:col-span-4">
              <label
                htmlFor="report-priority"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Priority <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="report-priority"
                value={priority}
                disabled={submitting}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="wc-input px-3.5 py-2 text-[14px]"
              >
                {PRIORITY_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-[12px] leading-[1.5] text-[#666E7A]">
                Updated automatically from your selected category. Safety categories are escalated automatically on submission, and campus staff may adjust priority during review.
              </p>
            </div>

            <div className="md:col-span-8">
              <label
                htmlFor="report-description"
                className="block text-[13px] font-medium text-[#1C2026] mb-1.5"
              >
                Description <span className="text-[#B91C1C]">*</span>
              </label>
              <textarea
                id="report-description"
                required
                minLength={10}
                maxLength={1000}
                rows={4}
                disabled={submitting}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  if (fieldErrors.description) {
                    setFieldErrors((prev) => ({ ...prev, description: undefined }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.description)}
                aria-describedby={fieldErrors.description ? 'report-description-error' : undefined}
                placeholder="Mention the cubicle number, broken fixture, or hazard so staff can find it quickly..."
                className={`wc-input px-3.5 py-2.5 text-[14px] leading-[1.55] ${
                  fieldErrors.description ? '!border-[#B91C1C]' : ''
                }`}
              />
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[12px] text-[#666E7A]">
                {fieldErrors.description ? (
                  <span id="report-description-error" className="text-[#B91C1C]">
                    {fieldErrors.description}
                  </span>
                ) : (
                  <span>At least 10 characters.</span>
                )}
                <span
                  className={`font-mono tabular-nums shrink-0 ${
                    description.length > 950 ? 'text-[#A16207] font-medium' : ''
                  }`}
                >
                  {description.length} / 1000
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-[#E5E2DC] flex flex-wrap items-center justify-end gap-3">
          <Button
            type="button"
            variant="tertiary"
            size="md"
            onClick={clearFormFields}
            disabled={submitting}
          >
            Clear
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            disabled={submitting || loadingWashrooms}
          >
            {submitting ? 'Submitting Report...' : 'Submit Report'}
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
