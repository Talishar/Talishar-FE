import useAuth from 'hooks/useAuth';
import { Suspense, useState, useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import styles from './Header.module.scss';
import CompactTooltip from 'components/Tooltip/CompactTooltip';
import LoadingScreen from 'components/LoadingScreen/LoadingScreen';
import TalisharLogo from '../../img/CoinLogo.png';
// Menu icons all come from Bootstrap's outline set so they share one stroke
// weight and optical size.
import {
  BsPersonFill,
  BsPerson,
  BsPersonPlus,
  BsShieldCheck,
  BsGear,
  BsBook,
  BsList,
  BsX,
  BsCollection,
  BsCollectionPlay,
  BsClockHistory,
  BsChevronDown,
  BsPlayCircle,
  BsCompass,
  BsFullscreen,
  BsFullscreenExit,
  BsStars,
  BsBoxArrowRight
} from 'react-icons/bs';
import LanguageSelector from 'components/header/LanguageSelector';
import Footer from 'components/footer/Footer';
import { useGetPendingRequestsQuery } from 'features/api/apiSlice';
import CookieConsent from 'components/CookieConsent';
import AdBlockingRecovery from 'components/AdBlockingRecovery';
import FriendsDock from 'components/friendsDock/FriendsDock';
import SessionRecovery from 'components/SessionRecovery';
import { AmbientParticles } from 'routes/game/components/elements/ambientParticles/AmbientParticles';
import { Toaster } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useOutsideClick } from 'hooks/useOutsideClick';
import { TOAST_OPTIONS } from 'constants/toastOptions';

const ROGUELIKE_URL =
  'https://upf.talishar.net/TCGEngine/SharedUI/Sites/FaBSim/Roguelike.php';

const Header = () => {
  const {
    isLoggedIn,
    isLoading: isAuthLoading,
    canViewSettingsStats,
    currentUserName,
    currentDisplayName,
    logOut
  } = useAuth();
  const [cachedNavigationUser] = useState(() => {
    try {
      return localStorage.getItem('talishar_home_last_user_v1');
    } catch {
      return null;
    }
  });
  // Navigation links can use the same layout hint as the home page. Route
  // guards still check real auth before showing any account content.
  const navigationUserName =
    isAuthLoading || (isLoggedIn && !currentUserName)
      ? currentUserName || cachedNavigationUser
      : isLoggedIn
      ? currentUserName
      : null;
  const { data: pendingData } = useGetPendingRequestsQuery(undefined, {
    skip: !isLoggedIn
  });
  const pendingRequestCount = pendingData?.requests?.length || 0;
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(
    !!document.fullscreenElement
  );
  const userDropdownRef = useRef<HTMLDivElement>(null);

  const { t } = useTranslation();

  useEffect(() => {
    const handleOrientationChange = () => setMobileMenuOpen(false);
    window.addEventListener('orientationchange', handleOrientationChange);
    return () =>
      window.removeEventListener('orientationchange', handleOrientationChange);
  }, []);

  useEffect(() => {
    const onFullscreenChange = () =>
      setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleFullscreenToggle = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => undefined);
    } else {
      document.exitFullscreen().catch(() => undefined);
    }
  };

  useOutsideClick(userDropdownRef, () => setUserDropdownOpen(false), {
    enabled: userDropdownOpen
  });

  const closeMobileMenu = () => setMobileMenuOpen(false);
  const closeUserDropdown = () => setUserDropdownOpen(false);

  const handleLogOut = () => {
    logOut();
    setMobileMenuOpen(false);
    setUserDropdownOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? styles.activeNavLink : undefined;

  return (
    <div>
      <nav className={styles.navBar}>
        <Toaster position="top-left" toastOptions={TOAST_OPTIONS} />

        <ul className={styles.leftGroup}>
          <li>
            <Link to="/" className={styles.logo}>
              <img src={TalisharLogo} alt={t('HEADER.TALISHAR_LOGO_ALT')} />
            </Link>
          </li>
          <li>
            <NavLink to="/premium" className={styles.support}>
              {t('HEADER.SUPPORT_US')}
            </NavLink>
          </li>
        </ul>

        <ul className={styles.centerNav}>
          <li>
            <NavLink to="/" end className={navLinkClass}>
              {t('HEADER.PLAY')}
            </NavLink>
          </li>
          <li>
            <a href={ROGUELIKE_URL} target="_blank" rel="noopener noreferrer">
              {t('HEADER.ROGUELIKE')}
            </a>
          </li>
          {navigationUserName && (
            <li>
              <NavLink to="/user/decks" className={navLinkClass}>
                {t('HEADER.MY_DECKS')}
              </NavLink>
            </li>
          )}
          <li>
            <NavLink to="/learn" className={navLinkClass}>
              {t('HEADER.LEARN')}
            </NavLink>
          </li>
        </ul>
        <ul className={styles.rightGroup}>
          {!isLoggedIn && <LanguageSelector variant="bar" />}
          <li>
            {isLoggedIn ? (
              <div className={styles.userDropdown} ref={userDropdownRef}>
                <button
                  className={styles.userDropdownTrigger}
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  aria-expanded={userDropdownOpen}
                  aria-haspopup="true"
                >
                  <BsPersonFill />
                  <span className={styles.userName}>
                    {currentDisplayName ?? currentUserName}
                  </span>
                  <BsChevronDown
                    className={`${styles.chevron} ${
                      userDropdownOpen ? styles.chevronOpen : ''
                    }`}
                  />
                  {pendingRequestCount > 0 && (
                    <span
                      className={styles.notificationBadge}
                      aria-label={t('HEADER.PENDING_REQUESTS', {
                        count: pendingRequestCount
                      })}
                    >
                      {pendingRequestCount}
                    </span>
                  )}
                </button>
                {userDropdownOpen && (
                  <ul className={styles.userDropdownMenu}>
                    <li>
                      <Link to="/user" onClick={closeUserDropdown}>
                        <BsPerson />
                        <span>
                          {t('HEADER.PROFILE')}
                          {pendingRequestCount > 0 && (
                            <strong
                              className={`${styles.notificationBadge} ${styles.inlineNotificationBadge}`}
                              aria-label={t('HEADER.PENDING_REQUESTS', {
                                count: pendingRequestCount
                              })}
                            >
                              {pendingRequestCount}
                            </strong>
                          )}
                        </span>
                      </Link>
                    </li>
                    <li>
                      <Link to="/match-history" onClick={closeUserDropdown}>
                        <BsClockHistory />{' '}
                        <span>{t('HEADER.MATCH_HISTORY')}</span>
                      </Link>
                    </li>
                    <li>
                      <Link to="/game/load" onClick={closeUserDropdown}>
                        <BsCollectionPlay /> <span>{t('HEADER.REPLAYS')}</span>
                      </Link>
                    </li>
                    <li>
                      <Link to="/mastery" onClick={closeUserDropdown}>
                        <BsStars /> <span>{t('HEADER.MASTERY')}</span>
                      </Link>
                    </li>
                    <li className={styles.dropdownDivider} aria-hidden="true" />
                    <li>
                      <Link to="/user/settings" onClick={closeUserDropdown}>
                        <BsGear /> <span>{t('HEADER.SETTINGS')}</span>
                      </Link>
                    </li>
                    <LanguageSelector variant="menu" />
                    {document.fullscreenEnabled && (
                      <li>
                        <button type="button" onClick={handleFullscreenToggle}>
                          {isFullscreen ? (
                            <BsFullscreenExit />
                          ) : (
                            <BsFullscreen />
                          )}
                          <span>
                            {isFullscreen
                              ? t('HEADER.EXIT_FULLSCREEN')
                              : t('HEADER.FULLSCREEN')}
                          </span>
                        </button>
                      </li>
                    )}
                    {canViewSettingsStats && (
                      <li>
                        <Link to="/mod" onClick={closeUserDropdown}>
                          <BsShieldCheck /> <span>{t('HEADER.MOD_PAGE')}</span>
                        </Link>
                      </li>
                    )}
                    <li className={styles.dropdownDivider} aria-hidden="true" />
                    <li>
                      <button type="button" onClick={handleLogOut}>
                        <BsBoxArrowRight /> <span>{t('HEADER.LOGOUT')}</span>
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            ) : (
              <>
                <Link to="/user/login/signup" className={styles.signup}>
                  {t('HEADER.SIGN_UP')}
                </Link>
                <Link to="/user/login" className={styles.login} role="button">
                  {t('HEADER.LOGIN')}
                </Link>
              </>
            )}
          </li>
        </ul>

        <button
          className={styles.burgerButton}
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label={
            mobileMenuOpen ? t('HEADER.CLOSE_MENU') : t('HEADER.OPEN_MENU')
          }
          aria-expanded={mobileMenuOpen}
        >
          {mobileMenuOpen ? <BsX /> : <BsList />}
        </button>
      </nav>

      {mobileMenuOpen && (
        <div className={styles.mobileMenu}>
          <ul>
            <li>
              <Link to="/" onClick={closeMobileMenu}>
                <BsPlayCircle /> <span>{t('HEADER.PLAY')}</span>
              </Link>
            </li>
            <li>
              <a
                href={ROGUELIKE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={closeMobileMenu}
              >
                <BsCompass aria-hidden="true" />
                <span>{t('HEADER.ROGUELIKE')}</span>
              </a>
            </li>
            {isLoggedIn && (
              <li>
                <Link to="/user/decks" onClick={closeMobileMenu}>
                  <BsCollection /> <span>{t('HEADER.MY_DECKS')}</span>
                </Link>
              </li>
            )}
            <li>
              <Link to="/learn" onClick={closeMobileMenu}>
                <BsBook /> <span>{t('HEADER.LEARN')}</span>
              </Link>
            </li>
            <li className={styles.mobileMenuBreak} aria-hidden="true" />
            <li>
              {isLoggedIn ? (
                <Link to="/user" onClick={closeMobileMenu}>
                  <BsPerson /> <span>{t('HEADER.PROFILE')}</span>
                  {pendingRequestCount > 0 && (
                    <strong
                      className={`${styles.notificationBadge} ${styles.inlineNotificationBadge}`}
                      aria-label={t('HEADER.PENDING_REQUESTS', {
                        count: pendingRequestCount
                      })}
                    >
                      {pendingRequestCount}
                    </strong>
                  )}
                </Link>
              ) : (
                <Link to="/user/login" onClick={closeMobileMenu}>
                  <BsPerson /> <span>{t('HEADER.LOGIN')}</span>
                </Link>
              )}
            </li>
            {!isLoggedIn && (
              <li>
                <Link to="/user/login/signup" onClick={closeMobileMenu}>
                  <BsPersonPlus /> <span>{t('HEADER.SIGN_UP')}</span>
                </Link>
              </li>
            )}
            {isLoggedIn && (
              <li>
                <Link to="/match-history" onClick={closeMobileMenu}>
                  <BsClockHistory /> <span>{t('HEADER.MATCH_HISTORY')}</span>
                </Link>
              </li>
            )}
            {isLoggedIn && (
              <li>
                <Link to="/game/load" onClick={closeMobileMenu}>
                  <BsCollectionPlay /> <span>{t('HEADER.REPLAYS')}</span>
                </Link>
              </li>
            )}
            {isLoggedIn && (
              <li>
                <Link to="/mastery" onClick={closeMobileMenu}>
                  <BsStars /> <span>{t('HEADER.MASTERY')}</span>
                </Link>
              </li>
            )}
            <li className={styles.mobileMenuBreak} aria-hidden="true" />
            {isLoggedIn && (
              <li>
                <Link to="/user/settings" onClick={closeMobileMenu}>
                  <BsGear /> <span>{t('HEADER.SETTINGS')}</span>
                </Link>
              </li>
            )}
            <LanguageSelector variant="mobile" />
            {document.fullscreenEnabled && (
              <li>
                <button type="button" onClick={handleFullscreenToggle}>
                  {isFullscreen ? <BsFullscreenExit /> : <BsFullscreen />}
                  <span>
                    {isFullscreen
                      ? t('HEADER.EXIT_FULLSCREEN')
                      : t('HEADER.FULLSCREEN')}
                  </span>
                </button>
              </li>
            )}
            {isLoggedIn && canViewSettingsStats && (
              <li>
                <Link to="/mod" onClick={closeMobileMenu}>
                  <BsShieldCheck /> <span>{t('HEADER.MOD_PAGE')}</span>
                </Link>
              </li>
            )}
            {isLoggedIn && (
              <li>
                <button type="button" onClick={handleLogOut}>
                  <BsBoxArrowRight /> <span>{t('HEADER.LOGOUT')}</span>
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
      <div className={styles.contentWrapper}>
        <Suspense
          fallback={
            <LoadingScreen message={t('BASE.LOADING')} inline showTrivia={false} />
          }
        >
          <Outlet />
        </Suspense>
        <Footer />
      </div>
      <AmbientParticles variant="global" />
      <CookieConsent />
      <AdBlockingRecovery />
      {isLoggedIn && <FriendsDock />}
      <CompactTooltip key={pathname} />
      <SessionRecovery />
    </div>
  );
};

export default Header;
