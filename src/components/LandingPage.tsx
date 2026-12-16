import { useEffect, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { DashboardStats } from '../types/washroom';
import { TEN_OBSERVATIONS } from '../types/washroom';
import { BrandMark } from './BrandMark';
import { Button } from './ui';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'locator'
  | 'report'
  | 'tracking'
  | 'feedback'
  | 'admin'
  | 'docs';

interface LandingPageProps {
  stats: DashboardStats | null;
  statsLoading?: boolean;
  statsError?: string | null;
  activeRoute?: AppRoute;
  onNavigate: (route: AppRoute, options?: { category?: string }) => void;
}

const HERO_IMAGE = '/src/assets/images/hero_campus_facility_1796207289786.jpg';
const CAMPUS_IMAGE = '/src/assets/images/campus_academic_blocks_1796207290526.jpg';

export function LandingPage({
  stats,
  statsLoading = false,
  statsError = null,
  activeRoute = 'landing',
  onNavigate,
}: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [campusImgFailed, setCampusImgFailed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!mobileNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen]);

  const handleNav = (route: AppRoute) => {
    setMobileNavOpen(false);
    onNavigate(route);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#1C2026] overflow-x-hidden">
      {/* Top Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E2DC]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] rounded-md cursor-pointer"
          >
            <BrandMark />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1.5 lg:gap-2 text-[14px] font-medium"
          >
            {(
              [
                ['dashboard', 'Dashboard'],
                ['locator', 'Locator'],
                ['tracking', 'Track a Report'],
                ['feedback', 'Feedback'],
                ['admin', 'Admin'],
              ] as Array<[AppRoute, string]>
            ).map(([target, label]) => (
              <button
                key={target}
                type="button"
                aria-current={activeRoute === target ? 'page' : undefined}
                onClick={() => handleNav(target)}
                className="wc-nav-link whitespace-nowrap shrink-0 cursor-pointer"
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              variant="primary"
              size="md"
              onClick={() => handleNav('report')}
              className="h-9 px-2.5 sm:px-4 text-[12.5px] sm:text-[13.5px]"
            >
              <span className="sm:hidden">Report</span>
              <span className="hidden sm:inline">Report an Issue</span>
            </Button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              className="md:hidden p-2 rounded-md text-[#1C2026] hover:bg-[#F4F2EE] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        {mobileNavOpen && (
          <nav
            aria-label="Mobile navigation"
            className="md:hidden border-t border-[#E5E2DC] bg-[#FFFFFF] px-5 py-3 space-y-1 wc-view-enter"
          >
            {(
              [
                ['dashboard', 'Student Dashboard'],
                ['locator', 'Washroom Locator'],
                ['tracking', 'Track a Report'],
                ['feedback', 'Visitor Feedback'],
                ['admin', 'Admin Console'],
                ['docs', 'Flask Setup & Docs'],
              ] as Array<[AppRoute, string]>
            ).map(([target, label]) => (
              <button
                key={target}
                type="button"
                onClick={() => handleNav(target)}
                className="w-full text-left px-3 py-2.5 text-[14px] font-medium text-[#1C2026] hover:bg-[#FAF9F7] rounded-md transition-colors cursor-pointer"
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main>
        {/* Hero Section — Clean Warm-White Surface */}
        <section className="bg-[#FAF9F7] border-b border-[#E5E2DC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 pt-12 pb-14 lg:pt-16 lg:pb-18">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-[13px] font-semibold text-[#DC6412]">
                  Find. Check. Report.
                </p>
                <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.35rem)] font-bold tracking-[-0.03em] leading-[1.08] text-[#1C2026] max-w-xl">
                  Campus Washroom Facilities, Made Easier.
                </h1>
                <p className="mt-5 text-[16px] leading-[1.65] text-[#4B5260] max-w-[52ch]">
                  Find washrooms by building and floor, check which facilities are working, and
                  report maintenance problems directly to campus staff.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={() => handleNav('locator')}
                    className="group"
                  >
                    Find a Washroom
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => handleNav('report')}
                  >
                    Report an Issue
                  </Button>
                  <Button
                    variant="tertiary"
                    size="lg"
                    onClick={() => handleNav('dashboard')}
                    className="px-3 text-[#4B5260]"
                  >
                    Student Dashboard
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] lg:min-h-[360px] rounded-lg overflow-hidden border border-[#E5E2DC] bg-[#FFFFFF]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Campus academic corridor with clear washroom wayfinding signage"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover object-center min-h-[280px] lg:min-h-[360px]"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[280px] flex flex-col items-center justify-center p-8 bg-[#FFFFFF] text-center">
                      <p className="font-display text-[17px] font-bold text-[#1C2026]">
                        Building &rarr; Floor &rarr; Washroom
                      </p>
                      <p className="text-[14px] text-[#666E7A] mt-1.5 max-w-sm leading-[1.6]">
                        Check washroom locations, accessibility details, and open maintenance reports across campus.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Campus Overview Strip */}
            <div className="mt-12 bg-[#FFFFFF] border border-[#E5E2DC] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E2DC] overflow-hidden">
              <button
                type="button"
                onClick={() => handleNav('locator')}
                className="p-5 sm:p-6 text-left hover:bg-[#FAF9F7] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
              >
                <p className="text-[13px] font-medium text-[#666E7A]">Washrooms Listed</p>
                <p className="mt-2 font-mono text-[28px] font-semibold tracking-tight text-[#1C2026] tabular-nums">
                  {stats ? stats.total_washrooms : '—'}
                </p>
                <p className="mt-1 text-[12.5px] text-[#157347] font-medium">
                  {stats
                    ? `${stats.operational_washrooms} operational`
                    : statsError
                    ? 'Status unavailable'
                    : statsLoading
                    ? 'Loading...'
                    : '—'}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleNav('locator')}
                className="p-5 sm:p-6 text-left hover:bg-[#FAF9F7] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
              >
                <p className="text-[13px] font-medium text-[#666E7A]">Sample Buildings</p>
                <p className="mt-2 font-mono text-[28px] font-semibold tracking-tight text-[#1C2026] tabular-nums">
                  {stats ? stats.total_buildings : '—'}
                </p>
                <p className="mt-1 text-[12.5px] text-[#666E7A]">Organized by block and floor</p>
              </button>
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="p-5 sm:p-6 text-left hover:bg-[#FAF9F7] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
              >
                <p className="text-[13px] font-medium text-[#666E7A]">Open Reports</p>
                <p className="mt-2 font-mono text-[28px] font-semibold tracking-tight text-[#F47721] tabular-nums">
                  {stats ? stats.pending_complaints : '—'}
                </p>
                <p className="mt-1 text-[12.5px] text-[#666E7A]">
                  {stats
                    ? `${stats.critical_safety_complaints} safety priority`
                    : 'Current status'}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleNav('tracking')}
                className="p-5 sm:p-6 text-left hover:bg-[#FAF9F7] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F47721]"
              >
                <p className="text-[13px] font-medium text-[#666E7A]">Resolved Reports</p>
                <p className="mt-2 font-mono text-[28px] font-semibold tracking-tight text-[#157347] tabular-nums">
                  {stats ? stats.resolved_complaints : '—'}
                </p>
                <p className="mt-1 text-[12.5px] text-[#666E7A]">Updated by campus staff</p>
              </button>
            </div>
            <p className="mt-3 text-[12px] text-[#666E7A]">
              Campus buildings and washroom entries shown here are sample demonstration records.
            </p>
          </div>
        </section>

        {/* How It Works — Find · Check · Report */}
        <section className="bg-[#FFFFFF] border-b border-[#E5E2DC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-16 lg:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-xl">
                <p className="text-[13px] font-semibold text-[#DC6412]">How it works</p>
                <h2 className="mt-1.5 font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] text-[#1C2026]">
                  Find a washroom, check what works, and report problems
                </h2>
              </div>
              <Button variant="secondary" size="md" onClick={() => handleNav('dashboard')}>
                Student Dashboard
              </Button>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="wc-card-interactive p-6 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[12px] font-medium text-[#DC6412]">01. Find</span>
                  <h3 className="mt-3 font-display text-[18px] font-bold text-[#1C2026]">
                    Search by building and floor
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4B5260]">
                    Filter washrooms by academic block, floor level, gender category, or wheelchair
                    access before heading over.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#E5E2DC]">
                  <button
                    type="button"
                    onClick={() => handleNav('locator')}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#DC6412] hover:text-[#B8510B] transition-colors group cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    Open Locator
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              <div className="wc-card-interactive p-6 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[12px] font-medium text-[#157347]">02. Check</span>
                  <h3 className="mt-3 font-display text-[18px] font-bold text-[#1C2026]">
                    See facilities and status
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4B5260]">
                    Check whether a washroom is open, see available fixtures like mirrors, soap,
                    jet sprays, and cubicle hooks, and view any open maintenance issues.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#E5E2DC]">
                  <button
                    type="button"
                    onClick={() => handleNav('locator')}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1C2026] hover:text-[#DC6412] transition-colors group cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    Browse Washrooms
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>

              <div className="wc-card-interactive p-6 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-[12px] font-medium text-[#DC6412]">03. Report</span>
                  <h3 className="mt-3 font-display text-[18px] font-bold text-[#1C2026]">
                    Submit and follow up
                  </h3>
                  <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4B5260]">
                    Log broken fixtures, safety hazards, or missing supplies in under a minute and
                    use your report ID to follow repair progress.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-[#E5E2DC]">
                  <button
                    type="button"
                    onClick={() => handleNav('report')}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#DC6412] hover:text-[#B8510B] transition-colors group cursor-pointer focus-visible:outline-none focus-visible:underline"
                  >
                    Report an Issue
                    <ArrowRight
                      className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Everyday Campus Use — Directory & Workflow */}
        <section className="bg-[#FAF9F7] border-b border-[#E5E2DC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-16 lg:py-20">
            <div className="max-w-2xl">
              <h2 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] text-[#1C2026]">
                Built for everyday campus use
              </h2>
              <p className="mt-2.5 text-[15px] leading-[1.65] text-[#4B5260]">
                Instead of informal complaints that go untracked, every report is tied to a
                specific washroom, assigned a tracking ID, and updated by campus staff as work
                progresses.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-7 wc-card p-7 sm:p-8 flex flex-col justify-between">
                <div>
                  <p className="text-[12.5px] font-semibold text-[#666E7A]">Campus Directory</p>
                  <h3 className="mt-2.5 font-display text-[21px] font-bold text-[#1C2026]">
                    Organized by Building &rarr; Floor &rarr; Washroom
                  </h3>
                  <p className="mt-2.5 text-[14.5px] leading-[1.65] text-[#4B5260] max-w-xl">
                    Each washroom page lists accessibility details, gender designation, available
                    facilities, and any unresolved maintenance reports so students know what to
                    expect.
                  </p>
                </div>
                <div className="mt-6">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => handleNav('locator')}
                    className="group"
                  >
                    Open Washroom Locator
                    <ArrowRight
                      className="w-4 h-4 text-[#F47721] transition-transform duration-150 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Button>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-lg overflow-hidden border border-[#E5E2DC] bg-[#FFFFFF]">
                {!campusImgFailed ? (
                  <img
                    src={CAMPUS_IMAGE}
                    alt="Academic campus buildings arranged around an open walkway"
                    referrerPolicy="no-referrer"
                    onError={() => setCampusImgFailed(true)}
                    className="w-full h-full object-cover object-center min-h-[240px]"
                  />
                ) : (
                  <div className="h-full min-h-[240px] p-7 flex flex-col justify-center bg-[#FFFFFF]">
                    <p className="font-display font-semibold text-[#1C2026]">4 Sample Campus Buildings</p>
                    <p className="text-[14px] text-[#666E7A] mt-1.5 leading-[1.6]">
                      Academic Block A, Engineering Wing B, Central Library Complex, and Science &amp; Labs Pavilion.
                    </p>
                  </div>
                )}
              </div>

              <div className="lg:col-span-4 wc-card p-6">
                <p className="text-[12.5px] font-semibold text-[#B91C1C]">Safety Priority</p>
                <h3 className="mt-2 font-display text-[17px] font-bold text-[#1C2026]">
                  Hazards flagged automatically
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#4B5260]">
                  Slippery floors and malfunctioning door locks are automatically raised to high or
                  critical priority so maintenance teams see them first.
                </p>
              </div>

              <div className="lg:col-span-4 wc-card p-6">
                <p className="text-[12.5px] font-semibold text-[#DC6412]">Report Tracking</p>
                <h3 className="mt-2 font-display text-[17px] font-bold text-[#1C2026]">
                  Follow status with a report ID
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#4B5260]">
                  Every submission generates an ID such as{' '}
                  <span className="font-mono text-[#1C2026] font-medium">WC-2026-1001</span> so you
                  can check status updates and staff notes anytime.
                </p>
              </div>

              <div className="lg:col-span-4 wc-card p-6">
                <p className="text-[12.5px] font-semibold text-[#157347]">Campus Staff</p>
                <h3 className="mt-2 font-display text-[17px] font-bold text-[#1C2026]">
                  Dedicated admin console
                </h3>
                <p className="mt-2 text-[14px] leading-[1.6] text-[#4B5260]">
                  Administrators sign in to filter incoming reports by building, floor, or
                  priority, add repair notes, and keep washroom details current.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Understanding Campus Washroom Challenges */}
        <section className="bg-[#FFFFFF] border-b border-[#E5E2DC]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-16 lg:py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="max-w-2xl">
                <h2 className="font-display text-[26px] sm:text-[30px] font-bold tracking-[-0.02em] text-[#1C2026]">
                  Understanding Campus Washroom Challenges
                </h2>
                <p className="mt-2.5 text-[15px] leading-[1.65] text-[#4B5260]">
                  Based on our campus research, we identified ten facility and maintenance
                  challenges. Washroom Connect provides a centralized platform for students to
                  report and track these issues.
                </p>
              </div>
              <Button
                variant="primary"
                size="md"
                onClick={() => handleNav('report')}
                className="self-start md:self-auto group"
              >
                Report an Issue
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Button>
            </div>

            <div className="mt-9 grid grid-cols-1 md:grid-cols-2 gap-4">
              {TEN_OBSERVATIONS.map((cat) => (
                <div
                  key={cat.id}
                  className={`rounded-lg p-5 border transition-colors duration-150 ${
                    cat.isPrimaryObservation
                      ? 'bg-[#FFF8F3] border-[#F47721]/40'
                      : 'bg-[#FAF9F7]/60 border-[#E5E2DC] hover:border-[#CFCBC2]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] font-mono text-[#666E7A]">
                      Issue Category {String(cat.id).padStart(2, '0')}
                      {cat.isPrimaryObservation ? (
                        <span className="text-[#C4550C] font-semibold">
                          {' '}
                          &middot; Primary Research Finding
                        </span>
                      ) : null}
                      {cat.isSafetyConcern ? (
                        <span className="text-[#B91C1C] font-medium"> &middot; Safety Priority</span>
                      ) : null}
                    </p>
                    <span className="text-[12px] font-medium text-[#666E7A] whitespace-nowrap">
                      Recommended Priority: {cat.suggestedPriority}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-[15.5px] font-bold text-[#1C2026]">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-[13.5px] leading-[1.6] text-[#4B5260]">
                    {cat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Bottom CTA Strip */}
        <section className="bg-[#FAF9F7]">
          <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-14">
            <div className="wc-card p-7 sm:p-9 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-xl">
                <h2 className="font-display text-[22px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#1C2026]">
                  Need a washroom or spotted a maintenance issue?
                </h2>
                <p className="mt-2 text-[14.5px] leading-[1.6] text-[#4B5260]">
                  Check nearby campus blocks, submit a new report, or follow up on an existing ID.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <Button variant="primary" size="lg" onClick={() => handleNav('locator')}>
                  Find a Washroom
                </Button>
                <Button variant="secondary" size="lg" onClick={() => handleNav('tracking')}>
                  Track a Report
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5E2DC] bg-[#FFFFFF]">
        <div className="max-w-[1200px] mx-auto px-5 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-[#E5E2DC]">
            <div className="md:col-span-5 space-y-2.5">
              <BrandMark />
              <p className="text-[13.5px] text-[#4B5260] max-w-sm leading-[1.6]">
                Find. Check. Report. — Campus washroom directory and maintenance reporting for
                students and facility staff.
              </p>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[#1C2026]">Student</p>
              <ul className="space-y-2 text-[13.5px] text-[#666E7A]">
                <li>
                  <button type="button" onClick={() => handleNav('dashboard')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Student Dashboard
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('locator')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Washroom Locator
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('report')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Report an Issue
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('tracking')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Track a Report
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('feedback')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Visitor Feedback
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[#1C2026]">Administration</p>
              <ul className="space-y-2 text-[13.5px] text-[#666E7A]">
                <li>
                  <button type="button" onClick={() => handleNav('admin')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Admin Console
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => handleNav('docs')} className="hover:text-[#1C2026] transition-colors cursor-pointer">
                    Flask Setup &amp; Docs
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[#1C2026]">Academic Project</p>
              <p className="text-[13px] text-[#666E7A] leading-[1.6]">
                B.Tech CSE Introduction to Problem Solving (IPS) Project. Built with React,
                Python Flask, and SQLite using sample demonstration campus data.
              </p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[12.5px] text-[#666E7A]">
            <span>&copy; {new Date().getFullYear()} Washroom Connect</span>
            <span>Find. Check. Report.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
