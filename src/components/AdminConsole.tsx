import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import {
  COMPLAINT_STATUSES,
  FACILITY_OPTIONS,
  FEEDBACK_CATEGORIES,
  PRIORITY_LEVELS,
  TEN_OBSERVATIONS,
  type AdminUser,
  type Complaint,
  type ComplaintStatus,
  type DashboardStats,
  type FeedbackAnalytics,
  type OperationalStatus,
  type PriorityLevel,
  type VisitorFeedback,
  type Washroom,
} from '../types/washroom';
import {
  BrandMark,
  formatLocalDateTime,
  OperationalStatusText,
  PriorityText,
  StatusText,
} from './BrandMark';
import { Banner, Button, ModalDialog, Skeleton } from './ui';

interface AdminConsoleProps {
  adminUser: AdminUser | null;
  onAdminChange: (user: AdminUser | null) => void;
  onDataMutated: () => void;
}

const OPERATIONAL_STATUSES: OperationalStatus[] = [
  'Operational',
  'Partially Operational',
  'Maintenance Scheduled',
  'Temporarily Closed',
];

export function AdminConsole({
  adminUser,
  onAdminChange,
  onDataMutated,
}: AdminConsoleProps) {
  // Module G: Auth / First-run setup state
  const [needsSetup, setNeedsSetup] = useState(false);
  const [defaultEmail, setDefaultEmail] = useState('');
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupName, setSetupName] = useState('Campus Facility Admin');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');

  // Module H & I tabs
  const [activeTab, setActiveTab] = useState<'complaints' | 'washrooms' | 'feedback'>('complaints');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [washrooms, setWashrooms] = useState<Washroom[]>([]);
  const [buildings, setBuildings] = useState<string[]>([]);
  const [floors, setFloors] = useState<string[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Visitor Feedback Management state
  const [feedbackList, setFeedbackList] = useState<VisitorFeedback[]>([]);
  const [feedbackAnalytics, setFeedbackAnalytics] = useState<FeedbackAnalytics | null>(null);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [fbSearch, setFbSearch] = useState('');
  const [debouncedFbSearch, setDebouncedFbSearch] = useState('');
  const [fbRating, setFbRating] = useState('');
  const [fbCategory, setFbCategory] = useState('');
  const [fbBuilding, setFbBuilding] = useState('');
  const [exportingCsv, setExportingCsv] = useState(false);

  // Complaint filters
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [filterBuilding, setFilterBuilding] = useState('');
  const [filterFloor, setFilterFloor] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPriority, setFilterPriority] = useState('');

  // Washroom search
  const [washroomSearch, setWashroomSearch] = useState('');

  // Selected complaint editor
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [editStatus, setEditStatus] = useState<ComplaintStatus>('Submitted');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('Medium');
  const [editRemarks, setEditRemarks] = useState('');
  const [savingComplaint, setSavingComplaint] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Washroom editor modal
  const [editingWashroom, setEditingWashroom] = useState<Washroom | null>(null);
  const [creatingWashroom, setCreatingWashroom] = useState(false);
  const [wrCode, setWrCode] = useState('');
  const [wrName, setWrName] = useState('');
  const [wrBuilding, setWrBuilding] = useState('');
  const [wrFloor, setWrFloor] = useState('');
  const [wrBlock, setWrBlock] = useState('');
  const [wrGender, setWrGender] = useState('Men');
  const [wrAccess, setWrAccess] = useState('Wheelchair Accessible');
  const [wrStatus, setWrStatus] = useState<OperationalStatus>('Operational');
  const [wrNotes, setWrNotes] = useState('');
  const [wrFacilities, setWrFacilities] = useState<string[]>([]);
  const [savingWashroom, setSavingWashroom] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearchTerm(searchTerm), 250);
    return () => window.clearTimeout(t);
  }, [searchTerm]);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedFbSearch(fbSearch), 250);
    return () => window.clearTimeout(t);
  }, [fbSearch]);

  useEffect(() => {
    setAuthError(null);
    api
      .getBootstrapStatus()
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setDefaultEmail(res.defaultEmail);
        setLoginEmail(res.defaultEmail);
        setSetupEmail(res.defaultEmail);
      })
      .catch((err) => {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Unable to reach the authentication service. Please check the backend server.'
        );
      })
      .finally(() => setAuthLoading(false));
  }, [adminUser]);

  const loadAdminWorkspace = async () => {
    if (!adminUser) return;
    setDataLoading(true);
    setActionError(null);
    try {
      const [statsRes, complaintsRes, washroomsRes] = await Promise.all([
        api.getAdminStats(),
        api.getAdminComplaints({
          search: debouncedSearchTerm || undefined,
          building: filterBuilding || undefined,
          floor: filterFloor || undefined,
          category: filterCategory || undefined,
          status: filterStatus || undefined,
          priority: filterPriority || undefined,
        }),
        api.getWashrooms({ includeInactive: true }),
      ]);
      setStats(statsRes);
      setComplaints(complaintsRes.complaints);
      setWashrooms(washroomsRes.washrooms);
      setBuildings(washroomsRes.buildings);
      setFloors(washroomsRes.floors);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load admin workspace.');
    } finally {
      setDataLoading(false);
    }
  };

  useEffect(() => {
    if (adminUser) {
      void loadAdminWorkspace();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser) return;
    let active = true;
    api
      .getAdminComplaints({
        search: debouncedSearchTerm || undefined,
        building: filterBuilding || undefined,
        floor: filterFloor || undefined,
        category: filterCategory || undefined,
        status: filterStatus || undefined,
        priority: filterPriority || undefined,
      })
      .then((res) => {
        if (active) setComplaints(res.complaints);
      })
      .catch((err) => {
        if (active) {
          setActionError(err instanceof Error ? err.message : 'Unable to filter complaints.');
        }
      });
    return () => {
      active = false;
    };
  }, [adminUser, debouncedSearchTerm, filterBuilding, filterFloor, filterCategory, filterStatus, filterPriority]);

  const loadAdminFeedback = async () => {
    if (!adminUser) return;
    setFeedbackLoading(true);
    try {
      const res = await api.getAdminFeedback({
        search: debouncedFbSearch || undefined,
        rating: fbRating || undefined,
        category: fbCategory || undefined,
        building: fbBuilding || undefined,
      });
      setFeedbackList(res.feedback);
      setFeedbackAnalytics(res.analytics);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load visitor feedback.');
    } finally {
      setFeedbackLoading(false);
    }
  };

  useEffect(() => {
    if (adminUser && activeTab === 'feedback') {
      void loadAdminFeedback();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminUser, activeTab, debouncedFbSearch, fbRating, fbCategory, fbBuilding]);

  const handleExportFeedbackCsv = async () => {
    setExportingCsv(true);
    setActionError(null);
    try {
      const blob = await api.exportAdminFeedbackCsv({
        search: fbSearch || undefined,
        rating: fbRating || undefined,
        category: fbCategory || undefined,
        building: fbBuilding || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'washroom-feedback-export.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to export feedback CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleSetupAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmittingAuth(true);
    try {
      const res = await api.setupAdmin({
        name: setupName.trim(),
        email: setupEmail.trim(),
        password: setupPassword,
      });
      setAuthToken(res.token);
      setNeedsSetup(false);
      setShowPassword(false);
      onAdminChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to create administrator account.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setSubmittingAuth(true);
    try {
      const res = await api.loginAdmin({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      setAuthToken(res.token);
      setLoginPassword('');
      setShowPassword(false);
      onAdminChange(res.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid administrator credentials.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logoutAdmin();
    } catch {
      // ignore
    }
    setAuthToken(null);
    onAdminChange(null);
    setSelectedComplaint(null);
  };

  const openComplaintInspector = (c: Complaint) => {
    setSelectedComplaint(c);
    setEditStatus(c.status);
    setEditPriority(c.priority);
    setEditRemarks(c.admin_remarks || '');
    setFeedbackMsg(null);
    setActionError(null);
  };

  const handleSaveComplaintUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    if (editRemarks.length > 1000) {
      setActionError('Maintenance remarks must not exceed 1000 characters.');
      return;
    }
    setSavingComplaint(true);
    setActionError(null);
    setFeedbackMsg(null);
    try {
      const res = await api.updateAdminComplaint(selectedComplaint.complaint_id, {
        status: editStatus,
        priority: editPriority,
        admin_remarks: editRemarks,
      });
      setSelectedComplaint(res.complaint);
      setFeedbackMsg(`Updated ${res.complaint.complaint_id}.`);
      await loadAdminWorkspace();
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save update.');
    } finally {
      setSavingComplaint(false);
    }
  };

  const openCreateWashroom = () => {
    setEditingWashroom(null);
    setCreatingWashroom(true);
    setWrCode('');
    setWrName('');
    setWrBuilding(buildings[0] || 'Academic Block A (Demo)');
    setWrFloor('Ground Floor');
    setWrBlock('');
    setWrGender('Men');
    setWrAccess('Wheelchair Accessible');
    setWrStatus('Operational');
    setWrNotes('');
    setWrFacilities(['Mirrors', 'Soap Dispensers', 'Dustbins']);
    setActionError(null);
    setFeedbackMsg(null);
  };

  const openEditWashroom = (w: Washroom) => {
    setCreatingWashroom(false);
    setEditingWashroom(w);
    setWrCode(w.washroom_code);
    setWrName(w.washroom_name);
    setWrBuilding(w.building);
    setWrFloor(w.floor);
    setWrBlock(w.block);
    setWrGender(w.gender_category);
    setWrAccess(w.accessibility);
    setWrStatus(w.operational_status);
    setWrNotes(w.maintenance_notes || '');
    setWrFacilities([...w.facilities]);
    setActionError(null);
    setFeedbackMsg(null);
  };

  const closeWashroomModal = () => {
    if (savingWashroom) return;
    setCreatingWashroom(false);
    setEditingWashroom(null);
  };

  const toggleFacility = (facility: string) => {
    setWrFacilities((prev) =>
      prev.includes(facility) ? prev.filter((item) => item !== facility) : [...prev, facility]
    );
  };

  const handleSaveWashroom = async (e: FormEvent) => {
    e.preventDefault();
    setSavingWashroom(true);
    setActionError(null);
    setFeedbackMsg(null);

    try {
      if (creatingWashroom) {
        await api.createAdminWashroom({
          washroom_code: wrCode.trim(),
          washroom_name: wrName.trim(),
          building: wrBuilding.trim(),
          floor: wrFloor.trim(),
          block: wrBlock.trim(),
          gender_category: wrGender,
          accessibility: wrAccess,
          facilities: wrFacilities,
          operational_status: wrStatus,
          maintenance_notes: wrNotes.trim(),
        });
        setFeedbackMsg(`Added washroom ${wrCode.toUpperCase()}.`);
      } else if (editingWashroom) {
        await api.updateAdminWashroom(editingWashroom.id, {
          washroom_name: wrName.trim(),
          building: wrBuilding.trim(),
          floor: wrFloor.trim(),
          block: wrBlock.trim(),
          gender_category: wrGender,
          accessibility: wrAccess,
          facilities: wrFacilities,
          operational_status: wrStatus,
          maintenance_notes: wrNotes.trim(),
        });
        setFeedbackMsg(`Updated ${wrName.trim()}.`);
      }
      setCreatingWashroom(false);
      setEditingWashroom(null);
      await loadAdminWorkspace();
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save washroom record.');
    } finally {
      setSavingWashroom(false);
    }
  };

  const handleToggleWashroomActive = async (w: Washroom) => {
    setActionError(null);
    setFeedbackMsg(null);
    try {
      await api.toggleAdminWashroomActive(w.id, w.is_active === 0);
      setFeedbackMsg(
        w.is_active === 1
          ? `Deactivated ${w.washroom_name}.`
          : `Reactivated ${w.washroom_name}.`
      );
      await loadAdminWorkspace();
      onDataMutated();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update washroom state.');
    }
  };

  const availableFloors = useMemo(() => {
    if (!filterBuilding) return floors;
    return Array.from(
      new Set(washrooms.filter((w) => w.building === filterBuilding).map((w) => w.floor))
    ).sort();
  }, [washrooms, filterBuilding, floors]);

  const activeFilterCount = [
    searchTerm,
    filterBuilding,
    filterFloor,
    filterCategory,
    filterStatus,
    filterPriority,
  ].filter(Boolean).length;

  const filteredWashrooms = useMemo(() => {
    const q = washroomSearch.trim().toLowerCase();
    if (!q) return washrooms;
    return washrooms.filter(
      (w) =>
        w.washroom_code.toLowerCase().includes(q) ||
        w.washroom_name.toLowerCase().includes(q) ||
        w.building.toLowerCase().includes(q) ||
        w.floor.toLowerCase().includes(q)
    );
  }, [washrooms, washroomSearch]);

  // -------------------------------------------------------------------------
  // Module G: Admin Authentication Screen
  // -------------------------------------------------------------------------
  if (!adminUser) {
    return (
      <div className="max-w-md mx-auto py-8 sm:py-12">
        <div className="wc-card p-6 sm:p-8 space-y-6">
          <div className="space-y-3">
            <BrandMark />
            <div className="pt-3 border-t border-[#E5E2DC]">
              <h1 className="font-display text-[21px] font-bold tracking-[-0.02em] text-[#1C2026]">
                {needsSetup ? 'Set Up Administrator Account' : 'Administrator Sign In'}
              </h1>
              <p className="mt-1.5 text-[14px] leading-[1.55] text-[#4B5260]">
                {needsSetup
                  ? 'Create the local administrator password to manage reports and washroom listings.'
                  : 'Sign in with your administrator credentials to review reports and update washroom records.'}
              </p>
            </div>
          </div>

          {authError && (
            <Banner tone="error" onDismiss={() => setAuthError(null)}>
              {authError}
            </Banner>
          )}

          {authLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : needsSetup ? (
            <form onSubmit={handleSetupAdmin} className="space-y-4">
              <div>
                <label htmlFor="setup-name" className="block text-[13px] font-medium text-[#1C2026] mb-1.5">
                  Administrator Name
                </label>
                <input
                  id="setup-name"
                  type="text"
                  required
                  value={setupName}
                  onChange={(e) => setSetupName(e.target.value)}
                  className="wc-input px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="setup-email" className="block text-[13px] font-medium text-[#1C2026] mb-1.5">
                  Email Address
                </label>
                <input
                  id="setup-email"
                  type="email"
                  required
                  value={setupEmail}
                  onChange={(e) => setSetupEmail(e.target.value)}
                  placeholder={defaultEmail}
                  className="wc-input px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="setup-pass" className="block text-[13px] font-medium text-[#1C2026] mb-1.5">
                  Password (at least 8 characters)
                </label>
                <div className="relative">
                  <input
                    id="setup-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="Choose a password"
                    className="wc-input pl-3.5 pr-10 py-2 text-[14px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#666E7A] hover:text-[#1C2026] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" variant="primary" size="lg" fullWidth loading={submittingAuth}>
                {submittingAuth ? 'Creating Account...' : 'Create Account & Sign In'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="block text-[13px] font-medium text-[#1C2026] mb-1.5">
                  Email Address
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="wc-input px-3.5 py-2 text-[14px]"
                />
              </div>
              <div>
                <label htmlFor="admin-pass" className="block text-[13px] font-medium text-[#1C2026] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-pass"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="wc-input pl-3.5 pr-10 py-2 text-[14px]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#666E7A] hover:text-[#1C2026] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" variant="primary" size="lg" fullWidth loading={submittingAuth}>
                {submittingAuth ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>
          )}

          <p className="text-[12px] text-[#666E7A] pt-3.5 border-t border-[#E5E2DC] leading-[1.5]">
            Restricted to facility staff. Student accounts do not have administrative access.
          </p>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------------------
  // Modules H & I: Admin Dashboard & Washroom Management
  // -------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[12.5px] font-medium text-[#666E7A]">
            Signed in as <span className="text-[#1C2026] font-semibold">{adminUser.name}</span> &middot; {adminUser.email}
          </p>
          <h1 className="mt-0.5 font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
            Admin Console
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Administration sections"
            className="inline-flex p-1 bg-[#F4F2EE] border border-[#E5E2DC] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'complaints'}
              onClick={() => setActiveTab('complaints')}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                activeTab === 'complaints'
                  ? 'bg-[#FFFFFF] text-[#1C2026]'
                  : 'text-[#666E7A] hover:text-[#1C2026]'
              }`}
            >
              Complaints
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'washrooms'}
              onClick={() => setActiveTab('washrooms')}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                activeTab === 'washrooms'
                  ? 'bg-[#FFFFFF] text-[#1C2026]'
                  : 'text-[#666E7A] hover:text-[#1C2026]'
              }`}
            >
              Washrooms
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'feedback'}
              onClick={() => setActiveTab('feedback')}
              className={`px-3.5 py-1.5 text-[13px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                activeTab === 'feedback'
                  ? 'bg-[#FFFFFF] text-[#1C2026]'
                  : 'text-[#666E7A] hover:text-[#1C2026]'
              }`}
            >
              Visitor Feedback
            </button>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void loadAdminWorkspace();
              if (activeTab === 'feedback') void loadAdminFeedback();
            }}
            disabled={dataLoading || feedbackLoading}
            className="h-9"
            aria-label="Refresh admin data"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${dataLoading || feedbackLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={handleLogout} className="h-9">
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Sign Out
          </Button>
        </div>
      </div>

      {/* Feedback banners */}
      {feedbackMsg && (
        <Banner tone="success" onDismiss={() => setFeedbackMsg(null)}>
          {feedbackMsg}
        </Banner>
      )}
      {actionError && (
        <Banner tone="error" onDismiss={() => setActionError(null)}>
          {actionError}
        </Banner>
      )}

      {/* Admin KPI Strip */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">Washrooms</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#1C2026] tabular-nums">
              {stats.total_washrooms}
            </p>
          </div>
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">Total Reports</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#1C2026] tabular-nums">
              {stats.total_complaints}
            </p>
          </div>
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">Open</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#F47721] tabular-nums">
              {stats.pending_complaints}
            </p>
          </div>
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">Under Review</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#A16207] tabular-nums">
              {stats.under_review_complaints}
            </p>
          </div>
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">In Progress</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#C4550C] tabular-nums">
              {stats.in_progress_complaints}
            </p>
          </div>
          <div className="wc-card p-4">
            <p className="text-[12px] font-medium text-[#666E7A]">Resolved</p>
            <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#157347] tabular-nums">
              {stats.resolved_complaints}
            </p>
          </div>
          <div className="rounded-lg p-4 bg-[#FEF3F3] border border-[#B91C1C]/30">
            <p className="text-[12px] text-[#B91C1C] font-semibold">Critical / Safety</p>
            <p className="mt-1.5 font-mono text-[22px] font-bold text-[#B91C1C] tabular-nums">
              {stats.critical_safety_complaints}
            </p>
          </div>
        </div>
      )}

      {/* TAB 1: COMPLAINTS MANAGEMENT (Module H) */}
      {activeTab === 'complaints' && (
        <div className="space-y-4 wc-view-enter">
          {/* Quick-Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Quick complaint filters">
              {(
                [
                  { label: 'All Reports', status: '', priority: '' },
                  { label: 'Submitted', status: 'Submitted', priority: '' },
                  { label: 'Under Review', status: 'Under Review', priority: '' },
                  { label: 'In Progress', status: 'In Progress', priority: '' },
                  { label: 'Critical Priority', status: '', priority: 'Critical' },
                  { label: 'Resolved', status: 'Resolved', priority: '' },
                ] as const
              ).map((pill) => {
                const active = filterStatus === pill.status && filterPriority === pill.priority;
                return (
                  <button
                    key={pill.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFilterStatus(pill.status);
                      setFilterPriority(pill.priority);
                    }}
                    className={`px-3 py-1 rounded-full text-[12px] font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                      active
                        ? 'bg-[#F47721] text-white border-[#DC6412]'
                        : 'bg-[#FFFFFF] text-[#4B5260] border-[#E5E2DC] hover:border-[#F47721]/50 hover:text-[#1C2026]'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {(searchTerm || filterBuilding || filterFloor || filterCategory || filterStatus || filterPriority) && (
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => {
                  setSearchTerm('');
                  setFilterBuilding('');
                  setFilterFloor('');
                  setFilterCategory('');
                  setFilterStatus('');
                  setFilterPriority('');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Filters
              </Button>
            )}
          </div>

          {/* Filters */}
          <div className="wc-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="relative lg:col-span-2">
              <Search
                className="w-4 h-4 text-[#666E7A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ID, washroom, or details..."
                className="wc-input pl-9 pr-3 py-2 text-[13px]"
              />
            </div>

            <select
              value={filterBuilding}
              onChange={(e) => {
                setFilterBuilding(e.target.value);
                setFilterFloor('');
              }}
              aria-label="Filter by building"
              className="wc-input px-3 py-2 text-[13px]"
            >
              <option value="">All Buildings</option>
              {buildings.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              value={filterFloor}
              onChange={(e) => setFilterFloor(e.target.value)}
              aria-label="Filter by floor"
              className="wc-input px-3 py-2 text-[13px]"
            >
              <option value="">All Floors</option>
              {availableFloors.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter by status"
              className="wc-input px-3 py-2 text-[13px]"
            >
              <option value="">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              aria-label="Filter by priority"
              className="wc-input px-3 py-2 text-[13px]"
            >
              <option value="">All Priorities</option>
              {PRIORITY_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <div className="sm:col-span-2 lg:col-span-4">
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                aria-label="Filter by category"
                className="wc-input px-3 py-2 text-[13px]"
              >
                <option value="">All 10 Issue Categories</option>
                {TEN_OBSERVATIONS.map((o) => (
                  <option key={o.id} value={o.name}>
                    Issue Category {String(o.id).padStart(2, '0')} — {o.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-2 flex items-center justify-end">
              <Button
                variant="tertiary"
                size="sm"
                disabled={activeFilterCount === 0}
                onClick={() => {
                  setSearchTerm('');
                  setFilterBuilding('');
                  setFilterFloor('');
                  setFilterCategory('');
                  setFilterStatus('');
                  setFilterPriority('');
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                {activeFilterCount > 0 ? `Clear Filters (${activeFilterCount})` : 'Clear Filters'}
              </Button>
            </div>
          </div>

          {/* Complaints Table + Inspector Split */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div
              className={`${
                selectedComplaint ? 'xl:col-span-7' : 'xl:col-span-12'
              } wc-card overflow-hidden`}
            >
              <div className="px-5 py-3.5 border-b border-[#E5E2DC] flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-[#1C2026] tabular-nums">
                  {complaints.length} {complaints.length === 1 ? 'report' : 'reports'}
                </span>
                <span className="text-[12px] text-[#666E7A]">
                  Select a row to update status and notes
                </span>
              </div>

              {dataLoading && complaints.length === 0 ? (
                <div className="p-5 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : complaints.length === 0 ? (
                <div className="p-10 text-center text-[14px] text-[#666E7A]">
                  No reports match the current filters.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-[12px] font-medium text-[#666E7A]">
                        <th className="py-2.5 pl-5 pr-3 whitespace-nowrap">Report ID</th>
                        <th className="py-2.5 px-3">Issue &amp; Location</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Priority</th>
                        <th className="py-2.5 pl-3 pr-5 text-right whitespace-nowrap">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2DC] text-[13px]">
                      {complaints.map((c) => {
                        const isSelected = selectedComplaint?.complaint_id === c.complaint_id;
                        const isUrgent =
                          c.priority === 'Critical' &&
                          c.status !== 'Resolved' &&
                          c.status !== 'Rejected';
                        return (
                          <tr
                            key={c.complaint_id}
                            tabIndex={0}
                            role="button"
                            onClick={() => openComplaintInspector(c)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                openComplaintInspector(c);
                              }
                            }}
                            className={`transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:bg-[#FFF8F3] ${
                              isSelected
                                ? 'bg-[#FFF8F3]'
                                : isUrgent
                                ? 'bg-[#FEF3F3]/45 hover:bg-[#FEF3F3]/80'
                                : 'hover:bg-[#FAF9F7]'
                            }`}
                          >
                            <td className="py-3.5 pl-5 pr-3 align-top font-mono font-medium text-[#C4550C] whitespace-nowrap tabular-nums">
                              {c.complaint_id}
                            </td>
                            <td className="py-3.5 px-3 align-top">
                              <p className="font-semibold text-[#1C2026] leading-[1.35]">{c.category}</p>
                              <p className="text-[12px] text-[#666E7A] mt-0.5 leading-[1.4]">
                                {c.washroom_name} &middot; {c.building} &middot; {c.floor}
                              </p>
                            </td>
                            <td className="py-3.5 px-3 align-top whitespace-nowrap">
                              <PriorityText priority={c.priority} />
                            </td>
                            <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                              <StatusText status={c.status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Complaint Inspector & Update Panel */}
            {selectedComplaint && (
              <div className="xl:col-span-5 xl:sticky xl:top-20 wc-card p-5 sm:p-6 space-y-5 wc-view-enter">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5E2DC]">
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] font-medium text-[#C4550C] tabular-nums">
                      {selectedComplaint.complaint_id}
                    </p>
                    <h2 className="mt-1 font-display text-[17px] font-bold text-[#1C2026]">
                      {selectedComplaint.category}
                    </h2>
                    <p className="text-[13px] text-[#666E7A] mt-0.5">
                      {selectedComplaint.washroom_name} &middot; {selectedComplaint.building} &middot;{' '}
                      {selectedComplaint.floor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedComplaint(null)}
                    aria-label="Close report details"
                    className="p-1.5 rounded-md text-[#666E7A] hover:text-[#1C2026] hover:bg-[#F4F2EE] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-[14px] space-y-2">
                  <p className="text-[12px] font-medium text-[#666E7A]">Report Details</p>
                  <p className="text-[#1C2026] leading-[1.6]">{selectedComplaint.description}</p>
                  <p className="text-[12px] text-[#666E7A] tabular-nums">
                    Reported by{' '}
                    <span className="font-medium text-[#1C2026]">
                      {selectedComplaint.reporter_name || 'Student'}
                    </span>{' '}
                    &middot; {formatLocalDateTime(selectedComplaint.created_at)}
                  </p>
                </div>

                <form
                  onSubmit={handleSaveComplaintUpdate}
                  className="space-y-4 pt-4 border-t border-[#E5E2DC]"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="edit-status"
                        className="block text-[12px] font-semibold text-[#1C2026] mb-1.5"
                      >
                        Status
                      </label>
                      <select
                        id="edit-status"
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}
                        className="wc-input px-3 py-2 text-[13px]"
                      >
                        {COMPLAINT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="edit-priority"
                        className="block text-[12px] font-semibold text-[#1C2026] mb-1.5"
                      >
                        Priority
                      </label>
                      <select
                        id="edit-priority"
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}
                        className="wc-input px-3 py-2 text-[13px]"
                      >
                        {PRIORITY_LEVELS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-[#666E7A]">
                        Adjust if inspection finds a different urgency.
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="edit-remarks"
                        className="text-[12px] font-semibold text-[#1C2026]"
                      >
                        Maintenance Remarks
                      </label>
                      <span
                        className={`font-mono text-[11.5px] tabular-nums ${
                          editRemarks.length > 1000
                            ? 'text-[#B91C1C] font-semibold'
                            : 'text-[#666E7A]'
                        }`}
                      >
                        {editRemarks.length} / 1000
                      </span>
                    </div>
                    <textarea
                      id="edit-remarks"
                      rows={3}
                      maxLength={1000}
                      value={editRemarks}
                      onChange={(e) => setEditRemarks(e.target.value)}
                      placeholder="Add inspection notes, technician assignment, or repair confirmation..."
                      className="wc-input px-3 py-2 text-[13px] leading-[1.55]"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={savingComplaint}
                  >
                    {savingComplaint ? 'Saving...' : 'Save Update'}
                  </Button>
                </form>

                {/* Complaint History */}
                <div className="pt-4 border-t border-[#E5E2DC]">
                  <p className="text-[12px] font-medium text-[#666E7A] mb-3">Update History</p>
                  <ul className="space-y-3 text-[12.5px] max-h-56 overflow-y-auto pr-1">
                    {(selectedComplaint.history ?? []).map((h) => (
                      <li key={h.id} className="pb-2.5 border-b border-[#E5E2DC] last:border-b-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#1C2026]">
                            {h.previous_status ? `${h.previous_status} → ${h.new_status}` : h.new_status}
                          </span>
                          <span className="font-mono text-[11.5px] text-[#666E7A] tabular-nums shrink-0">
                            {formatLocalDateTime(h.created_at)}
                          </span>
                        </div>
                        <p className="text-[#4B5260] mt-0.5 leading-[1.5]">{h.remarks}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: WASHROOM MANAGEMENT (Module I) */}
      {activeTab === 'washrooms' && (
        <div className="space-y-5 wc-view-enter">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#666E7A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={washroomSearch}
                onChange={(e) => setWashroomSearch(e.target.value)}
                placeholder="Search by code, name, building, or floor..."
                aria-label="Filter washrooms"
                className="wc-input pl-9 pr-3 py-2 text-[13.5px]"
              />
            </div>
            <Button variant="primary" size="md" onClick={openCreateWashroom} className="self-start sm:self-auto">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Washroom
            </Button>
          </div>

          {/* Washroom Records Table */}
          <div className="wc-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E2DC] flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[#1C2026] tabular-nums">
                {filteredWashrooms.length} {filteredWashrooms.length === 1 ? 'washroom' : 'washrooms'}
              </span>
              <span className="text-[12px] text-[#666E7A]">Updates appear immediately in the locator</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E2DC] bg-[#FAF9F7] text-[12px] font-medium text-[#666E7A]">
                    <th className="py-2.5 pl-5 pr-3">Code &amp; Name</th>
                    <th className="py-2.5 px-3">Location</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Open Reports</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2DC] text-[13px]">
                  {filteredWashrooms.map((w) => (
                    <tr
                      key={w.id}
                      className={`transition-colors duration-150 ${
                        w.is_active === 0 ? 'bg-[#F4F2EE]/70 opacity-70' : 'hover:bg-[#FAF9F7]'
                      }`}
                    >
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <p className="font-mono text-[12px] text-[#666E7A]">{w.washroom_code}</p>
                        <p className="font-semibold text-[#1C2026]">{w.washroom_name}</p>
                      </td>
                      <td className="py-3.5 px-3 align-top text-[#666E7A]">
                        <p className="text-[#1C2026] font-medium">{w.building}</p>
                        <p className="text-[12px] mt-0.5">
                          {w.floor} &middot; {w.block} &middot; {w.gender_category}
                        </p>
                      </td>
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <OperationalStatusText status={w.operational_status} />
                      </td>
                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums font-medium text-[#1C2026]">
                        {w.unresolved_count ?? 0}
                      </td>
                      <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="tertiary"
                            size="sm"
                            onClick={() => openEditWashroom(w)}
                            className="text-[#DC6412] hover:text-[#C4550C] hover:bg-[#FFF8F3]"
                          >
                            Edit
                          </Button>
                          <Button variant="tertiary" size="sm" onClick={() => handleToggleWashroomActive(w)}>
                            {w.is_active === 1 ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANONYMOUS VISITOR FEEDBACK MANAGEMENT */}
      {activeTab === 'feedback' && (
        <div className="space-y-6 wc-view-enter">
          {/* Analytics Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 wc-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12.5px] font-medium text-[#666E7A]">Average Rating</p>
                  <div className="mt-1.5 flex items-baseline gap-2">
                    <span className="font-mono text-[28px] font-bold tracking-tight text-[#1C2026] tabular-nums">
                      {feedbackAnalytics && feedbackAnalytics.total_count > 0
                        ? feedbackAnalytics.average_rating.toFixed(2)
                        : '—'}
                    </span>
                    <span className="text-[13px] text-[#666E7A]">/ 5.00</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[12.5px] font-medium text-[#666E7A]">Total Responses</p>
                  <p className="mt-1.5 font-mono text-[22px] font-semibold text-[#F47721] tabular-nums">
                    {feedbackAnalytics?.total_count ?? 0}
                  </p>
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#EFECE6] flex items-center justify-between text-[12.5px]">
                <span className="text-[#666E7A]">Positive Rating Rate (4–5★)</span>
                <span className="font-mono font-semibold text-[#157347] tabular-nums">
                  {feedbackAnalytics && feedbackAnalytics.total_count > 0
                    ? `${Math.round(
                        (((feedbackAnalytics.rating_distribution?.[4] ?? 0) +
                          (feedbackAnalytics.rating_distribution?.[5] ?? 0)) /
                          feedbackAnalytics.total_count) *
                          100
                      )}%`
                    : '—'}
                </span>
              </div>

              <div className="pt-3 border-t border-[#E5E2DC] space-y-2">
                {[5, 4, 3, 2, 1].map((star) => {
                  const total = feedbackAnalytics?.total_count ?? 0;
                  const count = feedbackAnalytics?.rating_distribution?.[star] ?? 0;
                  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-[12px]">
                      <span className="w-8 font-mono font-medium text-[#3B4250] inline-flex items-center gap-1 tabular-nums">
                        {star}
                        <Star className="w-3 h-3 fill-[#F47721] text-[#F47721]" aria-hidden="true" />
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-[#F4F2EE] overflow-hidden">
                        <div
                          className="h-full bg-[#F47721] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono text-[#666E7A] tabular-nums">
                        {count}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-8 wc-card p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
                  Category Breakdown
                </h2>
                <span className="text-[12px] text-[#666E7A]">Anonymous ratings only</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {(feedbackAnalytics?.category_breakdown ??
                  FEEDBACK_CATEGORIES.map((c) => ({
                    category: c.name,
                    count: 0,
                    average_rating: 0,
                  }))).map((item) => (
                  <div
                    key={item.category}
                    className="rounded-lg bg-[#FAF9F7] border border-[#E5E2DC] p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold text-[#1C2026] truncate">
                        {item.category}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#666E7A] tabular-nums">
                        {item.count} {item.count === 1 ? 'response' : 'responses'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-[16px] font-bold text-[#C4550C] tabular-nums">
                        {item.count > 0 ? item.average_rating.toFixed(1) : '—'}
                      </p>
                      <p className="text-[11px] text-[#666E7A]">avg stars</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Filters & Export Bar */}
          <div className="wc-card p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#666E7A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={fbSearch}
                    onChange={(e) => setFbSearch(e.target.value)}
                    placeholder="Search ID or comments..."
                    aria-label="Search visitor feedback"
                    className="wc-input pl-9 pr-3 py-2 text-[13px]"
                  />
                </div>

                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(e.target.value)}
                  aria-label="Filter by rating"
                  className="wc-input px-3 py-2 text-[13px] cursor-pointer"
                >
                  <option value="">All Ratings</option>
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={String(r)}>
                      {r} {r === 1 ? 'Star' : 'Stars'}
                    </option>
                  ))}
                </select>

                <select
                  value={fbCategory}
                  onChange={(e) => setFbCategory(e.target.value)}
                  aria-label="Filter by feedback category"
                  className="wc-input px-3 py-2 text-[13px] cursor-pointer"
                >
                  <option value="">All Categories</option>
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <select
                  value={fbBuilding}
                  onChange={(e) => setFbBuilding(e.target.value)}
                  aria-label="Filter by building"
                  className="wc-input px-3 py-2 text-[13px] cursor-pointer"
                >
                  <option value="">All Buildings</option>
                  {buildings.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {(fbSearch || fbRating || fbCategory || fbBuilding) && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setFbSearch('');
                      setFbRating('');
                      setFbCategory('');
                      setFbBuilding('');
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Reset
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadAdminFeedback()}
                  disabled={feedbackLoading}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${feedbackLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  Refresh
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={exportingCsv}
                  onClick={handleExportFeedbackCsv}
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </Button>
              </div>
            </div>
          </div>

          {/* Feedback Entries */}
          <div className="wc-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E5E2DC] flex items-center justify-between gap-2">
              <h2 className="font-display text-[15px] font-bold text-[#1C2026]">
                Feedback Entries
              </h2>
              <span className="text-[12px] text-[#666E7A] tabular-nums">
                Showing {feedbackList.length}{' '}
                {feedbackList.length === 1 ? 'entry' : 'entries'}
              </span>
            </div>

            {feedbackLoading ? (
              <div className="p-5 space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : feedbackList.length === 0 ? (
              <div className="p-10 text-center">
                <p className="font-display text-[15px] font-bold text-[#1C2026]">
                  No visitor feedback entries found
                </p>
                <p className="mt-1 text-[13.5px] text-[#666E7A] max-w-md mx-auto">
                  {fbSearch || fbRating || fbCategory || fbBuilding
                    ? 'Try adjusting or clearing your filters to view other feedback entries.'
                    : 'Anonymous ratings submitted by visitors will appear here.'}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF9F7] border-b border-[#E5E2DC] text-[12px] font-semibold text-[#666E7A]">
                        <th className="py-3 px-4">Reference ID</th>
                        <th className="py-3 px-4">Rating</th>
                        <th className="py-3 px-4">Category</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Comments</th>
                        <th className="py-3 px-4">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E2DC] text-[13px]">
                      {feedbackList.map((fb) => (
                        <tr key={fb.feedback_id} className="hover:bg-[#FAF9F7] transition-colors">
                          <td className="py-3 px-4 font-mono font-semibold text-[#C4550C] whitespace-nowrap">
                            {fb.feedback_id}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#1C2026]">
                              <Star className="w-3.5 h-3.5 fill-[#F47721] text-[#F47721]" aria-hidden="true" />
                              {fb.rating}/5
                            </span>
                          </td>
                          <td className="py-3 px-4 font-medium text-[#1C2026] whitespace-nowrap">
                            {fb.category}
                          </td>
                          <td className="py-3 px-4 text-[#4B5260]">
                            {fb.washroom_name || fb.building ? (
                              <span>
                                {[fb.washroom_name, fb.building, fb.floor]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            ) : (
                              <span className="text-[#78808C]">General Campus</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#3B4250] max-w-xs">
                            {fb.comments ? fb.comments : <span className="text-[#8C939F]">—</span>}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#666E7A] whitespace-nowrap tabular-nums">
                            {formatLocalDateTime(fb.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[#E5E2DC]">
                  {feedbackList.map((fb) => (
                    <div key={fb.feedback_id} className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[13px] font-semibold text-[#C4550C]">
                          {fb.feedback_id}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[13px] font-semibold text-[#1C2026]">
                          <Star className="w-3.5 h-3.5 fill-[#F47721] text-[#F47721]" aria-hidden="true" />
                          {fb.rating}/5
                        </span>
                      </div>
                      <p className="text-[13.5px] font-semibold text-[#1C2026]">{fb.category}</p>
                      <p className="text-[12.5px] text-[#666E7A]">
                        {fb.washroom_name || fb.building
                          ? [fb.washroom_name, fb.building, fb.floor].filter(Boolean).join(' · ')
                          : 'General Campus'}
                      </p>
                      {fb.comments && (
                        <p className="text-[13px] text-[#3B4250] leading-[1.5]">{fb.comments}</p>
                      )}
                      <p className="font-mono text-[11.5px] text-[#78808C] tabular-nums">
                        {formatLocalDateTime(fb.created_at)}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Accessible Add / Edit Washroom Modal Dialog */}
      <ModalDialog
        open={creatingWashroom || Boolean(editingWashroom)}
        title={
          creatingWashroom
            ? 'Add Washroom'
            : `Edit Washroom — ${editingWashroom?.washroom_code ?? ''}`
        }
        subtitle="Changes update the student washroom locator immediately."
        onClose={closeWashroomModal}
      >
        <form onSubmit={handleSaveWashroom} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="wr-code" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Washroom Code <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wr-code"
                type="text"
                required
                maxLength={32}
                disabled={!creatingWashroom}
                value={wrCode}
                onChange={(e) => setWrCode(e.target.value)}
                placeholder="e.g., WR-C-101"
                className="wc-input px-3 py-2 text-[13px] font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="wr-name" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Washroom Name <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wr-name"
                type="text"
                required
                maxLength={120}
                value={wrName}
                onChange={(e) => setWrName(e.target.value)}
                placeholder="e.g., Block C First Floor East Washroom"
                className="wc-input px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="wr-building" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Building <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wr-building"
                type="text"
                required
                maxLength={120}
                value={wrBuilding}
                onChange={(e) => setWrBuilding(e.target.value)}
                className="wc-input px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="wr-floor" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Floor <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wr-floor"
                type="text"
                required
                maxLength={60}
                value={wrFloor}
                onChange={(e) => setWrFloor(e.target.value)}
                placeholder="e.g., 1st Floor"
                className="wc-input px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="wr-block" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Block / Wing <span className="text-[#B91C1C]">*</span>
              </label>
              <input
                id="wr-block"
                type="text"
                required
                maxLength={80}
                value={wrBlock}
                onChange={(e) => setWrBlock(e.target.value)}
                placeholder="e.g., North Wing"
                className="wc-input px-3 py-2 text-[13px]"
              />
            </div>
            <div>
              <label htmlFor="wr-gender" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Gender Category <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="wr-gender"
                value={wrGender}
                onChange={(e) => setWrGender(e.target.value)}
                className="wc-input px-3 py-2 text-[13px]"
              >
                <option value="Men">Men</option>
                <option value="Women">Women</option>
                <option value="All-Gender / Accessible">All-Gender / Accessible</option>
              </select>
            </div>
            <div>
              <label htmlFor="wr-access" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Accessibility <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="wr-access"
                value={wrAccess}
                onChange={(e) => setWrAccess(e.target.value)}
                className="wc-input px-3 py-2 text-[13px]"
              >
                <option value="Wheelchair Accessible">Wheelchair Accessible</option>
                <option value="Wheelchair Accessible + Grab Bars">
                  Wheelchair Accessible + Grab Bars
                </option>
                <option value="Standard Access">Standard Access</option>
              </select>
            </div>
            <div>
              <label htmlFor="wr-status" className="block text-[12px] font-semibold text-[#1C2026] mb-1.5">
                Operational Status <span className="text-[#B91C1C]">*</span>
              </label>
              <select
                id="wr-status"
                value={wrStatus}
                onChange={(e) => setWrStatus(e.target.value as OperationalStatus)}
                className="wc-input px-3 py-2 text-[13px]"
              >
                {OPERATIONAL_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <p className="text-[12px] font-semibold text-[#1C2026] mb-2">Available Facilities</p>
            <div className="flex flex-wrap gap-2">
              {FACILITY_OPTIONS.map((fac) => {
                const checked = wrFacilities.includes(fac);
                return (
                  <button
                    key={fac}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleFacility(fac)}
                    className={`px-3 py-1.5 text-[12.5px] font-medium rounded-md border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                      checked
                        ? 'bg-[#1C2026] text-white border-[#1C2026]'
                        : 'bg-[#FAF9F7] text-[#1C2026] border-[#E5E2DC] hover:border-[#CFCBC2]'
                    }`}
                  >
                    {checked ? '✓ ' : '+ '}
                    {fac}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wr-notes" className="text-[12px] font-semibold text-[#1C2026]">
                Maintenance Notes
              </label>
              <span className="font-mono text-[11.5px] text-[#666E7A] tabular-nums">
                {wrNotes.length} / 500
              </span>
            </div>
            <input
              id="wr-notes"
              type="text"
              maxLength={500}
              value={wrNotes}
              onChange={(e) => setWrNotes(e.target.value)}
              placeholder="Optional inspection or maintenance notice..."
              className="wc-input px-3 py-2 text-[13px]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#E5E2DC]">
            <Button variant="secondary" size="md" onClick={closeWashroomModal} disabled={savingWashroom}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" loading={savingWashroom}>
              {savingWashroom ? 'Saving...' : 'Save Washroom'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
