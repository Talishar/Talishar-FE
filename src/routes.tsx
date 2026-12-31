import {
  createBrowserRouter,
  createMemoryRouter,
  createRoutesFromElements,
  createSearchParams,
  Navigate,
  Outlet,
  Route
} from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ErrorPage } from 'errorPage';
import { useKnownSearchParams } from 'hooks/useKnownSearchParams';
import { useTranslation } from 'react-i18next';
import useAuth from 'hooks/useAuth';
import LoadingScreen from 'components/LoadingScreen/LoadingScreen';
import {
  lazyTab,
  NavigationTabs,
  playTab,
  replaysTab,
  matchHistoryTab,
  masteryTab,
  learnTab,
  aboutTab
} from 'routes/NavigationTabs';

const header = lazyTab(() => import('components/header/Header'));
const play = lazyTab(() => import('routes/game/play/Play'));
const lobby = lazyTab(() => import('routes/game/lobby/Lobby'));
const JoinGame = lazy(() => import('routes/game/join/Join'));
const CreateGame = lazy(() => import('routes/game/create/CreateGamePage'));
const SharedReplay = lazy(() => import('routes/game/shared/SharedReplay'));
const JoinSnapshot = lazy(() => import('routes/game/shared/JoinSnapshot'));
const SettingsPage = lazy(() => import('routes/user/settings'));
import SyncedSettings from 'features/settings/SyncedSettings';
import CardBorderColorVars from 'features/settings/CardBorderColorVars';
import AccessibilityVars from 'features/settings/AccessibilityVars';
import AdAnalyticsTracker from 'components/ads/AdAnalyticsTracker';
import PageVisitReporter from 'features/settings/PageVisitReporter';
import {
  ForcedLayoutFrameBridge,
  ForcedLayoutGate
} from 'routes/game/play/forcedLayout/ForcedLayoutFrame';
import {
  FORCED_LAYOUT_COOKIE,
  frameHost
} from 'routes/game/play/forcedLayout/forcedLayout';
import { readCookie } from 'utils/cookieStore';
const Privacy = lazy(() => import('routes/privacy'));
const LinkPatreon = lazy(() => import('routes/user/profile/linkpatreon'));
const LinkMetafy = lazy(
  () => import('routes/user/profile/linkmetafy/linkMetafy')
);
const ModPage = lazy(() => import('routes/mod/ModPage'));
const PrivacyPolicy = lazy(() => import('routes/legal/PrivacyPolicy'));
const TermsOfService = lazy(() => import('routes/legal/TermsOfService'));
const AuthVerify = lazy(() => import('routes/auth/verify'));
const MetafySignup = lazy(() => import('routes/auth/MetafySignup'));
const GoogleSignup = lazy(() => import('routes/auth/GoogleSignup'));
const AdsTest = lazy(() => import('routes/ads/AdsTest'));
const Premium = lazy(() => import('routes/premium/Premium'));
const LoginPage = lazy(() =>
  import('routes/user/login').then((module) => ({ default: module.LoginPage }))
);
const LoginForm = lazy(() =>
  import('routes/user/login').then((module) => ({ default: module.LoginForm }))
);
const ForgottenPasswordForm = lazy(() =>
  import('routes/user/login').then((module) => ({
    default: module.ForgottenPasswordForm
  }))
);
const ResetPasswordForm = lazy(() =>
  import('routes/user/login').then((module) => ({
    default: module.ResetPasswordForm
  }))
);
const SignUpForm = lazy(() =>
  import('routes/user/login/components/SignUpForm').then((module) => ({
    default: module.SignUpForm
  }))
);
const DecksPage = lazy(() =>
  import('routes/user').then((module) => ({ default: module.DecksPage }))
);
const ProfilePage = lazy(() =>
  import('routes/user').then((module) => ({ default: module.ProfilePage }))
);

// Header loads first so stylesheets keep the order they get when rendering.
const preloadCurrentRoute = () => {
  const { pathname, search } = window.location;

  if (/^\/(game\/play|spectate)(\/|$)/.test(pathname)) {
    const isFramed = !frameHost && Number(readCookie(FORCED_LAYOUT_COOKIE));
    if (!isFramed) play.preload();
    return;
  }
  if (pathname.startsWith('/game/lobby/')) {
    lobby.preload();
    return;
  }

  header.preload();
  if (pathname === '/' && !search.includes('gameName=')) playTab.preload();
  else if (pathname === '/learn') learnTab.preload();
  else if (pathname === '/about') aboutTab.preload();
};

preloadCurrentRoute();

const RouteFallback = () => {
  const { t } = useTranslation();

  return <LoadingScreen message={t('BASE.LOADING')} />;
};

const IndexGuard = ({ children }: { children: JSX.Element }) => {
  const [searchParams] = useKnownSearchParams();

  if (searchParams.gameName != null && searchParams.playerID != null) {
    return (
      <Navigate
        to={{
          pathname: '/game/play',
          search: createSearchParams(searchParams).toString()
        }}
        replace={true}
      />
    );
  }

  return children;
};

const LoggedInGuard = ({
  children,
  shouldBeLoggedIn
}: {
  children: JSX.Element;
  shouldBeLoggedIn: boolean;
}) => {
  const { isLoggedIn, isLoading, error } = useAuth();
  const { t } = useTranslation();

  // Don't redirect while loading auth status on page refresh
  if (isLoading) {
    return (
      <LoadingScreen
        message={t('AUTH.LOADING')}
        detail={error ? t('AUTH.LOADING_ERROR') : undefined}
        inline
        showTrivia={false}
      />
    );
  }

  if (isLoggedIn === !shouldBeLoggedIn) {
    return (
      <Navigate
        to={{
          pathname: '/'
        }}
        replace={true}
      />
    );
  }

  return children;
};

const ModGuard = ({ children }: { children: JSX.Element }) => {
  const { isLoggedIn, canViewSettingsStats, isLoading, error } = useAuth();
  const { t } = useTranslation();

  // Don't redirect while loading auth status on page refresh
  if (isLoading) {
    return (
      <LoadingScreen
        message={t('AUTH.LOADING')}
        detail={error ? t('AUTH.LOADING_ERROR') : undefined}
      />
    );
  }

  // Moderators, plus the few users who may see only the Settings tab.
  if (!isLoggedIn || !canViewSettingsStats) {
    return (
      <Navigate
        to={{
          pathname: '/'
        }}
        replace={true}
      />
    );
  }

  return children;
};

const createRouter: typeof createBrowserRouter = (routes, opts) =>
  frameHost
    ? createMemoryRouter(routes, {
        ...opts,
        initialEntries: [
          {
            pathname: window.location.pathname,
            search: window.location.search,
            state: structuredClone(frameHost.state)
          }
        ]
      })
    : createBrowserRouter(routes, opts);

export const router = createRouter(
  createRoutesFromElements(
    <Route
      errorElement={<ErrorPage />}
      element={
        <Suspense fallback={<RouteFallback />}>
          <ForcedLayoutFrameBridge>
            <SyncedSettings />
            <CardBorderColorVars />
            <AdAnalyticsTracker />
            <PageVisitReporter />
            <AccessibilityVars>
              <Outlet />
            </AccessibilityVars>
          </ForcedLayoutFrameBridge>
        </Suspense>
      }
    >
      <Route element={<Outlet />}>
        <Route element={<ForcedLayoutGate />}>
          <Route path="game/play/:gameID" element={<play.Page />} />
          <Route path="game/play" element={<play.Page />} />
          <Route path="spectate/:gameID" element={<play.Page />} />
        </Route>
        <Route path="game/lobby/:gameID" element={<lobby.Page />} />
        <Route
          path="game/MainMenu.php"
          element={<Navigate to="/" replace={true} />}
        />
        <Route element={<header.Page />}>
          <Route element={<NavigationTabs />}>
            <Route path="/">
              <Route
                index
                element={
                  <IndexGuard>
                    <playTab.Page />
                  </IndexGuard>
                }
                errorElement={<ErrorPage />}
              />
            </Route>
            <Route path="learn" element={<learnTab.Page />} />
            <Route path="about" element={<aboutTab.Page />} />
            <Route
              path="mastery"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <masteryTab.Page />
                </LoggedInGuard>
              }
            />
            <Route
              path="match-history"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <matchHistoryTab.Page />
                </LoggedInGuard>
              }
            />
            <Route
              path="game/load"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <replaysTab.Page />
                </LoggedInGuard>
              }
            />
          </Route>
          <Route path="premium" element={<Premium />} />
          <Route path="game/join/:gameID" element={<JoinGame />} />
          <Route path="game/create" element={<CreateGame />} />
          <Route path="replay/shared" element={<SharedReplay />} />
          <Route path="snapshot/join" element={<JoinSnapshot />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="privacy-policy" element={<PrivacyPolicy />} />
          <Route path="terms-of-service" element={<TermsOfService />} />
          <Route path="auth/verify" element={<AuthVerify />} />
          <Route path="auth/metafy-signup" element={<MetafySignup />} />
          <Route path="auth/google-signup" element={<GoogleSignup />} />
          <Route path="ads-test" element={<AdsTest />} />
          <Route
            path="mod"
            element={
              <ModGuard>
                <ModPage />
              </ModGuard>
            }
          />
          <Route path="user">
            <Route index element={<Navigate to={'./profile'} />} />
            <Route path="profile/linkpatreon" element={<LinkPatreon />} />
            <Route path="profile/linkmetafy" element={<LinkMetafy />} />
            <Route
              path="profile"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <ProfilePage />
                </LoggedInGuard>
              }
            />
            <Route
              path="settings"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <SettingsPage />
                </LoggedInGuard>
              }
            />
            <Route
              path="decks"
              element={
                <LoggedInGuard shouldBeLoggedIn={true}>
                  <DecksPage />
                </LoggedInGuard>
              }
            />
            <Route
              path="login"
              element={
                <LoggedInGuard shouldBeLoggedIn={false}>
                  <LoginPage />
                </LoggedInGuard>
              }
            >
              <Route index element={<LoginForm />} />
              <Route
                path="password-recovery"
                element={<ForgottenPasswordForm />}
              />
              <Route path="reset-password" element={<ResetPasswordForm />} />
              <Route path="signup" element={<SignUpForm />} />
            </Route>
          </Route>
        </Route>
      </Route>
    </Route>
  ),
  {
    future: {
      v7_relativeSplatPath: true
    }
  }
);
