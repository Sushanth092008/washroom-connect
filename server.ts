/**
 * Washroom Connect — AI Studio Live Preview Server (Express + SQLite)
 *
 * NOTE ON ARCHITECTURE:
 * Google AI Studio Build mode executes a Node.js server runtime on port 3000.
 * This server mirrors the exact SQLite schema and REST API contract of the
 * standalone Python Flask + SQLite academic project located in `/WashroomConnect/`.
 * For local Windows / VS Code execution using Python Flask, run `/WashroomConnect/app.py`.
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const PORT = 3000;
const INSTANCE_DIR = path.resolve(process.cwd(), 'instance');
const DB_PATH = path.join(INSTANCE_DIR, 'washroom_preview.db');

if (!fs.existsSync(INSTANCE_DIR)) {
  fs.mkdirSync(INSTANCE_DIR, { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = DELETE');
db.pragma('synchronous = FULL');
db.pragma('busy_timeout = 5000');

const ALLOWED_CATEGORIES = [
  'Old Washroom Fixtures',
  'No Jet Sprays',
  'No Mirrors',
  'Malfunctioning Door Locks',
  'Empty or Non-Functional Soap Dispensers',
  'No Hooks or Holders Inside Cubicles',
  'Faulty Flushes',
  'Slippery Floors',
  'Missing Dustbins or Tissues',
  'Unpleasant Odour',
] as const;

const ALLOWED_PRIORITIES = ['Low', 'Medium', 'High', 'Critical'] as const;
const ALLOWED_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
  'Rejected',
] as const;
const ALLOWED_OPERATIONAL_STATUSES = [
  'Operational',
  'Partially Operational',
  'Maintenance Scheduled',
  'Temporarily Closed',
  'Inactive',
] as const;

// ---------------------------------------------------------------------------
// Password Hashing Helpers (scrypt + random salt)
// ---------------------------------------------------------------------------
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

// ---------------------------------------------------------------------------
// SQLite Schema Initialization
// ---------------------------------------------------------------------------
function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS washrooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      washroom_code TEXT NOT NULL UNIQUE,
      washroom_name TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL,
      block TEXT NOT NULL,
      gender_category TEXT NOT NULL,
      accessibility TEXT NOT NULL,
      facilities TEXT NOT NULL,
      operational_status TEXT NOT NULL DEFAULT 'Operational',
      maintenance_notes TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      reporter_name TEXT NOT NULL,
      washroom_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
      status TEXT NOT NULL CHECK (status IN ('Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected')),
      admin_remarks TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (washroom_id) REFERENCES washrooms(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS complaint_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id TEXT NOT NULL,
      previous_status TEXT,
      new_status TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      updated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (complaint_id) REFERENCES complaints(complaint_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_washrooms_building_floor ON washrooms(building, floor);
    CREATE INDEX IF NOT EXISTS idx_complaints_washroom ON complaints(washroom_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
    CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
    CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_history(complaint_id);
  `);
}

function seedDemoDataIfEmpty(): void {
  const washroomCount = db.prepare('SELECT COUNT(*) as count FROM washrooms').get() as {
    count: number;
  };
  if (washroomCount.count > 0) return;

  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3600_000).toISOString();

  const insertWashroom = db.prepare(`
    INSERT INTO washrooms (
      washroom_code, washroom_name, building, floor, block,
      gender_category, accessibility, facilities, operational_status,
      maintenance_notes, is_active, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const sampleWashrooms = [
    [
      'WR-A-G01',
      'Block A Ground East Washroom',
      'Academic Block A (Demo)',
      'Ground Floor',
      'East Wing',
      'Men',
      'Wheelchair Accessible',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Cubicle Hooks', 'Dustbins', 'Exhaust Ventilation']),
      'Operational',
      'Routine housekeeping completed every 4 hours.',
    ],
    [
      'WR-A-G02',
      'Block A Ground West Washroom',
      'Academic Block A (Demo)',
      'Ground Floor',
      'West Wing',
      'Women',
      'Wheelchair Accessible',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Dustbins', 'Tissue Dispenser']),
      'Operational',
      'Cubicle hook retrofit scheduled for all 4 stalls.',
    ],
    [
      'WR-A-101',
      'Block A First Floor North Washroom',
      'Academic Block A (Demo)',
      '1st Floor',
      'North Corridor',
      'Men',
      'Standard Access',
      JSON.stringify(['Mirrors', 'Soap Dispensers', 'Dustbins']),
      'Partially Operational',
      'Tap fixture replacement queued for Basin #2.',
    ],
    [
      'WR-A-201',
      'Block A Second Floor Accessible Washroom',
      'Academic Block A (Demo)',
      '2nd Floor',
      'South Wing',
      'All-Gender / Accessible',
      'Wheelchair Accessible + Grab Bars',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Cubicle Hooks', 'Dustbins', 'Tissue Dispenser', 'Wheelchair Grab Bars']),
      'Operational',
      'Verified fully functional during weekly inspection.',
    ],
    [
      'WR-B-G01',
      'Engineering Wing Ground Workshop Washroom',
      'Engineering Wing B (Demo)',
      'Ground Floor',
      'Workshop Corridor',
      'Men',
      'Standard Access',
      JSON.stringify(['Mirrors', 'Dustbins']),
      'Maintenance Scheduled',
      'Plumbing team assigned for flush valve servicing.',
    ],
    [
      'WR-B-101',
      'Engineering Wing First Floor CS Washroom',
      'Engineering Wing B (Demo)',
      '1st Floor',
      'CS Lab Wing',
      'Women',
      'Wheelchair Accessible',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Dustbins', 'Tissue Dispenser']),
      'Operational',
      'Priority check requested for Stall #2 door latch and cubicle hooks.',
    ],
    [
      'WR-B-201',
      'Engineering Wing Second Floor Seminar Washroom',
      'Engineering Wing B (Demo)',
      '2nd Floor',
      'Seminar Wing',
      'Men',
      'Standard Access',
      JSON.stringify(['Jet Sprays', 'Soap Dispensers', 'Dustbins']),
      'Operational',
      'Wall mirror mounting brackets awaiting delivery.',
    ],
    [
      'WR-L-G01',
      'Central Library Ground Atrium Washroom',
      'Central Library Complex (Demo)',
      'Ground Floor',
      'Main Atrium',
      'Women',
      'Wheelchair Accessible',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Cubicle Hooks', 'Dustbins', 'Tissue Dispenser', 'Exhaust Ventilation']),
      'Operational',
      'Soap dispensers refilled and checked.',
    ],
    [
      'WR-L-101',
      'Central Library First Floor Reading Washroom',
      'Central Library Complex (Demo)',
      '1st Floor',
      'Quiet Reading Wing',
      'All-Gender / Accessible',
      'Wheelchair Accessible + Grab Bars',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Cubicle Hooks', 'Dustbins', 'Tissue Dispenser', 'Wheelchair Grab Bars']),
      'Operational',
      'All accessories verified intact.',
    ],
    [
      'WR-S-G01',
      'Science Pavilion Ground Chemistry Washroom',
      'Science & Labs Pavilion (Demo)',
      'Ground Floor',
      'East Lab Block',
      'Men',
      'Standard Access',
      JSON.stringify(['Mirrors', 'Soap Dispensers', 'Dustbins']),
      'Partially Operational',
      'Wet-floor signage placed near sink drainage line.',
    ],
    [
      'WR-S-101',
      'Science Pavilion First Floor Physics Washroom',
      'Science & Labs Pavilion (Demo)',
      '1st Floor',
      'West Lab Block',
      'Women',
      'Wheelchair Accessible',
      JSON.stringify(['Jet Sprays', 'Mirrors', 'Soap Dispensers', 'Dustbins', 'Exhaust Ventilation']),
      'Operational',
      'Dustbins and tissue rolls restocked.',
    ],
  ];

  const codeToId = new Map<string, number>();
  const createdTime = hoursAgo(120);

  for (const row of sampleWashrooms) {
    const info = insertWashroom.run(...row, createdTime, createdTime);
    codeToId.set(row[0] as string, Number(info.lastInsertRowid));
  }

  const insertComplaint = db.prepare(`
    INSERT INTO complaints (
      complaint_id, user_id, reporter_name, washroom_id, category,
      description, priority, status, admin_remarks, created_at, updated_at
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertHistory = db.prepare(`
    INSERT INTO complaint_history (
      complaint_id, previous_status, new_status, remarks, updated_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const sampleComplaints: Array<{
    complaint_id: string;
    reporter: string;
    code: string;
    category: (typeof ALLOWED_CATEGORIES)[number];
    description: string;
    priority: (typeof ALLOWED_PRIORITIES)[number];
    status: (typeof ALLOWED_STATUSES)[number];
    admin_remarks: string;
    createdHrsAgo: number;
    history: Array<{ prev: string | null; next: string; remarks: string; by: string; hrsAgo: number }>;
  }> = [
    {
      complaint_id: 'WC-2026-1001',
      reporter: 'Aarav M. (Sample)',
      code: 'WR-A-G02',
      category: 'No Hooks or Holders Inside Cubicles',
      description:
        'None of the four cubicles have coat or backpack hooks on the inside of the doors. Students carrying laptops and lab coats have nowhere clean to hang bags.',
      priority: 'High',
      status: 'In Progress',
      admin_remarks: 'Stainless steel heavy-duty hooks procured; carpenter scheduled to install across all 4 cubicles.',
      createdHrsAgo: 38,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint registered by student via Washroom Connect.', by: 'Student Portal', hrsAgo: 38 },
        { prev: 'Submitted', next: 'Under Review', remarks: 'Verified missing hooks during Block A morning inspection.', by: 'Campus Facility Admin', hrsAgo: 30 },
        { prev: 'Under Review', next: 'In Progress', remarks: 'Stainless steel heavy-duty hooks procured; carpenter scheduled to install across all 4 cubicles.', by: 'Campus Facility Admin', hrsAgo: 12 },
      ],
    },
    {
      complaint_id: 'WC-2026-1002',
      reporter: 'Meera S. (Sample)',
      code: 'WR-B-101',
      category: 'Malfunctioning Door Locks',
      description:
        'The sliding latch on Cubicle #2 does not align with the frame and pops open easily. Immediate privacy and safety concern during lab breaks.',
      priority: 'Critical',
      status: 'Under Review',
      admin_remarks: 'Flagged as safety priority. Maintenance supervisor notified for same-day lock replacement.',
      createdHrsAgo: 20,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Safety & privacy issue reported via Washroom Connect.', by: 'Student Portal', hrsAgo: 20 },
        { prev: 'Submitted', next: 'Under Review', remarks: 'Flagged as safety priority. Maintenance supervisor notified for same-day lock replacement.', by: 'Campus Facility Admin', hrsAgo: 15 },
      ],
    },
    {
      complaint_id: 'WC-2026-1003',
      reporter: 'Rohan K. (Sample)',
      code: 'WR-S-G01',
      category: 'Slippery Floors',
      description:
        'Water is pooling near the first two sinks because of a slow drain, making the floor tiles extremely slippery near the entrance.',
      priority: 'High',
      status: 'Submitted',
      admin_remarks: '',
      createdHrsAgo: 6,
      history: [
        { prev: null, next: 'Submitted', remarks: 'High-priority slip hazard submitted by student.', by: 'Student Portal', hrsAgo: 6 },
      ],
    },
    {
      complaint_id: 'WC-2026-1004',
      reporter: 'Devika N. (Sample)',
      code: 'WR-B-G01',
      category: 'Faulty Flushes',
      description:
        'Flush lever in Cubicle #1 is loose and fails to clear water properly; Cubicle #3 flush valve runs continuously.',
      priority: 'High',
      status: 'In Progress',
      admin_remarks: 'Plumbing technician replacing both cistern valves and flush seals.',
      createdHrsAgo: 44,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 44 },
        { prev: 'Submitted', next: 'Under Review', remarks: 'Confirmed water leakage and valve wear.', by: 'Campus Facility Admin', hrsAgo: 36 },
        { prev: 'Under Review', next: 'In Progress', remarks: 'Plumbing technician replacing both cistern valves and flush seals.', by: 'Campus Facility Admin', hrsAgo: 18 },
      ],
    },
    {
      complaint_id: 'WC-2026-1005',
      reporter: 'Karthik P. (Sample)',
      code: 'WR-A-101',
      category: 'Old Washroom Fixtures',
      description:
        'Two washbasin taps are corroded and wobble at the base, causing water to spray unevenly when turned on.',
      priority: 'Medium',
      status: 'Under Review',
      admin_remarks: 'Replacement chrome pillar taps added to this week hardware requisition.',
      createdHrsAgo: 52,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 52 },
        { prev: 'Submitted', next: 'Under Review', remarks: 'Replacement chrome pillar taps added to this week hardware requisition.', by: 'Campus Facility Admin', hrsAgo: 28 },
      ],
    },
    {
      complaint_id: 'WC-2026-1006',
      reporter: 'Nikhil R. (Sample)',
      code: 'WR-S-G01',
      category: 'No Jet Sprays',
      description:
        'Cubicles #1 and #2 are missing jet spray hoses and holders completely.',
      priority: 'Medium',
      status: 'Submitted',
      admin_remarks: '',
      createdHrsAgo: 14,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 14 },
      ],
    },
    {
      complaint_id: 'WC-2026-1007',
      reporter: 'Pranav V. (Sample)',
      code: 'WR-B-201',
      category: 'No Mirrors',
      description:
        'There is no mirror mounted above the washbasin counter in the second floor seminar wing washroom.',
      priority: 'Low',
      status: 'Submitted',
      admin_remarks: '',
      createdHrsAgo: 31,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 31 },
      ],
    },
    {
      complaint_id: 'WC-2026-1008',
      reporter: 'Ananya D. (Sample)',
      code: 'WR-L-G01',
      category: 'Empty or Non-Functional Soap Dispensers',
      description:
        'Both wall-mounted liquid soap dispensers beside the atrium washbasins were empty after lunch hours.',
      priority: 'Medium',
      status: 'Resolved',
      admin_remarks: 'Dispensers refilled with antibacterial handwash and pump nozzles cleaned.',
      createdHrsAgo: 72,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 72 },
        { prev: 'Submitted', next: 'In Progress', remarks: 'Housekeeping team assigned to refill dispensers.', by: 'Campus Facility Admin', hrsAgo: 68 },
        { prev: 'In Progress', next: 'Resolved', remarks: 'Dispensers refilled with antibacterial handwash and pump nozzles cleaned.', by: 'Campus Facility Admin', hrsAgo: 65 },
      ],
    },
    {
      complaint_id: 'WC-2026-1009',
      reporter: 'Sneha T. (Sample)',
      code: 'WR-S-101',
      category: 'Missing Dustbins or Tissues',
      description:
        'Tissue roll dispenser was empty and the corner pedal dustbin was missing after morning cleaning.',
      priority: 'Medium',
      status: 'Resolved',
      admin_remarks: 'Placed new covered pedal dustbin and restocked tissue rolls.',
      createdHrsAgo: 60,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 60 },
        { prev: 'Submitted', next: 'Resolved', remarks: 'Placed new covered pedal dustbin and restocked tissue rolls.', by: 'Campus Facility Admin', hrsAgo: 54 },
      ],
    },
    {
      complaint_id: 'WC-2026-1010',
      reporter: 'Siddharth B. (Sample)',
      code: 'WR-A-101',
      category: 'Unpleasant Odour',
      description:
        'Strong drainage odour near the far wall; exhaust fan switch appears disconnected.',
      priority: 'High',
      status: 'Under Review',
      admin_remarks: 'Electrician and sanitation team scheduled to inspect exhaust fan and floor trap.',
      createdHrsAgo: 25,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 25 },
        { prev: 'Submitted', next: 'Under Review', remarks: 'Electrician and sanitation team scheduled to inspect exhaust fan and floor trap.', by: 'Campus Facility Admin', hrsAgo: 19 },
      ],
    },
    {
      complaint_id: 'WC-2026-1011',
      reporter: 'Ishita G. (Sample)',
      code: 'WR-B-101',
      category: 'No Hooks or Holders Inside Cubicles',
      description:
        'Cubicle #1 and #3 have broken plastic hook stubs with no wall shelf or bag holder for student backpacks.',
      priority: 'High',
      status: 'Submitted',
      admin_remarks: '',
      createdHrsAgo: 9,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Primary observation complaint registered via Washroom Connect.', by: 'Student Portal', hrsAgo: 9 },
      ],
    },
    {
      complaint_id: 'WC-2026-1012',
      reporter: 'Varun L. (Sample)',
      code: 'WR-A-G01',
      category: 'No Mirrors',
      description: 'Reported mirror missing in Ground East washroom.',
      priority: 'Low',
      status: 'Rejected',
      admin_remarks: 'Site inspection confirmed all three mirrors in WR-A-G01 are intact; likely intended for Engineering Wing B.',
      createdHrsAgo: 84,
      history: [
        { prev: null, next: 'Submitted', remarks: 'Complaint submitted via Washroom Connect.', by: 'Student Portal', hrsAgo: 84 },
        { prev: 'Submitted', next: 'Rejected', remarks: 'Site inspection confirmed all three mirrors in WR-A-G01 are intact; likely intended for Engineering Wing B.', by: 'Campus Facility Admin', hrsAgo: 78 },
      ],
    },
  ];

  const tx = db.transaction(() => {
    for (const c of sampleComplaints) {
      const washroomId = codeToId.get(c.code);
      if (!washroomId) continue;
      const createdAt = hoursAgo(c.createdHrsAgo);
      const latestHrs = c.history[c.history.length - 1]?.hrsAgo ?? c.createdHrsAgo;
      const updatedAt = hoursAgo(latestHrs);

      insertComplaint.run(
        c.complaint_id,
        c.reporter,
        washroomId,
        c.category,
        c.description,
        c.priority,
        c.status,
        c.admin_remarks,
        createdAt,
        updatedAt
      );

      for (const h of c.history) {
        insertHistory.run(c.complaint_id, h.prev, h.next, h.remarks, h.by, hoursAgo(h.hrsAgo));
      }
    }
  });

  tx();
}

initializeDatabase();
seedDemoDataIfEmpty();

// ---------------------------------------------------------------------------
// In-Memory Server Session Store (Bearer Token)
// ---------------------------------------------------------------------------
interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: 'admin';
  expiresAt: number;
}

const sessions = new Map<string, SessionUser>();
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function createSession(user: Omit<SessionUser, 'expiresAt'>): string {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { ...user, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function getSessionFromRequest(req: Request): SessionUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const session = sessions.get(token);
  if (!session) return null;
  if (Date.now() > session.expiresAt) {
    sessions.delete(token);
    return null;
  }
  return session;
}

// ---------------------------------------------------------------------------
// Strict Input Validation & Database Error Helpers (Mirrors Flask validation.py)
// ---------------------------------------------------------------------------
const WASHROOM_CODE_PATTERN = /^[A-Z0-9_-]{2,32}$/;
const NUMERIC_ID_PATTERN = /^[1-9]\d*$/;
const MAX_FACILITIES_COUNT = 25;
const MAX_FACILITY_LEN = 60;
const MAX_ADMIN_REMARKS_LENGTH = 1000;

class ValidationError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function assertJsonObject(body: unknown): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ValidationError('JSON request body must be an object.');
  }
  return body as Record<string, unknown>;
}

function requireString(
  data: Record<string, unknown>,
  field: string,
  opts: { label: string; minLen?: number; maxLen?: number; strip?: boolean }
): string {
  const { label, minLen = 1, maxLen = 255, strip = true } = opts;
  if (!(field in data) || data[field] === null || data[field] === undefined) {
    throw new ValidationError(`${label} is required.`);
  }
  const raw = data[field];
  if (typeof raw !== 'string') {
    throw new ValidationError(`${label} must be a text string.`);
  }
  const value = strip ? raw.trim() : raw;
  if (value.length < minLen) {
    throw new ValidationError(
      minLen === 1 ? `${label} is required.` : `${label} must be at least ${minLen} characters.`
    );
  }
  if (value.length > maxLen) {
    throw new ValidationError(`${label} must not exceed ${maxLen} characters.`);
  }
  return value;
}

function optionalString(
  data: Record<string, unknown>,
  field: string,
  opts: { label: string; defaultVal?: string; minLen?: number; maxLen?: number; strip?: boolean }
): string {
  const { label, defaultVal = '', minLen = 0, maxLen = 500, strip = true } = opts;
  if (!(field in data)) {
    return defaultVal;
  }
  const raw = data[field];
  if (raw === null || typeof raw !== 'string') {
    throw new ValidationError(`${label} must be a text string.`);
  }
  const value = strip ? raw.trim() : raw;
  if (value.length < minLen) {
    throw new ValidationError(`${label} must be at least ${minLen} characters.`);
  }
  if (value.length > maxLen) {
    throw new ValidationError(`${label} must not exceed ${maxLen} characters.`);
  }
  return value;
}

function requirePositiveInt(data: Record<string, unknown>, field: string, label: string): number {
  if (!(field in data) || data[field] === null || data[field] === undefined) {
    throw new ValidationError(`${label} is required.`);
  }
  const raw = data[field];
  if (typeof raw === 'boolean') {
    throw new ValidationError(`${label} must be a positive integer.`);
  }
  let value: number;
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    value = raw;
  } else if (typeof raw === 'string' && NUMERIC_ID_PATTERN.test(raw.trim())) {
    value = Number(raw.trim());
  } else {
    throw new ValidationError(`${label} must be a positive integer.`);
  }
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new ValidationError(`${label} must be a positive integer.`);
  }
  return value;
}

function validateFacilities(data: Record<string, unknown>, field = 'facilities'): string[] {
  if (!(field in data)) return [];
  const raw = data[field];
  if (!Array.isArray(raw)) {
    throw new ValidationError('Facilities must be provided as a list of facility names.');
  }
  if (raw.length > MAX_FACILITIES_COUNT) {
    throw new ValidationError(`Facilities list cannot contain more than ${MAX_FACILITIES_COUNT} items.`);
  }
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') {
      throw new ValidationError('Each facility entry must be a text string.');
    }
    const text = item.trim();
    if (!text) {
      throw new ValidationError('Facility entries cannot be empty.');
    }
    if (text.length > MAX_FACILITY_LEN) {
      throw new ValidationError(`Each facility name must not exceed ${MAX_FACILITY_LEN} characters.`);
    }
    const key = text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(text);
    }
  }
  return cleaned;
}

function requireActiveFlag(data: Record<string, unknown>, field = 'is_active'): 0 | 1 {
  if (!(field in data) || data[field] === null || data[field] === undefined) {
    throw new ValidationError('is_active must be provided as a boolean or 0/1.');
  }
  const raw = data[field];
  if (typeof raw === 'boolean') {
    return raw ? 1 : 0;
  }
  if (typeof raw === 'number' && (raw === 0 || raw === 1)) {
    return raw;
  }
  throw new ValidationError('is_active must be a boolean (true/false) or 0/1.');
}

function validateWashroomFields(data: Record<string, unknown>, requireCode: boolean) {
  let washroomCode = '';
  if (requireCode) {
    washroomCode = requireString(data, 'washroom_code', {
      label: 'Washroom code',
      minLen: 2,
      maxLen: 32,
    }).toUpperCase();
    if (!WASHROOM_CODE_PATTERN.test(washroomCode)) {
      throw new ValidationError(
        'Washroom code must be 2–32 characters using only letters, numbers, hyphens, or underscores.'
      );
    }
  }

  const washroomName = requireString(data, 'washroom_name', {
    label: 'Washroom name',
    minLen: 2,
    maxLen: 120,
  });
  const building = requireString(data, 'building', {
    label: 'Building',
    minLen: 2,
    maxLen: 120,
  });
  const floor = requireString(data, 'floor', {
    label: 'Floor',
    minLen: 1,
    maxLen: 60,
  });
  const block = requireString(data, 'block', {
    label: 'Block / Wing',
    minLen: 1,
    maxLen: 80,
  });
  const genderCategory = requireString(data, 'gender_category', {
    label: 'Gender category',
    minLen: 2,
    maxLen: 60,
  });
  const accessibility = requireString(data, 'accessibility', {
    label: 'Accessibility',
    minLen: 2,
    maxLen: 120,
  });
  const operationalStatus = optionalString(data, 'operational_status', {
    label: 'Operational status',
    defaultVal: 'Operational',
    minLen: 1,
    maxLen: 60,
  });
  if (
    !ALLOWED_OPERATIONAL_STATUSES.includes(
      operationalStatus as (typeof ALLOWED_OPERATIONAL_STATUSES)[number]
    )
  ) {
    throw new ValidationError('Invalid operational status.');
  }

  const maintenanceNotes = optionalString(data, 'maintenance_notes', {
    label: 'Maintenance notes',
    defaultVal: '',
    maxLen: 500,
  });
  const facilities = validateFacilities(data, 'facilities');

  return {
    washroomCode,
    washroomName,
    building,
    floor,
    block,
    genderCategory,
    accessibility,
    operationalStatus,
    maintenanceNotes,
    facilities,
  };
}

function handleRouteError(err: unknown, res: Response, fallbackMsg: string): void {
  if (err instanceof ValidationError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  const code = typeof (err as { code?: unknown })?.code === 'string' ? (err as { code: string }).code : '';
  if (code.startsWith('SQLITE_CONSTRAINT')) {
    if (code.includes('UNIQUE') || code.includes('PRIMARYKEY')) {
      res.status(409).json({ error: 'A conflicting database record already exists.' });
      return;
    }
    res.status(400).json({ error: 'Database constraint validation failed.' });
    return;
  }
  res.status(500).json({ error: fallbackMsg });
}

function revokeBearerTokenIfPresent(req: Request): void {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    sessions.delete(authHeader.slice(7).trim());
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function parseWashroomRow(row: Record<string, unknown>) {
  let facilities: string[] = [];
  try {
    facilities = JSON.parse(String(row.facilities ?? '[]'));
  } catch {
    facilities = [];
  }
  return {
    ...row,
    facilities,
  };
}

function generateUniqueComplaintId(): string {
  const year = new Date().getFullYear();
  for (let i = 0; i < 10; i++) {
    const suffix = crypto.randomInt(1000, 9999);
    const candidate = `WC-${year}-${suffix}`;
    const exists = db
      .prepare('SELECT 1 FROM complaints WHERE complaint_id = ?')
      .get(candidate);
    if (!exists) return candidate;
  }
  return `WC-${year}-${Date.now().toString().slice(-6)}`;
}

function computeStats() {
  const washroomTotals = db
    .prepare(
      `SELECT
        COUNT(*) as total_washrooms,
        SUM(CASE WHEN operational_status = 'Operational' THEN 1 ELSE 0 END) as operational_washrooms,
        COUNT(DISTINCT building) as total_buildings
       FROM washrooms WHERE is_active = 1`
    )
    .get() as {
    total_washrooms: number;
    operational_washrooms: number | null;
    total_buildings: number;
  };

  const complaintCounts = db
    .prepare(
      `SELECT
        COUNT(*) as total_complaints,
        SUM(CASE WHEN status IN ('Submitted', 'Under Review', 'In Progress') THEN 1 ELSE 0 END) as pending_complaints,
        SUM(CASE WHEN status = 'Submitted' THEN 1 ELSE 0 END) as submitted_complaints,
        SUM(CASE WHEN status = 'Under Review' THEN 1 ELSE 0 END) as under_review_complaints,
        SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as in_progress_complaints,
        SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) as resolved_complaints,
        SUM(CASE WHEN status = 'Rejected' THEN 1 ELSE 0 END) as rejected_complaints,
        SUM(CASE WHEN (priority = 'Critical' OR category IN ('Slippery Floors', 'Malfunctioning Door Locks')) AND status NOT IN ('Resolved', 'Rejected') THEN 1 ELSE 0 END) as critical_safety_complaints,
        SUM(CASE WHEN category = 'No Hooks or Holders Inside Cubicles' THEN 1 ELSE 0 END) as primary_observation_complaints
       FROM complaints`
    )
    .get() as Record<string, number | null>;

  const buildingsRaw = db
    .prepare(
      `SELECT
        w.building,
        COUNT(DISTINCT w.id) as washroom_count,
        GROUP_CONCAT(DISTINCT w.floor) as floors_csv,
        (
          SELECT COUNT(*)
          FROM complaints c
          INNER JOIN washrooms w2 ON c.washroom_id = w2.id
          WHERE w2.building = w.building AND c.status IN ('Submitted', 'Under Review', 'In Progress')
        ) as open_complaints
       FROM washrooms w
       WHERE w.is_active = 1
       GROUP BY w.building
       ORDER BY w.building ASC`
    )
    .all() as Array<{
    building: string;
    washroom_count: number;
    floors_csv: string | null;
    open_complaints: number;
  }>;

  const recentComplaints = db
    .prepare(
      `SELECT
        c.id, c.complaint_id, c.washroom_id, c.category,
        c.description, c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
        w.washroom_code, w.washroom_name, w.building, w.floor, w.block
       FROM complaints c
       INNER JOIN washrooms w ON c.washroom_id = w.id
       ORDER BY c.created_at DESC
       LIMIT 6`
    )
    .all();

  return {
    total_washrooms: washroomTotals.total_washrooms ?? 0,
    operational_washrooms: washroomTotals.operational_washrooms ?? 0,
    total_buildings: washroomTotals.total_buildings ?? 0,
    total_complaints: complaintCounts.total_complaints ?? 0,
    pending_complaints: complaintCounts.pending_complaints ?? 0,
    submitted_complaints: complaintCounts.submitted_complaints ?? 0,
    under_review_complaints: complaintCounts.under_review_complaints ?? 0,
    in_progress_complaints: complaintCounts.in_progress_complaints ?? 0,
    resolved_complaints: complaintCounts.resolved_complaints ?? 0,
    rejected_complaints: complaintCounts.rejected_complaints ?? 0,
    critical_safety_complaints: complaintCounts.critical_safety_complaints ?? 0,
    primary_observation_complaints: complaintCounts.primary_observation_complaints ?? 0,
    building_summary: buildingsRaw.map((b) => ({
      building: b.building,
      washroom_count: b.washroom_count,
      floors: b.floors_csv ? b.floors_csv.split(',').sort() : [],
      open_complaints: b.open_complaints,
    })),
    recent_complaints: recentComplaints,
  };
}

// ---------------------------------------------------------------------------
// Express App & Security Middleware
// ---------------------------------------------------------------------------
const app = express();

// Prevent browsers and proxies from caching dynamic API responses
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.use(express.json({ limit: '256kb', strict: false }));

// Return clean JSON errors for malformed JSON or oversized payloads
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api/')) {
    next(err);
    return;
  }
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.too.large' || e?.status === 413) {
    res.status(413).json({ error: 'Request payload exceeds the maximum allowed size.' });
    return;
  }
  if (err instanceof SyntaxError || e?.type === 'entity.parse.failed' || e?.status === 400) {
    res.status(400).json({ error: 'Malformed JSON payload.' });
    return;
  }
  next(err);
});

// Require custom AJAX header on API state-changing requests (CSRF defense-in-depth)
function requireCustomHeader(req: Request, res: Response, next: NextFunction): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const header = req.headers['x-requested-with'];
    if (header !== 'WashroomConnect') {
      res.status(403).json({ error: 'Missing required security request header.' });
      return;
    }
  }
  next();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const session = getSessionFromRequest(req);
  if (!session || session.role !== 'admin') {
    res.status(401).json({ error: 'Administrator authentication is required.' });
    return;
  }
  (req as Request & { adminUser?: SessionUser }).adminUser = session;
  next();
}

app.use('/api', requireCustomHeader);

// ---------------------------------------------------------------------------
// Public & Student API Routes
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', database: 'sqlite', preview_runtime: 'nodejs-mirror' });
});

app.get('/api/categories', (_req, res) => {
  res.json({
    categories: ALLOWED_CATEGORIES.map((name, idx) => ({
      id: idx + 1,
      name,
      is_primary_observation: name === 'No Hooks or Holders Inside Cubicles',
      is_safety_concern: name === 'Malfunctioning Door Locks' || name === 'Slippery Floors',
    })),
  });
});

app.get('/api/dashboard/stats', (_req, res) => {
  try {
    res.json(computeStats());
  } catch {
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

app.get('/api/washrooms', (req, res) => {
  try {
    const building = typeof req.query.building === 'string' ? req.query.building.trim() : '';
    const floor = typeof req.query.floor === 'string' ? req.query.floor.trim() : '';
    const gender = typeof req.query.gender === 'string' ? req.query.gender.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const includeInactive = req.query.include_inactive === 'true' && Boolean(getSessionFromRequest(req));

    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (!includeInactive) {
      whereClauses.push('w.is_active = 1');
    }
    if (building) {
      whereClauses.push('w.building = ?');
      params.push(building);
    }
    if (floor) {
      whereClauses.push('w.floor = ?');
      params.push(floor);
    }
    if (gender) {
      whereClauses.push('w.gender_category = ?');
      params.push(gender);
    }
    if (status) {
      whereClauses.push('w.operational_status = ?');
      params.push(status);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT
          w.*,
          (
            SELECT COUNT(*) FROM complaints c
            WHERE c.washroom_id = w.id AND c.status IN ('Submitted', 'Under Review', 'In Progress')
          ) as unresolved_count
         FROM washrooms w
         ${whereSql}
         ORDER BY w.building ASC, w.floor ASC, w.washroom_code ASC`
      )
      .all(...params) as Record<string, unknown>[];

    const buildings = (
      db
        .prepare('SELECT DISTINCT building FROM washrooms WHERE is_active = 1 ORDER BY building ASC')
        .all() as Array<{ building: string }>
    ).map((r) => r.building);

    const floorRows = building
      ? (db
          .prepare(
            'SELECT DISTINCT floor FROM washrooms WHERE is_active = 1 AND building = ? ORDER BY floor ASC'
          )
          .all(building) as Array<{ floor: string }>)
      : (db
          .prepare('SELECT DISTINCT floor FROM washrooms WHERE is_active = 1 ORDER BY floor ASC')
          .all() as Array<{ floor: string }>);

    res.json({
      washrooms: rows.map(parseWashroomRow),
      buildings,
      floors: floorRows.map((r) => r.floor),
    });
  } catch {
    res.status(500).json({ error: 'Unable to fetch campus washrooms.' });
  }
});

app.get('/api/washrooms/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid washroom ID.' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM washrooms WHERE id = ? AND is_active = 1')
      .get(id) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Washroom record not found.' });
      return;
    }

    const unresolvedComplaints = db
      .prepare(
        `SELECT
          c.id, c.complaint_id, c.washroom_id, c.category,
          c.description, c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at
         FROM complaints c
         WHERE c.washroom_id = ? AND c.status IN ('Submitted', 'Under Review', 'In Progress')
         ORDER BY c.created_at DESC`
      )
      .all(id);

    res.json({
      washroom: parseWashroomRow(row),
      unresolved_complaints: unresolvedComplaints,
    });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve washroom details.' });
  }
});

app.post('/api/complaints', (req, res) => {
  try {
    const data = assertJsonObject(req.body);
    const reporterName = requireString(data, 'reporter_name', {
      label: 'Display name',
      minLen: 2,
      maxLen: 80,
    });
    const washroomId = requirePositiveInt(data, 'washroom_id', 'Washroom ID');
    const category = requireString(data, 'category', {
      label: 'Issue category',
      minLen: 1,
      maxLen: 120,
    });
    const description = requireString(data, 'description', {
      label: 'Description',
      minLen: 10,
      maxLen: 1000,
    });
    let priority = requireString(data, 'priority', {
      label: 'Priority',
      minLen: 1,
      maxLen: 32,
    });

    if (!ALLOWED_CATEGORIES.includes(category as (typeof ALLOWED_CATEGORIES)[number])) {
      res.status(400).json({ error: 'Please choose one of the ten supported issue categories.' });
      return;
    }
    if (!ALLOWED_PRIORITIES.includes(priority as (typeof ALLOWED_PRIORITIES)[number])) {
      res.status(400).json({ error: 'Invalid priority level.' });
      return;
    }

    const washroom = db
      .prepare('SELECT id, washroom_name, building, floor, block, washroom_code FROM washrooms WHERE id = ? AND is_active = 1')
      .get(washroomId) as Record<string, unknown> | undefined;

    if (!washroom) {
      res.status(404).json({ error: 'Selected washroom does not exist or is inactive.' });
      return;
    }

    // Safety auto-flagging rule (Categories 4 & 8)
    if (category === 'Slippery Floors' && (priority === 'Low' || priority === 'Medium')) {
      priority = 'High';
    }
    if (category === 'Malfunctioning Door Locks' && (priority === 'Low' || priority === 'Medium')) {
      priority = 'High';
    }

    const complaintId = generateUniqueComplaintId();
    const now = new Date().toISOString();

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO complaints (
          complaint_id, user_id, reporter_name, washroom_id, category,
          description, priority, status, admin_remarks, created_at, updated_at
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'Submitted', '', ?, ?)`
      ).run(complaintId, reporterName, washroomId, category, description, priority, now, now);

      db.prepare(
        `INSERT INTO complaint_history (
          complaint_id, previous_status, new_status, remarks, updated_by, created_at
        ) VALUES (?, NULL, 'Submitted', ?, 'Student Portal', ?)`
      ).run(
        complaintId,
        category === 'Slippery Floors'
          ? 'Complaint submitted and flagged as High priority safety hazard.'
          : category === 'Malfunctioning Door Locks'
          ? 'Complaint submitted and flagged as Safety & Privacy concern.'
          : 'Complaint submitted via Washroom Connect.',
        now
      );
    });

    tx();

    const created = db
      .prepare(
        `SELECT
          c.id, c.complaint_id, c.washroom_id, c.category, c.description,
          c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
          w.washroom_code, w.washroom_name, w.building, w.floor, w.block
         FROM complaints c
         INNER JOIN washrooms w ON c.washroom_id = w.id
         WHERE c.complaint_id = ?`
      )
      .get(complaintId);

    res.status(201).json({
      message: 'Maintenance issue submitted successfully.',
      complaint: created,
    });
  } catch (err) {
    handleRouteError(err, res, 'Unable to submit complaint right now.');
  }
});

app.get('/api/complaints/:complaintId', (req, res) => {
  try {
    const complaintId = req.params.complaintId.trim().toUpperCase();
    if (!/^WC-\d{4}-\d{4,6}$/.test(complaintId)) {
      res.status(400).json({ error: 'Complaint ID format should look like WC-2026-1001.' });
      return;
    }

    const complaint = db
      .prepare(
        `SELECT
          c.id, c.complaint_id, c.washroom_id, c.category, c.description,
          c.priority, c.status, c.admin_remarks, c.created_at, c.updated_at,
          w.washroom_code, w.washroom_name, w.building, w.floor, w.block
         FROM complaints c
         INNER JOIN washrooms w ON c.washroom_id = w.id
         WHERE UPPER(c.complaint_id) = ?`
      )
      .get(complaintId) as Record<string, unknown> | undefined;

    if (!complaint) {
      res.status(404).json({ error: `No complaint found with ID ${complaintId}.` });
      return;
    }

    const history = db
      .prepare(
        `SELECT id, complaint_id, previous_status, new_status, remarks, updated_by, created_at
         FROM complaint_history
         WHERE UPPER(complaint_id) = ?
         ORDER BY created_at ASC, id ASC`
      )
      .all(complaintId);

    res.json({
      complaint: {
        ...complaint,
        history,
      },
    });
  } catch {
    res.status(500).json({ error: 'Unable to track complaint.' });
  }
});

// ---------------------------------------------------------------------------
// Authentication Routes (Env-backed or First-Run One-Time Admin Setup)
// ---------------------------------------------------------------------------
app.get('/api/auth/bootstrap-status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  const defaultEmail = (process.env.ADMIN_EMAIL || 'admin@campus-demo.edu').trim();

  res.json({
    needsSetup: !envConfigured && !existingAdmin,
    defaultEmail,
    envConfigured,
  });
});

app.post('/api/auth/setup-admin', (req, res) => {
  try {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();

    if (envConfigured || existingAdmin) {
      res.status(403).json({ error: 'Administrator account is already configured.' });
      return;
    }

    const data = assertJsonObject(req.body);
    const name = requireString(data, 'name', {
      label: 'Administrator name',
      minLen: 2,
      maxLen: 80,
    });
    const email = requireString(data, 'email', {
      label: 'Email address',
      minLen: 3,
      maxLen: 254,
    }).toLowerCase();
    const password = requireString(data, 'password', {
      label: 'Password',
      minLen: 8,
      maxLen: 128,
      strip: false,
    });

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const now = new Date().toISOString();

    const info = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, role, created_at)
         VALUES (?, ?, ?, 'admin', ?)`
      )
      .run(name, email, passwordHash, now);

    const adminUser = {
      id: Number(info.lastInsertRowid),
      name,
      email,
      role: 'admin' as const,
    };

    revokeBearerTokenIfPresent(req);
    const token = createSession(adminUser);
    res.status(201).json({ token, user: adminUser });
  } catch (err) {
    handleRouteError(err, res, 'Failed to initialize administrator account.');
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const data = assertJsonObject(req.body);
    const email = requireString(data, 'email', {
      label: 'Email',
      minLen: 1,
      maxLen: 254,
    }).toLowerCase();
    const password = requireString(data, 'password', {
      label: 'Password',
      minLen: 1,
      maxLen: 128,
      strip: false,
    });

    // Environment-configured admin always takes precedence
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_EMAIL || 'admin@campus-demo.edu').trim().toLowerCase();

    if (envPassword) {
      const providedBuf = crypto.createHash('sha256').update(password).digest();
      const expectedBuf = crypto.createHash('sha256').update(envPassword).digest();
      if (email === envEmail && crypto.timingSafeEqual(providedBuf, expectedBuf)) {
        const adminUser = {
          id: 0,
          name: 'Campus Facility Admin',
          email: envEmail,
          role: 'admin' as const,
        };
        revokeBearerTokenIfPresent(req);
        const token = createSession(adminUser);
        res.json({ token, user: adminUser });
        return;
      }
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const userRow = db
      .prepare("SELECT id, name, email, password_hash, role FROM users WHERE LOWER(email) = ? AND role = 'admin'")
      .get(email) as
      | { id: number; name: string; email: string; password_hash: string; role: 'admin' }
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const adminUser = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: 'admin' as const,
    };
    revokeBearerTokenIfPresent(req);
    const token = createSession(adminUser);
    res.json({ token, user: adminUser });
  } catch (err) {
    handleRouteError(err, res, 'Authentication failed.');
  }
});

app.get('/api/auth/me', (req, res) => {
  const session = getSessionFromRequest(req);
  if (!session) {
    res.json({ user: null });
    return;
  }
  res.json({
    user: {
      id: session.id,
      name: session.name,
      email: session.email,
      role: session.role,
    },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    sessions.delete(authHeader.slice(7).trim());
  }
  res.json({ message: 'Signed out successfully.' });
});

// ---------------------------------------------------------------------------
// Protected Administrator API Routes
// ---------------------------------------------------------------------------
app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  try {
    res.json(computeStats());
  } catch {
    res.status(500).json({ error: 'Unable to load admin statistics.' });
  }
});

app.get('/api/admin/complaints', requireAdmin, (req, res) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const building = typeof req.query.building === 'string' ? req.query.building.trim() : '';
    const floor = typeof req.query.floor === 'string' ? req.query.floor.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';

    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (search) {
      whereClauses.push('(UPPER(c.complaint_id) LIKE ? OR LOWER(w.washroom_name) LIKE ? OR LOWER(c.description) LIKE ?)');
      params.push(`%${search.toUpperCase()}%`, `%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
    }
    if (building) {
      whereClauses.push('w.building = ?');
      params.push(building);
    }
    if (floor) {
      whereClauses.push('w.floor = ?');
      params.push(floor);
    }
    if (category) {
      whereClauses.push('c.category = ?');
      params.push(category);
    }
    if (status) {
      whereClauses.push('c.status = ?');
      params.push(status);
    }
    if (priority) {
      whereClauses.push('c.priority = ?');
      params.push(priority);
    }

    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const complaints = db
      .prepare(
        `SELECT
          c.*, w.washroom_code, w.washroom_name, w.building, w.floor, w.block
         FROM complaints c
         INNER JOIN washrooms w ON c.washroom_id = w.id
         ${whereSql}
         ORDER BY
           CASE c.priority WHEN 'Critical' THEN 1 WHEN 'High' THEN 2 WHEN 'Medium' THEN 3 ELSE 4 END ASC,
           c.created_at DESC`
      )
      .all(...params) as Array<Record<string, unknown>>;

    const historyStmt = db.prepare(
      `SELECT id, complaint_id, previous_status, new_status, remarks, updated_by, created_at
       FROM complaint_history WHERE complaint_id = ? ORDER BY created_at ASC, id ASC`
    );

    const enriched = complaints.map((item) => ({
      ...item,
      history: historyStmt.all(item.complaint_id),
    }));

    res.json({ complaints: enriched, total: enriched.length });
  } catch {
    res.status(500).json({ error: 'Unable to retrieve complaints.' });
  }
});

app.patch('/api/admin/complaints/:complaintId', requireAdmin, (req, res) => {
  try {
    const adminUser = (req as Request & { adminUser: SessionUser }).adminUser;
    const complaintId = req.params.complaintId.trim().toUpperCase();
    const data = assertJsonObject(req.body);

    const existing = db
      .prepare('SELECT * FROM complaints WHERE UPPER(complaint_id) = ?')
      .get(complaintId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Complaint not found.' });
      return;
    }

    const nextStatus = optionalString(data, 'status', {
      label: 'Status',
      defaultVal: String(existing.status),
      minLen: 1,
      maxLen: 32,
    });
    const nextPriority = optionalString(data, 'priority', {
      label: 'Priority',
      defaultVal: String(existing.priority),
      minLen: 1,
      maxLen: 32,
    });
    const nextRemarks = optionalString(data, 'admin_remarks', {
      label: 'Admin remarks',
      defaultVal: String(existing.admin_remarks),
      maxLen: MAX_ADMIN_REMARKS_LENGTH,
    });

    if (!ALLOWED_STATUSES.includes(nextStatus as (typeof ALLOWED_STATUSES)[number])) {
      res.status(400).json({ error: 'Invalid complaint status.' });
      return;
    }
    if (!ALLOWED_PRIORITIES.includes(nextPriority as (typeof ALLOWED_PRIORITIES)[number])) {
      res.status(400).json({ error: 'Invalid priority level.' });
      return;
    }

    const now = new Date().toISOString();
    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE complaints
         SET status = ?, priority = ?, admin_remarks = ?, updated_at = ?
         WHERE complaint_id = ?`
      ).run(nextStatus, nextPriority, nextRemarks, now, existing.complaint_id);

      const statusChanged = nextStatus !== existing.status;
      const priorityChanged = nextPriority !== existing.priority;
      const remarksChanged = nextRemarks !== existing.admin_remarks;

      if (statusChanged || priorityChanged || remarksChanged) {
        const summaryNote =
          nextRemarks ||
          (priorityChanged
            ? `Priority adjusted to ${nextPriority}.`
            : `Status updated from ${existing.status} to ${nextStatus}.`);

        db.prepare(
          `INSERT INTO complaint_history (
            complaint_id, previous_status, new_status, remarks, updated_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?)`
        ).run(
          existing.complaint_id,
          String(existing.status),
          nextStatus,
          summaryNote,
          adminUser.name,
          now
        );
      }
    });

    tx();

    const updated = db
      .prepare(
        `SELECT c.*, w.washroom_code, w.washroom_name, w.building, w.floor, w.block
         FROM complaints c
         INNER JOIN washrooms w ON c.washroom_id = w.id
         WHERE c.complaint_id = ?`
      )
      .get(existing.complaint_id) as Record<string, unknown>;

    const history = db
      .prepare(
        'SELECT * FROM complaint_history WHERE complaint_id = ? ORDER BY created_at ASC, id ASC'
      )
      .all(existing.complaint_id);

    res.json({
      message: 'Complaint updated successfully.',
      complaint: { ...updated, history },
    });
  } catch (err) {
    handleRouteError(err, res, 'Unable to update complaint.');
  }
});

app.post('/api/admin/washrooms', requireAdmin, (req, res) => {
  try {
    const data = assertJsonObject(req.body);
    const fields = validateWashroomFields(data, true);

    const duplicate = db
      .prepare(
        `SELECT id FROM washrooms
         WHERE UPPER(washroom_code) = ? OR (LOWER(washroom_name) = ? AND LOWER(building) = ? AND LOWER(floor) = ?)`
      )
      .get(
        fields.washroomCode,
        fields.washroomName.toLowerCase(),
        fields.building.toLowerCase(),
        fields.floor.toLowerCase()
      );

    if (duplicate) {
      res.status(409).json({ error: 'A washroom with this code or location name already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO washrooms (
          washroom_code, washroom_name, building, floor, block,
          gender_category, accessibility, facilities, operational_status,
          maintenance_notes, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
      )
      .run(
        fields.washroomCode,
        fields.washroomName,
        fields.building,
        fields.floor,
        fields.block,
        fields.genderCategory,
        fields.accessibility,
        JSON.stringify(fields.facilities),
        fields.operationalStatus,
        fields.maintenanceNotes,
        now,
        now
      );

    const created = db
      .prepare('SELECT * FROM washrooms WHERE id = ?')
      .get(info.lastInsertRowid) as Record<string, unknown>;

    res.status(201).json({
      message: 'Washroom record created successfully.',
      washroom: parseWashroomRow(created),
    });
  } catch (err) {
    handleRouteError(err, res, 'Unable to create washroom record.');
  }
});

app.put('/api/admin/washrooms/:id', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid washroom ID.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM washrooms WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Washroom record not found.' });
      return;
    }

    const data = assertJsonObject(req.body);
    const fields = validateWashroomFields(data, false);

    const duplicate = db
      .prepare(
        `SELECT id FROM washrooms
         WHERE id != ? AND LOWER(washroom_name) = ? AND LOWER(building) = ? AND LOWER(floor) = ?`
      )
      .get(id, fields.washroomName.toLowerCase(), fields.building.toLowerCase(), fields.floor.toLowerCase());

    if (duplicate) {
      res.status(409).json({ error: 'Another washroom already uses that name on this building floor.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE washrooms
       SET washroom_name = ?, building = ?, floor = ?, block = ?,
           gender_category = ?, accessibility = ?, facilities = ?,
           operational_status = ?, maintenance_notes = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      fields.washroomName,
      fields.building,
      fields.floor,
      fields.block,
      fields.genderCategory,
      fields.accessibility,
      JSON.stringify(fields.facilities),
      fields.operationalStatus,
      fields.maintenanceNotes,
      now,
      id
    );

    const updated = db.prepare('SELECT * FROM washrooms WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({
      message: 'Washroom record updated.',
      washroom: parseWashroomRow(updated),
    });
  } catch (err) {
    handleRouteError(err, res, 'Unable to update washroom record.');
  }
});

app.patch('/api/admin/washrooms/:id/status', requireAdmin, (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid washroom ID.' });
      return;
    }

    const data = assertJsonObject(req.body);
    const isActive = requireActiveFlag(data, 'is_active');
    const now = new Date().toISOString();

    const result = db
      .prepare(
        `UPDATE washrooms
         SET is_active = ?,
             operational_status = CASE WHEN ? = 0 THEN 'Inactive' ELSE 'Operational' END,
             updated_at = ?
         WHERE id = ?`
      )
      .run(isActive, isActive, now, id);

    if (result.changes === 0) {
      res.status(404).json({ error: 'Washroom record not found.' });
      return;
    }

    const updated = db.prepare('SELECT * FROM washrooms WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({
      message: isActive ? 'Washroom record reactivated.' : 'Washroom record deactivated.',
      washroom: parseWashroomRow(updated),
    });
  } catch (err) {
    handleRouteError(err, res, 'Unable to change washroom status.');
  }
});

// ---------------------------------------------------------------------------
// Start Server with Vite Middleware (Dev) or Static Dist (Prod)
// ---------------------------------------------------------------------------
async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Washroom Connect preview server listening on http://localhost:${PORT}`);
  });

  const gracefulShutdown = () => {
    server.close(() => {
      try {
        db.close();
      } catch {
        // Database already closed
      }
      process.exit(0);
    });
  };

  process.once('SIGTERM', gracefulShutdown);
  process.once('SIGINT', gracefulShutdown);
}

startServer();
