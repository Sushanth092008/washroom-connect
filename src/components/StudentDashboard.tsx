import { ArrowRight, ChevronRight, RefreshCw, ShieldAlert } from 'lucide-react';
import type { DashboardStats } from '../types/washroom';
import { formatShortDate, PriorityText, StatusText } from './BrandMark';
import { Banner, Button, Skeleton } from './ui';

interface StudentDashboardProps {
  stats: DashboardStats | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onGoLocator: (building?: string) => void;
  onGoReport: (category?: string) => void;
  onGoTrack: (complaintId?: string) => void;
}

export function StudentDashboard({
  stats,
  loading,
  error,
  onRefresh,
  onGoLocator,
  onGoReport,
  onGoTrack,
}: StudentDashboardProps) {
  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="flex gap-2.5">
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-9 w-32" />
          </div>
        </div>
        <div className="wc-card grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E2DC]">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="p-5 space-y-2.5">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-7 w-14" />
              <Skeleton className="h-3 w-20" />
            </div>
          ))}
        </div>
        <div className="wc-card grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E2DC]">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="px-5 py-4 space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3.5 w-48" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-5 wc-card p-5 space-y-3.5">
            <Skeleton className="h-5 w-36" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
          <div className="xl:col-span-7 wc-card p-5 space-y-3.5">
            <Skeleton className="h-5 w-40" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-xl mx-auto py-8 space-y-4">
        <Banner tone="error" title="Could not load dashboard">
          {error}
        </Banner>
        <div>
          <Button variant="primary" onClick={onRefresh}>
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!stats) return null;

  const operationalPct =
    stats.total_washrooms > 0
      ? Math.round((stats.operational_washrooms / stats.total_washrooms) * 100)
      : null;

  const resolutionPct =
    stats.total_complaints > 0
      ? Math.round((stats.resolved_complaints / stats.total_complaints) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Page Heading & Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
            Student Dashboard
          </h1>
          <p className="mt-1 text-[14px] text-[#666E7A]">
            Campus washroom availability and maintenance reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            variant="secondary"
            size="md"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh dashboard statistics"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button variant="secondary" size="md" onClick={() => onGoLocator()}>
            Washroom Locator
          </Button>
          <Button variant="primary" size="md" onClick={() => onGoReport()}>
            Report an Issue
          </Button>
        </div>
      </div>

      {/* Active Critical / Safety Alert (Excludes Resolved & Rejected) */}
      {stats.critical_safety_complaints > 0 && (
        <div
          role="status"
          className="rounded-lg border border-[#B91C1C]/25 bg-[#FEF3F3] px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-[#B91C1C] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-[13.5px] text-[#8E1919]">
              <span className="font-semibold">
                {stats.critical_safety_complaints} active safety or critical{' '}
                {stats.critical_safety_complaints === 1 ? 'report' : 'reports'}
              </span>{' '}
              currently open across campus (door locks, slippery floors, or critical priority).
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onGoLocator()}
            className="self-start sm:self-auto shrink-0"
          >
            Check Washroom Status
          </Button>
        </div>
      )}

      {/* Unified Statistics Strip */}
      <section aria-label="Campus summary statistics" className="wc-card overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-px bg-[#DFDCD5]">
          <div className="bg-[#FFFFFF] px-4 sm:px-6 py-4 sm:py-5">
            <p className="text-[12.5px] font-medium text-[#666E7A]">Washrooms Listed</p>
            <p className="mt-2 font-mono text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#1C2026] tabular-nums">
              {stats.total_washrooms}
            </p>
            <p className="mt-1 text-[12px] text-[#157347] font-medium tabular-nums">
              {stats.operational_washrooms} operational
            </p>
          </div>

          <div className="bg-[#FFFFFF] px-4 sm:px-6 py-4 sm:py-5">
            <p className="text-[12.5px] font-medium text-[#666E7A]">Campus Buildings</p>
            <p className="mt-2 font-mono text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#1C2026] tabular-nums">
              {stats.total_buildings}
            </p>
            <p className="mt-1 text-[12px] text-[#666E7A]">Campus blocks</p>
          </div>

          <div className="bg-[#FFFFFF] px-4 sm:px-6 py-4 sm:py-5">
            <p className="text-[12.5px] font-medium text-[#666E7A]">Total Reports</p>
            <p className="mt-2 font-mono text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#1C2026] tabular-nums">
              {stats.total_complaints}
            </p>
            <p className="mt-1 text-[12px] text-[#666E7A]">10 issue categories</p>
          </div>

          <div className="bg-[#FFFFFF] px-4 sm:px-6 py-4 sm:py-5">
            <p className="text-[12.5px] font-medium text-[#666E7A]">Open Reports</p>
            <p className="mt-2 font-mono text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#F47721] tabular-nums">
              {stats.pending_complaints}
            </p>
            <p className="mt-1 text-[12px] text-[#666E7A] tabular-nums">
              {stats.in_progress_complaints} in progress
            </p>
          </div>

          <div className="bg-[#FFFFFF] px-4 sm:px-6 py-4 sm:py-5 col-span-2 sm:col-span-2 lg:col-span-1">
            <p className="text-[12.5px] font-medium text-[#666E7A]">Resolved</p>
            <p className="mt-2 font-mono text-[24px] sm:text-[26px] font-semibold tracking-tight text-[#157347] tabular-nums">
              {stats.resolved_complaints}
            </p>
            <p className="mt-1 text-[12px] text-[#666E7A]">Completed</p>
          </div>
        </div>
      </section>

      {/* Operational Health & Resolution Progress */}
      <section aria-label="Facility health metrics" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="wc-card p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-[#1C2026]">Operational Availability</p>
              <p className="text-[12px] text-[#666E7A]">
                Fully &ldquo;Operational&rdquo; washrooms out of {stats.total_washrooms} active
              </p>
            </div>
            <span className="font-mono text-[18px] font-bold text-[#157347] tabular-nums">
              {operationalPct !== null ? `${operationalPct}%` : '—'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#F4F2EE] overflow-hidden">
            <div
              className="h-full bg-[#157347] rounded-full transition-all duration-300"
              style={{ width: `${operationalPct ?? 0}%` }}
            />
          </div>
        </div>

        <div className="wc-card p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-[#1C2026]">Complaint Resolution Rate</p>
              <p className="text-[12px] text-[#666E7A]">
                {stats.resolved_complaints} resolved of {stats.total_complaints} submitted reports
              </p>
            </div>
            <span className="font-mono text-[18px] font-bold text-[#F47721] tabular-nums">
              {resolutionPct !== null ? `${resolutionPct}%` : '—'}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#F4F2EE] overflow-hidden">
            <div
              className="h-full bg-[#F47721] rounded-full transition-all duration-300"
              style={{ width: `${resolutionPct ?? 0}%` }}
            />
          </div>
        </div>
      </section>

      {/* Compact Quick Actions Bar */}
      <section aria-label="Quick actions" className="wc-card overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#E5E2DC]">
          <button
            type="button"
            onClick={() => onGoLocator()}
            className="px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors duration-150 flex items-center justify-between gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#1C2026] group-hover:text-[#F47721] transition-colors duration-150">
                Find a Washroom
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#666E7A] truncate">
                Filter by building, floor, and facilities
              </p>
            </div>
            <ArrowRight
              className="w-4 h-4 text-[#78808C] group-hover:text-[#F47721] group-hover:translate-x-0.5 transition-[color,transform] duration-150 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onGoReport()}
            className="px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors duration-150 flex items-center justify-between gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#1C2026] group-hover:text-[#F47721] transition-colors duration-150">
                Report an Issue
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#666E7A] truncate">
                Log a fixture, hygiene, or safety problem
              </p>
            </div>
            <ArrowRight
              className="w-4 h-4 text-[#78808C] group-hover:text-[#F47721] group-hover:translate-x-0.5 transition-[color,transform] duration-150 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onGoTrack('WC-2026-1001')}
            className="px-5 py-3.5 text-left hover:bg-[#FAF9F7] transition-colors duration-150 flex items-center justify-between gap-3 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#1C2026] group-hover:text-[#F47721] transition-colors duration-150">
                Track a Report
              </p>
              <p className="mt-0.5 text-[12.5px] text-[#666E7A] truncate">
                Check status by report ID (e.g., WC-2026-1001)
              </p>
            </div>
            <ArrowRight
              className="w-4 h-4 text-[#78808C] group-hover:text-[#F47721] group-hover:translate-x-0.5 transition-[color,transform] duration-150 shrink-0"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* Main Content Split: Campus Buildings & Recent Reports */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Campus Buildings */}
        <section className="xl:col-span-5 wc-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E2DC] flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
              Campus Buildings
            </h2>
            <span className="text-[12px] text-[#666E7A] tabular-nums">
              {stats.building_summary.length}{' '}
              {stats.building_summary.length === 1 ? 'building' : 'buildings'}
            </span>
          </div>
          <div className="divide-y divide-[#E5E2DC]">
            {stats.building_summary.map((b) => (
              <button
                key={b.building}
                type="button"
                onClick={() => onGoLocator(b.building)}
                className="w-full text-left px-5 py-4 hover:bg-[#FAF9F7] transition-colors duration-150 flex items-center justify-between gap-4 group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[14.5px] font-semibold tracking-[-0.01em] text-[#1C2026] group-hover:text-[#F47721] transition-colors duration-150 truncate">
                    {b.building}
                  </p>
                  <p className="mt-1 text-[12px] text-[#757D8A] truncate">
                    {b.floors.join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-[108px] text-right tabular-nums">
                    <p className="text-[13px] font-medium text-[#1C2026]">
                      {b.washroom_count} {b.washroom_count === 1 ? 'washroom' : 'washrooms'}
                    </p>
                    <p
                      className={`mt-1 text-[12px] font-medium ${
                        b.open_complaints > 0 ? 'text-[#A16207]' : 'text-[#157347]'
                      }`}
                    >
                      {b.open_complaints > 0
                        ? `${b.open_complaints} open`
                        : 'No open reports'}
                    </p>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-[#8C939F] group-hover:text-[#1C2026] transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Recent Reports Table */}
        <section className="xl:col-span-7 wc-card overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E5E2DC] flex items-center justify-between gap-2">
            <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
              Your Recent Reports
            </h2>
            <button
              type="button"
              onClick={() => onGoTrack()}
              className="inline-flex items-center gap-1 text-[13px] font-medium text-[#DC6412] hover:text-[#B8510B] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:underline"
            >
              Track a Report
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {stats.recent_complaints.length === 0 ? (
            <div className="p-10 text-center text-[14px] text-[#666E7A]">
              No maintenance reports have been submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-[11.5px] font-semibold text-[#666E7A]">
                    <th className="py-3 pl-5 pr-3 whitespace-nowrap">Report ID</th>
                    <th className="py-3 px-3">Issue &amp; Location</th>
                    <th className="py-3 px-3 whitespace-nowrap">Priority</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC]">
                  {stats.recent_complaints.map((c) => (
                    <tr
                      key={c.complaint_id}
                      tabIndex={0}
                      role="button"
                      onClick={() => onGoTrack(c.complaint_id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onGoTrack(c.complaint_id);
                        }
                      }}
                      className="group hover:bg-[#FAF9F7] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:bg-[#FFF6EE]"
                    >
                      <td className="py-4 pl-5 pr-3 align-top whitespace-nowrap">
                        <span className="font-mono text-[12.5px] font-semibold text-[#C4550C] group-hover:underline underline-offset-4 tabular-nums">
                          {c.complaint_id}
                        </span>
                      </td>
                      <td className="py-4 px-3 align-top min-w-[210px]">
                        <p className="text-[13.5px] font-semibold text-[#1C2026] leading-[1.4]">
                          {c.category}
                        </p>
                        <p className="mt-1 text-[12px] text-[#666E7A] leading-[1.4] tabular-nums">
                          {c.building} &middot; {c.floor} &middot; {formatShortDate(c.created_at)}
                        </p>
                      </td>
                      <td className="py-4 px-3 align-top whitespace-nowrap">
                        <PriorityText priority={c.priority} />
                      </td>
                      <td className="py-4 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <StatusText status={c.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Unobtrusive Sample Data Notice */}
      <p className="text-[12px] text-[#78808C]">
        Note: Building listings and washroom records shown above are sample demonstration data.
      </p>
    </div>
  );
}
