import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  MessageSquarePlus,
  Plus,
  Star,
  X,
} from 'lucide-react';
import type { AuthUser, PortalSubmission } from '../types/portal';
import { formatDisplayDate } from '../utils/portalLogic';
import { submitCommunityFeedbackApi } from '../services/api';
import { StatusLabel } from './StatusLabel';

interface PublicLedgerFanCarouselProps {
  submissions: PortalSubmission[];
  authUser: AuthUser | null;
  authToken: string | null;
  onTrackReference: (referenceNumber: string) => void;
  onNavigateTracker: () => void;
  onRequireAuth: () => void;
  onCreateReport?: () => void;
  onSubmissionUpdated: (updated: PortalSubmission) => void;
}

const CARD_MOOD_THEMES = [
  {
    overlay: 'from-[#8D1B22]/75 via-[#581116]/45 to-black/90',
    accentBg: 'bg-[#361013]',
  },
  {
    overlay: 'from-[#1C3A5B]/75 via-[#13253B]/45 to-black/90',
    accentBg: 'bg-[#122030]',
  },
  {
    overlay: 'from-[#222820]/70 via-[#181C17]/45 to-black/90',
    accentBg: 'bg-[#191E18]',
  },
  {
    overlay: 'from-[#9A5816]/75 via-[#5E350D]/45 to-black/90',
    accentBg: 'bg-[#2E1B08]',
  },
  {
    overlay: 'from-[#363B40]/75 via-[#222629]/45 to-black/90',
    accentBg: 'bg-[#1D2022]',
  },
];

function getFallbackImageForSubmission(item: PortalSubmission): string {
  switch (item.category) {
    case 'Broken Streetlight':
      return '/src/assets/images/report_streetlight_1795332791854.jpg';
    case 'Clogged Drainage':
    case 'Flooding':
      return '/src/assets/images/report_drainage_1795332792783.jpg';
    case 'Uncollected Garbage':
    case 'Public Sanitation':
      return '/src/assets/images/report_garbage_1795332791897.jpg';
    case 'Road Damage':
    case 'Noise / Disturbance':
      return '/src/assets/images/bento_community_lane_1795758872975.jpg';
    default:
      return item.kind === 'service'
        ? '/src/assets/images/bento_hall_overlook_1795758873326.jpg'
        : '/src/assets/images/bento_service_team_1795758873569.jpg';
  }
}

function getFanCardTransform(offset: number): {
  transform: string;
  zIndex: number;
  opacity: number;
} {
  if (offset === 0) {
    return {
      transform: 'translate3d(0px, 24px, 20px) rotateY(0deg) scale(1.02)',
      zIndex: 30,
      opacity: 1,
    };
  }
  if (offset === -1) {
    return {
      transform: 'translate3d(-238px, -12px, -10px) rotateY(22deg) scale(0.98)',
      zIndex: 24,
      opacity: 0.96,
    };
  }
  if (offset === 1) {
    return {
      transform: 'translate3d(238px, -12px, -10px) rotateY(-22deg) scale(0.98)',
      zIndex: 24,
      opacity: 0.96,
    };
  }
  if (offset <= -2) {
    return {
      transform: 'translate3d(-468px, -22px, -55px) rotateY(30deg) scale(0.9)',
      zIndex: 18,
      opacity: 0.9,
    };
  }
  return {
    transform: 'translate3d(468px, -22px, -55px) rotateY(-30deg) scale(0.9)',
    zIndex: 18,
    opacity: 0.9,
  };
}

export function PublicLedgerFanCarousel({
  submissions,
  authUser,
  authToken,
  onTrackReference,
  onNavigateTracker,
  onRequireAuth,
  onCreateReport,
  onSubmissionUpdated,
}: PublicLedgerFanCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [ratedByCard, setRatedByCard] = useState<Record<string, number>>({});
  const [commentText, setCommentText] = useState('');
  const [isUrgent, setIsUrgent] = useState(true);
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackSuccess, setFeedbackSuccess] = useState('');
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  const commentBoxRef = useRef<HTMLTextAreaElement | null>(null);
  const rateButtonRef = useRef<HTMLButtonElement | null>(null);
  const feedbackPanelRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const isButtonHoveredRef = useRef(false);
  const isPanelHoveredRef = useRef(false);
  const isFormFocusedRef = useRef(false);

  const isSignedIn = Boolean(authUser && authToken);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleFeedbackHide = (delayMs: number) => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      if (
        !isButtonHoveredRef.current &&
        !isPanelHoveredRef.current &&
        !isFormFocusedRef.current
      ) {
        setIsFeedbackOpen(false);
      }
    }, delayMs);
  };

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, []);

  useEffect(() => {
    if (!isFeedbackOpen) return;

    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (
        rateButtonRef.current?.contains(target) ||
        feedbackPanelRef.current?.contains(target)
      ) {
        return;
      }
      clearCloseTimer();
      isButtonHoveredRef.current = false;
      isPanelHoveredRef.current = false;
      isFormFocusedRef.current = false;
      setIsFeedbackOpen(false);
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearCloseTimer();
        isFormFocusedRef.current = false;
        setIsFeedbackOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isFeedbackOpen]);

  useEffect(() => {
    if (isSignedIn) {
      setFeedbackError('');
    }
  }, [isSignedIn]);

  useEffect(() => {
    if (submissions.length > 0 && activeIndex >= submissions.length) {
      setActiveIndex(0);
    }
  }, [submissions.length, activeIndex]);

  if (submissions.length === 0) {
    return (
      <section
        aria-label="Recent community reports and requests"
        className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-4 reveal">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#F3B3B7] dark:text-[#E5989B]">
              Public Ledger
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F3EE] dark:text-[#F2F0EA]">
              Recent Community Reports &amp; Requests
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateTracker}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5F3EE] hover:text-[#F3B3B7] transition-colors whitespace-nowrap arrow-nudge"
          >
            <span>Open Full Tracker</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="rounded-[22px] bg-white/[0.045] backdrop-blur-xl border border-white/15 p-8 text-center text-sm text-white/75">
          No recent submissions logged yet. Use Report an Issue or Request Document
          above to submit the first entry.
        </div>
      </section>
    );
  }

  const activeSubmissions = submissions.filter((s) => s.status !== 'Resolved');
  const nonSeedSubmissions = activeSubmissions.filter((s) => !s.id.startsWith('seed-'));
  const seedSubmissions = activeSubmissions.filter((s) => s.id.startsWith('seed-'));
  const ledgerItems = [...nonSeedSubmissions, ...seedSubmissions.slice(0, 5)];
  const TARGET_CIRCLE_SLOTS = 7;
  const emptySlotsNeeded = Math.max(0, TARGET_CIRCLE_SLOTS - ledgerItems.length);

  const circleSlots: Array<PortalSubmission | null> =
    emptySlotsNeeded === 0
      ? ledgerItems
      : (() => {
          const slots: Array<PortalSubmission | null> = [];
          const rightFilled = Math.min(ledgerItems.length, 3);
          for (let i = 0; i < rightFilled; i++) {
            slots.push(ledgerItems[i]);
          }
          for (let i = 0; i < emptySlotsNeeded; i++) {
            slots.push(null);
          }
          for (let i = rightFilled; i < ledgerItems.length; i++) {
            slots.push(ledgerItems[i]);
          }
          return slots;
        })();

  const total = circleSlots.length;
  const safeActiveIdx = ((activeIndex % total) + total) % total;
  const activeItem = circleSlots[safeActiveIdx];

  const goPrev = () => {
    clearCloseTimer();
    setIsFeedbackOpen(false);
    setFeedbackError('');
    setFeedbackSuccess('');
    setActiveIndex((idx) => (idx - 1 + total) % total);
  };

  const goNext = () => {
    clearCloseTimer();
    setIsFeedbackOpen(false);
    setFeedbackError('');
    setFeedbackSuccess('');
    setActiveIndex((idx) => (idx + 1) % total);
  };

  const selectIndex = (idx: number) => {
    clearCloseTimer();
    setIsFeedbackOpen(false);
    setFeedbackError('');
    setFeedbackSuccess('');
    setActiveIndex(((idx % total) + total) % total);
  };

  // Build concave 5-card panoramic perspective slots (-2 to +2) cycling across the 7-slot ledger ring
  const fanOffsets = [-2, -1, 0, 1, 2];
  const visibleSlots = fanOffsets.map((offset) => {
    const idx = (safeActiveIdx + offset + total) % total;
    return { offset, idx, item: circleSlots[idx] };
  });

  const ratingsCount = activeItem?.communityRatingsCount ?? 0;
  const ratingTotal = activeItem?.communityRatingTotal ?? 0;
  const avgScore =
    ratingsCount > 0 ? (ratingTotal / ratingsCount).toFixed(1) : 'New';
  const userSelectedRating = activeItem ? ratedByCard[activeItem.id] || 0 : 0;

  const handleRatePriority = async (score: number) => {
    if (!activeItem) return;
    setFeedbackError('');
    setFeedbackSuccess('');

    if (!authUser || !authToken) {
      setFeedbackError(
        'Sign in required: You cannot rate or comment without signing in to an account.',
      );
      return;
    }

    setRatedByCard((prev) => ({ ...prev, [activeItem.id]: score }));

    try {
      const res = await submitCommunityFeedbackApi(
        activeItem.id,
        { rating: score, isUrgent: score >= 4 },
        authToken,
      );
      onSubmissionUpdated(res.submission);
      setFeedbackSuccess(
        `Rated ${activeItem.referenceNumber} priority ${score}/5 so neighbors don't need to re-file.`,
      );
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Could not save priority rating.',
      );
    }
  };

  const handlePostUrgentComment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    setFeedbackError('');
    setFeedbackSuccess('');

    if (!authUser || !authToken) {
      setFeedbackError(
        'Sign in required: You cannot comment without signing in to an account.',
      );
      return;
    }

    const cleanComment = commentText.trim();
    if (cleanComment.length < 6) {
      setFeedbackError('Please enter at least 6 characters describing the update.');
      return;
    }

    setSubmittingFeedback(true);
    try {
      const res = await submitCommunityFeedbackApi(
        activeItem.id,
        {
          comment: cleanComment,
          isUrgent,
        },
        authToken,
      );
      onSubmissionUpdated(res.submission);
      setCommentText('');
      setFeedbackSuccess(
        isUrgent
          ? `Urgent follow-up added to ${activeItem.referenceNumber} and flagged High priority.`
          : `Follow-up comment added to ${activeItem.referenceNumber}.`,
      );
    } catch (err) {
      setFeedbackError(
        err instanceof Error ? err.message : 'Unable to post follow-up comment.',
      );
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const recentRemarks = activeItem ? [...activeItem.remarks].slice(-3).reverse() : [];

  return (
    <section
      aria-label="Recent community reports and requests"
      className={`relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-7 ${
        isFeedbackOpen ? 'z-30' : 'z-10'
      }`}
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 reveal">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F3B3B7] dark:text-[#E5989B]">
            Public Ledger · Avoid Duplicate Filings
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F3EE] dark:text-[#F2F0EA]">
            Recent Community Reports &amp; Requests
          </h2>
        </div>

        <button
          type="button"
          onClick={onNavigateTracker}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5F3EE] hover:text-[#F3B3B7] dark:text-[#F2F0EA] dark:hover:text-[#E5989B] transition-colors whitespace-nowrap arrow-nudge"
        >
          <span>Open Full Tracker</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Concave Panoramic 5-Card Perspective Stage (Focused Title Above, Center Dropped) */}
      <div className="relative pt-1 pb-2 reveal reveal-delay-1">
        {/* Centered Focused Title & Subtitle Above Center Card */}
        <div className="max-w-xl mx-auto text-center space-y-1 px-4 mb-2">
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#F5F3EE] tracking-tight line-clamp-1">
            {activeItem ? activeItem.title : 'Open Report Spot'}
          </h3>
          <p className="text-xs text-[#D2D4CC]/80 line-clamp-1 tabular-nums">
            {activeItem
              ? `${activeItem.referenceNumber} · ${activeItem.purok} · ★ ${avgScore} (${ratingsCount}) · ${activeItem.status}`
              : 'Empty slot waiting for a resident report or service request'}
          </p>
        </div>

        <div className="relative h-[370px] sm:h-[395px] flex items-center justify-center overflow-hidden [perspective:1100px]">
          {visibleSlots.map(({ offset, idx, item }) => {
            const isCenter = offset === 0;
            const isOuter = Math.abs(offset) >= 2;
            const fanStyle = getFanCardTransform(offset);

            if (!item) {
              return (
                <div
                  key={`empty-${offset}-${idx}`}
                  onClick={() => {
                    if (!isCenter) {
                      selectIndex(idx);
                    } else if (onCreateReport) {
                      onCreateReport();
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (!isCenter) {
                        selectIndex(idx);
                      } else if (onCreateReport) {
                        onCreateReport();
                      }
                    }
                  }}
                  aria-label={
                    isCenter
                      ? 'Empty report slot — File a new report to fill this spot'
                      : 'Focus empty report slot'
                  }
                  style={fanStyle}
                  className={`absolute w-[205px] sm:w-[218px] h-[306px] sm:h-[326px] rounded-[22px] overflow-hidden border border-dashed transition-all duration-300 ease-out flex flex-col justify-between p-3.5 bg-white/[0.04] backdrop-blur-xl ${
                    isCenter
                      ? 'flex border-white/35 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.88)] cursor-pointer hover:border-white/55'
                      : isOuter
                        ? 'hidden lg:flex border-white/20 cursor-pointer hover:border-white/35 shadow-xl'
                        : 'hidden md:flex border-white/25 cursor-pointer hover:border-white/40 shadow-2xl'
                  }`}
                >
                  <div className="relative z-10 flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-white/80 text-[10px] font-mono font-bold tracking-tight whitespace-nowrap shrink-0">
                      OPEN SPOT
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/50 bg-black/35 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                      Empty
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col items-center justify-center my-auto">
                    <div className="w-12 h-12 rounded-full bg-white/[0.06] border border-dashed border-white/25 flex items-center justify-center text-white/65">
                      <Plus className="w-5 h-5" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="relative z-10 space-y-2 text-center">
                    <p className="text-[11px] text-white/65 leading-relaxed line-clamp-2">
                      Empty until a resident files a new report to fill this spot.
                    </p>
                    {isCenter && (
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onCreateReport) onCreateReport();
                          }}
                          className="min-h-[32px] px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.08em] bg-white/15 hover:bg-white/25 border border-white/25 text-white shadow-md transition-colors whitespace-nowrap"
                        >
                          File Report
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            }

            const mood = CARD_MOOD_THEMES[idx % CARD_MOOD_THEMES.length];
            const imgSrc =
              item.photoDataUrl && !imgErrors[item.id]
                ? item.photoDataUrl
                : getFallbackImageForSubmission(item);

            return (
              <div
                key={`${offset}-${item.id}`}
                onClick={() => {
                  if (!isCenter) {
                    selectIndex(idx);
                  } else {
                    onTrackReference(item.referenceNumber);
                  }
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!isCenter) {
                      selectIndex(idx);
                    } else {
                      onTrackReference(item.referenceNumber);
                    }
                  }
                }}
                aria-label={
                  isCenter
                    ? `Inspect ${item.referenceNumber}: ${item.title}`
                    : `Focus ${item.title}`
                }
                style={fanStyle}
                className={`group absolute w-[205px] sm:w-[218px] h-[306px] sm:h-[326px] rounded-[22px] overflow-hidden border transition-all duration-300 ease-out flex flex-col justify-between p-3 cursor-pointer ${
                  mood.accentBg
                } ${
                  isCenter
                    ? 'flex border-white/35 shadow-[0_28px_72px_-16px_rgba(0,0,0,0.9)]'
                    : isOuter
                      ? 'hidden lg:flex border-white/18 hover:border-white/35 shadow-xl'
                      : 'hidden md:flex border-white/22 hover:border-white/40 shadow-2xl'
                }`}
              >
                {/* Full-bleed Submission / Category Photo */}
                <img
                  src={imgSrc}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgErrors((prev) => ({ ...prev, [item.id]: true }))
                  }
                  className={`absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                    idx % 5 === 4 ? 'grayscale contrast-125' : ''
                  }`}
                />

                {/* Subtle Edge Readability Scrim (keeps artwork prominent like reference) */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 bg-gradient-to-b ${
                    isCenter
                      ? 'from-black/35 via-transparent to-black/75'
                      : 'from-black/40 via-transparent to-black/70'
                  }`}
                />

                {/* Top Compact Reference & Status Badge */}
                <div className="relative z-10 flex items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/90 text-[#141514] text-[10px] font-mono font-bold tracking-tight shadow-sm tabular-nums whitespace-nowrap shrink-0">
                    {item.urgency === 'High' && (
                      <Flame
                        className="w-3 h-3 text-[#8D1B22] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span>{item.referenceNumber}</span>
                  </span>

                  <span className="text-[9px] font-bold uppercase tracking-wider text-white/90 bg-black/50 backdrop-blur-sm px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
                    {item.status}
                  </span>
                </div>

                {/* Bottom Action / Minimal Label */}
                <div className="relative z-10 space-y-2 text-center">
                  {isCenter ? (
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        ref={rateButtonRef}
                        type="button"
                        aria-expanded={isFeedbackOpen}
                        onMouseEnter={() => {
                          isButtonHoveredRef.current = true;
                          clearCloseTimer();
                        }}
                        onMouseLeave={() => {
                          isButtonHoveredRef.current = false;
                          if (isFeedbackOpen) {
                            scheduleFeedbackHide(360);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          clearCloseTimer();
                          setIsFeedbackOpen((prev) => !prev);
                        }}
                        className={`min-h-[32px] px-3.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.07em] shadow-md transition-colors whitespace-nowrap ${
                          isFeedbackOpen
                            ? 'bg-[#F3B3B7] text-[#141514] hover:bg-white'
                            : 'bg-[#F5F3EE] hover:bg-white text-[#141514]'
                        }`}
                      >
                        Rate / Comment
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTrackReference(item.referenceNumber);
                        }}
                        className="min-h-[32px] px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-[0.07em] bg-black/55 hover:bg-black/80 border border-white/25 text-white backdrop-blur-md transition-colors whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] font-semibold text-white/95 line-clamp-1 drop-shadow-sm px-1">
                      {item.title}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom-Center Prev / Next Capsule Pair (Matches Reference Control Layout) */}
        <div className="mt-3 flex items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous ledger report"
            className="w-10 h-10 rounded-full bg-white/[0.1] hover:bg-white/[0.18] border border-white/20 text-white inline-flex items-center justify-center transition-colors backdrop-blur-md shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next ledger report"
            className="h-10 px-6 rounded-full bg-[#8D1B22] hover:bg-[#A6222B] text-white inline-flex items-center justify-center transition-colors shadow-[0_10px_28px_-6px_rgba(141,27,34,0.65)]"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Floating Rate Priority & Urgent Follow-Up Bar (Only shown after tapping Rate / Comment, hides when cursor leaves) */}
        {isFeedbackOpen && activeItem && (
          <div
            ref={feedbackPanelRef}
            onMouseEnter={() => {
              isPanelHoveredRef.current = true;
              clearCloseTimer();
            }}
            onMouseLeave={() => {
              isPanelHoveredRef.current = false;
              scheduleFeedbackHide(220);
            }}
            className="absolute inset-x-0 top-full mt-2 z-40 max-h-[75vh] overflow-y-auto rounded-[24px] bg-[#161816] border border-white/20 p-5 sm:p-6 text-[#F5F3EE] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.95)] view-enter"
          >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Active Report Summary, Community Urgency Rating & Latest Comments */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/65 tabular-nums">
                    <span className="font-mono font-bold text-white">
                      {activeItem.referenceNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{activeItem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeItem.purok}</span>
                    {activeItem.urgency && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            activeItem.urgency === 'High'
                              ? 'font-bold text-[#F3B3B7]'
                              : 'text-white/75'
                          }
                        >
                          {activeItem.urgency} Urgency
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
                    {activeItem.title}
                  </h3>
                  <p className="text-xs text-white/70">
                    {activeItem.location} · Filed {formatDisplayDate(activeItem.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <StatusLabel status={activeItem.status} onDarkSurface />
                  <button
                    type="button"
                    onClick={() => {
                      clearCloseTimer();
                      isFormFocusedRef.current = false;
                      setIsFeedbackOpen(false);
                    }}
                    aria-label="Close rate and comment panel"
                    className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-white/80 hover:text-white inline-flex items-center justify-center transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

            {/* Anti-Duplicate Guidance + Interactive 1-5 Star Priority Rating */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-black/25 border border-white/10 px-4 py-3">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-white">
                  Same issue on your street? Rate priority instead of re-reporting
                </p>
                <p className="text-[11px] text-white/65 tabular-nums">
                  {ratingsCount > 0
                    ? `Current community rating: ${avgScore} / 5.0 from ${ratingsCount} neighbor${ratingsCount === 1 ? '' : 's'}`
                    : 'No neighbor priority ratings yet — tap a star to confirm urgency'}
                </p>
              </div>

              <div
                className="flex items-center gap-1 shrink-0"
                role="group"
                aria-label={`Rate urgency for ${activeItem.referenceNumber}`}
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const filled = starVal <= userSelectedRating;
                  return (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => void handleRatePriority(starVal)}
                      aria-label={`Rate urgency ${starVal} out of 5`}
                      className={`w-9 h-9 rounded-full border inline-flex items-center justify-center transition-colors ${
                        filled
                          ? 'bg-[#F3B3B7] border-[#F3B3B7] text-[#141514]'
                          : 'bg-white/[0.05] border-white/15 text-white/75 hover:bg-white/[0.14] hover:text-white'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${filled ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Latest Remarks & Urgent Neighbor Updates */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                Recent Remarks &amp; Neighbor Updates ({activeItem.remarks.length})
              </p>
              <div className="space-y-2">
                {recentRemarks.map((rem) => (
                  <div
                    key={rem.id}
                    className="rounded-xl bg-black/20 border border-white/8 px-3.5 py-2.5 text-xs space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-white/60">
                      <span className="font-semibold text-white/90">
                        {rem.authorName} ·{' '}
                        <span
                          className={
                            rem.authorRole.includes('Urgent')
                              ? 'text-[#F3B3B7]'
                              : 'text-white/60'
                          }
                        >
                          {rem.authorRole}
                        </span>
                      </span>
                      <span className="tabular-nums">
                        {formatDisplayDate(rem.timestamp)}
                      </span>
                    </div>
                    <p className="text-white/85 leading-relaxed">{rem.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Post an Urgent Follow-Up Comment Directly to This Existing Report */}
          <form
            onSubmit={handlePostUrgentComment}
            noValidate
            className="lg:col-span-5 rounded-2xl bg-black/30 border border-white/12 p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <MessageSquarePlus
                className="w-4 h-4 text-[#F3B3B7] shrink-0"
                aria-hidden="true"
              />
              <h4 className="font-display text-sm font-bold text-white">
                Add Urgent Follow-Up Comment
              </h4>
            </div>

            <div className="rounded-xl bg-white/[0.04] border border-white/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              {isSignedIn && authUser ? (
                <span className="text-white/80">
                  Commenting as{' '}
                  <strong className="font-semibold text-white">
                    {authUser.fullName}
                  </strong>
                </span>
              ) : (
                <>
                  <span className="text-[#F3B3B7] font-medium">
                    Sign in required to rate or post a comment.
                  </span>
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="font-bold uppercase tracking-wider text-[10px] text-white hover:text-[#F3B3B7] underline underline-offset-4 whitespace-nowrap"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>

            <div>
              <label
                htmlFor="ledger-urgent-comment"
                className="block text-[11px] font-semibold text-white/70 mb-1"
              >
                Follow-Up Note for {activeItem.referenceNumber}
              </label>
              <textarea
                ref={commentBoxRef}
                id="ledger-urgent-comment"
                rows={3}
                value={commentText}
                onFocus={() => {
                  isFormFocusedRef.current = true;
                  clearCloseTimer();
                }}
                onBlur={() => {
                  isFormFocusedRef.current = false;
                  if (!isButtonHoveredRef.current && !isPanelHoveredRef.current) {
                    scheduleFeedbackHide(220);
                  }
                }}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Describe current situation (e.g., water level rising or pole sparks)..."
                className="w-full px-3 py-2 text-sm bg-white/[0.04] text-white placeholder:text-white/35 border border-white/15 rounded-xl focus:border-white/45 focus:outline-none resize-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsUrgent((prev) => !prev)}
              aria-pressed={isUrgent}
              className={`w-full min-h-[38px] px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-colors ${
                isUrgent
                  ? 'bg-[#8D1B22]/35 border-[#F3B3B7]/50 text-[#F3B3B7]'
                  : 'bg-white/[0.03] border-white/15 text-white/70 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Flag as Urgent Problem</span>
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider">
                {isUrgent ? 'Active' : 'Off'}
              </span>
            </button>

            {feedbackError && (
              <div
                role="alert"
                className="rounded-xl bg-[#8D1B22]/30 border border-[#F3B3B7]/45 px-3 py-2.5 text-xs font-semibold text-[#F3B3B7] flex flex-wrap items-center justify-between gap-2"
              >
                <span>{feedbackError}</span>
                {!isSignedIn && (
                  <button
                    type="button"
                    onClick={onRequireAuth}
                    className="px-3 py-1 rounded-full bg-[#F5F3EE] text-[#141514] text-[10px] font-bold uppercase tracking-wider hover:bg-white transition-colors whitespace-nowrap"
                  >
                    Sign In
                  </button>
                )}
              </div>
            )}

            {feedbackSuccess && (
              <p
                role="status"
                className="text-xs font-semibold text-emerald-300 flex items-start gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{feedbackSuccess}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submittingFeedback}
              className="w-full min-h-[42px] px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider text-[#141514] bg-[#F5F3EE] hover:bg-white transition-colors disabled:opacity-60"
            >
              {submittingFeedback
                ? 'Saving Update...'
                : isUrgent
                  ? 'Post Urgent Comment'
                  : 'Post Follow-Up Comment'}
            </button>
            </form>
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
