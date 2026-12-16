export interface IssueCategory {
  id: number;
  name: string;
  shortLabel: string;
  description: string;
  suggestedPriority: PriorityLevel;
  isPrimaryObservation: boolean;
  isSafetyConcern: boolean;
  safetyNote?: string;
}

export type PriorityLevel = 'Low' | 'Medium' | 'High' | 'Critical';

export type ComplaintStatus =
  | 'Submitted'
  | 'Under Review'
  | 'In Progress'
  | 'Resolved'
  | 'Rejected';

export type OperationalStatus =
  | 'Operational'
  | 'Partially Operational'
  | 'Maintenance Scheduled'
  | 'Temporarily Closed'
  | 'Inactive';

export interface Washroom {
  id: number;
  washroom_code: string;
  washroom_name: string;
  building: string;
  floor: string;
  block: string;
  gender_category: string;
  accessibility: string;
  facilities: string[];
  operational_status: OperationalStatus;
  maintenance_notes: string;
  is_active: number;
  unresolved_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ComplaintHistoryEntry {
  id: number;
  complaint_id: string;
  previous_status: string | null;
  new_status: string;
  remarks: string;
  updated_by: string;
  created_at: string;
}

export interface Complaint {
  id: number;
  complaint_id: string;
  reporter_name?: string;
  washroom_id: number;
  washroom_code?: string;
  washroom_name?: string;
  building?: string;
  floor?: string;
  block?: string;
  category: string;
  description: string;
  priority: PriorityLevel;
  status: ComplaintStatus;
  admin_remarks: string;
  created_at: string;
  updated_at: string;
  history?: ComplaintHistoryEntry[];
}

export interface DashboardStats {
  total_washrooms: number;
  operational_washrooms: number;
  total_buildings: number;
  total_complaints: number;
  pending_complaints: number;
  submitted_complaints: number;
  under_review_complaints: number;
  in_progress_complaints: number;
  resolved_complaints: number;
  rejected_complaints: number;
  critical_safety_complaints: number;
  primary_observation_complaints: number;
  building_summary: Array<{
    building: string;
    washroom_count: number;
    floors: string[];
    open_complaints: number;
  }>;
  recent_complaints: Complaint[];
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'admin';
}

export const TEN_OBSERVATIONS: IssueCategory[] = [
  {
    id: 1,
    name: 'Old Washroom Fixtures',
    shortLabel: 'Old Fixtures',
    description: 'Outdated, loose, rusted, or damaged taps, washbasins, and plumbing fixtures.',
    suggestedPriority: 'Medium',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 2,
    name: 'No Jet Sprays',
    shortLabel: 'No Jet Sprays',
    description: 'Missing, leaking, or non-functional jet spray units inside washroom cubicles.',
    suggestedPriority: 'Medium',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 3,
    name: 'No Mirrors',
    shortLabel: 'No Mirrors',
    description: 'Missing, cracked, or severely damaged washroom mirrors above sinks.',
    suggestedPriority: 'Low',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 4,
    name: 'Malfunctioning Door Locks',
    shortLabel: 'Door Locks',
    description: 'Broken, jammed, or missing cubicle and entrance door latches affecting student safety and privacy.',
    suggestedPriority: 'Critical',
    isPrimaryObservation: false,
    isSafetyConcern: true,
    safetyNote: 'Safety & privacy concern — recommended as Critical priority and automatically elevated on submission.',
  },
  {
    id: 5,
    name: 'Empty or Non-Functional Soap Dispensers',
    shortLabel: 'Soap Dispensers',
    description: 'Empty liquid soap dispensers or jammed, leaking, or broken pump units.',
    suggestedPriority: 'Medium',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 6,
    name: 'No Hooks or Holders Inside Cubicles',
    shortLabel: 'Cubicle Hooks & Holders',
    description: 'Missing or broken coat, backpack, and personal-item hooks or holders inside washroom cubicles.',
    suggestedPriority: 'High',
    isPrimaryObservation: true,
    isSafetyConcern: false,
  },
  {
    id: 7,
    name: 'Faulty Flushes',
    shortLabel: 'Faulty Flushes',
    description: 'Non-working, weak, stuck, or continuously running flush valves and cisterns.',
    suggestedPriority: 'High',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 8,
    name: 'Slippery Floors',
    shortLabel: 'Slippery Floors',
    description: 'Standing water, soap residue, or wet tiles creating an immediate slip hazard.',
    suggestedPriority: 'High',
    isPrimaryObservation: false,
    isSafetyConcern: true,
    safetyNote: 'Physical safety hazard — recommended as High priority and automatically elevated on submission.',
  },
  {
    id: 9,
    name: 'Missing Dustbins or Tissues',
    shortLabel: 'Dustbins & Tissues',
    description: 'Absent or overflowing waste bins, missing tissue dispensers, or depleted paper supplies.',
    suggestedPriority: 'Medium',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
  {
    id: 10,
    name: 'Unpleasant Odour',
    shortLabel: 'Unpleasant Odour',
    description: 'Persistent foul smell, drainage odour, or poor exhaust ventilation affecting hygiene.',
    suggestedPriority: 'High',
    isPrimaryObservation: false,
    isSafetyConcern: false,
  },
];

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const PRIORITY_LEVELS: PriorityLevel[] = ['Low', 'Medium', 'High', 'Critical'];

export const FACILITY_OPTIONS: string[] = [
  'Jet Sprays',
  'Mirrors',
  'Soap Dispensers',
  'Cubicle Hooks',
  'Dustbins',
  'Tissue Dispenser',
  'Exhaust Ventilation',
  'Wheelchair Grab Bars',
];

export type FeedbackCategory =
  | 'Cleanliness'
  | 'Facilities and equipment'
  | 'Accessibility'
  | 'Overall experience';

export const FEEDBACK_CATEGORIES: Array<{
  name: FeedbackCategory;
  description: string;
}> = [
  {
    name: 'Cleanliness',
    description: 'Hygiene, floor condition, odour, and waste bin upkeep.',
  },
  {
    name: 'Facilities and equipment',
    description: 'Soap dispensers, taps, flushes, mirrors, hooks, and jet sprays.',
  },
  {
    name: 'Accessibility',
    description: 'Signage clarity, doorway access, grab bars, and ease of use.',
  },
  {
    name: 'Overall experience',
    description: 'General comfort, privacy, and satisfaction with campus washrooms.',
  },
];

export interface VisitorFeedback {
  id?: number;
  feedback_id: string;
  rating: number;
  category: FeedbackCategory;
  washroom_id: number | null;
  washroom_code?: string | null;
  washroom_name?: string | null;
  building: string;
  floor: string;
  comments: string;
  created_at: string;
}

export interface FeedbackAnalytics {
  total_count: number;
  average_rating: number;
  rating_distribution: Record<number, number>;
  category_breakdown: Array<{
    category: FeedbackCategory;
    count: number;
    average_rating: number;
  }>;
}
