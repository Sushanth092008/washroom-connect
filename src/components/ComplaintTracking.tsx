import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Check, Copy, RefreshCw, Search, XCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import type { Complaint, ComplaintStatus } from '../types/washroom';
import { formatLocalDateTime, PriorityText, StatusText } from './BrandMark';
import { Banner, Button, Skeleton } from './ui';

interface ComplaintTrackingProps {
  initialComplaintId?: string;
  dataVersion?: number;
  onComplaintTracked?: (complaintId: string) => void;
}

const PIPELINE_STEPS: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
];

const STATUS_EXPLANATIONS: Record<ComplaintStatus, string> = {
  Submitted: 'Your report has been logged in the system and is waiting for facility staff triage.',
  'Under Review': 'Campus facility staff are inspecting the reported washroom and verifying the issue.',
  'In Progress': 'Maintenance personnel are actively working on repairing or restocking the facility.',
  Resolved: 'The reported issue has been fixed, verified, and closed.',
  Rejected: 'This report was closed without repair (for example, duplicate or invalid entry). See admin remarks below.',
};

const SAMPLE_IDS = ['WC-2026-1001', 'WC-2026-1002', 'WC-2026-1003', 'WC-2026-1008'];

export function ComplaintTracking({
  initialComplaintId = '',
  dataVersion = 0,
  onComplaintTracked,
}: ComplaintTrackingProps) {
  const [queryId, setQueryId] = useState(initialComplaintId);
  const [complaint, setComplaint] = useState<Complaint | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notFoundId, setNotFoundId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState(false);

  const activeComplaintIdRef = useRef<string | null>(null);
  activeComplaintIdRef.current = complaint?.complaint_id ?? null;
  const lastDataVersionRef = useRef<number>(dataVersion);

  const performLookup = useCallback(
    async (
      rawInput: string,
      options?: { updateInput?: boolean; silentRefresh?: boolean }
    ) => {
      const trimmed = rawInput.trim();
      if (!trimmed) {
        setNotFoundId(null);
        setError('Enter a report ID such as WC-2026-1001.');
        return;
      }

      if (!/^WC-\d{4}-\d{4,6}$/i.test(trimmed)) {
        setNotFoundId(null);
        setError('Report ID format should look like WC-2026-1001 (prefix WC-, 4-digit year, and 4–6 digits).');
        return;
      }

      if (options?.updateInput) {
        setQueryId(trimmed);
      }

      if (options?.silentRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
        setError(null);
        setNotFoundId(null);
      }

      try {
        // Backend performs case-insensitive lookup (trim + UPPER); preserve user input on failure
        const res = await api.trackComplaint(trimmed);
        setComplaint(res.complaint);
        setQueryId(res.complaint.complaint_id);
        setRecentIds((prev) =>
          [res.complaint.complaint_id, ...prev.filter((id) => id !== res.complaint.complaint_id)].slice(0, 5)
        );
        setNotFoundId(null);
        setError(null);
        onComplaintTracked?.(res.complaint.complaint_id);
      } catch (err) {
        if (!options?.silentRefresh) {
          setComplaint(null);
          if (err instanceof ApiError && (err.status === 404 || err.status === 400)) {
            setNotFoundId(trimmed);
            setError(null);
          } else {
            setNotFoundId(null);
            setError(
              err instanceof Error ? err.message : 'Unable to look up this report right now.'
            );
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [onComplaintTracked]
  );

  // Load initial complaint or refresh when admin mutates data (avoid duplicate fetch after manual lookup)
  useEffect(() => {
    const versionChanged = lastDataVersionRef.current !== dataVersion;
    lastDataVersionRef.current = dataVersion;

    if (!initialComplaintId) return;
    if (!versionChanged && activeComplaintIdRef.current === initialComplaintId.trim().toUpperCase()) {
      return;
    }
    void performLookup(initialComplaintId, { updateInput: true });
  }, [initialComplaintId, dataVersion, performLookup]);

  // Refresh the currently displayed complaint automatically when returning to this tab
  useEffect(() => {
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && activeComplaintIdRef.current) {
        void performLookup(activeComplaintIdRef.current, { silentRefresh: true });
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [performLookup]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(queryId);
  };

  const activeStepIndex = complaint
    ? PIPELINE_STEPS.indexOf(complaint.status as ComplaintStatus)
    : -1;

  // For Rejected complaints, determine which earlier stages were actually reached in backend history
  const reachedBeforeRejection = useMemo(() => {
    if (!complaint || complaint.status !== 'Rejected') return [] as ComplaintStatus[];
    const seen = new Set<ComplaintStatus>();
    for (const entry of complaint.history ?? []) {
      const prev = entry.previous_status as ComplaintStatus | null;
      const next = entry.new_status as ComplaintStatus;
      if (prev && PIPELINE_STEPS.includes(prev) && prev !== 'Resolved') seen.add(prev);
      if (PIPELINE_STEPS.includes(next) && next !== 'Resolved') seen.add(next);
    }
    if (seen.size === 0) seen.add('Submitted');
    return PIPELINE_STEPS.filter((step) => step !== 'Resolved' && seen.has(step));
  }, [complaint]);

  const historyEntries = complaint?.history ?? [];
  const adminRemarks = (complaint?.admin_remarks ?? '').trim();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
          Track a Report
        </h1>
        <p className="mt-1 text-[14px] text-[#666E7A]">
          Enter a report ID to check its current status, activity history, and administrator remarks.
        </p>
      </div>

      {/* Search Card */}
      <form onSubmit={handleSubmit} noValidate className="wc-card p-5 sm:p-6 space-y-3.5">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#666E7A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter report ID (e.g., WC-2026-1001)"
              aria-label="Report ID"
              autoComplete="off"
              spellCheck={false}
              className="wc-input pl-10 pr-4 py-2 font-mono text-[14px]"
            />
          </div>
          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            className="h-[38px] px-5 shrink-0"
          >
            {loading ? 'Checking...' : 'Track Report'}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-[#666E7A]">
          <span>Try a sample ID:</span>
          {SAMPLE_IDS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => void performLookup(sample, { updateInput: true })}
              className="font-mono font-medium text-[#1C2026] hover:text-[#DC6412] underline underline-offset-4 decoration-[#CFCBC2] hover:decoration-[#DC6412] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] rounded-sm"
            >
              {sample}
            </button>
          ))}
        </div>

        {recentIds.length > 0 && (
          <div className="pt-2.5 border-t border-[#EFECE6] flex flex-wrap items-center gap-2 text-[12px] text-[#666E7A]">
            <span>Recently checked (this session):</span>
            {recentIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => void performLookup(id, { updateInput: true })}
                className="px-2 py-0.5 rounded bg-[#FAF9F7] border border-[#E5E2DC] font-mono font-medium text-[#3B4250] hover:border-[#F47721] hover:text-[#C4550C] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
              >
                {id}
              </button>
            ))}
          </div>
        )}
      </form>

      {/* Report Not Found State (Preserves Entered ID) */}
      {notFoundId && !loading && (
        <div
          role="alert"
          className="wc-card p-6 sm:p-7 border-[#E5E2DC] bg-[#FFFFFF] wc-view-enter"
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-md bg-[#FEF3F3] border border-[#F5C6C6] flex items-center justify-center shrink-0 mt-0.5">
              <XCircle className="w-4 h-4 text-[#B91C1C]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-[16px] font-bold text-[#1C2026]">
                Report Not Found
              </h2>
              <p className="mt-1 text-[14px] text-[#4B5260] leading-[1.55]">
                No maintenance report matches{' '}
                <span className="font-mono font-semibold text-[#1C2026] break-all">
                  {notFoundId}
                </span>
                . Check the report ID format (for example,{' '}
                <span className="font-mono text-[#1C2026]">WC-2026-1001</span>) and try again.
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <Banner tone="error" title="Could not look up report" onDismiss={() => setError(null)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            {/^WC-\d{4}-\d{4,6}$/i.test(queryId.trim()) && (
              <Button
                variant="secondary"
                size="sm"
                loading={loading}
                onClick={() => void performLookup(queryId)}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Try Again
              </Button>
            )}
          </div>
        </Banner>
      )}

      {!loading && !complaint && !notFoundId && !error && (
        <div className="wc-card p-8 text-center space-y-2">
          <p className="font-display text-[15.5px] font-bold text-[#1C2026]">
            Enter a report ID to view live progress
          </p>
          <p className="text-[13.5px] text-[#666E7A] max-w-md mx-auto leading-[1.55]">
            Paste the reference ID you received when submitting a report (e.g.,{' '}
            <span className="font-mono text-[#1C2026]">WC-2026-1001</span>) to view its current stage, timeline, and staff remarks.
          </p>
        </div>
      )}

      {loading && (
        <div className="wc-card p-6 sm:p-7 space-y-6">
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-7 w-72 max-w-full" />
            <Skeleton className="h-4 w-64" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        </div>
      )}

      {/* Result & Timeline */}
      {!loading && complaint && (
        <div className="space-y-6 wc-view-enter">
          <section className="wc-card p-6 sm:p-7 space-y-6">
            {/* Report Summary Header */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-[#E5E2DC]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-[13px] font-semibold text-[#C4550C] tabular-nums">
                    {complaint.complaint_id}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(complaint.complaint_id).then(() => {
                        setCopiedId(true);
                        window.setTimeout(() => setCopiedId(false), 1800);
                      }).catch(() => {});
                    }}
                    aria-label="Copy report ID"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E5E2DC] bg-[#FAF9F7] text-[11.5px] font-medium text-[#4B5260] hover:text-[#1C2026] hover:border-[#CFCBC2] transition-colors cursor-pointer"
                  >
                    {copiedId ? (
                      <>
                        <Check className="w-3 h-3 text-[#157347]" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        Copy
                      </>
                    )}
                  </button>
                  <StatusText status={complaint.status} />
                </div>
                <h2 className="mt-2 font-display text-[21px] font-bold tracking-[-0.02em] text-[#1C2026]">
                  {complaint.category}
                </h2>
                <p className="mt-1 text-[14px] text-[#4B5260]">
                  {complaint.washroom_name}
                  {complaint.washroom_code ? (
                    <span className="font-mono text-[12.5px] text-[#666E7A]">
                      {' '}
                      ({complaint.washroom_code})
                    </span>
                  ) : null}{' '}
                  &middot; {complaint.building} &middot; {complaint.floor}
                </p>
              </div>

              <div className="flex flex-wrap md:flex-col items-center md:items-end gap-2.5 shrink-0">
                <div className="flex items-center gap-2 text-[13px]">
                  <span className="text-[#666E7A]">Priority:</span>
                  <PriorityText priority={complaint.priority} />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    void performLookup(complaint.complaint_id, { silentRefresh: true })
                  }
                  disabled={refreshing}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  {refreshing ? 'Refreshing...' : 'Refresh Status'}
                </Button>
              </div>
            </div>

            {/* Status Progress */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-[12.5px] font-semibold text-[#4B5260]">Status Progress</p>
                <span className="text-[12px] text-[#666E7A]">
                  Current status:{' '}
                  <strong className="font-semibold text-[#1C2026]">{complaint.status}</strong>
                </span>
              </div>
              <p className="mb-3.5 text-[13px] text-[#4B5260] bg-[#FAF9F7] border border-[#EFECE6] rounded-md px-3.5 py-2.5">
                {STATUS_EXPLANATIONS[complaint.status]}
              </p>

              {complaint.status === 'Rejected' ? (
                <div className="space-y-3.5">
                  {/* Alternative Terminal Outcome Banner */}
                  <div className="p-4 rounded-lg bg-[#F5F4F1] border border-[#D8D4CC] flex items-start gap-3">
                    <XCircle
                      className="w-4 h-4 text-[#4B5260] mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#1C2026]">
                        Closed as Rejected (Alternative Outcome)
                      </p>
                      <p className="mt-0.5 text-[13px] text-[#4B5260] leading-[1.5]">
                        This report was closed during review and did not proceed to resolution.
                      </p>
                    </div>
                  </div>

                  {/* Reached Progression Leading to Alternative Terminal Status (Never After Resolved) */}
                  <ol
                    aria-label="Status progression prior to rejection"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                  >
                    {reachedBeforeRejection.map((step, index) => (
                      <li
                        key={step}
                        className="p-3.5 rounded-lg border bg-[#EFF7F2] border-[#CBE5D5]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11.5px] text-[#157347] tabular-nums">
                            0{index + 1}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#157347]">
                            <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                            Completed
                          </span>
                        </div>
                        <p className="mt-2 text-[13.5px] font-semibold text-[#1C2026]">{step}</p>
                      </li>
                    ))}

                    <li
                      aria-current="step"
                      className="p-3.5 rounded-lg border bg-[#F5F4F1] border-[#666E7A] ring-1 ring-[#666E7A]/25"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11.5px] font-semibold text-[#4B5260]">
                          Outcome
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#1C2026]">
                          <XCircle className="w-3 h-3" aria-hidden="true" />
                          Current
                        </span>
                      </div>
                      <p className="mt-2 text-[13.5px] font-bold text-[#1C2026]">Rejected</p>
                    </li>
                  </ol>
                </div>
              ) : (
                <ol
                  aria-label="Maintenance report progress"
                  className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  {PIPELINE_STEPS.map((step, index) => {
                    const isCurrent = index === activeStepIndex;
                    const isCompleted = index < activeStepIndex;
                    const isResolvedFinal = isCurrent && step === 'Resolved';

                    return (
                      <li
                        key={step}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`p-3.5 rounded-lg border transition-colors ${
                          isResolvedFinal
                            ? 'bg-[#EFF7F2] border-[#157347] ring-1 ring-[#157347]/30'
                            : isCurrent
                            ? 'bg-[#FFF8F3] border-[#F47721] ring-1 ring-[#F47721]/40'
                            : isCompleted
                            ? 'bg-[#EFF7F2] border-[#CBE5D5]'
                            : 'bg-[#FAF9F7] border-[#E5E2DC] border-dashed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-[11.5px] tabular-nums ${
                              isResolvedFinal || isCompleted
                                ? 'text-[#157347] font-medium'
                                : isCurrent
                                ? 'text-[#C4550C] font-semibold'
                                : 'text-[#8C939F]'
                            }`}
                          >
                            0{index + 1}
                          </span>
                          {isResolvedFinal ? (
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#157347]">
                              <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                              Current
                            </span>
                          ) : isCurrent ? (
                            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#C4550C]">
                              <span
                                aria-hidden="true"
                                className="w-1.5 h-1.5 rounded-full bg-[#F47721]"
                              />
                              Current
                            </span>
                          ) : isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#157347]">
                              <Check className="w-3 h-3 stroke-[2.5]" aria-hidden="true" />
                              Completed
                            </span>
                          ) : (
                            <span className="text-[11.5px] font-normal text-[#8C939F]">
                              Pending
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-2 text-[13.5px] ${
                            isCurrent
                              ? 'font-bold text-[#1C2026]'
                              : isCompleted
                              ? 'font-semibold text-[#1C2026]'
                              : 'font-medium text-[#78808C]'
                          }`}
                        >
                          {step}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>

            {/* Stored Complaint Details Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-5 border-t border-[#E5E2DC]">
              <div className="md:col-span-2">
                <p className="text-[12px] font-medium text-[#666E7A]">Issue Description</p>
                <p className="mt-1.5 text-[14.5px] leading-[1.65] text-[#1C2026]">
                  {complaint.description}
                </p>
              </div>
              <div className="space-y-3.5">
                <div>
                  <p className="text-[12px] font-medium text-[#666E7A]">Submitted</p>
                  <p className="mt-0.5 font-mono text-[13px] text-[#1C2026] tabular-nums">
                    {formatLocalDateTime(complaint.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-[12px] font-medium text-[#666E7A]">Last Updated</p>
                  <p className="mt-0.5 font-mono text-[13px] text-[#1C2026] tabular-nums">
                    {formatLocalDateTime(complaint.updated_at)}
                  </p>
                </div>
              </div>
            </div>

            {adminRemarks && (
              <div className="p-4 rounded-lg bg-[#FAF9F7] border border-[#E5E2DC]">
                <p className="text-[12px] font-semibold text-[#4B5260]">Administrator Remarks</p>
                <p className="mt-1 text-[14px] leading-[1.6] text-[#1C2026]">{adminRemarks}</p>
              </div>
            )}
          </section>

          {/* Status History */}
          <section className="wc-card p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
              <h3 className="font-display text-[16px] font-bold text-[#1C2026]">
                Status History
              </h3>
              <span className="text-[12px] text-[#666E7A] tabular-nums">
                {historyEntries.length} {historyEntries.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {historyEntries.length === 0 ? (
              <p className="text-[14px] text-[#666E7A]">
                No status history entries recorded yet.
              </p>
            ) : (
              <ol className="relative border-l border-[#E5E2DC] ml-2 space-y-5">
                {historyEntries.map((entry) => (
                  <li key={entry.id} className="pl-5 relative">
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#F47721] absolute -left-[4.5px] top-2"
                    />
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-[14px] font-semibold text-[#1C2026]">
                        {entry.previous_status ? (
                          <>
                            <span className="font-medium text-[#666E7A]">
                              {entry.previous_status}
                            </span>
                            <span aria-hidden="true" className="mx-1.5 text-[#9CA3AF]">
                              &rarr;
                            </span>
                            <span>{entry.new_status}</span>
                          </>
                        ) : (
                          <span>{entry.new_status}</span>
                        )}
                      </p>
                      <span className="font-mono text-[12px] text-[#666E7A] tabular-nums">
                        {formatLocalDateTime(entry.created_at)}
                      </span>
                    </div>
                    {entry.remarks && entry.remarks.trim() && (
                      <p className="mt-1 text-[13.5px] text-[#4B5260] leading-[1.55]">
                        {entry.remarks}
                      </p>
                    )}
                    {entry.updated_by && (
                      <p className="mt-1 text-[12px] text-[#757D8A]">
                        Updated by {entry.updated_by}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
