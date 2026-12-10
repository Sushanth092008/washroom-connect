import type { ComplaintStatus, OperationalStatus, PriorityLevel } from '../types/washroom';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="28" height="28" rx="6" fill="#F47721" />
        <path
          d="M7.5 10.5L10.2 18.5L14 11.8L17.8 18.5L20.5 10.5"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="14" cy="7.5" r="1.4" fill="#FFFFFF" />
      </svg>
      {!compact && (
        <span className="font-display text-[16.5px] font-bold tracking-[-0.015em] text-[#1C2026]">
          Washroom Connect
        </span>
      )}
    </span>
  );
}

export function formatLocalDateTime(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function StatusText({ status }: { status: ComplaintStatus }) {
  const base =
    'inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium leading-[1.35] border whitespace-nowrap';

  switch (status) {
    case 'Resolved':
      return (
        <span className={`${base} bg-[#EFF7F2] text-[#157347] border-[#CBE5D5]`}>
          Resolved
        </span>
      );
    case 'In Progress':
      return (
        <span className={`${base} bg-[#FFF5EC] text-[#C4550C] border-[#F6D3B8]`}>
          In Progress
        </span>
      );
    case 'Under Review':
      return (
        <span className={`${base} bg-[#FEF8EC] text-[#9A5B0A] border-[#EED9B3]`}>
          Under Review
        </span>
      );
    case 'Rejected':
      return (
        <span className={`${base} bg-[#F5F4F1] text-[#666E7A] border-[#E2DFD9]`}>
          Rejected
        </span>
      );
    default:
      return (
        <span className={`${base} bg-[#F5F4F1] text-[#3B4250] border-[#E2DFD9]`}>
          Submitted
        </span>
      );
  }
}

export function PriorityText({ priority }: { priority: PriorityLevel }) {
  switch (priority) {
    case 'Critical':
      return (
        <span className="text-[13px] font-semibold text-[#B91C1C] whitespace-nowrap">
          Critical
        </span>
      );
    case 'High':
      return (
        <span className="text-[13px] font-semibold text-[#A16207] whitespace-nowrap">
          High
        </span>
      );
    case 'Medium':
      return (
        <span className="text-[13px] font-medium text-[#3B4250] whitespace-nowrap">
          Medium
        </span>
      );
    default:
      return (
        <span className="text-[13px] font-normal text-[#666E7A] whitespace-nowrap">
          Low
        </span>
      );
  }
}

export function OperationalStatusText({ status }: { status: OperationalStatus }) {
  const base =
    'inline-flex items-center px-2 py-0.5 rounded text-[12px] font-medium leading-[1.35] border whitespace-nowrap shrink-0';

  switch (status) {
    case 'Operational':
      return (
        <span className={`${base} bg-[#EFF7F2] text-[#157347] border-[#CBE5D5]`}>
          Operational
        </span>
      );
    case 'Partially Operational':
      return (
        <span className={`${base} bg-[#FEF8EC] text-[#9A5B0A] border-[#EED9B3]`}>
          Partially Operational
        </span>
      );
    case 'Maintenance Scheduled':
      return (
        <span className={`${base} bg-[#FFF5EC] text-[#C4550C] border-[#F6D3B8]`}>
          Maintenance Scheduled
        </span>
      );
    case 'Temporarily Closed':
      return (
        <span className={`${base} bg-[#FEF3F3] text-[#B91C1C] border-[#F5C6C6]`}>
          Temporarily Closed
        </span>
      );
    default:
      return (
        <span className={`${base} bg-[#F5F4F1] text-[#666E7A] border-[#E2DFD9]`}>
          Inactive
        </span>
      );
  }
}
