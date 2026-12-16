import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronRight, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { api } from '../lib/api';
import type { Complaint, Washroom } from '../types/washroom';
import {
  formatLocalDateTime,
  OperationalStatusText,
  PriorityText,
  StatusText,
} from './BrandMark';
import { Banner, Button, Skeleton } from './ui';

interface WashroomLocatorProps {
  initialBuilding?: string;
  onReportForWashroom: (washroom: Washroom) => void;
  onTrackComplaint: (complaintId: string) => void;
}

export function WashroomLocator({
  initialBuilding = '',
  onReportForWashroom,
  onTrackComplaint,
}: WashroomLocatorProps) {
  const [buildings, setBuildings] = useState<string[]>([]);
  const [floors, setFloors] = useState<string[]>([]);
  const [washrooms, setWashrooms] = useState<Washroom[]>([]);

  const [selectedBuilding, setSelectedBuilding] = useState(initialBuilding);
  const [selectedFloor, setSelectedFloor] = useState('');
  const [selectedGender, setSelectedGender] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [wheelchairOnly, setWheelchairOnly] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Module D: Washroom Details state
  const [selectedWashroomId, setSelectedWashroomId] = useState<number | null>(null);
  const [detailWashroom, setDetailWashroom] = useState<Washroom | null>(null);
  const [unresolvedComplaints, setUnresolvedComplaints] = useState<Complaint[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailReloadNonce, setDetailReloadNonce] = useState(0);

  // Inline report history state inside Washroom Details
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [reportDetailsMap, setReportDetailsMap] = useState<Record<string, Complaint>>({});
  const [reportLoadingId, setReportLoadingId] = useState<string | null>(null);
  const [reportErrorMap, setReportErrorMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setSelectedBuilding(initialBuilding);
    setSelectedFloor('');
  }, [initialBuilding]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    api
      .getWashrooms({
        building: selectedBuilding || undefined,
        floor: selectedFloor || undefined,
        gender: selectedGender || undefined,
        status: selectedStatus || undefined,
      })
      .then((res) => {
        if (!active) return;
        setWashrooms(res.washrooms);
        setBuildings(res.buildings);
        setFloors(res.floors);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load washrooms.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedBuilding, selectedFloor, selectedGender, selectedStatus, reloadNonce]);

  useEffect(() => {
    setSelectedReportId(null);
    setReportDetailsMap({});
    setReportLoadingId(null);
    setReportErrorMap({});

    if (selectedWashroomId === null) {
      setDetailWashroom(null);
      setUnresolvedComplaints([]);
      setDetailError(null);
      return;
    }

    let active = true;
    setDetailLoading(true);
    setDetailError(null);
    api
      .getWashroomDetails(selectedWashroomId)
      .then((res) => {
        if (!active) return;
        setDetailWashroom(res.washroom);
        setUnresolvedComplaints(res.unresolved_complaints);
      })
      .catch((err) => {
        if (!active) return;
        setDetailWashroom(null);
        setDetailError(err instanceof Error ? err.message : 'Unable to load washroom details.');
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedWashroomId, detailReloadNonce]);

  const loadReportHistory = async (complaintId: string) => {
    setReportLoadingId(complaintId);
    setReportErrorMap((prev) => {
      const next = { ...prev };
      delete next[complaintId];
      return next;
    });
    try {
      const res = await api.trackComplaint(complaintId);
      setReportDetailsMap((prev) => ({ ...prev, [complaintId]: res.complaint }));
    } catch (err) {
      setReportErrorMap((prev) => ({
        ...prev,
        [complaintId]:
          err instanceof Error ? err.message : 'Unable to load report history.',
      }));
    } finally {
      setReportLoadingId((current) => (current === complaintId ? null : current));
    }
  };

  const handleToggleReport = (complaintId: string) => {
    if (selectedReportId === complaintId) {
      setSelectedReportId(null);
      return;
    }
    setSelectedReportId(complaintId);
    if (!reportDetailsMap[complaintId]) {
      void loadReportHistory(complaintId);
    }
  };

  const handleBuildingChange = (building: string) => {
    setSelectedBuilding(building);
    setSelectedFloor('');
    setSelectedWashroomId(null);
  };

  const resetFilters = () => {
    setSelectedBuilding('');
    setSelectedFloor('');
    setSelectedGender('');
    setSelectedStatus('');
    setSearchQuery('');
    setSelectedFacilities([]);
    setWheelchairOnly(false);
    setSelectedWashroomId(null);
  };

  const toggleFacilityFilter = (facility: string) => {
    setSelectedFacilities((prev) =>
      prev.includes(facility) ? prev.filter((f) => f !== facility) : [...prev, facility]
    );
  };

  const filteredWashrooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return washrooms.filter((w) => {
      if (q) {
        const hay = `${w.washroom_name} ${w.washroom_code} ${w.building} ${w.floor} ${w.block}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (wheelchairOnly && !w.accessibility.toLowerCase().includes('wheelchair')) {
        return false;
      }
      if (selectedFacilities.length > 0) {
        const hasAll = selectedFacilities.every((f) => w.facilities.includes(f));
        if (!hasAll) return false;
      }
      return true;
    });
  }, [washrooms, searchQuery, wheelchairOnly, selectedFacilities]);

  // Module D: Individual Washroom Details View
  if (selectedWashroomId !== null) {
    return (
      <div className="space-y-6 wc-view-enter">
        <div>
          <Button
            variant="tertiary"
            size="sm"
            onClick={() => setSelectedWashroomId(null)}
            className="-ml-2 text-[#4B5260] hover:text-[#1C2026]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Locator
          </Button>
        </div>

        {detailLoading ? (
          <div className="wc-card p-6 sm:p-7 space-y-6">
            <div className="space-y-2.5">
              <Skeleton className="h-8 w-80 max-w-full" />
              <Skeleton className="h-4 w-56" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 border-t border-[#E5E2DC]">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
            <Skeleton className="h-20 w-full" />
          </div>
        ) : detailError || !detailWashroom ? (
          <Banner tone="error" title="Could not load washroom details">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{detailError || 'Washroom record could not be loaded.'}</span>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setDetailReloadNonce((n) => n + 1)}>
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Try Again
                </Button>
                <Button variant="tertiary" size="sm" onClick={() => setSelectedWashroomId(null)}>
                  Back to Locator
                </Button>
              </div>
            </div>
          </Banner>
        ) : (
          <div className="space-y-6">
            {/* Primary Washroom Details Card */}
            <section className="wc-card p-6 sm:p-7">
              {/* Header: Name + Operational Status Badge + Primary CTA */}
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-5 pb-6 border-b border-[#E5E2DC]">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h1 className="font-display text-[23px] sm:text-[25px] font-bold tracking-[-0.02em] text-[#1C2026] leading-snug">
                      {detailWashroom.washroom_name}
                    </h1>
                    <OperationalStatusText status={detailWashroom.operational_status} />
                  </div>
                  <p className="mt-1.5 font-mono text-[12.5px] font-medium text-[#666E7A] tabular-nums">
                    {detailWashroom.washroom_code} &middot; {detailWashroom.building} &middot;{' '}
                    {detailWashroom.floor} &middot; {detailWashroom.block}
                  </p>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  onClick={() => onReportForWashroom(detailWashroom)}
                  className="shrink-0"
                >
                  Report an Issue Here
                </Button>
              </div>

              {/* Location & Accessibility Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-5 border-b border-[#E5E2DC]">
                <div>
                  <p className="text-[12px] font-medium text-[#666E7A]">Building &amp; Location</p>
                  <p className="mt-1 text-[14.5px] font-semibold text-[#1C2026]">
                    {detailWashroom.building}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#4B5260]">
                    {detailWashroom.floor} &middot; {detailWashroom.block}
                  </p>
                </div>

                <div>
                  <p className="text-[12px] font-medium text-[#666E7A]">Category &amp; Accessibility</p>
                  <p className="mt-1 text-[14.5px] font-semibold text-[#1C2026]">
                    {detailWashroom.accessibility}
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#4B5260]">
                    {detailWashroom.gender_category}
                  </p>
                </div>
              </div>

              {/* Visually Distinct Maintenance Notes Section */}
              <div className="py-5 border-b border-[#E5E2DC]">
                <p className="text-[12px] font-semibold text-[#4B5260] mb-2">
                  Maintenance Notes
                </p>
                <div
                  className={`rounded-md border px-4 py-3 text-[13.5px] leading-[1.6] ${
                    detailWashroom.maintenance_notes?.trim()
                      ? 'bg-[#FAF9F7] border-[#E5E2DC] text-[#1C2026]'
                      : 'bg-[#FAF9F7] border-[#EFECE6] text-[#666E7A]'
                  }`}
                >
                  {detailWashroom.maintenance_notes?.trim()
                    ? detailWashroom.maintenance_notes
                    : 'No active maintenance notes recorded for this washroom.'}
                </div>
              </div>

              {/* Available Facilities — Consistent Compact Chip Presentation */}
              <div className="pt-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
                    Available Facilities
                  </h2>
                  <span className="text-[12px] text-[#666E7A] tabular-nums">
                    {detailWashroom.facilities.length}{' '}
                    {detailWashroom.facilities.length === 1 ? 'facility' : 'facilities'} listed
                  </span>
                </div>

                {detailWashroom.facilities.length === 0 ? (
                  <p className="text-[13.5px] text-[#666E7A]">
                    No facilities listed for this washroom.
                  </p>
                ) : (
                  <ul
                    className="flex flex-wrap gap-2"
                    aria-label={`Available facilities at ${detailWashroom.washroom_name}`}
                  >
                    {detailWashroom.facilities.map((facility) => (
                      <li
                        key={facility}
                        className="inline-flex items-center px-2.5 py-1 rounded bg-[#FAF9F7] border border-[#E5E2DC] text-[12.5px] text-[#3B4250] leading-[1.4]"
                      >
                        {facility}
                      </li>
                    ))}
                  </ul>
                )}

                {!detailWashroom.facilities.includes('Cubicle Hooks') && (
                  <p className="mt-5 pt-4 border-t border-[#EFECE6] text-[13px] text-[#666E7A]">
                    Cubicle hooks are not listed for this washroom. If something is missing or broken,{' '}
                    <button
                      type="button"
                      onClick={() => onReportForWashroom(detailWashroom)}
                      className="font-medium text-[#DC6412] hover:text-[#B8510B] underline underline-offset-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] rounded-sm"
                    >
                      submit a report
                    </button>
                    .
                  </p>
                )}
              </div>
            </section>

            {/* Open Maintenance Reports — Interactive Expandable Entries with History */}
            <section className="wc-card overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-[#E5E2DC] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
                    Open Maintenance Reports
                  </h2>
                  <span className="font-mono text-[12px] text-[#666E7A] tabular-nums">
                    ({unresolvedComplaints.length})
                  </span>
                </div>
                {unresolvedComplaints.length > 0 && (
                  <span className="text-[12px] text-[#666E7A]">
                    Select a report to view status updates and history
                  </span>
                )}
              </div>

              {unresolvedComplaints.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-[14px] font-medium text-[#157347]">
                    No open maintenance reports for this washroom.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#E5E2DC]">
                  {unresolvedComplaints.map((c) => {
                    const isSelected = selectedReportId === c.complaint_id;
                    const detailed = reportDetailsMap[c.complaint_id];
                    const isLoadingHistory = reportLoadingId === c.complaint_id;
                    const historyError = reportErrorMap[c.complaint_id];
                    const remarksText = (detailed?.admin_remarks ?? c.admin_remarks ?? '').trim();
                    const historyEntries = detailed?.history ?? [];

                    return (
                      <div key={c.complaint_id}>
                        <button
                          type="button"
                          aria-expanded={isSelected}
                          aria-controls={`report-history-${c.complaint_id}`}
                          onClick={() => handleToggleReport(c.complaint_id)}
                          className={`w-full text-left px-5 sm:px-6 py-4 transition-colors duration-150 flex flex-col sm:flex-row sm:items-start justify-between gap-4 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721] ${
                            isSelected
                              ? 'bg-[#FFF8F3]'
                              : 'bg-[#FFFFFF] hover:bg-[#FAF9F7]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                              <span className="font-mono font-semibold text-[#C4550C] group-hover:text-[#F47721] tabular-nums">
                                {c.complaint_id}
                              </span>
                              <span aria-hidden="true" className="text-[#C5C1B8]">
                                &middot;
                              </span>
                              <span className="font-semibold text-[#1C2026]">
                                {c.category}
                              </span>
                            </div>
                            <p className="mt-1.5 text-[13.5px] text-[#4B5260] leading-[1.55]">
                              {c.description}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#666E7A] tabular-nums">
                              <span>Reported {formatLocalDateTime(c.created_at)}</span>
                              <span aria-hidden="true" className="text-[#C5C1B8]">
                                &middot;
                              </span>
                              <span className="inline-flex items-center gap-1 font-medium text-[#C4550C] group-hover:text-[#F47721]">
                                {isSelected ? 'Hide status history' : 'View status history'}
                                {isSelected ? (
                                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end gap-2.5 sm:gap-1.5 shrink-0">
                            <StatusText status={c.status} />
                            <PriorityText priority={c.priority} />
                          </div>
                        </button>

                        {/* Expanded Complaint History & Status Updates Panel */}
                        {isSelected && (
                          <div
                            id={`report-history-${c.complaint_id}`}
                            className="bg-[#FAF9F7] border-t border-[#EFECE6] px-5 sm:px-6 py-4 sm:py-5 space-y-4"
                          >
                            {isLoadingHistory ? (
                              <div className="space-y-3 py-1">
                                <Skeleton className="h-4 w-44" />
                                <Skeleton className="h-12 w-full" />
                                <Skeleton className="h-12 w-full" />
                              </div>
                            ) : historyError ? (
                              <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#B91C1C]">
                                <span>{historyError}</span>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => void loadReportHistory(c.complaint_id)}
                                >
                                  Retry
                                </Button>
                              </div>
                            ) : (
                              <>
                                {remarksText && (
                                  <div className="rounded-md bg-[#FFFFFF] border border-[#E5E2DC] px-4 py-3">
                                    <p className="text-[11.5px] font-semibold text-[#4B5260]">
                                      Administrator Remarks
                                    </p>
                                    <p className="mt-1 text-[13.5px] text-[#1C2026] leading-[1.55]">
                                      {remarksText}
                                    </p>
                                  </div>
                                )}

                                <div>
                                  <p className="text-[12px] font-semibold text-[#4B5260] mb-3">
                                    Status Updates &amp; History
                                  </p>
                                  {historyEntries.length === 0 ? (
                                    <p className="text-[13px] text-[#666E7A]">
                                      No status updates recorded yet.
                                    </p>
                                  ) : (
                                    <ol className="relative border-l border-[#DFDCD5] ml-1.5 space-y-4">
                                      {historyEntries.map((entry) => (
                                        <li key={entry.id} className="pl-4 relative">
                                          <span
                                            aria-hidden="true"
                                            className="w-2 h-2 rounded-full bg-[#F47721] absolute -left-[4.5px] top-1.5"
                                          />
                                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                                            <p className="text-[13.5px] font-semibold text-[#1C2026]">
                                              {entry.previous_status
                                                ? `${entry.previous_status} → ${entry.new_status}`
                                                : entry.new_status}
                                            </p>
                                            <span className="font-mono text-[11.5px] text-[#666E7A] tabular-nums">
                                              {formatLocalDateTime(entry.created_at)}
                                            </span>
                                          </div>
                                          {entry.remarks && (
                                            <p className="mt-1 text-[13px] text-[#4B5260] leading-[1.5]">
                                              {entry.remarks}
                                            </p>
                                          )}
                                          {entry.updated_by && (
                                            <p className="mt-0.5 text-[11.5px] text-[#757D8A]">
                                              Updated by {entry.updated_by}
                                            </p>
                                          )}
                                        </li>
                                      ))}
                                    </ol>
                                  )}
                                </div>

                                <div className="pt-3 border-t border-[#E5E2DC] flex items-center justify-between gap-3 flex-wrap">
                                  <span className="font-mono text-[11.5px] text-[#666E7A] tabular-nums">
                                    Last updated{' '}
                                    {formatLocalDateTime(detailed?.updated_at ?? c.updated_at)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => onTrackComplaint(c.complaint_id)}
                                    className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#C4550C] hover:text-[#F47721] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
                                  >
                                    Open full tracking view
                                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    );
  }

  // Module C: Washroom Locator
  const hasFilters = Boolean(
    selectedBuilding ||
      selectedFloor ||
      selectedGender ||
      selectedStatus ||
      searchQuery.trim() ||
      wheelchairOnly ||
      selectedFacilities.length > 0
  );
  const activeFilterLabels = [
    searchQuery.trim() ? `"${searchQuery.trim()}"` : '',
    selectedBuilding,
    selectedFloor,
    selectedGender,
    selectedStatus,
    wheelchairOnly ? 'Wheelchair Accessible' : '',
    ...selectedFacilities,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
            Washroom Locator
          </h1>
          <p className="mt-1 text-[14px] text-[#666E7A]">
            Filter by building, floor, or category to check facilities and open maintenance reports.
          </p>
        </div>
        {hasFilters && (
          <Button variant="secondary" size="sm" onClick={resetFilters}>
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Filters
          </Button>
        )}
      </div>

      {/* Filters */}
      <section aria-label="Washroom filters" className="wc-card p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-center">
          <div className="md:col-span-8 relative">
            <Search
              className="w-4 h-4 text-[#666E7A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by washroom name, code (e.g., WR-A-G01), or block..."
              aria-label="Search washrooms"
              className="wc-input pl-10 pr-3.5 py-2 text-[13.5px]"
            />
          </div>
          <div className="md:col-span-4">
            <select
              id="locator-status"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by operational status"
              className={`wc-input min-h-[38px] sm:min-h-[36px] px-3 py-1.5 text-[13.5px] cursor-pointer ${
                selectedStatus
                  ? '!border-[#F47721] !bg-[#FFF8F3] font-medium text-[#1C2026]'
                  : ''
              }`}
            >
              <option value="">All Operational Statuses</option>
              <option value="Operational">Operational</option>
              <option value="Partially Operational">Partially Operational</option>
              <option value="Maintenance Scheduled">Maintenance Scheduled</option>
              <option value="Temporarily Closed">Temporarily Closed</option>
            </select>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E5E2DC]">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <p className="text-[12.5px] font-semibold text-[#4B5260]">Building</p>
            {selectedBuilding && (
              <span className="text-[12px] font-medium text-[#C4550C]">
                Selected: {selectedBuilding}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by building">
            <button
              type="button"
              aria-pressed={selectedBuilding === ''}
              onClick={() => handleBuildingChange('')}
              className={`min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 text-[13px] font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1 ${
                selectedBuilding === ''
                  ? 'bg-[#1C2026] text-white border-[#1C2026]'
                  : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#CFCBC2] hover:bg-[#F3F0EA] hover:text-[#1C2026]'
              }`}
            >
              All Buildings
            </button>
            {buildings.map((b) => {
              const isSelected = selectedBuilding === b;
              return (
                <button
                  key={b}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleBuildingChange(b)}
                  className={`min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 text-[13px] font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1 ${
                    isSelected
                      ? 'bg-[#F47721] text-white border-[#DC6412] hover:bg-[#E06816]'
                      : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#F47721]/50 hover:bg-[#FFF8F3] hover:text-[#1C2026]'
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-5 border-t border-[#E5E2DC] items-start">
          <div className="md:col-span-8">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="text-[12.5px] font-semibold text-[#4B5260]">Floor</p>
              {selectedFloor && (
                <span className="text-[12px] font-medium text-[#C4550C]">
                  Selected: {selectedFloor}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by floor">
              <button
                type="button"
                aria-pressed={selectedFloor === ''}
                onClick={() => setSelectedFloor('')}
                className={`min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 text-[13px] font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1 ${
                  selectedFloor === ''
                    ? 'bg-[#1C2026] text-white border-[#1C2026]'
                    : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#CFCBC2] hover:bg-[#F3F0EA] hover:text-[#1C2026]'
                }`}
              >
                All Floors
              </button>
              {floors.map((floor) => {
                const isSelected = selectedFloor === floor;
                return (
                  <button
                    key={floor}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedFloor(floor)}
                    className={`min-h-[38px] sm:min-h-[34px] px-3.5 py-1.5 text-[13px] font-medium rounded-md border transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1 ${
                      isSelected
                        ? 'bg-[#F47721] text-white border-[#DC6412] hover:bg-[#E06816]'
                        : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#F47721]/50 hover:bg-[#FFF8F3] hover:text-[#1C2026]'
                    }`}
                  >
                    {floor}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="md:col-span-4">
            <label
              htmlFor="locator-gender"
              className="block text-[12.5px] font-semibold text-[#4B5260] mb-2.5"
            >
              Category
            </label>
            <select
              id="locator-gender"
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className={`wc-input min-h-[38px] sm:min-h-[36px] px-3 py-1.5 text-[13.5px] cursor-pointer ${
                selectedGender
                  ? '!border-[#F47721] !bg-[#FFF8F3] font-medium text-[#1C2026]'
                  : ''
              }`}
            >
              <option value="">All Categories</option>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
              <option value="All-Gender / Accessible">All-Gender / Accessible</option>
            </select>
          </div>
        </div>

        {/* Facility & Accessibility Quick Filters */}
        <div className="pt-4 border-t border-[#E5E2DC]">
          <p className="text-[12.5px] font-semibold text-[#4B5260] mb-2.5">
            Accessibility &amp; Facilities
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by accessibility and facilities">
            <button
              type="button"
              aria-pressed={wheelchairOnly}
              onClick={() => setWheelchairOnly((v) => !v)}
              className={`min-h-[34px] px-3 py-1 text-[12.5px] font-medium rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                wheelchairOnly
                  ? 'bg-[#F47721] text-white border-[#DC6412]'
                  : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#F47721]/50 hover:bg-[#FFF8F3]'
              }`}
            >
              Wheelchair Accessible
            </button>
            {['Soap Dispensers', 'Jet Sprays', 'Mirrors', 'Cubicle Hooks'].map((facility) => {
              const active = selectedFacilities.includes(facility);
              return (
                <button
                  key={facility}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleFacilityFilter(facility)}
                  className={`min-h-[34px] px-3 py-1 text-[12.5px] font-medium rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                    active
                      ? 'bg-[#F47721] text-white border-[#DC6412]'
                      : 'bg-[#FAF9F7] text-[#3B4250] border-[#E5E2DC] hover:border-[#F47721]/50 hover:bg-[#FFF8F3]'
                  }`}
                >
                  {facility}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Results */}
      {error && (
        <Banner tone="error" title="Could not load washrooms">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              variant="secondary"
              size="sm"
              loading={loading}
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Try Again
            </Button>
          </div>
        </Banner>
      )}

      {loading && washrooms.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="wc-card p-5 sm:p-6 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-56 max-w-full" />
                  <Skeleton className="h-3.5 w-44 max-w-full" />
                </div>
                <Skeleton className="h-6 w-24 shrink-0" />
              </div>
              <Skeleton className="h-4 w-64 max-w-full" />
              <div className="flex flex-wrap gap-1.5 pt-2">
                <Skeleton className="h-6 w-20" />
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-16" />
              </div>
              <div className="pt-3 border-t border-[#E5E2DC] flex items-center justify-between">
                <Skeleton className="h-5 w-28" />
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-24" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error && washrooms.length === 0 ? null : filteredWashrooms.length === 0 ? (
        <div className="wc-card p-10 text-center">
          <p className="font-display text-[16px] font-bold text-[#1C2026]">
            No washrooms match your filters
          </p>
          <p className="mt-1.5 text-[14px] text-[#666E7A] max-w-md mx-auto">
            {activeFilterLabels.length > 0
              ? `No registered washrooms were found for ${activeFilterLabels.join(' · ')}. Try adjusting a filter or resetting to view all campus washrooms.`
              : 'No registered washrooms are currently listed.'}
          </p>
          {hasFilters && (
            <div className="mt-5">
              <Button variant="primary" size="md" onClick={resetFilters}>
                Show All Washrooms
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity duration-150' : 'transition-opacity duration-150'}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <p
              aria-live="polite"
              className="text-[13px] font-medium text-[#666E7A] tabular-nums"
            >
              Showing <span className="text-[#1C2026] font-semibold">{filteredWashrooms.length}</span>{' '}
              {filteredWashrooms.length === 1 ? 'washroom' : 'washrooms'}
              {activeFilterLabels.length > 0 && (
                <span className="text-[#666E7A] font-normal">
                  {' '}
                  for {activeFilterLabels.join(' · ')}
                </span>
              )}
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[12.5px] font-medium text-[#DC6412] hover:text-[#B8510B] transition-colors cursor-pointer focus-visible:outline-none focus-visible:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {filteredWashrooms.map((w) => (
              <article
                key={w.id}
                className="wc-card-interactive p-5 sm:p-6 flex flex-col justify-between group"
              >
                <div>
                  {/* Primary Header: Prominent Name + Consistent Operational Status Badge */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1C2026] leading-snug">
                        <button
                          type="button"
                          onClick={() => setSelectedWashroomId(w.id)}
                          className="text-left hover:text-[#DC6412] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:underline focus-visible:decoration-[#F47721] focus-visible:underline-offset-4"
                        >
                          {w.washroom_name}
                        </button>
                      </h2>
                      <p className="mt-1 font-mono text-[12px] text-[#666E7A] tabular-nums">
                        {w.washroom_code} &middot; {w.floor} &middot; {w.block}
                      </p>
                    </div>
                    <OperationalStatusText status={w.operational_status} />
                  </div>

                  {/* Building, Category & Accessibility Metadata */}
                  <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#4B5260]">
                    <span className="font-medium text-[#1C2026]">{w.building}</span>
                    <span aria-hidden="true" className="text-[#C5C1B8]">
                      &middot;
                    </span>
                    <span>{w.gender_category}</span>
                    <span aria-hidden="true" className="text-[#C5C1B8]">
                      &middot;
                    </span>
                    <span>{w.accessibility}</span>
                  </div>

                  {/* Compact Facility Chips (Exact Data) */}
                  <div className="mt-4 pt-3.5 border-t border-[#EFECE6]">
                    <p className="text-[11.5px] font-medium text-[#666E7A] mb-2">
                      Facilities
                    </p>
                    {w.facilities.length > 0 ? (
                      <ul
                        className="flex flex-wrap gap-1.5"
                        aria-label={`Facilities at ${w.washroom_name}`}
                      >
                        {w.facilities.map((facility) => (
                          <li
                            key={facility}
                            className="inline-flex items-center px-2 py-0.5 rounded bg-[#FAF9F7] border border-[#E5E2DC] text-[12px] text-[#3B4250] leading-[1.4]"
                          >
                            {facility}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[12.5px] text-[#666E7A]">None listed</p>
                    )}
                  </div>
                </div>

                {/* Footer: Open Reports + Distinct, Non-Overlapping Card Actions */}
                <div className="mt-5 pt-3.5 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3">
                  <div className="tabular-nums">
                    {w.unresolved_count && w.unresolved_count > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium bg-[#FEF8EC] text-[#9A5B0A] border border-[#EED9B3]">
                        {w.unresolved_count} open {w.unresolved_count === 1 ? 'report' : 'reports'}
                      </span>
                    ) : (
                      <span className="text-[12.5px] font-medium text-[#157347]">
                        No open reports
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onReportForWashroom(w)}
                      className="px-3 py-1.5 rounded-md border border-[#E5E2DC] bg-[#FFFFFF] text-[12.5px] font-medium text-[#3B4250] hover:border-[#CFCBC2] hover:bg-[#FAF9F7] hover:text-[#1C2026] transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1"
                    >
                      Report Issue
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedWashroomId(w.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#F6D3B8] bg-[#FFF6EE] text-[12.5px] font-semibold text-[#C4550C] hover:bg-[#F47721] hover:text-white hover:border-[#E06816] transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] focus-visible:ring-offset-1"
                    >
                      View Details
                      <ChevronRight
                        className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
