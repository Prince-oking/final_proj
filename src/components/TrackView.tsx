import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import type { PortalSubmission } from '../types/portal';
import {
  SUBMISSION_STATUSES,
  formatDisplayDate,
  formatDisplayDateTime,
} from '../utils/portalLogic';
import {
  fetchResolvedSubmissions,
  searchSubmissions,
  trackSubmissionByReference,
} from '../services/api';
import { StatusLabel } from './StatusLabel';

const EXACT_REF_PATTERN = /^(BRG|REQ)-\d{4}-\d{4,}$/i;

interface TrackViewProps {
  token: string | null;
  quickReferences: string[];
  initialReference: string;
  scrollToDoneNonce?: number;
}

function getFallbackGalleryPhoto(item: PortalSubmission): string {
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
      return '/src/assets/images/barangay_hall_hero_1795332792655.jpg';
  }
}

function getDoneGalleryPhoto(item: PortalSubmission): {
  src: string;
  isStaffProof: boolean;
  caption: string;
} {
  const reversed = [...item.remarks].reverse();
  const resolvedProof = reversed.find(
    (r) => r.status === 'Resolved' && Boolean(r.photoDataUrl),
  );
  if (resolvedProof?.photoDataUrl) {
    return {
      src: resolvedProof.photoDataUrl,
      isStaffProof: true,
      caption: resolvedProof.photoName || 'Captured by Barangay staff',
    };
  }
  const anyStaffProof = reversed.find((r) => Boolean(r.photoDataUrl));
  if (anyStaffProof?.photoDataUrl) {
    return {
      src: anyStaffProof.photoDataUrl,
      isStaffProof: true,
      caption: anyStaffProof.photoName || 'Captured by Barangay staff',
    };
  }
  if (item.photoDataUrl) {
    return {
      src: item.photoDataUrl,
      isStaffProof: false,
      caption: item.photoName || 'Report photo',
    };
  }
  return {
    src: getFallbackGalleryPhoto(item),
    isStaffProof: false,
    caption: item.category,
  };
}

export function TrackView({
  token,
  quickReferences,
  initialReference,
  scrollToDoneNonce = 0,
}: TrackViewProps) {
  const defaultRef = initialReference || quickReferences[0] || 'BRG-2026-0101';
  const [query, setQuery] = useState(defaultRef);
  const [searchedRef, setSearchedRef] = useState(defaultRef);
  const [match, setMatch] = useState<PortalSubmission | null>(null);
  const [loading, setLoading] = useState(false);
  const [notFoundMsg, setNotFoundMsg] = useState('');
  const [imgError, setImgError] = useState(false);
  const [resolvedList, setResolvedList] = useState<PortalSubmission[]>([]);
  const [loadingResolved, setLoadingResolved] = useState(true);
  const [doneFilter, setDoneFilter] = useState<'all' | 'issue' | 'service'>('all');
  const [selectedHistoryItem, setSelectedHistoryItem] =
    useState<PortalSubmission | null>(null);
  const [galleryImgErrors, setGalleryImgErrors] = useState<
    Record<string, boolean>
  >({});
  const [liveMatches, setLiveMatches] = useState<PortalSubmission[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [keywordMatches, setKeywordMatches] = useState<PortalSubmission[]>([]);
  const [matchedKeyword, setMatchedKeyword] = useState('');

  useEffect(() => {
    if (!selectedHistoryItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedHistoryItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedHistoryItem]);

  useEffect(() => {
    const clean = query.trim();
    if (
      clean.length < 2 ||
      EXACT_REF_PATTERN.test(clean) ||
      clean.toLowerCase() === match?.referenceNumber.toLowerCase() ||
      (matchedKeyword && clean.toLowerCase() === matchedKeyword.toLowerCase())
    ) {
      setLiveMatches([]);
      setLiveLoading(false);
      return;
    }

    let cancelled = false;
    setLiveLoading(true);
    const timer = window.setTimeout(() => {
      searchSubmissions(clean, token)
        .then((res) => {
          if (!cancelled) {
            setLiveMatches(res.submissions);
            setShowSuggestions(true);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLiveMatches([]);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLiveLoading(false);
          }
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, token, match?.referenceNumber, matchedKeyword]);

  const performLookup = async (rawInput: string) => {
    const clean = rawInput.trim();
    setSearchedRef(clean);
    setImgError(false);
    setNotFoundMsg('');
    setShowSuggestions(false);
    if (!clean) {
      setMatch(null);
      setKeywordMatches([]);
      setMatchedKeyword('');
      return;
    }

    setLoading(true);
    try {
      if (EXACT_REF_PATTERN.test(clean)) {
        const res = await trackSubmissionByReference(clean, token);
        setMatch(res.submission);
        setKeywordMatches([]);
        setMatchedKeyword('');
      } else {
        const res = await searchSubmissions(clean, token);
        if (res.submissions.length > 0) {
          setKeywordMatches(res.submissions);
          setMatchedKeyword(clean);
          setMatch(res.submissions[0]);
        } else {
          setKeywordMatches([]);
          setMatchedKeyword('');
          setMatch(null);
          setNotFoundMsg(`No reports or requests matched "${clean}".`);
        }
      }
    } catch (err) {
      setMatch(null);
      setKeywordMatches([]);
      setMatchedKeyword('');
      setNotFoundMsg(
        err instanceof Error ? err.message : `No record found for "${clean}".`,
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = initialReference || quickReferences[0] || 'BRG-2026-0101';
    setQuery(target);
    void performLookup(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReference]);

  useEffect(() => {
    let cancelled = false;
    setLoadingResolved(true);
    fetchResolvedSubmissions()
      .then((res) => {
        if (!cancelled) {
          setResolvedList(res.submissions);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedList([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingResolved(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (scrollToDoneNonce <= 0) return;
    const timer = window.setTimeout(() => {
      document
        .getElementById('done-reports-section')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [scrollToDoneNonce]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void performLookup(query);
  };

  const quickSelect = (ref: string) => {
    setQuery(ref);
    void performLookup(ref);
  };

  const selectRelatedItem = (item: PortalSubmission, fromLiveDropdown = false) => {
    setImgError(false);
    setNotFoundMsg('');
    setShowSuggestions(false);
    setMatch(item);
    setSearchedRef(item.referenceNumber);
    if (fromLiveDropdown) {
      setQuery(item.referenceNumber);
      setKeywordMatches([]);
      setMatchedKeyword('');
    }
  };

  const activeStepIndex = match
    ? SUBMISSION_STATUSES.indexOf(match.status)
    : -1;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Minimal Centered Lookup Header */}
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#F3B3B7] dark:text-[#E5989B]">
            Public Reference &amp; Keyword Tracker
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#F5F3EE] dark:text-[#F2F0EA] tracking-tight [text-wrap:balance]">
            Track Report or Request Status
          </h1>
          <p className="text-sm text-[#D2D4CC] dark:text-[#B4B9AE]">
            Search by keyword (e.g. &ldquo;drain&rdquo;, &ldquo;streetlight&rdquo;, &ldquo;clearance&rdquo;) or reference number.
          </p>
        </div>

        <div className="relative z-30">
          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 bg-white dark:bg-[#1C221B] border border-[#1F241D]/15 dark:border-white/15 rounded-2xl sm:rounded-full p-1.5 shadow-xs"
          >
            <label htmlFor="track-ref-input" className="sr-only">
              Search by problem keyword or reference number
            </label>
            <div className="relative flex-1 flex items-center">
              <Search
                className="w-4 h-4 text-[#565A51] dark:text-[#B4B9AE] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="track-ref-input"
                type="text"
                value={query}
                onFocus={() => {
                  if (liveMatches.length > 0) setShowSuggestions(true);
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder='Type "drain", "garbage", Purok, or BRG-2026-0101'
                autoComplete="off"
                className="w-full min-h-[42px] pl-10 pr-9 py-2 text-sm bg-transparent text-[#1F241D] dark:text-[#F2F0EA] rounded-full placeholder:text-[#565A51] dark:placeholder:text-[#989E91] focus:outline-none"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setLiveMatches([]);
                    setShowSuggestions(false);
                    document.getElementById('track-ref-input')?.focus();
                  }}
                  aria-label="Clear search query"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full text-[#565A51] hover:text-[#1F241D] hover:bg-black/5 dark:text-[#B4B9AE] dark:hover:text-white dark:hover:bg-white/10 inline-flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[42px] px-6 py-2 rounded-xl sm:rounded-full text-xs font-bold uppercase tracking-wider text-white bg-[#8D1B22] hover:bg-[#701319] transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? 'Searching...' : 'Look Up'}
            </button>
          </form>

          {/* Live Related-Problems Autocomplete Dropdown */}
          {showSuggestions &&
            query.trim().length >= 2 &&
            !EXACT_REF_PATTERN.test(query.trim()) &&
            (liveLoading || liveMatches.length > 0) && (
              <div
                role="listbox"
                aria-label="Related reports and requests"
                className="absolute left-0 right-0 mt-2 rounded-2xl bg-[#161916]/[0.97] backdrop-blur-2xl border border-white/20 shadow-[0_24px_60px_-10px_rgba(0,0,0,0.9)] overflow-hidden text-left"
              >
                <div className="px-4 py-2 border-b border-white/10 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/60">
                  <span>
                    {liveLoading
                      ? `Searching related problems for "${query.trim()}"...`
                      : `Related matches (${liveMatches.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSuggestions(false)}
                    className="text-white/55 hover:text-white transition-colors"
                  >
                    Hide
                  </button>
                </div>

                {liveMatches.length > 0 && (
                  <ul className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                    {liveMatches.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => selectRelatedItem(item, true)}
                          className="w-full px-4 py-3 hover:bg-white/[0.08] transition-colors flex items-start justify-between gap-3 text-left"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="font-mono font-bold text-[#F3B3B7]">
                                {item.referenceNumber}
                              </span>
                              <span className="text-white/50">·</span>
                              <span className="text-white/75">{item.category}</span>
                            </div>
                            <p className="text-sm font-semibold text-white truncate">
                              {item.title}
                            </p>
                            <p className="text-xs text-white/60 truncate">
                              {item.purok} — {item.location}
                            </p>
                          </div>
                          <div className="shrink-0 pt-0.5">
                            <StatusLabel status={item.status} onDarkSurface />
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
        </div>

        {quickReferences.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
            <span className="text-xs text-[#D2D4CC] dark:text-[#B4B9AE] mr-1">Recent:</span>
            {quickReferences.slice(0, 5).map((ref) => {
              const isSelected = match?.referenceNumber === ref;
              return (
                <button
                  key={ref}
                  type="button"
                  onClick={() => quickSelect(ref)}
                  className={`px-3 py-1 rounded-full text-xs font-mono font-semibold border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1E241E] text-[#F5F3EE] border-[#1E241E] dark:bg-[#8D1B22] dark:text-white dark:border-[#8D1B22]'
                      : 'bg-white text-[#1F241D] border-[#1F241D]/15 hover:border-[#8D1B22] dark:bg-[#1C221B] dark:text-[#F2F0EA] dark:border-white/15 dark:hover:border-[#E5989B]'
                  }`}
                >
                  {ref}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-Match Keyword Results Strip */}
      {!loading && keywordMatches.length > 0 && matchedKeyword && (
        <section
          aria-label={`Search results matching ${matchedKeyword}`}
          className="rounded-3xl bg-white/[0.07] backdrop-blur-xl border border-white/15 p-4 sm:p-5 space-y-3 view-enter"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/80">
              Related Problems &amp; Requests for &ldquo;{matchedKeyword}&rdquo; (
              {keywordMatches.length})
            </p>
            <button
              type="button"
              onClick={() => {
                setKeywordMatches([]);
                setMatchedKeyword('');
              }}
              className="text-xs text-white/60 hover:text-white transition-colors"
            >
              Dismiss list
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {keywordMatches.map((item) => {
              const isSelected = match?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectRelatedItem(item, false)}
                  className={`text-left rounded-2xl p-3.5 border transition-all space-y-1.5 ${
                    isSelected
                      ? 'bg-white/[0.16] border-[#F3B3B7]/60 ring-1 ring-[#F3B3B7]/40'
                      : 'bg-white/[0.05] border-white/12 hover:bg-white/[0.11] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#F3B3B7]">
                      {item.referenceNumber}
                    </span>
                    <StatusLabel status={item.status} onDarkSurface />
                  </div>
                  <p className="text-sm font-bold text-white line-clamp-1">
                    {item.title}
                  </p>
                  <p className="text-xs text-white/65 line-clamp-1">
                    {item.category} · {item.purok}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Result State */}
      {loading ? (
        <div className="bg-white/[0.08] backdrop-blur-2xl border border-white/20 rounded-3xl p-12 text-center text-sm font-medium text-white/80 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)]">
          Looking up {searchedRef}...
        </div>
      ) : !searchedRef.trim() ? (
        <div className="bg-white/[0.08] backdrop-blur-2xl border border-white/20 rounded-3xl p-12 text-center space-y-2 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)]">
          <p className="font-display text-xl font-bold text-white">
            Type a keyword or reference number above
          </p>
          <p className="text-sm text-white/70">
            Search words like <span className="font-semibold text-white">drain</span>,{' '}
            <span className="font-semibold text-white">garbage</span>,{' '}
            <span className="font-semibold text-white">clearance</span>, or a code like{' '}
            <span className="font-mono font-bold text-[#F3B3B7]">BRG-2026-0102</span>.
          </p>
        </div>
      ) : !match ? (
        <div className="bg-white/[0.08] backdrop-blur-2xl border border-white/20 rounded-3xl p-12 text-center space-y-3 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)]">
          <SearchX
            className="w-8 h-8 text-[#F3B3B7] mx-auto"
            aria-hidden="true"
          />
          <div>
            <p className="font-display text-xl font-bold text-white">
              {notFoundMsg || `No record found for "${searchedRef.trim()}"`}
            </p>
            <p className="text-sm text-white/70 mt-1">
              Try simpler keywords like <span className="font-semibold text-white">drain</span>,{' '}
              <span className="font-semibold text-white">streetlight</span>,{' '}
              <span className="font-semibold text-white">garbage</span>, or pick one of the recent submissions above.
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl overflow-hidden border border-white/20 bg-white/[0.08] backdrop-blur-2xl text-[#F5F3EE] shadow-[0_28px_72px_-16px_rgba(0,0,0,0.72)] view-enter">
          {/* Frosted Glass Ticket Header + Progress Rail */}
          <div className="bg-white/[0.05] border-b border-white/15 text-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2.5 text-xs text-white/75">
                  <span className="font-mono font-bold text-[#F3B3B7] tabular-nums">
                    {match.referenceNumber}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {match.kind === 'issue' ? 'Issue Report' : 'Service Request'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{match.category}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {match.title}
                </h2>
              </div>

              <div className="shrink-0">
                <StatusLabel status={match.status} size="md" onDarkSurface />
              </div>
            </div>

            <ol className="grid grid-cols-3 gap-3 sm:gap-5 pt-2">
              {SUBMISSION_STATUSES.map((step, index) => {
                const completed = index <= activeStepIndex;
                const isCurrent = index === activeStepIndex;
                return (
                  <li key={step} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-mono font-bold shrink-0 ${
                          completed
                            ? 'bg-[#8D1B22] text-white shadow-[0_0_12px_rgba(141,27,34,0.65)]'
                            : 'bg-white/10 text-white/60 border border-white/20'
                        }`}
                      >
                        {completed ? (
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span
                        className={`text-xs sm:text-sm font-bold truncate ${
                          isCurrent
                            ? 'text-white'
                            : completed
                              ? 'text-white/90'
                              : 'text-white/50'
                        }`}
                      >
                        {step}
                      </span>
                    </div>
                    <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          completed ? 'bg-[#8D1B22] w-full' : 'w-0'
                        }`}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Frosted Split Content: Details (Left) & Glass Activity Rail (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-6">
              <div className="space-y-2">
                <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/60">
                  Submission Details
                </h3>
                <p className="text-sm sm:text-base text-white/95 leading-relaxed">
                  {match.description}
                </p>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-5 border-t border-white/15 text-sm">
                <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                  <dt className="text-xs text-white/60">Purok / Location</dt>
                  <dd className="font-semibold text-white mt-0.5">
                    {match.purok} — {match.location}
                  </dd>
                </div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                  <dt className="text-xs text-white/60">Submitted By</dt>
                  <dd className="font-semibold text-white mt-0.5">
                    {match.residentName}
                  </dd>
                </div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                  <dt className="text-xs text-white/60">Date Filed</dt>
                  <dd className="font-mono text-xs text-white/90 mt-1 tabular-nums">
                    {formatDisplayDateTime(match.createdAt)}
                  </dd>
                </div>
                <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                  <dt className="text-xs text-white/60">Last Updated</dt>
                  <dd className="font-mono text-xs text-white/90 mt-1 tabular-nums">
                    {formatDisplayDateTime(match.updatedAt)}
                  </dd>
                </div>
                {match.purpose && (
                  <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                    <dt className="text-xs text-white/60">Document Purpose</dt>
                    <dd className="font-semibold text-white mt-0.5">
                      {match.purpose}
                    </dd>
                  </div>
                )}
                {match.preferredPickupDate && (
                  <div className="rounded-2xl bg-white/[0.05] border border-white/12 p-3.5">
                    <dt className="text-xs text-white/60">Preferred Pickup</dt>
                    <dd className="font-mono text-xs text-white/90 mt-1 tabular-nums">
                      {formatDisplayDate(match.preferredPickupDate)}
                    </dd>
                  </div>
                )}
              </dl>

              {match.photoDataUrl && (
                <div className="pt-5 border-t border-white/15 space-y-2.5">
                  <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/60">
                    Attached Photo Evidence
                  </h3>
                  {imgError ? (
                    <div className="p-6 bg-white/[0.06] border border-white/15 rounded-2xl text-center text-xs text-white/70">
                      Photo preview unavailable ({match.photoName || 'image'})
                    </div>
                  ) : (
                    <img
                      src={match.photoDataUrl}
                      alt={`Evidence for ${match.referenceNumber}`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full max-h-72 object-cover rounded-2xl border border-white/20"
                    />
                  )}
                </div>
              )}
            </div>

            {/* Frosted Glass Official Activity Log */}
            <div className="lg:col-span-5 bg-white/[0.04] border-t lg:border-t-0 lg:border-l border-white/15 p-6 sm:p-8 space-y-4">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/65">
                Official Remarks ({match.remarks.length})
              </h3>

              <ol className="space-y-3">
                {[...match.remarks].reverse().map((remark) => (
                  <li
                    key={remark.id}
                    className="bg-white/[0.07] backdrop-blur-md border border-white/15 rounded-2xl p-4 space-y-2 hover-lift"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusLabel status={remark.status} onDarkSurface />
                      <span className="text-[11px] font-mono text-white/65 tabular-nums">
                        {formatDisplayDateTime(remark.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-white/95 leading-relaxed">
                      {remark.note}
                    </p>
                    {remark.photoDataUrl && (
                      <div className="pt-1 space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                          {remark.status === 'Resolved'
                            ? 'Resolved Proof Photo'
                            : 'Official Update Photo'}
                        </p>
                        <img
                          src={remark.photoDataUrl}
                          alt={
                            remark.photoName
                              ? `Official proof: ${remark.photoName}`
                              : `Official update photo for ${match.referenceNumber}`
                          }
                          referrerPolicy="no-referrer"
                          className="w-full max-h-48 object-cover rounded-xl border border-white/15"
                        />
                      </div>
                    )}
                    <p className="text-xs text-white/60">
                      {remark.authorName} · {remark.authorRole}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* Done / Resolved Community Photo Wall (Open 3-Row Staggered Brick Gallery) */}
      <section
        id="done-reports-section"
        aria-label="Done and resolved community reports photo gallery"
        className="scroll-mt-24 space-y-6 pt-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#F3B3B7] shrink-0" aria-hidden="true" />
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F3B3B7]">
                Done Section · Staff Proof Gallery
              </p>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-mono font-bold text-white tabular-nums">
                {resolvedList.length}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F3EE]">
              Completed Community Projects &amp; Reports
            </h2>
            <p className="text-xs text-[#D2D4CC]/80">
              Completed Barangay project photos. Tap any filled photo tile to open its frosted-glass history table.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter done reports"
            className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] backdrop-blur-xl border border-white/15 p-1 self-start sm:self-auto shrink-0"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'issue', label: 'Issues' },
                { id: 'service', label: 'Requests' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDoneFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                  doneFilter === tab.id
                    ? 'bg-[#F5F3EE] text-[#141514]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const filteredDone =
            doneFilter === 'all'
              ? resolvedList
              : resolvedList.filter((item) => item.kind === doneFilter);

          if (loadingResolved) {
            return (
              <div className="py-12 text-center text-sm text-white/65">
                Loading completed project gallery...
              </div>
            );
          }

          // 3 staggered brick rows: Row 1 (6), Row 2 (7), Row 3 (6) = 19 total slots.
          // Center outward fill order places the first 3 resolved items cleanly in Row 2 center [8, 9, 10].
          const TOTAL_WALL_SLOTS = 19;
          const CENTER_OUTWARD_ORDER = [
            9, 8, 10, 2, 3, 15, 16, 7, 11, 1, 4, 14, 17, 6, 12, 0, 5, 13, 18,
          ];
          const wallSlots: Array<PortalSubmission | null> = Array.from(
            { length: TOTAL_WALL_SLOTS },
            () => null,
          );
          filteredDone.slice(0, TOTAL_WALL_SLOTS).forEach((item, i) => {
            wallSlots[CENTER_OUTWARD_ORDER[i]] = item;
          });

          const rows = [
            wallSlots.slice(0, 6),
            wallSlots.slice(6, 13),
            wallSlots.slice(13, 19),
          ];

          const renderSlotTile = (
            item: PortalSubmission | null,
            slotKey: string,
            extraClass = '',
          ) => {
            if (!item) {
              return (
                <div
                  key={slotKey}
                  aria-label="Empty completed project slot yet to be filled"
                  className={`shrink-0 w-[112px] sm:w-[138px] md:w-[154px] aspect-square rounded-2xl border border-dashed border-white/10 bg-white/[0.025] backdrop-blur-sm flex flex-col items-center justify-center gap-1.5 text-white/25 select-none ${extraClass}`}
                >
                  <Camera className="w-4 h-4 opacity-55" aria-hidden="true" />
                  <span className="text-[9px] font-mono uppercase tracking-widest opacity-60">
                    Empty
                  </span>
                </div>
              );
            }

            const photo = getDoneGalleryPhoto(item);
            const imgSrc = galleryImgErrors[item.id]
              ? getFallbackGalleryPhoto(item)
              : photo.src;

            return (
              <button
                key={`${slotKey}-${item.id}`}
                type="button"
                onClick={() => setSelectedHistoryItem(item)}
                aria-label={`View history table for ${item.referenceNumber}: ${item.title}`}
                className={`group relative shrink-0 w-[112px] sm:w-[138px] md:w-[154px] aspect-square rounded-2xl overflow-hidden bg-white/[0.04] border border-white/18 hover:border-white/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F3B3B7] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.85)] transition-all duration-300 hover:scale-[1.04] hover:z-20 text-left ${extraClass}`}
              >
                <img
                  src={imgSrc}
                  alt={`${item.title} (${photo.caption})`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setGalleryImgErrors((prev) => ({
                      ...prev,
                      [item.id]: true,
                    }))
                  }
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />

                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200"
                />

                <div className="absolute inset-x-0 bottom-0 p-2.5 translate-y-1.5 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 transition-all duration-200 space-y-0.5">
                  <span className="block font-mono text-[10px] font-bold text-[#F3B3B7] tabular-nums">
                    {item.referenceNumber}
                  </span>
                  <p className="text-[11px] font-semibold text-white leading-tight line-clamp-2">
                    {item.title}
                  </p>
                </div>
              </button>
            );
          };

          return (
            <div className="relative overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]">
              <div className="flex flex-col items-center gap-3 sm:gap-3.5">
                {rows.map((rowSlots, rowIdx) => (
                  <div
                    key={`gallery-row-${rowIdx}`}
                    className="flex items-center justify-center gap-3 sm:gap-3.5 flex-nowrap"
                  >
                    {rowSlots.map((slotItem, colIdx) =>
                      renderSlotTile(
                        slotItem,
                        `r${rowIdx}-c${colIdx}`,
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </section>

      {/* Frosted Glass Report History Modal with History Table (portaled to body above HeaderNav) */}
      {selectedHistoryItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-modal-title"
            onClick={() => setSelectedHistoryItem(null)}
            className="fixed inset-0 z-[90] bg-black/55 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-[28px] bg-white/[0.08] backdrop-blur-2xl border border-white/22 text-[#F5F3EE] shadow-[0_32px_90px_-16px_rgba(0,0,0,0.85)] view-enter"
            >
              {/* Frosted Glass Modal Header */}
              <div className="sticky top-0 z-10 bg-[#181B18]/75 backdrop-blur-2xl border-b border-white/15 px-6 py-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/75 tabular-nums">
                    <span className="font-mono font-bold text-[#F3B3B7]">
                      {selectedHistoryItem.referenceNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedHistoryItem.kind === 'issue'
                        ? 'Issue Report'
                        : 'Service Request'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedHistoryItem.category}</span>
                  </div>
                  <h3
                    id="history-modal-title"
                    className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug"
                  >
                    {selectedHistoryItem.title}
                  </h3>
                  <p className="text-xs text-white/75 inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#F3B3B7] shrink-0" aria-hidden="true" />
                    <span>
                      {selectedHistoryItem.purok} — {selectedHistoryItem.location}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <StatusLabel status={selectedHistoryItem.status} onDarkSurface />
                  <button
                    type="button"
                    onClick={() => setSelectedHistoryItem(null)}
                    aria-label="Close report history"
                    className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white/[0.2] border border-white/20 text-white inline-flex items-center justify-center transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Completion Photo & Filing Summary */}
                {(() => {
                  const galleryPhoto = getDoneGalleryPhoto(selectedHistoryItem);
                  const resolvedPhotoUrl = galleryImgErrors[selectedHistoryItem.id]
                    ? getFallbackGalleryPhoto(selectedHistoryItem)
                    : galleryPhoto.src;
                  const hasSeparateInitialPhoto =
                    Boolean(selectedHistoryItem.photoDataUrl) &&
                    selectedHistoryItem.photoDataUrl !== resolvedPhotoUrl;

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                      <div className="sm:col-span-4 space-y-1.5">
                        <div className="aspect-[4/3] sm:aspect-square max-h-48 rounded-2xl overflow-hidden border border-white/20 bg-white/[0.04]">
                          <img
                            src={resolvedPhotoUrl}
                            alt={selectedHistoryItem.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-[11px] text-white/70 inline-flex items-center gap-1.5">
                          <Camera className="w-3.5 h-3.5 text-[#F3B3B7] shrink-0" aria-hidden="true" />
                          <span>
                            {galleryPhoto.isStaffProof
                              ? `Staff completion photo (${galleryPhoto.caption})`
                              : galleryPhoto.caption}
                          </span>
                        </p>
                      </div>

                      <div className="sm:col-span-8 space-y-3">
                        <div className="rounded-2xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-3.5 space-y-1">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                            Original Report Description
                          </p>
                          <p className="text-sm text-white/95 leading-relaxed">
                            {selectedHistoryItem.description}
                          </p>
                        </div>

                        <dl className="grid grid-cols-2 gap-3 text-xs">
                          <div className="rounded-xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-3">
                            <dt className="text-white/60">Filed By</dt>
                            <dd className="font-semibold text-white mt-0.5">
                              {selectedHistoryItem.residentName}
                            </dd>
                          </div>
                          <div className="rounded-xl bg-white/[0.06] border border-white/15 backdrop-blur-md p-3">
                            <dt className="text-white/60">Completed On</dt>
                            <dd className="font-mono text-white mt-0.5 tabular-nums">
                              {formatDisplayDate(selectedHistoryItem.updatedAt)}
                            </dd>
                          </div>
                        </dl>

                        {hasSeparateInitialPhoto && selectedHistoryItem.photoDataUrl && (
                          <div className="rounded-2xl bg-white/[0.05] border border-white/15 p-3 space-y-1.5">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                              Before (Resident Photo)
                            </p>
                            <img
                              src={selectedHistoryItem.photoDataUrl}
                              alt={`Initial report photo for ${selectedHistoryItem.referenceNumber}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-24 object-cover rounded-xl border border-white/15"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Frosted Glass Report History Table */}
                <div className="space-y-2.5 pt-2 border-t border-white/15">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#F3B3B7] shrink-0" aria-hidden="true" />
                    <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-white/85">
                      Report Action History ({selectedHistoryItem.remarks.length})
                    </h4>
                  </div>

                  <div className="overflow-x-auto rounded-2xl bg-white/[0.05] backdrop-blur-md border border-white/15">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/15 bg-white/[0.06] text-[10px] font-bold uppercase tracking-wider text-white/65">
                          <th className="py-2.5 px-4 whitespace-nowrap">Step</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                          <th className="py-2.5 px-4">Action &amp; Official Remark</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">Handled By</th>
                          <th className="py-2.5 px-4 whitespace-nowrap">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10 text-xs sm:text-sm">
                        {selectedHistoryItem.remarks.map((remark, idx) => (
                          <tr
                            key={remark.id}
                            className="hover:bg-white/[0.04] transition-colors"
                          >
                            <td className="py-2.5 px-4 align-top whitespace-nowrap">
                              <span className="w-6 h-6 rounded-full bg-white/[0.12] border border-white/15 text-[11px] font-mono font-bold text-white inline-flex items-center justify-center">
                                {idx + 1}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 align-top whitespace-nowrap">
                              <StatusLabel status={remark.status} onDarkSurface />
                            </td>
                            <td className="py-2.5 px-4 align-top min-w-[220px] space-y-2">
                              <p className="text-white/95 leading-relaxed">
                                {remark.note}
                              </p>
                              {remark.photoDataUrl && (
                                <img
                                  src={remark.photoDataUrl}
                                  alt={
                                    remark.photoName ||
                                    `Update photo for ${selectedHistoryItem.referenceNumber}`
                                  }
                                  referrerPolicy="no-referrer"
                                  className="w-36 h-20 object-cover rounded-xl border border-white/15"
                                />
                              )}
                            </td>
                            <td className="py-2.5 px-4 align-top whitespace-nowrap">
                              <p className="font-semibold text-white">
                                {remark.authorName}
                              </p>
                              <p className="text-[11px] text-white/60">
                                {remark.authorRole}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 align-top whitespace-nowrap font-mono text-[11px] text-white/75 tabular-nums">
                              {formatDisplayDateTime(remark.timestamp)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-white/15">
                  <button
                    type="button"
                    onClick={() => setSelectedHistoryItem(null)}
                    className="px-4 py-2 rounded-full text-xs font-bold text-white/85 hover:text-white bg-white/[0.06] hover:bg-white/[0.12] border border-white/20 transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ref = selectedHistoryItem.referenceNumber;
                      setSelectedHistoryItem(null);
                      quickSelect(ref);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold bg-[#F5F3EE] hover:bg-white text-[#141514] transition-colors"
                  >
                    <span>Load in Main Tracker</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
