import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './app/Store';
import reportWebVitals from './reportWebVitals';
import { CookiesProvider } from 'react-cookie';
import { appCookies } from 'utils/cookieStore';
import './index.scss';
import { router } from 'routes';
import { RouterProvider } from 'react-router-dom';
import { ThemeProvider } from './themes/ThemeContext';
import {
  observeLongTasks,
  reportPerformanceMetric
} from 'utils/performanceMetrics';
import { attemptAssetRecovery } from 'utils/assetRecovery';
import { installStaleBuildReload } from 'utils/staleBuildReload';
import { installFloatingVideoAdGuard } from 'utils/videoAds';
import { installAdInsertionGuard } from 'hooks/useAdScript';
import { migrateFannedHandCookie } from 'routes/game/components/zones/playerHand/migrateFannedHandCookie';
import {
  frameHost,
  installForcedLayoutFrame
} from 'routes/game/play/forcedLayout/forcedLayout';
import { apiSlice } from 'features/api/apiSlice';
import { restoreGameInfo } from 'features/game/GameSlice';
import { installMouseInput } from 'utils/mouseInput';

import './i18n';
import { useTranslation } from 'react-i18next';
import LoadingScreen from 'components/LoadingScreen/LoadingScreen';

const TranslatedApp = () => {
  const { ready } = useTranslation();
  // Locale files are asynchronous; do not paint translation keys and then
  // resize every label when the selected language arrives.
  return ready ? (
    <RouterProvider router={router} future={{ v7_startTransition: true }} />
  ) : (
    <LoadingScreen message="Loading…" showTrivia={false} />
  );
};

window.addEventListener('vite:preloadError', (event) => {
  if (attemptAssetRecovery()) event.preventDefault();
});

// Because we *must* have a root else the site won't work at all.
// eslint-disable-next-line @typescript-eslint/no-non-null-assertion
const container = document.getElementById('root')!;
const root = createRoot(container);

installAdInsertionGuard();
installFloatingVideoAdGuard();
migrateFannedHandCookie();
installMouseInput();
if (frameHost) {
  store.dispatch(restoreGameInfo(structuredClone(frameHost.gameInfo)));
  installForcedLayoutFrame();
} else {
  installStaleBuildReload(router);
}

store.dispatch(apiSlice.endpoints.loginWithCookie.initiate({}));

root.render(
  <StrictMode>
    <CookiesProvider cookies={appCookies}>
      <ThemeProvider>
        <Provider store={store}>
          <TranslatedApp />
        </Provider>
      </ThemeProvider>
    </CookiesProvider>
  </StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals((metric) => {
  reportPerformanceMetric({
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    id: metric.id
  });
});

observeLongTasks();
