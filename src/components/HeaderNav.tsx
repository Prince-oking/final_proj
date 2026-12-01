import { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ClipboardList,
  Home,
  PlusSquare,
  SearchCheck,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { AuthUser, PortalMode, PortalView } from '../types/portal';

interface HeaderNavProps {
  portalMode: PortalMode;
  staffPort?: number;
  staffOrigin?: string | null;
  residentOrigin?: string | null;
  activeView: PortalView;
  authUser: AuthUser | null;
  onNavigate: (view: PortalView) => void;
  onStartReport: () => void;
  onSignOut: () => void;
  onSwitchPortalMode?: (target: PortalMode) => void;
}

function CivicSunIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 40 40"
      className={className}
      fill="none"
    >
      <circle cx="20" cy="20" r="6" stroke="currentColor" strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, idx) => {
        const angle = (idx * 360) / 12;
        return (
          <line
            key={idx}
            x1="20"
            y1="3"
            x2="20"
            y2="9.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            transform={`rotate(${angle} 20 20)`}
          />
        );
      })}
    </svg>
  );
}

export function HeaderNav({
  portalMode,
  staffPort = 3001,
  residentOrigin,
  activeView,
  authUser,
  onNavigate,
  onStartReport,
  onSignOut,
  onSwitchPortalMode,
}: HeaderNavProps) {
  const [scrolled, setScrolled] = useState(false);
  const isStaffSession = authUser?.role === 'staff';
  const isPortalHome = portalMode === 'resident' && activeView === 'portal';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 56);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeView]);

  const desktopLinks: Array<{ view: PortalView; label: string }> =
    portalMode === 'staff'
      ? [
          { view: 'staff', label: isStaffSession ? 'Staff Desk' : 'Staff Login' },
          ...(isStaffSession ? [{ view: 'summary' as PortalView, label: 'Summary' }] : []),
          { view: 'track', label: 'Track' },
          { view: 'manual', label: 'Manual' },
        ]
      : [
          { view: 'portal', label: 'Portal' },
          { view: 'track', label: 'Track' },
          { view: 'resident', label: authUser ? 'My Account' : 'Resident Login' },
        ];

  const mobileTabs: Array<{
    view: PortalView;
    label: string;
    Icon: typeof Home;
  }> =
    portalMode === 'staff'
      ? [
          {
            view: 'staff',
            label: isStaffSession ? 'Staff Desk' : 'Staff Login',
            Icon: isStaffSession ? ClipboardList : ShieldCheck,
          },
          ...(isStaffSession
            ? [{ view: 'summary' as PortalView, label: 'Summary', Icon: BarChart3 }]
            : []),
          { view: 'track', label: 'Track', Icon: SearchCheck },
          { view: 'manual', label: 'Manual', Icon: BookOpen },
        ]
      : [
          { view: 'portal', label: 'Portal', Icon: Home },
          { view: 'submit', label: 'Submit', Icon: PlusSquare },
          { view: 'track', label: 'Track', Icon: SearchCheck },
          { view: 'resident', label: 'Resident', Icon: User },
        ];

  const homeView: PortalView = portalMode === 'staff' ? 'staff' : 'portal';

  return (
    <>
      {/* Mobile Compact Sticky Top Bar */}
      <header className="no-print md:hidden sticky top-0 z-30 bg-[#F5F3EE]/95 dark:bg-[#141814]/95 backdrop-blur-md border-b border-[#1F241D]/10 dark:border-white/10">
        <div className="px-4 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate(homeView)}
            className="inline-flex items-center gap-2 font-display text-left text-base font-extrabold tracking-tight text-[#1F241D] dark:text-[#F2F0EA] whitespace-nowrap shrink-0"
          >
            <CivicSunIcon className="w-5 h-5 text-[#8D1B22] dark:text-[#E5989B] shrink-0" />
            <span>{portalMode === 'staff' ? 'TugonPH Staff' : 'TugonPH'}</span>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {portalMode === 'resident' && (
              <button
                type="button"
                onClick={onStartReport}
                className="min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#8D1B22] hover:bg-[#701319] whitespace-nowrap shrink-0"
              >
                File Report
              </button>
            )}

            {portalMode === 'staff' && isStaffSession && (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#1E241E] hover:bg-[#2B332B] whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            )}

            {portalMode === 'staff' && !isStaffSession && (
              residentOrigin ? (
                <a
                  href={residentOrigin}
                  className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold text-[#1F241D] dark:text-[#F2F0EA] border border-[#1F241D]/20 dark:border-white/20 whitespace-nowrap shrink-0"
                >
                  Resident
                </a>
              ) : onSwitchPortalMode ? (
                <button
                  type="button"
                  onClick={() => onSwitchPortalMode('resident')}
                  className="min-h-[36px] inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold text-[#1F241D] dark:text-[#F2F0EA] border border-[#1F241D]/20 dark:border-white/20 whitespace-nowrap shrink-0"
                >
                  Resident
                </button>
              ) : (
                <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#8D1B22]/15 text-[#8D1B22] dark:bg-[#8D1B22]/30 dark:text-[#F3B3B7]">
                  Port {staffPort}
                </span>
              )
            )}
          </div>
        </div>
      </header>

      {/* Desktop Floating Island Header */}
      <header
        aria-hidden={isPortalHome && !scrolled ? true : undefined}
        className={`no-print hidden md:flex items-center justify-between gap-8 z-40 px-5 lg:px-6 h-13 rounded-full border transition-all duration-200 motion-island ${
          isPortalHome
            ? `fixed top-3 left-1/2 -translate-x-1/2 w-[calc(100%-3rem)] max-w-5xl bg-[#F5F3EE]/95 dark:bg-[#1C221B]/95 backdrop-blur-md border-[#1F241D]/15 dark:border-white/15 shadow-lg ${
                scrolled
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 -translate-y-4 pointer-events-none'
              }`
            : 'sticky top-3 mx-auto mt-3 w-[calc(100%-3rem)] max-w-6xl bg-white/92 dark:bg-[#1C221B]/95 backdrop-blur-md border-[#1F241D]/12 dark:border-white/15 shadow-sm'
        }`}
      >
        <button
          type="button"
          onClick={() => onNavigate(homeView)}
          tabIndex={isPortalHome && !scrolled ? -1 : 0}
          className="inline-flex items-center gap-2.5 font-display text-left text-base font-extrabold tracking-tight text-[#1F241D] dark:text-[#F2F0EA] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8D1B22]"
        >
          <CivicSunIcon className="w-5 h-5 text-[#8D1B22] dark:text-[#E5989B] shrink-0" />
          <span>{portalMode === 'staff' ? 'TugonPH Staff' : 'TugonPH'}</span>
        </button>

        <nav
          aria-label="Floating navigation"
          className="flex items-center gap-5 lg:gap-7 text-[11px] font-bold uppercase tracking-[0.08em]"
        >
          {desktopLinks.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                tabIndex={isPortalHome && !scrolled ? -1 : 0}
                onClick={() => onNavigate(item.view)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors nav-link-slide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8D1B22] ${
                  isActive
                    ? 'text-[#8D1B22] dark:text-[#E5989B] underline decoration-2 underline-offset-4'
                    : 'text-[#565A51] hover:text-[#1F241D] dark:text-[#B4B9AE] dark:hover:text-[#F2F0EA]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {portalMode === 'staff' ? (
            isStaffSession ? (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[36px] px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-white bg-[#1E241E] hover:bg-[#2B332B] transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : residentOrigin ? (
              <a
                href={residentOrigin}
                className="min-h-[36px] inline-flex items-center px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-[#1F241D] dark:text-[#F2F0EA] border border-[#1F241D]/20 dark:border-white/20 hover:bg-[#ECE9E2] dark:hover:bg-[#252C24] transition-colors whitespace-nowrap shrink-0"
              >
                Resident Portal
              </a>
            ) : onSwitchPortalMode ? (
              <button
                type="button"
                onClick={() => onSwitchPortalMode('resident')}
                className="min-h-[36px] inline-flex items-center px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-[#1F241D] dark:text-[#F2F0EA] border border-[#1F241D]/20 dark:border-white/20 hover:bg-[#ECE9E2] dark:hover:bg-[#252C24] transition-colors whitespace-nowrap shrink-0"
              >
                Resident Portal
              </button>
            ) : (
              <span className="px-3.5 py-1.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-[#8D1B22]/12 text-[#8D1B22] dark:bg-[#8D1B22]/30 dark:text-[#F3B3B7] whitespace-nowrap">
                Staff Port {staffPort}
              </span>
            )
          ) : (
            <button
              type="button"
              tabIndex={isPortalHome && !scrolled ? -1 : 0}
              onClick={onStartReport}
              className="min-h-[36px] px-4 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-wider text-white bg-[#8D1B22] hover:bg-[#701319] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F241D]"
            >
              File Report
            </button>
          )}
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#F5F3EE] dark:bg-[#181D17] border-t border-[#1F241D]/15 dark:border-white/12"
      >
        <div
          className={`grid h-14 ${
            mobileTabs.length === 3
              ? 'grid-cols-3'
              : mobileTabs.length === 4
                ? 'grid-cols-4'
                : 'grid-cols-5'
          }`}
        >
          {mobileTabs.map(({ view, label, Icon }) => {
            const isActive = activeView === view;
            return (
              <button
                key={view}
                type="button"
                onClick={() => onNavigate(view)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center min-h-[44px] text-[10px] font-semibold whitespace-nowrap border-r last:border-r-0 border-[#1F241D]/10 dark:border-white/10 transition-colors ${
                  isActive
                    ? 'bg-[#1E241E] text-[#F5F3EE] dark:bg-[#8D1B22] dark:text-white'
                    : 'text-[#565A51] hover:text-[#1F241D] dark:text-[#B4B9AE] dark:hover:text-[#F2F0EA]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span className="mt-0.5 leading-none">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
