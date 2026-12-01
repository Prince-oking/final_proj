import { useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Search,
} from 'lucide-react';
import type {
  AuthUser,
  PortalSubmission,
  PortalView,
  SubmissionKind,
} from '../types/portal';
import {
  HERO_BARANGAY_HALL_IMAGE,
  HERO_BARANGAY_HALL_NIGHT_IMAGE,
} from '../data/seedData';
import { PositiveReviewsCarousel } from './PositiveReviewsCarousel';
import { PublicLedgerFanCarousel } from './PublicLedgerFanCarousel';

interface PortalHomeViewProps {
  authUser: AuthUser | null;
  authToken: string | null;
  recentSubmissions: PortalSubmission[];
  onStartSubmission: (kind: SubmissionKind) => void;
  onTrackReference: (refNumber: string) => void;
  onNavigate: (view: PortalView) => void;
  onOpenDoneSection: () => void;
  onSignOut: () => void;
  onSubmissionUpdated: (updated: PortalSubmission) => void;
}

export function PortalHomeView({
  authUser,
  authToken,
  recentSubmissions,
  onStartSubmission,
  onTrackReference,
  onNavigate,
  onOpenDoneSection,
  onSignOut,
  onSubmissionUpdated,
}: PortalHomeViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [nightHeroImgError, setNightHeroImgError] = useState(false);
  const [bentoErrors, setBentoErrors] = useState<Record<string, boolean>>({});
  const [activeServiceId, setActiveServiceId] = useState<string>('resolved');

  const serviceCards = [
    {
      id: 'lane',
      title: 'Neighborhood Issues',
      subtitle: 'Log streetlights, drainage, or road hazards with photos.',
      cta: 'Report an Issue',
      image: '/assets/aistudio/What_If_You_Don_t_Need_Anyone_to_Feel_Beautiful_____20e92395.jpg',
      alt: 'Dense overhead utility wires and neighborhood street crossing with local shops and a walking resident',
      Icon: Camera,
      action: () => onStartSubmission('issue'),
    },
    {
      id: 'overlook',
      title: 'Tracked Progress',
      subtitle: 'Follow every filing with dated Barangay staff remarks.',
      cta: 'Open Tracker',
      image: '/assets/aistudio/download__21__a2ae8a16.jpg',
      alt: 'Resident reading a newspaper on a motorbike in a sunlit commercial street alley',
      Icon: Search,
      action: () => onNavigate('track'),
    },
    {
      id: 'team',
      title: 'Document Clearances',
      subtitle: 'Request Clearance, Residency, or Indigency for Window 1.',
      cta: 'Request Document',
      image: '/assets/aistudio/download__19__2efe8242.jpg',
      alt: 'Neighborhood residents gathered along a sunlit community alley outside their homes',
      Icon: FileText,
      action: () => onStartSubmission('service'),
    },
    {
      id: 'resolved',
      title: 'Completed Actions',
      subtitle: 'View resolved community problems and actions taken by staff.',
      cta: 'View Done Reports',
      image: '/assets/aistudio/Alley_dd3bdd91.jpg',
      alt: 'Clean sunlit neighborhood alley with residents walking past potted greenery and warm light',
      Icon: CheckCircle2,
      action: onOpenDoneSection,
    },
  ];

  const navLinks: Array<{ view: PortalView; label: string }> = [
    { view: 'portal', label: 'Portal' },
    { view: 'track', label: 'Track' },
    { view: 'resident', label: authUser ? 'My Account' : 'Resident Login' },
  ];

  return (
    <div className="relative space-y-12 sm:space-y-16">
      {/* 1. Editorial Vista Hero matching reference placement, type scale, top-right spotlight card, 2x3 pills, and bottom watermark */}
      <section className="relative z-10 w-full p-0">
        <div className="relative overflow-hidden rounded-b-[26px] sm:rounded-b-[32px] min-h-[580px] sm:min-h-[640px] lg:min-h-[710px] bg-[#141514] flex flex-col justify-between">
          <div className="absolute inset-0 bg-gradient-to-br from-[#2B3529] via-[#1E241E] to-[#4A1C1F] dark:from-[#0E1520] dark:via-[#141814] dark:to-[#241618]" />
          <div className="absolute inset-0 hero-bg-settle">
            {!heroImgError && (
              <img
                src={HERO_BARANGAY_HALL_IMAGE}
                alt="TugonPH community hall on the hilltop overlooking neighborhood homes and lush green trees at sunset"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-100 dark:opacity-0 transition-opacity duration-500"
              />
            )}
            {!nightHeroImgError && (
              <img
                src={HERO_BARANGAY_HALL_NIGHT_IMAGE}
                alt="TugonPH community hall on the hilltop under a starry night sky with warm lights glowing inside the hall and neighborhood houses"
                referrerPolicy="no-referrer"
                onError={() => setNightHeroImgError(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-0 dark:opacity-100 transition-opacity duration-500"
              />
            )}
          </div>

          {/* Measured directional contrast scrims for crisp white typography readability */}
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[1] bg-gradient-to-r from-[#121611]/75 via-[#121611]/35 to-[#121611]/10"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[1] bg-gradient-to-t from-[#141514]/90 via-[#141514]/15 to-[#141514]/25"
          />

          {/* Giant Faded Background Wordmark along the bottom edge */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-0 -bottom-[2.5%] sm:-bottom-[3.5%] z-[4] flex justify-center overflow-hidden"
          >
            <span className="font-display font-semibold tracking-[-0.04em] leading-[0.78] text-white/[0.24] dark:text-white/[0.18] whitespace-nowrap text-[20vw] sm:text-[20.5vw] xl:text-[21vw]">
              TugonPH
            </span>
          </div>

          {/* Top-Center Inverted-Corner Alabaster Notch (Desktop Navigation Kept Intact) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center justify-center absolute top-[-1px] md:left-[58%] lg:left-[54%] xl:left-1/2 -translate-x-1/2 z-20 bg-[#F5F3EE] dark:bg-[#141814] px-4 lg:px-7 h-11 rounded-b-[20px] hero-notch-enter"
          >
            {/* Left concave inverted fillet */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-6 h-6 text-[#F5F3EE] dark:text-[#141814] absolute top-0 -left-[23px] pointer-events-none"
            >
              <path d="M0 0 H24 V24 C24 10.745 13.255 0 0 0 Z" />
            </svg>
            {/* Right concave inverted fillet */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-6 h-6 text-[#F5F3EE] dark:text-[#141814] absolute top-0 -right-[23px] pointer-events-none"
            >
              <path d="M24 0 H0 V24 C0 10.745 10.745 0 24 0 Z" />
            </svg>

            <div className="flex items-center gap-3.5 lg:gap-5 text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.07em]">
              {navLinks.map((item) => {
                const isActive = item.view === 'portal';
                return (
                  <button
                    key={item.view}
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-1 whitespace-nowrap shrink-0 transition-colors nav-link-slide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8D1B22] ${
                      isActive
                        ? 'text-[#8D1B22] dark:text-[#E5989B]'
                        : 'text-[#1F241D]/80 hover:text-[#1F241D] dark:text-[#F2F0EA]/80 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              <span
                className="h-3.5 w-px bg-[#1F241D]/20 dark:bg-white/20 shrink-0"
                aria-hidden="true"
              />

              <button
                type="button"
                onClick={() => onStartSubmission('issue')}
                className="py-1 text-[#8D1B22] hover:text-[#701319] dark:text-[#E5989B] dark:hover:text-white whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8D1B22]"
              >
                File Report
              </button>
            </div>
          </nav>

          {/* Top Bar inside Hero: Logo Kept at Top-Left + Frosted Thumbnail Spotlight Card at Top-Right */}
          <div className="relative z-10 max-w-7xl w-full mx-auto px-5 pt-4 pb-2 sm:px-6 sm:pt-4 lg:px-8 lg:pt-4 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <button
              type="button"
              onClick={() => onNavigate('portal')}
              className="hidden md:inline-flex items-center gap-2.5 text-left group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white hero-enter"
            >
              {/* Radiant Civic Sun Crest */}
              <svg
                aria-hidden="true"
                viewBox="0 0 40 40"
                className="w-8 h-8 text-white shrink-0 transition-transform group-hover:scale-105"
                fill="none"
              >
                <circle cx="20" cy="20" r="6" stroke="currentColor" strokeWidth="1.75" />
                {Array.from({ length: 16 }).map((_, idx) => {
                  const angle = (idx * 360) / 16;
                  return (
                    <line
                      key={idx}
                      x1="20"
                      y1="2.5"
                      x2="20"
                      y2="10"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      transform={`rotate(${angle} 20 20)`}
                    />
                  );
                })}
              </svg>
              <span className="flex flex-col leading-none">
                <span className="font-display text-xs lg:text-sm font-extrabold tracking-[0.05em] uppercase text-white whitespace-nowrap">
                  TugonPH
                </span>
                <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-white/80 mt-1 whitespace-nowrap">
                  Community Services
                </span>
              </span>
            </button>

            <p className="md:hidden text-xs font-medium tracking-wide text-white/85">
              TugonPH · Community Services
            </p>

            {/* Top-Right Frosted Spotlight Card with Square Thumbnail & White Pill Button */}
            <div className="w-full sm:w-[330px] lg:w-[350px] mt-2 sm:mt-4 md:mt-16 lg:mt-20 bg-[#141814]/60 dark:bg-[#141814]/70 backdrop-blur-md border border-white/15 rounded-2xl p-3 flex items-center gap-3.5 text-white shadow-lg hero-enter hero-enter-delay-2 hover-lift">
              <div className="w-24 h-24 rounded-xl overflow-hidden bg-[#1E241E]/50 shrink-0">
                {bentoErrors.spotlight ? (
                  <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold text-white/80 text-center px-2">
                    TugonPH Hall
                  </div>
                ) : (
                  <img
                    src="/src/assets/images/barangay_hall_hero_1795332792655.jpg"
                    alt="Barangay Hall entrance and Window 1 pickup counter"
                    referrerPolicy="no-referrer"
                    onError={() => setBentoErrors((p) => ({ ...p, spotlight: true }))}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 py-0.5">
                <div>
                  <p className="font-display text-[15px] font-semibold leading-[1.2] text-white">
                    Track filings &amp; pickup status
                  </p>
                  <p className="text-[11px] text-white/80 mt-1">
                    Window 1 · Mon–Fri 08:00–17:00
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="w-full min-h-[34px] px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-[0.09em] text-[#1F241D] bg-[#F5F3EE] hover:bg-white transition-colors whitespace-nowrap"
                >
                  Track Status
                </button>
              </div>
            </div>
          </div>

          {/* Lower Content Band: Left Headline Block Positioned Higher | Right 2x3 Frosted Pills Anchored Lower-Right */}
          <div className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-5 pt-4 pb-16 sm:px-6 sm:pt-6 sm:pb-20 lg:px-8 lg:pt-0 lg:pb-24 flex flex-col lg:flex-row lg:items-start justify-between gap-8">
            <div className="space-y-4 max-w-2xl lg:-mt-20">
              <h1 className="font-display text-[clamp(2.1rem,4vw,3.55rem)] font-semibold tracking-[-0.025em] text-white leading-[1.06] hero-enter hero-enter-delay-1">
                TugonPH,
                <br />
                closer to your home,
                <br />
                every single day.
              </h1>

              <p className="text-sm sm:text-base text-white/90 font-normal leading-relaxed max-w-md hero-enter hero-enter-delay-2">
                Skip the queue at the hall. Report neighborhood concerns,
                request clearances, and follow every official remark.
              </p>

              <div className="pt-2 hero-enter hero-enter-delay-3">
                <button
                  type="button"
                  onClick={() => onStartSubmission('issue')}
                  className="min-h-[46px] inline-flex items-center gap-4 px-7 py-3 rounded-full text-[11px] font-bold uppercase tracking-[0.09em] text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md whitespace-nowrap arrow-nudge"
                >
                  <span>Report an Issue</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Bottom-Right 2x3 Dark Translucent Action Pills */}
            <div className="flex flex-col items-start lg:items-end lg:self-end gap-2.5 max-w-md lg:pb-2 hero-enter hero-enter-delay-3">
              <div className="flex flex-wrap lg:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onStartSubmission('issue')}
                  className="px-4 py-2 rounded-full bg-[#181E18]/55 hover:bg-[#181E18]/85 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95 transition-colors whitespace-nowrap"
                >
                  Report Issue
                </button>
                <button
                  type="button"
                  onClick={() => onStartSubmission('service')}
                  className="px-4 py-2 rounded-full bg-[#181E18]/55 hover:bg-[#181E18]/85 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95 transition-colors whitespace-nowrap"
                >
                  Request Document
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('track')}
                  className="px-4 py-2 rounded-full bg-[#181E18]/55 hover:bg-[#181E18]/85 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95 transition-colors whitespace-nowrap"
                >
                  Track Filing
                </button>
              </div>
              <div className="flex flex-wrap lg:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('resident')}
                  className="px-4 py-2 rounded-full bg-[#181E18]/55 hover:bg-[#181E18]/85 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95 transition-colors whitespace-nowrap"
                >
                  {authUser ? `Resident: ${authUser.fullName}` : 'Resident Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById('public-ledger-section')
                      ?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-4 py-2 rounded-full bg-[#181E18]/55 hover:bg-[#181E18]/85 backdrop-blur-md border border-white/20 text-xs font-medium text-white/95 transition-colors whitespace-nowrap"
                >
                  Public Ledger
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Asymmetric 3-Column Feature Bento (Warm White + Signature Burgundy Card) */}
      <section aria-label="Barangay services overview" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 reveal">
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#F5F3EE] dark:text-[#F2F0EA] leading-tight [text-wrap:balance]">
            <span className="text-[#F3B3B7] dark:text-[#E5989B]">TugonPH</span> — built for every purok.
          </h2>
          <p className="text-sm text-[#E2E0D8] dark:text-[#B4B9AE] max-w-sm leading-relaxed">
            Direct community issue logging, clear document pickup requests, and transparent
            official updates across all neighborhood zones.
          </p>
        </div>

        {/* Expanding Accordion Photo Gallery (Click any narrow rectangle to expand) */}
        <div className="flex flex-col md:flex-row gap-3.5 md:h-[430px] lg:h-[460px] items-stretch reveal reveal-delay-1">
          {serviceCards.map((card) => {
            const CardIcon = card.Icon;
            const isExpanded = activeServiceId === card.id;

            return (
              <div
                key={card.id}
                className={`group relative overflow-hidden rounded-none bg-[#191C19] min-w-0 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  isExpanded
                    ? 'h-[300px] sm:h-[340px] md:h-auto md:flex-[3.8] border border-white/25 shadow-[0_28px_72px_-20px_rgba(0,0,0,0.85)]'
                    : 'h-[78px] md:h-auto md:flex-[1] border border-white/15 hover:border-white/35'
                }`}
              >
                {bentoErrors[card.id] ? (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#2B3529] via-[#1E241E] to-[#3B171A]" />
                ) : (
                  <img
                    src={card.image}
                    alt={card.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBentoErrors((p) => ({ ...p, [card.id]: true }))
                    }
                    className={`absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out ${
                      isExpanded ? 'group-hover:scale-[1.03]' : 'group-hover:scale-105'
                    }`}
                  />
                )}

                {/* Measured Contrast Scrim */}
                <div
                  aria-hidden="true"
                  className={`absolute inset-0 transition-opacity duration-300 ${
                    isExpanded
                      ? 'bg-gradient-to-t from-black/90 via-black/35 to-black/10'
                      : 'bg-gradient-to-t from-black/90 via-black/45 to-black/15'
                  }`}
                />

                {!isExpanded ? (
                  <button
                    type="button"
                    onClick={() => setActiveServiceId(card.id)}
                    aria-expanded={false}
                    aria-label={`Expand ${card.title}`}
                    className="relative z-10 w-full h-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#F3B3B7]"
                  >
                    {/* Mobile Horizontal Collapsed Label */}
                    <span className="h-full px-5 flex md:hidden items-center justify-between gap-3">
                      <span className="flex items-center gap-2.5 min-w-0">
                        <CardIcon className="w-4 h-4 text-[#F3B3B7] shrink-0" aria-hidden="true" />
                        <span className="font-display text-base font-bold text-white truncate">
                          {card.title}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-white/75 shrink-0">
                        Open
                      </span>
                    </span>

                    {/* Desktop Vertical Rotated Bottom-Left Label (Matches Reference) */}
                    <span className="hidden md:flex h-full w-full items-end justify-start p-4 lg:p-5">
                      <span className="flex flex-col items-start gap-0.5 [writing-mode:vertical-rl] rotate-180 select-none leading-tight">
                        <span className="font-display text-lg lg:text-xl font-bold tracking-tight text-white drop-shadow-sm whitespace-nowrap">
                          {card.title}
                        </span>
                        <span className="text-[11px] font-medium text-white/75 tracking-wide whitespace-nowrap">
                          {card.cta}
                        </span>
                      </span>
                    </span>
                  </button>
                ) : (
                  <div className="relative z-10 h-full flex flex-col justify-end p-5 sm:p-7">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div className="space-y-1.5 max-w-md">
                        <div className="flex items-center gap-2 text-[#F3B3B7]">
                          <CardIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <h3 className="font-display text-2xl sm:text-[28px] font-extrabold tracking-tight text-white leading-tight">
                            {card.title}
                          </h3>
                        </div>
                        <p className="text-sm text-white/85 leading-relaxed">
                          {card.subtitle}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={card.action}
                        className="self-start sm:self-end min-h-[42px] px-5 py-2.5 rounded-full border border-white/45 bg-black/35 hover:bg-[#F5F3EE] text-white hover:text-[#141514] backdrop-blur-md text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 arrow-nudge shadow-lg"
                      >
                        <span>{card.cta}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Fanned Arced Carousel Public Ledger with Priority Rating & Urgent Follow-Ups */}
      <div id="public-ledger-section">
        <PublicLedgerFanCarousel
          submissions={recentSubmissions}
          authUser={authUser}
          authToken={authToken}
          onTrackReference={onTrackReference}
          onNavigateTracker={() => onNavigate('track')}
          onRequireAuth={() => onNavigate('resident')}
          onCreateReport={() => onStartSubmission('issue')}
          onSubmissionUpdated={onSubmissionUpdated}
        />
      </div>

      {/* 4. Glassmorphism Positive Resident Reviews Carousel */}
      <PositiveReviewsCarousel
        authUser={authUser}
        authToken={authToken}
        onRequireAuth={() => onNavigate('resident')}
      />
    </div>
  );
}
