import {
  TEN_OBSERVATIONS,
  type DashboardStats,
  type IssueCategory,
} from '../types/washroom';
import type { AppRoute } from '../components/LandingPage';

export interface AssistantAction {
  label: string;
  route: AppRoute;
  params?: {
    building?: string;
    category?: string;
    complaintId?: string;
  };
}

export interface AssistantContext {
  lastIntent?: string;
  lastCategory?: string;
  lastComplaintId?: string;
  stats?: DashboardStats | null;
}

export interface AssistantReply {
  text: string;
  intent: string;
  confidence: number;
  actions?: AssistantAction[];
  suggestions?: string[];
  contextUpdate: Partial<AssistantContext>;
}

const COMPLAINT_ID_REGEX = /\b(WC-\d{4}-\d{4,6})\b/i;

const CATEGORY_SYNONYMS: Record<number, string[]> = {
  1: ['old washroom fixtures', 'old fixtures', 'fixture', 'fixtures', 'tap', 'taps', 'faucet', 'sink', 'basin', 'washbasin', 'plumbing', 'rust', 'rusted', 'leaking tap', 'broken tap'],
  2: ['no jet sprays', 'jet spray', 'jet sprays', 'bidet', 'health faucet', 'spray', 'sprayer', 'water spray'],
  3: ['no mirrors', 'no mirror', 'missing mirror', 'mirror is missing', 'cracked mirror', 'broken mirror', 'mirror', 'mirrors', 'looking glass'],
  4: ['malfunctioning door locks', 'door lock', 'door locks', 'lock', 'locks', 'latch', 'latches', 'bolt', 'privacy', 'jammed door', 'broken lock', 'door wont close'],
  5: ['empty or non-functional soap dispensers', 'soap dispenser', 'soap dispensers', 'soap', 'handwash', 'hand wash', 'liquid soap', 'sanitizer', 'pump'],
  6: ['no hooks or holders inside cubicles', 'cubicle hooks', 'hooks', 'hook', 'holder', 'holders', 'bag hook', 'coat hook', 'backpack', 'hang bag'],
  7: ['faulty flushes', 'faulty flush', 'flush', 'flushes', 'flushing', 'cistern', 'toilet flush', 'wc flush', 'not flushing', 'stuck flush', 'running water'],
  8: ['slippery floors', 'slippery floor', 'slippery', 'wet floor', 'puddle', 'standing water', 'soap residue', 'slip hazard', 'slipping', 'wet tiles'],
  9: ['missing dustbins or tissues', 'dustbin', 'dustbins', 'trash', 'trash bin', 'bin', 'bins', 'garbage', 'tissue', 'tissues', 'toilet paper', 'paper towel', 'napkin'],
  10: ['unpleasant odour', 'unpleasant odor', 'odour', 'odor', 'smell', 'smelly', 'stink', 'stinking', 'foul smell', 'bad smell', 'ventilation', 'exhaust'],
};

interface IntentRule {
  intent: string;
  phrases: string[];
  keywords: string[];
  synonyms: string[];
}

const INTENT_RULES: IntentRule[] = [
  {
    intent: 'greeting',
    phrases: ['good morning', 'good afternoon', 'good evening', 'what can you do', 'how can you help'],
    keywords: ['hi', 'hello', 'hey', 'greetings', 'help', 'start', 'assist'],
    synonyms: ['hola', 'yo', 'sup', 'assistant', 'bot'],
  },
  {
    intent: 'thanks_bye',
    phrases: ['thank you', 'thanks a lot', 'got it', 'that helps', 'no more questions'],
    keywords: ['thanks', 'thank', 'thx', 'bye', 'goodbye', 'ok', 'okay', 'great', 'awesome'],
    synonyms: ['cool', 'nice', 'appreciated'],
  },
  {
    intent: 'list_categories',
    phrases: ['what issues can i report', 'issue categories', '10 observations', 'ten observations', 'list of issues', 'types of problems', 'what problems'],
    keywords: ['categories', 'observations', 'types', 'list', 'options'],
    synonyms: ['problems', 'issues list'],
  },
  {
    intent: 'find_washroom',
    phrases: ['find a washroom', 'nearest washroom', 'where is the washroom', 'accessible washroom', 'wheelchair accessible', 'all gender', 'all-gender'],
    keywords: ['find', 'locate', 'locator', 'where', 'nearest', 'washroom', 'washrooms', 'restroom', 'toilet', 'building', 'floor', 'block', 'wheelchair', 'accessible', 'men', 'women'],
    synonyms: ['bathroom', 'loo', 'lavatory', 'campus map', 'directions', 'availability'],
  },
  {
    intent: 'report_issue',
    phrases: ['report an issue', 'how to report', 'submit a complaint', 'log an issue', 'file a report', 'make a complaint'],
    keywords: ['report', 'submit', 'complaint', 'complain', 'log', 'file', 'broken', 'damaged', 'missing', 'dirty'],
    synonyms: ['issue', 'problem', 'maintenance', 'repair', 'fix'],
  },
  {
    intent: 'track_complaint',
    phrases: ['track a report', 'track my complaint', 'check status', 'complaint status', 'report status', 'under review', 'in progress'],
    keywords: ['track', 'tracking', 'status', 'reference', 'ticket', 'progress', 'resolved', 'submitted', 'rejected', 'history'],
    synonyms: ['lookup', 'check', 'update', 'updates', 'remarks'],
  },
  {
    intent: 'safety_emergency',
    phrases: ['safety concern', 'safety hazard', 'immediate hazard', 'privacy concern', 'urgent issue', 'critical priority'],
    keywords: ['safety', 'emergency', 'urgent', 'critical', 'hazard', 'unsafe', 'danger', 'privacy'],
    synonyms: ['escalate', 'elevated', 'priority'],
  },
  {
    intent: 'admin_help',
    phrases: ['admin console', 'admin login', 'staff login', 'add washroom', 'manage complaints', 'update complaint'],
    keywords: ['admin', 'administrator', 'staff', 'login', 'password', 'manage', 'console', 'deactivate'],
    synonyms: ['moderator', 'facility manager', 'caretaker'],
  },
  {
    intent: 'dashboard_overview',
    phrases: ['student dashboard', 'campus summary', 'how many washrooms', 'open reports', 'campus stats'],
    keywords: ['dashboard', 'stats', 'statistics', 'summary', 'overview', 'count', 'total'],
    synonyms: ['metrics', 'numbers', 'data'],
  },
];

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(normalized: string): string[] {
  return normalized ? normalized.split(' ') : [];
}

function scoreObservation(normalized: string, tokens: string[], obs: IssueCategory): number {
  let score = 0;
  const nameNorm = normalizeText(obs.name);
  const shortNorm = normalizeText(obs.shortLabel);

  if (normalized.includes(nameNorm)) score += 6;
  if (normalized.includes(shortNorm)) score += 4.5;

  const synonyms = CATEGORY_SYNONYMS[obs.id] ?? [];
  for (const syn of synonyms) {
    if (syn.includes(' ')) {
      if (normalized.includes(syn)) score += 3.5;
    } else if (tokens.includes(syn)) {
      score += 2.2;
    } else if (normalized.includes(syn) && syn.length >= 4) {
      score += 1.4;
    }
  }

  return score;
}

function scoreIntent(normalized: string, tokens: string[], rule: IntentRule): number {
  let score = 0;

  for (const phrase of rule.phrases) {
    if (normalized.includes(phrase)) {
      score += 3.5;
    }
  }

  for (const kw of rule.keywords) {
    if (tokens.includes(kw)) {
      score += 1.8;
    } else if (kw.length >= 5 && normalized.includes(kw)) {
      score += 1.0;
    }
  }

  for (const syn of rule.synonyms) {
    if (syn.includes(' ')) {
      if (normalized.includes(syn)) score += 1.6;
    } else if (tokens.includes(syn)) {
      score += 1.2;
    }
  }

  return score;
}

function formatCategoryReply(obs: IssueCategory): AssistantReply {
  const badges: string[] = [`Suggested Priority: ${obs.suggestedPriority}`];
  if (obs.isPrimaryObservation) badges.push('Primary Campus Observation');
  if (obs.isSafetyConcern) badges.push('Safety Concern');

  const lines = [
    `**${obs.name}** (${obs.shortLabel})`,
    obs.description,
    badges.join(' · '),
  ];

  if (obs.safetyNote) {
    lines.push(`Note: ${obs.safetyNote}`);
  }

  lines.push('You can report this directly using the button below.');

  return {
    text: lines.join('\n\n'),
    intent: 'category_detail',
    confidence: 0.95,
    actions: [
      {
        label: `Report "${obs.shortLabel}"`,
        route: 'report',
        params: { category: obs.name },
      },
      {
        label: 'Open Washroom Locator',
        route: 'locator',
      },
    ],
    suggestions: [
      'What priority is this?',
      'How do I track my report?',
      'Show all 10 issue categories',
    ],
    contextUpdate: {
      lastIntent: 'category_detail',
      lastCategory: obs.name,
    },
  };
}

export const INITIAL_SUGGESTIONS: string[] = [
  'Find a nearby washroom',
  'How do I report an issue?',
  'Track report WC-2026-1001',
  'Show all 10 issue categories',
];

export function getAssistantReply(
  rawInput: string,
  context: AssistantContext = {}
): AssistantReply {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      text: 'Please type a question or pick one of the suggested topics below.',
      intent: 'empty',
      confidence: 0,
      suggestions: INITIAL_SUGGESTIONS,
      contextUpdate: {},
    };
  }

  // 1. Direct Complaint ID detection (WC-YYYY-NNNN format)
  const idMatch = trimmed.match(COMPLAINT_ID_REGEX);
  if (idMatch) {
    const complaintId = idMatch[1].toUpperCase();
    return {
      text:
        `I detected report ID **${complaintId}**.\n\n` +
        `I operate offline and don't fetch live database records directly, so click below to open **Track a Report** with **${complaintId}** pre-loaded to see its live status, history timeline, and administrator remarks.`,
      intent: 'complaint_id_lookup',
      confidence: 1.0,
      actions: [
        {
          label: `Track ${complaintId}`,
          route: 'tracking',
          params: { complaintId },
        },
      ],
      suggestions: [
        'What do the report statuses mean?',
        'How do I report another issue?',
      ],
      contextUpdate: {
        lastIntent: 'complaint_id_lookup',
        lastComplaintId: complaintId,
      },
    };
  }

  const normalized = normalizeText(trimmed);
  const tokens = tokenize(normalized);

  // 2. Contextual follow-up handling
  const isShortFollowUp = tokens.length <= 6;
  if (isShortFollowUp && context.lastCategory) {
    const prevObs = TEN_OBSERVATIONS.find((o) => o.name === context.lastCategory);
    if (prevObs) {
      if (
        tokens.some((t) => ['priority', 'urgent', 'urgency', 'critical', 'high', 'severity'].includes(t))
      ) {
        return {
          text:
            `**${prevObs.name}** has a suggested priority of **${prevObs.suggestedPriority}**.` +
            (prevObs.safetyNote ? `\n\n${prevObs.safetyNote}` : ''),
          intent: 'followup_priority',
          confidence: 0.9,
          actions: [
            {
              label: `Report "${prevObs.shortLabel}"`,
              route: 'report',
              params: { category: prevObs.name },
            },
          ],
          suggestions: ['How do I track my report?', 'Show all 10 issue categories'],
          contextUpdate: { lastIntent: 'followup_priority' },
        };
      }

      if (
        normalized.includes('report it') ||
        normalized.includes('report that') ||
        normalized.includes('report this') ||
        normalized === 'yes' ||
        normalized === 'report'
      ) {
        return {
          text: `Opening the issue form pre-selected with **${prevObs.name}**. Select the building, floor, and washroom to submit.`,
          intent: 'followup_report',
          confidence: 0.9,
          actions: [
            {
              label: `Report "${prevObs.shortLabel}"`,
              route: 'report',
              params: { category: prevObs.name },
            },
          ],
          suggestions: ['How do I track my report?', 'Find a washroom'],
          contextUpdate: { lastIntent: 'followup_report' },
        };
      }
    }
  }

  if (isShortFollowUp && context.lastComplaintId) {
    if (
      normalized.includes('track it') ||
      normalized.includes('check it') ||
      normalized.includes('open it') ||
      normalized === 'yes'
    ) {
      return {
        text: `Click below to view the live status and history for **${context.lastComplaintId}**.`,
        intent: 'followup_track',
        confidence: 0.9,
        actions: [
          {
            label: `Track ${context.lastComplaintId}`,
            route: 'tracking',
            params: { complaintId: context.lastComplaintId },
          },
        ],
        suggestions: ['What do the report statuses mean?', 'Report an issue'],
        contextUpdate: { lastIntent: 'followup_track' },
      };
    }
  }

  // 3. Check if user is asking about one of the 10 observation categories
  let bestObs: IssueCategory | null = null;
  let bestObsScore = 0;
  for (const obs of TEN_OBSERVATIONS) {
    const s = scoreObservation(normalized, tokens, obs);
    if (s > bestObsScore) {
      bestObsScore = s;
      bestObs = obs;
    }
  }

  if (bestObs && bestObsScore >= 2.2) {
    return formatCategoryReply(bestObs);
  }

  // 4. Check building name mentions from live stats (if available, never fabricate)
  if (context.stats?.building_summary?.length) {
    const matchedBuilding = context.stats.building_summary.find((b) =>
      normalized.includes(normalizeText(b.building))
    );
    if (matchedBuilding) {
      return {
        text:
          `**${matchedBuilding.building}** has **${matchedBuilding.washroom_count}** listed ${
            matchedBuilding.washroom_count === 1 ? 'washroom' : 'washrooms'
          } across ${matchedBuilding.floors.join(', ')}, with **${matchedBuilding.open_complaints}** open ${
            matchedBuilding.open_complaints === 1 ? 'report' : 'reports'
          }.`,
        intent: 'building_lookup',
        confidence: 0.95,
        actions: [
          {
            label: `View ${matchedBuilding.building} Washrooms`,
            route: 'locator',
            params: { building: matchedBuilding.building },
          },
          {
            label: 'Report an Issue',
            route: 'report',
          },
        ],
        suggestions: ['Find a nearby washroom', 'Show all 10 issue categories'],
        contextUpdate: { lastIntent: 'building_lookup' },
      };
    }
  }

  // 5. Weighted intent scoring
  let bestIntent = '';
  let bestScore = 0;
  for (const rule of INTENT_RULES) {
    const s = scoreIntent(normalized, tokens, rule);
    if (s > bestScore) {
      bestScore = s;
      bestIntent = rule.intent;
    }
  }

  if (bestScore >= 1.8) {
    switch (bestIntent) {
      case 'greeting':
        return {
          text:
            "Hello! I'm **WashroomCare Assistant** — an offline campus facility guide.\n\n" +
            'I can help you locate campus washrooms, explain the 10 maintenance observation categories, guide you through reporting an issue, or help you track a complaint ID (like `WC-2026-1001`).',
          intent: 'greeting',
          confidence: 0.95,
          actions: [
            { label: 'Washroom Locator', route: 'locator' },
            { label: 'Report an Issue', route: 'report' },
          ],
          suggestions: INITIAL_SUGGESTIONS,
          contextUpdate: { lastIntent: 'greeting' },
        };

      case 'thanks_bye':
        return {
          text: "You're welcome! Let me know anytime if you need help finding a washroom or reporting a maintenance issue.",
          intent: 'thanks_bye',
          confidence: 0.9,
          suggestions: ['Find a nearby washroom', 'Report an issue'],
          contextUpdate: { lastIntent: 'thanks_bye' },
        };

      case 'list_categories': {
        const listText = TEN_OBSERVATIONS.map(
          (o) =>
            `${o.id}. **${o.name}** (${o.suggestedPriority}${
              o.isSafetyConcern ? ' · Safety' : o.isPrimaryObservation ? ' · Primary' : ''
            })`
        ).join('\n');
        return {
          text:
            `Washroom Connect tracks **10 standardized observation categories**:\n\n${listText}\n\n` +
            'Ask me about any category (e.g., "broken door lock" or "no soap") for details, or click below to submit a report.',
          intent: 'list_categories',
          confidence: 0.95,
          actions: [{ label: 'Report an Issue', route: 'report' }],
          suggestions: [
            'Broken door lock',
            'Slippery floor hazard',
            'No hooks inside cubicles',
          ],
          contextUpdate: { lastIntent: 'list_categories' },
        };
      }

      case 'find_washroom': {
        const buildingList = context.stats?.building_summary?.length
          ? `\n\nAvailable buildings: ${context.stats.building_summary
              .map((b) => b.building)
              .join(', ')}.`
          : '';
        return {
          text:
            'Use the **Washroom Locator** to filter washrooms by **building**, **floor**, and **category** (Men, Women, All-Gender / Accessible), inspect available facilities, and check operational status.' +
            buildingList,
          intent: 'find_washroom',
          confidence: 0.92,
          actions: [
            { label: 'Open Washroom Locator', route: 'locator' },
            { label: 'Student Dashboard', route: 'dashboard' },
          ],
          suggestions: [
            'How do I report an issue?',
            'Show all 10 issue categories',
          ],
          contextUpdate: { lastIntent: 'find_washroom' },
        };
      }

      case 'report_issue':
        return {
          text:
            'To report a maintenance issue:\n' +
            '1. Open **Report an Issue**.\n' +
            '2. Choose the **Building**, **Floor**, and **Washroom**.\n' +
            '3. Pick one of the **10 observation categories** and describe the problem.\n' +
            '4. Submit to receive a tracking ID (e.g., `WC-2026-1001`).\n\n' +
            'Safety concerns (**Malfunctioning Door Locks** and **Slippery Floors**) are automatically elevated in priority.',
          intent: 'report_issue',
          confidence: 0.92,
          actions: [
            { label: 'Report an Issue', route: 'report' },
            { label: 'Show 10 Categories', route: 'landing' },
          ],
          suggestions: [
            'Show all 10 issue categories',
            'Broken door lock',
            'How do I track my report?',
          ],
          contextUpdate: { lastIntent: 'report_issue' },
        };

      case 'track_complaint':
        return {
          text:
            'You can track any report using its reference ID (format: `WC-YYYY-NNNN`, e.g. `WC-2026-1001`).\n\n' +
            '**Status lifecycle:**\n' +
            '• **Submitted** — Logged and awaiting triage\n' +
            '• **Under Review** — Inspected by facility staff\n' +
            '• **In Progress** — Maintenance work underway\n' +
            '• **Resolved** — Issue fixed and closed\n' +
            '• **Rejected** — Duplicate or invalid report (see admin remarks)\n\n' +
            'Tip: Paste your `WC-YYYY-NNNN` ID right here in chat and I can link you straight to it.',
          intent: 'track_complaint',
          confidence: 0.92,
          actions: [
            { label: 'Open Track a Report', route: 'tracking' },
            {
              label: 'Try Sample WC-2026-1001',
              route: 'tracking',
              params: { complaintId: 'WC-2026-1001' },
            },
          ],
          suggestions: ['Track WC-2026-1001', 'How do I report an issue?'],
          contextUpdate: { lastIntent: 'track_complaint' },
        };

      case 'safety_emergency':
        return {
          text:
            'Two categories are flagged as **Campus Safety Concerns** and automatically elevated on submission:\n\n' +
            '• **Malfunctioning Door Locks** (Critical) — Privacy & safety risk.\n' +
            '• **Slippery Floors** (High) — Immediate slip hazard.\n\n' +
            'Please submit a report right away so facility staff can prioritize it.',
          intent: 'safety_emergency',
          confidence: 0.94,
          actions: [
            {
              label: 'Report Door Lock (Critical)',
              route: 'report',
              params: { category: 'Malfunctioning Door Locks' },
            },
            {
              label: 'Report Slippery Floor (High)',
              route: 'report',
              params: { category: 'Slippery Floors' },
            },
          ],
          suggestions: ['Find another washroom', 'Track my report'],
          contextUpdate: { lastIntent: 'safety_emergency' },
        };

      case 'admin_help':
        return {
          text:
            'The **Admin Console** is for authorized campus facility staff to:\n' +
            '• Filter, inspect, and update complaint statuses, priorities, and remarks.\n' +
            '• Add, edit, or deactivate campus washrooms and update operational statuses.\n\n' +
            'Authentication uses your configured admin credentials (or first-run setup if no password is set).',
          intent: 'admin_help',
          confidence: 0.9,
          actions: [{ label: 'Open Admin Console', route: 'admin' }],
          suggestions: ['Student Dashboard', 'Washroom Locator'],
          contextUpdate: { lastIntent: 'admin_help' },
        };

      case 'dashboard_overview': {
        if (context.stats) {
          const s = context.stats;
          return {
            text:
              `Here is the current campus summary from the live dashboard:\n\n` +
              `• **Washrooms:** ${s.operational_washrooms} of ${s.total_washrooms} operational across ${s.total_buildings} buildings\n` +
              `• **Reports:** ${s.total_complaints} total (${s.pending_complaints} open, ${s.in_progress_complaints} in progress, ${s.resolved_complaints} resolved)\n` +
              `• **Safety Priority:** ${s.critical_safety_complaints} critical/safety reports`,
            intent: 'dashboard_overview',
            confidence: 0.95,
            actions: [
              { label: 'Open Student Dashboard', route: 'dashboard' },
              { label: 'Washroom Locator', route: 'locator' },
            ],
            suggestions: ['Find a nearby washroom', 'Report an issue'],
            contextUpdate: { lastIntent: 'dashboard_overview' },
          };
        }
        return {
          text: 'Open the **Student Dashboard** to view live campus washroom counts, building summaries, and recent maintenance reports.',
          intent: 'dashboard_overview',
          confidence: 0.85,
          actions: [{ label: 'Open Student Dashboard', route: 'dashboard' }],
          suggestions: ['Find a nearby washroom', 'Report an issue'],
          contextUpdate: { lastIntent: 'dashboard_overview' },
        };
      }
    }
  }

  // 6. Unknown-question fallback (never fabricate)
  return {
    text:
      "I'm not sure how to answer that. I'm an offline **WashroomCare FAQ Assistant** focused on campus washrooms, maintenance reporting, and complaint tracking.\n\n" +
      'Try asking about finding a washroom, any of the 10 issue categories, or paste a report ID like `WC-2026-1001`.',
    intent: 'unknown',
    confidence: 0,
    actions: [
      { label: 'Washroom Locator', route: 'locator' },
      { label: 'Report an Issue', route: 'report' },
      { label: 'Track a Report', route: 'tracking' },
    ],
    suggestions: INITIAL_SUGGESTIONS,
    contextUpdate: { lastIntent: 'unknown' },
  };
}
