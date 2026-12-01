import { useCallback, useEffect, useState } from 'react';
import type {
  AuthUser,
  PortalMode,
  PortalSubmission,
  PortalView,
  SubmissionKind,
} from './types/portal';
import {
  fetchPortalMode,
  fetchPortalOverview,
  getPortalOriginUrl,
  setRuntimePortConfig,
} from './services/api';
import { HeaderNav } from './components/HeaderNav';
import { PortalHomeView } from './components/PortalHomeView';
import { SubmitView } from './components/SubmitView';
import { TrackView } from './components/TrackView';
import { ResidentAuthView } from './components/ResidentAuthView';
import { StaffAuthView } from './components/StaffAuthView';
import { StaffDashboardView } from './components/StaffDashboardView';
import { SummaryView } from './components/SummaryView';
import { DocumentationView } from './components/DocumentationView';
import { SiteFooter } from './components/SiteFooter';
import { PortalSkyBackdrop } from './components/PortalSkyBackdrop';
import { useMotionObserver } from './utils/useMotionObserver';

function hasStaffUrlOverride(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    window.location.pathname === '/staff' ||
    params.get('portal') === 'staff'
  );
}

function getInitialPortalMode(): PortalMode {
  if (import.meta.env.VITE_PORTAL_MODE === 'staff') {
    return 'staff';
  }
  if (typeof window !== 'undefined' && window.location.port === '3001') {
    return 'staff';
  }
  if (hasStaffUrlOverride()) {
    return 'staff';
  }
  return 'resident';
}

export default function App() {
  const [portalMode, setPortalMode] = useState<PortalMode>(getInitialPortalMode);
  const [portConfig, setPortConfig] = useState({
    residentPort: 3000,
    staffPort: 3001,
  });
  const [activeView, setActiveView] = useState<PortalView>(() =>
    getInitialPortalMode() === 'staff' ? 'staff' : 'portal',
  );
  const [submitKind, setSubmitKind] = useState<SubmissionKind>('issue');
  const [trackRefTarget, setTrackRefTarget] = useState<string>('');
  const [doneScrollNonce, setDoneScrollNonce] = useState(0);

  // Session Bearer token held strictly in React state (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  const [recentSubmissions, setRecentSubmissions] = useState<PortalSubmission[]>(
    [],
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) {
      return 'dark';
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('barangay-theme', theme);
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useMotionObserver(activeView);

  useEffect(() => {
    let cancelled = false;
    fetchPortalMode()
      .then((info) => {
        if (cancelled) return;
        setRuntimePortConfig({
          residentPort: info.residentPort,
          staffPort: info.staffPort,
        });
        setPortConfig({
          residentPort: info.residentPort,
          staffPort: info.staffPort,
        });
        const resolvedMode: PortalMode =
          info.portalMode === 'staff' || hasStaffUrlOverride()
            ? 'staff'
            : 'resident';
        setPortalMode(resolvedMode);
        setActiveView((prev) => {
          if (resolvedMode === 'staff') {
            return prev === 'portal' || prev === 'resident' || prev === 'submit'
              ? 'staff'
              : prev;
          }
          return prev === 'staff' || prev === 'summary' || prev === 'manual' ? 'portal' : prev;
        });
      })
      .catch(() => {
        // Keep initial mode detection fallback
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const nextMode = getInitialPortalMode();
      setPortalMode(nextMode);
      setActiveView(nextMode === 'staff' ? 'staff' : 'portal');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const data = await fetchPortalOverview();
      setRecentSubmissions(data.recent);
    } catch {
      // Handled gracefully with empty fallback state
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const navigateTo = (view: PortalView) => {
    if (portalMode === 'resident' && (view === 'staff' || view === 'summary' || view === 'manual')) {
      return;
    }
    if (
      portalMode === 'staff' &&
      (view === 'portal' || view === 'resident' || view === 'submit')
    ) {
      setActiveView('staff');
      window.scrollTo(0, 0);
      return;
    }
    if (view === 'track') {
      setDoneScrollNonce(0);
    }
    setActiveView(view);
    window.scrollTo(0, 0);
  };

  const handleOpenDoneSection = () => {
    if (portalMode === 'staff') {
      setActiveView('staff');
      window.scrollTo(0, 0);
      return;
    }
    setDoneScrollNonce((n) => n + 1);
    setActiveView('track');
  };

  const handleAuthenticated = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    if (user.role === 'staff' && portalMode === 'staff') {
      navigateTo('staff');
    } else if (user.role === 'resident' && portalMode === 'resident' && activeView === 'staff') {
      navigateTo('resident');
    }
  };

  const handleSignOut = (redirectView?: PortalView) => {
    setAuthToken(null);
    setAuthUser(null);
    if (portalMode === 'staff') {
      navigateTo('staff');
      return;
    }
    if (typeof redirectView === 'string') {
      navigateTo(redirectView);
    } else if (activeView === 'staff' || activeView === 'summary') {
      navigateTo('portal');
    }
  };

  const handleStartSubmission = (kind: SubmissionKind) => {
    if (portalMode === 'staff') return;
    setSubmitKind(kind);
    navigateTo('submit');
  };

  const handleTrackReference = (referenceNumber: string) => {
    setTrackRefTarget(referenceNumber);
    navigateTo('track');
  };

  const handleSubmissionUpdated = useCallback((updated: PortalSubmission) => {
    setRecentSubmissions((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item)),
    );
  }, []);

  const quickReferences = recentSubmissions.map((s) => s.referenceNumber);
  const isStaff = authUser?.role === 'staff' && Boolean(authToken);
  const staffOrigin = getPortalOriginUrl('staff');
  const residentOrigin = getPortalOriginUrl('resident');

  const switchPortalMode = (target: PortalMode) => {
    if (target === 'staff') {
      if (authUser && authUser.role !== 'staff') {
        setAuthToken(null);
        setAuthUser(null);
      }
      if (typeof window !== 'undefined' && window.location.port !== String(portConfig.staffPort)) {
        window.history.pushState(null, '', '/?portal=staff');
      }
      setPortalMode('staff');
      setActiveView('staff');
      window.scrollTo(0, 0);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.location.port === String(portConfig.staffPort) &&
      residentOrigin
    ) {
      window.location.href = residentOrigin;
      return;
    }

    if (authUser && authUser.role === 'staff') {
      setAuthToken(null);
      setAuthUser(null);
    }
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
    setPortalMode('resident');
    setActiveView('portal');
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-[#141514] text-[#1F241D] dark:text-[#F2F0EA]">
      <PortalSkyBackdrop isPortalHome={portalMode === 'resident' && activeView === 'portal'} />

      <HeaderNav
        portalMode={portalMode}
        staffPort={portConfig.staffPort}
        staffOrigin={staffOrigin}
        residentOrigin={residentOrigin}
        activeView={activeView}
        authUser={authUser}
        onNavigate={navigateTo}
        onStartReport={() => handleStartSubmission('issue')}
        onSignOut={() => handleSignOut()}
        onSwitchPortalMode={switchPortalMode}
      />

      {portalMode === 'resident' && activeView === 'portal' ? (
        <main key={activeView} className="relative z-10 flex-1 w-full view-enter">
          <PortalHomeView
            authUser={authUser}
            authToken={authToken}
            recentSubmissions={recentSubmissions}
            onStartSubmission={handleStartSubmission}
            onTrackReference={handleTrackReference}
            onNavigate={navigateTo}
            onOpenDoneSection={handleOpenDoneSection}
            onSignOut={() => handleSignOut()}
            onSubmissionUpdated={handleSubmissionUpdated}
          />
        </main>
      ) : (
        <main key={activeView} className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-20 md:pb-14 view-enter">
          {portalMode === 'resident' && activeView === 'submit' && (
            <SubmitView
              key={`${submitKind}-${authUser?.id || 'anon'}`}
              initialKind={submitKind}
              authUser={authUser}
              token={authToken}
              onAuthenticated={handleAuthenticated}
              onSignOut={() => handleSignOut()}
              onSubmissionCreated={() => void loadOverview()}
              onTrackReference={handleTrackReference}
              onGoToStaffLogin={() => {}}
            />
          )}

          {activeView === 'track' && (
            <TrackView
              token={authToken}
              quickReferences={quickReferences}
              initialReference={trackRefTarget}
              scrollToDoneNonce={doneScrollNonce}
            />
          )}

          {portalMode === 'resident' && activeView === 'resident' && (
            <ResidentAuthView
              authUser={authUser}
              token={authToken}
              onAuthenticated={handleAuthenticated}
              onSignOut={() => handleSignOut('resident')}
              onStartSubmission={handleStartSubmission}
              onTrackReference={handleTrackReference}
              onGoToStaffLogin={() => switchPortalMode('staff')}
            />
          )}

          {portalMode === 'staff' &&
            activeView === 'staff' &&
            (isStaff && authUser && authToken ? (
              <StaffDashboardView
                authUser={authUser}
                token={authToken}
                onOpenSummary={() => navigateTo('summary')}
                onSubmissionsChanged={() => void loadOverview()}
              />
            ) : (
              <StaffAuthView
                authUser={authUser}
                staffPort={portConfig.staffPort}
                residentOrigin={residentOrigin}
                onAuthenticated={handleAuthenticated}
                onSignOut={() => handleSignOut('staff')}
                onGoToResidentPortal={() => switchPortalMode('resident')}
              />
            ))}

          {portalMode === 'staff' &&
            activeView === 'summary' &&
            (isStaff && authUser && authToken ? (
              <SummaryView
                authUser={authUser}
                token={authToken}
                onOpenStaffDesk={() => navigateTo('staff')}
              />
            ) : (
              <StaffAuthView
                authUser={authUser}
                staffPort={portConfig.staffPort}
                residentOrigin={residentOrigin}
                onAuthenticated={handleAuthenticated}
                onSignOut={() => handleSignOut('staff')}
                onGoToResidentPortal={() => switchPortalMode('resident')}
              />
            ))}

          {portalMode === 'staff' && activeView === 'manual' && (
            <DocumentationView
              portalMode={portalMode}
              residentPort={portConfig.residentPort}
              staffPort={portConfig.staffPort}
              staffOrigin={staffOrigin}
              residentOrigin={residentOrigin}
              onNavigate={navigateTo}
            />
          )}
        </main>
      )}

      <SiteFooter
        portalMode={portalMode}
        staffPort={portConfig.staffPort}
        residentPort={portConfig.residentPort}
        staffOrigin={staffOrigin}
        residentOrigin={residentOrigin}
        theme={theme}
        seamlessDarkBackdrop
        onToggleTheme={toggleTheme}
        onNavigate={navigateTo}
        onStartSubmission={handleStartSubmission}
        onSwitchPortalMode={switchPortalMode}
      />
    </div>
  );
}
