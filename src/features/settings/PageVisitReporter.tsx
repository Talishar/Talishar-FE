import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import useAuth from 'hooks/useAuth';
import {
  claimPageVisitDay,
  pageVisitKey,
  releasePageVisitDay,
  sendPageVisit
} from './pageVisits';
import { snapshotDevice, snapshotOrientation } from './settingsSnapshot';

const PageVisitReporter = () => {
  const { pathname } = useLocation();
  const { isLoggedIn, isLoading } = useAuth();
  const countedPathRef = useRef<string | null>(null);

  useEffect(() => {
    // Waiting for the login check keeps the guard's redirect of a logged-out
    // visitor from counting.
    if (isLoading || !isLoggedIn) return;
    const now = new Date();
    if (claimPageVisitDay('site', now)) {
      sendPageVisit({
        p: 'site',
        f: true,
        d: snapshotDevice(),
        o: snapshotOrientation()
      }).then((sent) => {
        if (!sent) releasePageVisitDay('site', now);
      });
    }
    const page = pageVisitKey(pathname);
    if (!page) {
      countedPathRef.current = null;
      return;
    }
    // StrictMode runs this effect twice in dev, and auth updates re-run it on
    // the same page: one open counts once.
    if (countedPathRef.current === pathname) return;
    countedPathRef.current = pathname;
    const first = claimPageVisitDay(page, now);
    sendPageVisit({
      p: page,
      f: first,
      d: snapshotDevice(),
      o: snapshotOrientation()
    }).then((sent) => {
      if (!sent && first) releasePageVisitDay(page, now);
    });
  }, [pathname, isLoggedIn, isLoading]);

  return null;
};

export default PageVisitReporter;
