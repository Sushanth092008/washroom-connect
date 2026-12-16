/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Compass,
  FileWarning,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import type { AdminUser, DashboardStats, Washroom } from './types/washroom';
import { AcademicDocsView } from './components/AcademicDocsView';
import { AdminConsole } from './components/AdminConsole';
import { BrandMark } from './components/BrandMark';
import { ComplaintTracking } from './components/ComplaintTracking';
import { IssueReportForm } from './components/IssueReportForm';
import { LandingPage, type AppRoute } from './components/LandingPage';
import { StudentDashboard } from './components/StudentDashboard';
import { VisitorFeedbackForm } from './components/VisitorFeedbackForm';
import { WashroomCareChatbot } from './components/WashroomCareChatbot';
import { WashroomLocator } from './components/WashroomLocator';
import { Button } from './components/ui';

const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'Home',
  dashboard: 'Student Dashboard',
  locator: 'Washroom Locator',
  report: 'Report an Issue',
  tracking: 'Track a Report',
  feedback: 'Visitor Feedback',
  admin: 'Admin Console',
  docs: 'Flask Setup & Docs',
};

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);

  // Cross-module contextual handoffs
  const [locatorBuilding, setLocatorBuilding] = useState('');
  const [reportWashroom, setReportWashroom] = useState<Washroom | null>(null);
  const [reportCategory, setReportCategory] = useState('');
  const [trackComplaintId, setTrackComplaintId] = useState('');
  const [dataVersion, setDataVersion] = useState(0);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await api.getDashboardStats();
      setStats(data);
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Unable to load campus facility data.');
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const handleDataMutated = useCallback(() => {
    setDataVersion((v) => v + 1);
    void loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const navigate = (
    target: AppRoute,
    options?: {
      building?: string;
      washroom?: Washroom | null;
      category?: string;
      complaintId?: string;
    }
  ) => {
    if (options?.building !== undefined) setLocatorBuilding(options.building);
    if (options?.washroom !== undefined) setReportWashroom(options.washroom);
    if (options?.category !== undefined) setReportCategory(options.category);
    if (options?.complaintId !== undefined) setTrackComplaintId(options.complaintId);
    setRoute(target);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route === 'landing') {
    return (
      <>
        <LandingPage
          stats={stats}
          statsLoading={statsLoading}
          statsError={statsError}
          onNavigate={(nextRoute, opts) =>
            navigate(nextRoute, {
              category: opts?.category ?? '',
              washroom: null,
            })
          }
        />
        <WashroomCareChatbot stats={stats} onNavigate={navigate} />
      </>
    );
  }

  const studentNavItems: Array<{
    id: AppRoute;
    label: string;
    shortLabel: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Student Dashboard', shortLabel: 'Home', icon: LayoutDashboard },
    { id: 'locator', label: 'Washroom Locator', shortLabel: 'Locator', icon: Compass },
    { id: 'report', label: 'Report an Issue', shortLabel: 'Report', icon: FileWarning },
    { id: 'tracking', label: 'Track a Report', shortLabel: 'Track', icon: Search },
    { id: 'feedback', label: 'Visitor Feedback', shortLabel: 'Feedback', icon: Star },
  ];

  const renderSidebarNavButton = (
    item: { id: AppRoute; label: string; icon: typeof LayoutDashboard },
    options?: { mobile?: boolean; secondary?: boolean }
  ) => {
    const Icon = item.icon;
    const active = route === item.id;
    const mobile = options?.mobile ?? false;
    const secondary = options?.secondary ?? false;
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() =>
          navigate(item.id, item.id === 'report' ? { category: '', washroom: null } : undefined)
        }
        className={`w-full flex items-center gap-2.5 px-3 ${
          mobile ? 'py-2.5' : 'py-2'
        } ${
          secondary ? 'text-[13px]' : 'text-[13.5px]'
        } rounded-md transition-[background-color,color,box-shadow] duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
          active
            ? 'bg-[#FFF6EE] text-[#C4550C] font-semibold shadow-[inset_0_0_0_1px_rgba(244,119,33,0.2)]'
            : secondary
            ? 'bg-transparent text-[#666E7A] font-medium hover:text-[#1C2026] hover:bg-[#FAF9F7]'
            : 'bg-transparent text-[#3B4250] font-medium hover:text-[#1C2026] hover:bg-[#FAF9F7]'
        }`}
      >
        <Icon
          className={`w-4 h-4 shrink-0 transition-colors duration-150 ${
            active ? 'text-[#F47721]' : secondary ? 'text-[#8C939F]' : 'text-[#78808C]'
          }`}
          aria-hidden="true"
        />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#1C2026] flex">
      {/* Desktop Sidebar (244px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[244px] lg:fixed lg:inset-y-0 bg-[#FFFFFF] border-r border-[#E5E2DC]">
        <div className="h-15 px-5 flex items-center border-b border-[#E5E2DC]">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] rounded-md cursor-pointer"
          >
            <BrandMark />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-6 overflow-y-auto" aria-label="Workspace navigation">
          <div className="space-y-1">
            <p className="px-3 mb-2 text-[11.5px] font-semibold text-[#78808C]">
              Student
            </p>
            {studentNavItems.map((item) => renderSidebarNavButton(item))}
          </div>

          <div className="pt-5 border-t border-[#ECEAE4] space-y-1">
            <p className="px-3 mb-2 text-[11px] font-medium text-[#8C939F]">
              Administration
            </p>
            {renderSidebarNavButton(
              {
                id: 'admin',
                label: adminUser ? 'Admin Console (Signed In)' : 'Admin Console',
                icon: ShieldCheck,
              },
              { secondary: true }
            )}
          </div>
        </nav>

        <div className="p-3 border-t border-[#E5E2DC] space-y-1">
          <button
            type="button"
            aria-current={route === 'docs' ? 'page' : undefined}
            onClick={() => navigate('docs')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] rounded-md transition-[background-color,color,box-shadow] duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
              route === 'docs'
                ? 'bg-[#FFF6EE] text-[#C4550C] font-semibold shadow-[inset_0_0_0_1px_rgba(244,119,33,0.2)]'
                : 'font-medium text-[#666E7A] hover:text-[#1C2026] hover:bg-[#FAF9F7]'
            }`}
          >
            <BookOpen
              className={`w-4 h-4 shrink-0 ${route === 'docs' ? 'text-[#F47721]' : 'text-[#8C939F]'}`}
              aria-hidden="true"
            />
            <span className="truncate">Flask Setup &amp; Docs</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#666E7A] hover:text-[#1C2026] hover:bg-[#FAF9F7] rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
          >
            <Home className="w-4 h-4 shrink-0 text-[#8C939F]" aria-hidden="true" />
            <span>Home</span>
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-[#1C2026]/35"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] bg-[#FFFFFF] h-full flex flex-col border-r border-[#E5E2DC] z-10 wc-modal-enter">
            <div className="h-15 px-5 flex items-center justify-between border-b border-[#E5E2DC]">
              <BrandMark />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-2 rounded-md text-[#666E7A] hover:text-[#1C2026] hover:bg-[#FAF9F7] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
              <div className="space-y-1">
                <p className="px-3 mb-1.5 text-[11.5px] font-semibold text-[#78808C]">
                  Student
                </p>
                {studentNavItems.map((item) => renderSidebarNavButton(item, { mobile: true }))}
              </div>
              <div className="pt-4 border-t border-[#ECEAE4] space-y-1">
                <p className="px-3 mb-1.5 text-[11px] font-medium text-[#8C939F]">
                  Administration
                </p>
                {renderSidebarNavButton(
                  { id: 'admin', label: 'Admin Console', icon: ShieldCheck },
                  { mobile: true, secondary: true }
                )}
              </div>
              <div className="pt-4 border-t border-[#E5E2DC] space-y-1">
                <button
                  type="button"
                  onClick={() => navigate('docs')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-[14px] rounded-md ${
                    route === 'docs'
                      ? 'bg-[#FFF6EE] text-[#C4550C] font-semibold'
                      : 'font-medium text-[#4B5260] hover:bg-[#FAF9F7]'
                  }`}
                >
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span>Flask Setup &amp; Docs</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('landing')}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[14px] font-medium text-[#666E7A] hover:bg-[#FAF9F7] rounded-md"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Home</span>
                </button>
              </div>
            </nav>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 lg:pl-[244px] flex flex-col min-w-0">
        {/* Top Contextual Header */}
        <header className="sticky top-0 z-20 h-15 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E2DC] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-[#1C2026] hover:bg-[#F4F2EE] rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[14px] min-w-0">
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="text-[#666E7A] hover:text-[#1C2026] transition-colors hidden sm:inline whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:underline"
              >
                Washroom Connect
              </button>
              <ChevronRight
                className="w-3.5 h-3.5 text-[#666E7A]/70 hidden sm:inline shrink-0"
                aria-hidden="true"
              />
              <span className="font-semibold text-[#1C2026] truncate">{ROUTE_TITLES[route]}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {route !== 'report' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate('report', { category: '', washroom: null })}
                className="h-9 px-3.5 text-[13px]"
              >
                Report an Issue
              </Button>
            )}
          </div>
        </header>

        {/* Main Content Viewport */}
        <main key={route} className="flex-1 px-4 pt-5 pb-36 sm:px-8 sm:pt-8 sm:pb-36 lg:pb-10 max-w-[1240px] w-full mx-auto wc-view-enter overflow-x-hidden">
          {route === 'dashboard' && (
            <StudentDashboard
              stats={stats}
              loading={statsLoading}
              error={statsError}
              onRefresh={loadStats}
              onGoLocator={(building) => navigate('locator', { building: building ?? '' })}
              onGoReport={(category) =>
                navigate('report', { category: category ?? '', washroom: null })
              }
              onGoTrack={(complaintId) =>
                navigate('tracking', { complaintId: complaintId ?? '' })
              }
            />
          )}

          {route === 'locator' && (
            <WashroomLocator
              initialBuilding={locatorBuilding}
              onReportForWashroom={(washroom) =>
                navigate('report', { washroom, category: '' })
              }
              onTrackComplaint={(complaintId) => navigate('tracking', { complaintId })}
            />
          )}

          {route === 'report' && (
            <IssueReportForm
              preselectedWashroom={reportWashroom}
              preselectedCategory={reportCategory}
              onComplaintCreated={() => handleDataMutated()}
              onTrackComplaint={(complaintId) => navigate('tracking', { complaintId })}
            />
          )}

          {route === 'tracking' && (
            <ComplaintTracking
              initialComplaintId={trackComplaintId}
              dataVersion={dataVersion}
              onComplaintTracked={(id) => setTrackComplaintId(id)}
            />
          )}

          {route === 'feedback' && (
            <VisitorFeedbackForm
              onGoReportIssue={() => navigate('report', { category: '', washroom: null })}
            />
          )}

          {route === 'admin' && (
            <AdminConsole
              adminUser={adminUser}
              onAdminChange={setAdminUser}
              onDataMutated={handleDataMutated}
            />
          )}

          {route === 'docs' && <AcademicDocsView />}
        </main>
      </div>

      {/* Mobile Bottom Quick-Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-t border-[#E5E2DC] px-1.5 py-1 flex items-center justify-around"
      >
        {studentNavItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() =>
                navigate(item.id, item.id === 'report' ? { category: '', washroom: null } : undefined)
              }
              className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-md min-w-[56px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                active ? 'text-[#C4550C] bg-[#FFF6EE]' : 'text-[#666E7A] hover:text-[#1C2026]'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#F47721]' : ''}`} aria-hidden="true" />
              <span className="text-[10.5px] font-medium leading-tight">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <WashroomCareChatbot stats={stats} onNavigate={navigate} hasMobileBottomBar />
    </div>
  );
}
