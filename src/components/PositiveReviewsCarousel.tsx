import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  MessageSquareHeart,
  Plus,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/portal';
import { PUROK_LIST } from '../utils/portalLogic';

interface PositiveReviewsCarouselProps {
  authUser: AuthUser | null;
  authToken: string | null;
  onRequireAuth: () => void;
}

export interface CommunityReview {
  id: string;
  name: string;
  handle: string;
  purok: string;
  serviceTag: string;
  comment: string;
  rating: number;
  turnaround: string;
  helpfulCount: number;
  avatarSrc?: string;
}

const INITIAL_REVIEWS: CommunityReview[] = [
  {
    id: 'rev-1',
    name: 'Maria Clara Santos',
    handle: '@mariasantos',
    purok: 'Purok 2 - Mabini',
    serviceTag: 'Streetlight Repair',
    comment:
      'Reported the flickering pole along Mabini Alley before dinner and the crew had the new LED lamp glowing by the next afternoon.',
    rating: 5,
    turnaround: '18h fix',
    helpfulCount: 42,
    avatarSrc: '/src/assets/images/avatar_resident_maria_1795929757649.jpg',
  },
  {
    id: 'rev-2',
    name: 'Carlo Mendoza',
    handle: '@carlomendoza',
    purok: 'Purok 4 - Rizal',
    serviceTag: 'Drainage Clearing',
    comment:
      'Zero guesswork with TugonPH. Watching each official remark update in real time saved me two trips to the barangay hall before the rains.',
    rating: 5,
    turnaround: '24h cleared',
    helpfulCount: 68,
    avatarSrc: '/src/assets/images/avatar_resident_carlo_1795929757607.jpg',
  },
  {
    id: 'rev-3',
    name: 'Liza Reyes',
    handle: '@liza.reyes',
    purok: 'Purok 1 - Centro',
    serviceTag: 'Barangay Clearance',
    comment:
      'Requested my employment clearance online on Tuesday morning and walked out of Window 1 with stamped papers in five minutes flat.',
    rating: 5,
    turnaround: 'Same day',
    helpfulCount: 54,
    avatarSrc: '/src/assets/images/avatar_resident_liza_1795929758930.jpg',
  },
  {
    id: 'rev-4',
    name: 'Ramon Villanueva',
    handle: '@tatayramon',
    purok: 'Purok 3 - Sampaguita',
    serviceTag: 'Road Patching',
    comment:
      'Our senior neighbors finally have a smooth walkway near the covered court. Polite staff updates and very clear follow-through.',
    rating: 5,
    turnaround: '36h patched',
    helpfulCount: 39,
    avatarSrc: '/src/assets/images/avatar_resident_ramon_1795929758321.jpg',
  },
  {
    id: 'rev-5',
    name: 'Joy Bautista',
    handle: '@joybautista',
    purok: 'Purok 5 - Riverside',
    serviceTag: 'Indigency Certificate',
    comment:
      'Super helpful for my CHED scholarship requirements. I tracked every stage from my phone and picked everything up right on schedule.',
    rating: 5,
    turnaround: '4h ready',
    helpfulCount: 77,
    avatarSrc: '/src/assets/images/avatar_resident_joy_1795929759444.jpg',
  },
];

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function PositiveReviewsCarousel({
  authUser,
  authToken,
  onRequireAuth,
}: PositiveReviewsCarouselProps) {
  const [reviews, setReviews] = useState<CommunityReview[]>(INITIAL_REVIEWS);
  const [activeIndex, setActiveIndex] = useState<number>(1);
  const [avatarErrors, setAvatarErrors] = useState<Record<string, boolean>>({});
  const [showComposer, setShowComposer] = useState(false);

  // Composer state
  const [purok, setPurok] = useState<string>(authUser?.purok || PUROK_LIST[0]);
  const [serviceTag, setServiceTag] = useState('Community Service');
  const [comment, setComment] = useState('');
  const [formError, setFormError] = useState('');

  const isSignedIn = Boolean(authUser && authToken);

  useEffect(() => {
    if (authUser?.purok) {
      setPurok(authUser.purok);
    }
    if (isSignedIn) {
      setFormError('');
    }
  }, [authUser?.purok, isSignedIn]);

  const total = reviews.length;
  const prevIndex = (activeIndex - 1 + total) % total;
  const nextIndex = (activeIndex + 1) % total;

  const goPrev = () => setActiveIndex((idx) => (idx - 1 + total) % total);
  const goNext = () => setActiveIndex((idx) => (idx + 1) % total);

  const handleToggleComposer = () => {
    if (!isSignedIn && !showComposer) {
      setFormError(
        'Sign in required: You cannot post a comment without signing in to an account.',
      );
    } else if (showComposer) {
      setFormError('');
    }
    setShowComposer((prev) => !prev);
  };

  const handleSubmitReview = (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!authUser || !authToken) {
      setFormError(
        'Sign in required: You cannot post a comment without signing in to an account.',
      );
      return;
    }

    const cleanName = authUser.fullName.trim();
    const cleanComment = comment.trim();
    const cleanService = serviceTag.trim() || 'Community Feedback';

    if (cleanComment.length < 12) {
      setFormError('Please share at least a short sentence about your experience.');
      return;
    }

    const handleSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 14);

    const newReview: CommunityReview = {
      id: `rev-${Date.now()}`,
      name: cleanName,
      handle: `@${handleSlug || 'resident'}`,
      purok,
      serviceTag: cleanService,
      comment: cleanComment,
      rating: 5,
      turnaround: 'Verified',
      helpfulCount: 1,
    };

    setReviews((prev) => [newReview, ...prev]);
    setActiveIndex(0);
    setComment('');
    setShowComposer(false);
  };

  const visibleSlots = [
    { position: 'left' as const, index: prevIndex, item: reviews[prevIndex] },
    { position: 'center' as const, index: activeIndex, item: reviews[activeIndex] },
    { position: 'right' as const, index: nextIndex, item: reviews[nextIndex] },
  ];

  return (
    <section
      aria-label="Positive resident reviews"
      className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 reveal">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F3B3B7] dark:text-[#E5989B]">
            Community Voices
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F3EE] dark:text-[#F2F0EA]">
            Resident Reviews &amp; Positive Feedback
          </h2>
        </div>

        <button
          type="button"
          onClick={handleToggleComposer}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F5F3EE] hover:text-[#F3B3B7] dark:text-[#F2F0EA] dark:hover:text-[#E5989B] transition-colors whitespace-nowrap"
        >
          {showComposer ? (
            <>
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Close Form</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Leave a Comment</span>
            </>
          )}
        </button>
      </div>

      {/* Optional Inline Positive Comment Composer */}
      {showComposer && (
        <form
          onSubmit={handleSubmitReview}
          noValidate
          className="rounded-[22px] bg-white/[0.045] backdrop-blur-xl border border-white/15 p-5 sm:p-6 space-y-4 text-[#F5F3EE] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.75)]"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <span className="block text-[11px] font-semibold text-white/75 mb-1">
                Signed-in Account
              </span>
              <div className="w-full min-h-[40px] px-3.5 py-2 text-sm bg-black/30 border border-white/15 rounded-xl flex items-center justify-between gap-2">
                {isSignedIn && authUser ? (
                  <span className="text-white font-medium truncate">
                    {authUser.fullName}
                  </span>
                ) : (
                  <span className="text-[#F3B3B7] font-medium">
                    Not signed in
                  </span>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="review-purok" className="block text-[11px] font-semibold text-white/75 mb-1">
                Purok / Zone
              </label>
              <select
                id="review-purok"
                value={purok}
                onChange={(e) => setPurok(e.target.value)}
                className="w-full min-h-[40px] px-3.5 py-2 text-sm bg-[#181A18] text-white border border-white/15 rounded-xl focus:border-white/45 focus:outline-none"
              >
                {PUROK_LIST.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="review-service" className="block text-[11px] font-semibold text-white/75 mb-1">
                Service Used
              </label>
              <input
                id="review-service"
                type="text"
                value={serviceTag}
                onChange={(e) => setServiceTag(e.target.value)}
                placeholder="e.g., Streetlight Repair"
                className="w-full min-h-[40px] px-3.5 py-2 text-sm bg-black/30 text-white placeholder:text-white/40 border border-white/15 rounded-xl focus:border-white/45 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="review-comment" className="block text-[11px] font-semibold text-white/75 mb-1">
              Positive Comment
            </label>
            <textarea
              id="review-comment"
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share how TugonPH helped your street or document pickup..."
              className="w-full px-3.5 py-2.5 text-sm bg-black/30 text-white placeholder:text-white/40 border border-white/15 rounded-xl focus:border-white/45 focus:outline-none resize-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {formError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#F3B3B7]"
              >
                <span>{formError}</span>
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
            ) : (
              <p className="text-xs text-white/55">
                Posted live to the community feedback carousel.
              </p>
            )}
            <button
              type="submit"
              className="min-h-[40px] px-6 py-2 rounded-full text-xs font-bold uppercase tracking-wider text-[#141514] bg-[#F5F3EE] hover:bg-white transition-colors whitespace-nowrap"
            >
              Post Review
            </button>
          </div>
        </form>
      )}

      {/* 3-Card Frosted Glass Carousel Stage */}
      <div className="relative py-2 reveal reveal-delay-1">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {visibleSlots.map(({ position, index, item }) => {
            const isCenter = position === 'center';
            const showFallback = !item.avatarSrc || avatarErrors[item.id];

            return (
              <div
                key={`${position}-${item.id}`}
                onClick={!isCenter ? () => setActiveIndex(index) : undefined}
                role={!isCenter ? 'button' : undefined}
                tabIndex={!isCenter ? 0 : undefined}
                onKeyDown={
                  !isCenter
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveIndex(index);
                        }
                      }
                    : undefined
                }
                aria-label={!isCenter ? `Focus review by ${item.name}` : undefined}
                className={`relative rounded-[22px] overflow-hidden backdrop-blur-xl p-6 sm:p-7 flex flex-col justify-between min-h-[305px] transition-all duration-300 ${
                  isCenter
                    ? 'bg-white/[0.045] border border-white/18 shadow-[0_28px_70px_-18px_rgba(114,148,96,0.34)] z-10'
                    : 'hidden lg:flex bg-white/[0.02] border border-white/10 opacity-75 hover:opacity-95 cursor-pointer'
                }`}
              >
                {/* Signature Center Bottom-Up Sage/Olive Radial Glow on Active Card */}
                {isCenter && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'radial-gradient(ellipse 84% 72% at 50% 82%, rgba(118, 152, 98, 0.36) 0%, rgba(84, 118, 86, 0.16) 46%, rgba(20, 21, 20, 0) 78%)',
                    }}
                  />
                )}

                {/* Outer Edge Vignette Fade on Left & Right Flanking Cards */}
                {position === 'left' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-r from-[#141514] via-[#141514]/55 to-transparent"
                  />
                )}
                {position === 'right' && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-l from-[#141514] via-[#141514]/55 to-transparent"
                  />
                )}

                {/* Top-Left 3 Dark Frosted Glass Circular Marks */}
                <div className="relative z-10 flex items-center gap-2">
                  <span
                    className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/12 flex items-center justify-center text-white/80"
                    title="5 out of 5 community rating"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  </span>
                  <span
                    className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/12 flex items-center justify-center text-white/75"
                    title="Verified resident filing"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span
                    className="w-7 h-7 rounded-full bg-white/[0.06] border border-white/12 flex items-center justify-center text-white/75"
                    title="Positive resident comment"
                  >
                    <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </div>

                {/* Centered Resident Portrait, Name, Handle & Positive Review Quote */}
                <div className="relative z-10 flex flex-col items-center text-center my-4 space-y-3">
                  <div className="w-14 h-14 rounded-full overflow-hidden ring-2 ring-white/15 bg-[#2A3327] flex items-center justify-center shrink-0 shadow-md">
                    {showFallback ? (
                      <span className="font-display text-sm font-bold text-[#F5F3EE]">
                        {getInitials(item.name)}
                      </span>
                    ) : (
                      <img
                        src={item.avatarSrc}
                        alt={`${item.name} resident portrait`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setAvatarErrors((prev) => ({ ...prev, [item.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div>
                    <h3 className="font-display text-lg font-semibold text-white tracking-tight leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs text-white/55 mt-0.5">
                      {item.handle} · {item.purok}
                    </p>
                  </div>

                  <p className="text-sm text-white/82 leading-relaxed max-w-[32ch]">
                    &ldquo;{item.comment}&rdquo;
                  </p>
                </div>

                {/* Bottom Clean Inline Review Details */}
                <div className="relative z-10 pt-3 border-t border-white/10 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] text-white/70 tabular-nums">
                  <span className="font-semibold text-white">
                    {item.rating}.0 ★ Rated
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.serviceTag}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.turnaround}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Floating Circular Glass Prev / Next Controls Overlaid on Outer Cards */}
        <button
          type="button"
          onClick={goPrev}
          aria-label="Previous resident review"
          className="absolute left-2 sm:left-4 lg:left-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1B1D1B]/85 hover:bg-[#2A2D29] border border-white/20 text-white shadow-xl backdrop-blur-md inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={goNext}
          aria-label="Next resident review"
          className="absolute right-2 sm:right-4 lg:right-6 top-1/2 -translate-y-1/2 z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-[#1B1D1B]/85 hover:bg-[#2A2D29] border border-white/20 text-white shadow-xl backdrop-blur-md inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
