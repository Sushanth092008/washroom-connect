import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Check, CheckCircle2, Copy, Star } from 'lucide-react';
import { api } from '../lib/api';
import {
  FEEDBACK_CATEGORIES,
  type FeedbackCategory,
  type VisitorFeedback,
  type Washroom,
} from '../types/washroom';
import { formatLocalDateTime } from './BrandMark';
import { Banner, Button } from './ui';

interface VisitorFeedbackFormProps {
  onGoReportIssue?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export function VisitorFeedbackForm({ onGoReportIssue }: VisitorFeedbackFormProps) {
  const [washrooms, setWashrooms] = useState<Washroom[]>([]);
  const [loadingWashrooms, setLoadingWashrooms] = useState(true);

  const [rating, setRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [category, setCategory] = useState<FeedbackCategory>('Overall experience');
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [washroomId, setWashroomId] = useState('');
  const [comments, setComments] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<VisitorFeedback | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const starRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    let active = true;
    api
      .getWashrooms()
      .then((res) => {
        if (active) setWashrooms(res.washrooms);
      })
      .catch(() => {
        // Optional location selector; form still works without locations loaded
      })
      .finally(() => {
        if (active) setLoadingWashrooms(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildings = useMemo(
    () => Array.from(new Set(washrooms.map((w) => w.building))).sort(),
    [washrooms]
  );

  const floorsForBuilding = useMemo(() => {
    const filtered = selectedBuilding
      ? washrooms.filter((w) => w.building === selectedBuilding)
      : washrooms;
    return Array.from(new Set(filtered.map((w) => w.floor))).sort();
  }, [washrooms, selectedBuilding]);

  const matchingWashrooms = useMemo(() => {
    return washrooms.filter((w) => {
      if (selectedBuilding && w.building !== selectedBuilding) return false;
      if (selectedFloor && w.floor !== selectedFloor) return false;
      return true;
    });
  }, [washrooms, selectedBuilding, selectedFloor]);

  const handleBuildingChange = (building: string) => {
    setSelectedBuilding(building);
    const nextFloors = building
      ? Array.from(new Set(washrooms.filter((w) => w.building === building).map((w) => w.floor)))
      : Array.from(new Set(washrooms.map((w) => w.floor)));

    if (selectedFloor && !nextFloors.includes(selectedFloor)) {
      setSelectedFloor('');
    }
    const current = washrooms.find((w) => String(w.id) === washroomId);
    if (current && building && current.building !== building) {
      setWashroomId('');
    }
  };

  const handleFloorChange = (floor: string) => {
    setSelectedFloor(floor);
    const current = washrooms.find((w) => String(w.id) === washroomId);
    if (current && floor && current.floor !== floor) {
      setWashroomId('');
    }
  };

  const handleWashroomChange = (idStr: string) => {
    setWashroomId(idStr);
    const found = washrooms.find((w) => String(w.id) === idStr);
    if (found) {
      setSelectedBuilding(found.building);
      setSelectedFloor(found.floor);
    }
  };

  const handleStarKeyDown = (e: KeyboardEvent<HTMLButtonElement>, value: number) => {
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      next = value === 5 ? 1 : value + 1;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      next = value === 1 ? 5 : value - 1;
    }
    if (next !== null) {
      e.preventDefault();
      setRating(next);
      setRatingError(null);
      starRefs.current[next - 1]?.focus();
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setRatingError(null);

    if (rating < 1 || rating > 5) {
      setRatingError('Please select a star rating from 1 to 5.');
      return;
    }

    if (comments.trim().length > 500) {
      setError('Comments must be 500 characters or fewer.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitFeedback({
        rating,
        category,
        washroom_id: washroomId ? Number(washroomId) : null,
        building: selectedBuilding || undefined,
        floor: selectedFloor || undefined,
        comments: comments.trim() || undefined,
        website: honeypot,
      });
      setSubmitted(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit feedback right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setSubmitted(null);
    setRating(0);
    setHoverRating(0);
    setCategory('Overall experience');
    setSelectedBuilding('');
    setSelectedFloor('');
    setWashroomId('');
    setComments('');
    setError(null);
    setRatingError(null);
    setCopiedId(false);
  };

  const handleCopyId = async () => {
    if (!submitted) return;
    try {
      await navigator.clipboard.writeText(submitted.feedback_id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (submitted) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 wc-view-enter">
        <div className="wc-card p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#F1F8F4] border border-[#CBE5D5] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5 text-[#157347]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-[22px] font-bold tracking-tight text-[#1C2026]">
                Thank you for your feedback
              </h1>
              <p className="mt-1 text-[14px] text-[#4B5260]">
                Your anonymous rating has been recorded to help campus facility staff monitor
                washroom quality.
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-[#FAF9F7] border border-[#E5E2DC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[12px] font-semibold text-[#666E7A]">Feedback Reference ID</p>
              <p className="mt-1 font-mono text-[20px] font-bold tracking-tight text-[#C4550C] tabular-nums">
                {submitted.feedback_id}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={handleCopyId}>
              {copiedId ? (
                <>
                  <Check className="w-4 h-4 text-[#157347]" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  Copy Reference ID
                </>
              )}
            </Button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5E2DC] text-[13.5px]">
            <div>
              <dt className="text-[12px] font-medium text-[#666E7A]">Rating</dt>
              <dd className="mt-1 flex items-center gap-1.5 font-semibold text-[#1C2026]">
                <span className="inline-flex items-center gap-0.5 text-[#F47721]">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${
                        i < submitted.rating ? 'fill-[#F47721] text-[#F47721]' : 'text-[#CFCBC2]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </span>
                <span>
                  {submitted.rating}/5 ({RATING_LABELS[submitted.rating]})
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[12px] font-medium text-[#666E7A]">Category</dt>
              <dd className="mt-1 font-semibold text-[#1C2026]">{submitted.category}</dd>
            </div>
            {(submitted.building || submitted.washroom_name) && (
              <div>
                <dt className="text-[12px] font-medium text-[#666E7A]">Location</dt>
                <dd className="mt-1 text-[#1C2026]">
                  {[submitted.washroom_name, submitted.building, submitted.floor]
                    .filter(Boolean)
                    .join(' · ')}
                </dd>
              </div>
            )}
            <div>
              <dt className="text-[12px] font-medium text-[#666E7A]">Recorded</dt>
              <dd className="mt-1 font-mono text-[12.5px] text-[#4B5260] tabular-nums">
                {formatLocalDateTime(submitted.created_at)}
              </dd>
            </div>
          </dl>

          {submitted.comments && (
            <div className="rounded-md bg-[#FAF9F7] border border-[#E5E2DC] px-4 py-3">
              <p className="text-[12px] font-semibold text-[#666E7A]">Comments</p>
              <p className="mt-1 text-[13.5px] text-[#1C2026] leading-[1.55]">
                {submitted.comments}
              </p>
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <Button variant="primary" size="md" onClick={handleReset}>
              Submit Another Feedback
            </Button>
            {onGoReportIssue && (
              <Button variant="secondary" size="md" onClick={onGoReportIssue}>
                Need a Repair? Report an Issue
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const activeRating = hoverRating || rating;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C2026]">
            Visitor Feedback
          </h1>
          <p className="mt-1 text-[14px] text-[#666E7A]">
            Share quick, anonymous ratings on campus washroom cleanliness, facilities, and
            accessibility.
          </p>
        </div>
        {onGoReportIssue && (
          <Button variant="secondary" size="sm" onClick={onGoReportIssue} className="self-start sm:self-auto">
            Report Maintenance Issue
          </Button>
        )}
      </div>

      <Banner tone="info" title="100% Anonymous — No Login Required">
        <span>
          We do not collect names, email addresses, or phone numbers. To request a repair for a
          broken fixture or safety concern, please use <strong>Report an Issue</strong>.
        </span>
      </Banner>

      {error && (
        <Banner tone="error" title="Could not submit feedback" onDismiss={() => setError(null)}>
          {error}
        </Banner>
      )}

      <form onSubmit={handleSubmit} noValidate className="wc-card p-5 sm:p-7 space-y-6">
        {/* Honeypot field for automated spam bots */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="fb-website">Website</label>
          <input
            id="fb-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {/* 1. Star Rating */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label className="text-[13.5px] font-semibold text-[#1C2026]">
              Overall Star Rating <span className="text-[#B91C1C]">*</span>
            </label>
            {activeRating > 0 && (
              <span className="text-[12.5px] font-semibold text-[#C4550C]">
                {activeRating} / 5 — {RATING_LABELS[activeRating]}
              </span>
            )}
          </div>

          <div
            role="radiogroup"
            aria-label="Star rating from 1 to 5"
            className="flex flex-wrap items-center gap-2"
          >
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= activeRating;
              const selected = rating === value;
              return (
                <button
                  key={value}
                  ref={(el) => {
                    starRefs.current[value - 1] = el;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${value} ${value === 1 ? 'star' : 'stars'} — ${RATING_LABELS[value]}`}
                  onMouseEnter={() => setHoverRating(value)}
                  onMouseLeave={() => setHoverRating(0)}
                  onClick={() => {
                    setRating(value);
                    setRatingError(null);
                  }}
                  onKeyDown={(e) => handleStarKeyDown(e, value)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-[13px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                    selected
                      ? 'bg-[#FFF6EE] border-[#F47721] text-[#C4550C]'
                      : filled
                      ? 'bg-[#FFFBF7] border-[#F6D3B8] text-[#1C2026]'
                      : 'bg-[#FAF9F7] border-[#E5E2DC] text-[#666E7A] hover:border-[#CFCBC2]'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 transition-colors ${
                      filled ? 'fill-[#F47721] text-[#F47721]' : 'text-[#8C939F]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">{value}</span>
                </button>
              );
            })}
          </div>
          {ratingError && (
            <p role="alert" className="mt-2 text-[12.5px] font-medium text-[#B91C1C]">
              {ratingError}
            </p>
          )}
        </div>

        {/* 2. Feedback Category */}
        <div className="pt-5 border-t border-[#E5E2DC]">
          <p className="text-[13.5px] font-semibold text-[#1C2026] mb-3">
            Feedback Category <span className="text-[#B91C1C]">*</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Feedback category">
            {FEEDBACK_CATEGORIES.map((item) => {
              const active = category === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setCategory(item.name)}
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F47721] ${
                    active
                      ? 'bg-[#FFF6EE] border-[#F47721] shadow-[inset_0_0_0_1px_rgba(244,119,33,0.18)]'
                      : 'bg-[#FFFFFF] border-[#E5E2DC] hover:border-[#CFCBC2] hover:bg-[#FAF9F7]'
                  }`}
                >
                  <p className={`text-[13.5px] font-semibold ${active ? 'text-[#C4550C]' : 'text-[#1C2026]'}`}>
                    {item.name}
                  </p>
                  <p className="mt-1 text-[12.5px] text-[#666E7A] leading-[1.45]">
                    {item.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Optional Location */}
        <div className="pt-5 border-t border-[#E5E2DC] space-y-3.5">
          <div>
            <p className="text-[13.5px] font-semibold text-[#1C2026]">
              Location <span className="text-[12px] font-normal text-[#666E7A]">(Optional)</span>
            </p>
            <p className="mt-0.5 text-[12.5px] text-[#666E7A]">
              Leave blank for general campus feedback, or select a specific building, floor, or
              washroom.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="fb-building" className="block text-[12px] font-medium text-[#4B5260] mb-1.5">
                Building
              </label>
              <select
                id="fb-building"
                value={selectedBuilding}
                disabled={loadingWashrooms}
                onChange={(e) => handleBuildingChange(e.target.value)}
                className="wc-input px-3 py-2 text-[13.5px] cursor-pointer"
              >
                <option value="">All / General Campus</option>
                {buildings.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fb-floor" className="block text-[12px] font-medium text-[#4B5260] mb-1.5">
                Floor
              </label>
              <select
                id="fb-floor"
                value={selectedFloor}
                disabled={loadingWashrooms}
                onChange={(e) => handleFloorChange(e.target.value)}
                className="wc-input px-3 py-2 text-[13.5px] cursor-pointer"
              >
                <option value="">Any Floor</option>
                {floorsForBuilding.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fb-washroom" className="block text-[12px] font-medium text-[#4B5260] mb-1.5">
                Washroom
              </label>
              <select
                id="fb-washroom"
                value={washroomId}
                disabled={loadingWashrooms}
                onChange={(e) => handleWashroomChange(e.target.value)}
                className="wc-input px-3 py-2 text-[13.5px] cursor-pointer"
              >
                <option value="">Optional — Select Washroom</option>
                {matchingWashrooms.map((w) => (
                  <option key={w.id} value={String(w.id)}>
                    {w.washroom_name} ({w.washroom_code})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 4. Optional Comments */}
        <div className="pt-5 border-t border-[#E5E2DC]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label htmlFor="fb-comments" className="text-[13.5px] font-semibold text-[#1C2026]">
              Comments <span className="text-[12px] font-normal text-[#666E7A]">(Optional)</span>
            </label>
            <span
              className={`font-mono text-[11.5px] tabular-nums ${
                comments.length > 500 ? 'text-[#B91C1C] font-semibold' : 'text-[#666E7A]'
              }`}
            >
              {comments.length} / 500
            </span>
          </div>
          <textarea
            id="fb-comments"
            rows={3}
            maxLength={520}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Share any helpful observations about cleanliness, supplies, or accessibility (do not include personal info)..."
            className="wc-input px-3.5 py-2.5 text-[13.5px] leading-[1.55] resize-y"
          />
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[12px] text-[#666E7A]">
            Submitted anonymously with a unique reference ID.
          </p>
          <Button type="submit" variant="primary" size="lg" loading={submitting}>
            {submitting ? 'Submitting...' : 'Submit Anonymous Feedback'}
          </Button>
        </div>
      </form>
    </div>
  );
}
