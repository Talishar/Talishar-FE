import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useGetPageVisitsReportQuery } from 'features/api/apiSlice';
import { PageVisitsRow } from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import styles from './ProfilePages.module.css';
import { isSessionExpired } from './sessionExpired';
import SettingsSegmented from './SettingsSegmented';
import { periodDays } from './settingsAdoptionData';
import { pageShares } from './profilePagesData';

type ProfileRange = 7 | 30 | 90;

const RANGES: ProfileRange[] = [7, 30, 90];

const DOTS = Array.from({ length: 100 }, (_, index) => index);

const NO_ROWS: PageVisitsRow[] = [];

const ofHundred = (share: number) => {
  const value = Math.round(share * 100);
  if (share > 0 && value === 0) return '<1';
  return Math.min(100, value).toLocaleString();
};

const DotGrid = ({ share }: { share: number }) => {
  const lit = Math.min(100, Math.round(share * 100));
  return (
    <svg className={styles.grid} viewBox="0 0 100 100" aria-hidden="true">
      {DOTS.map((index) => (
        <circle
          key={index}
          cx={(index % 10) * 10 + 5}
          cy={Math.floor(index / 10) * 10 + 5}
          r="4"
          className={index < lit ? styles.dotLit : styles.dot}
        />
      ))}
    </svg>
  );
};

const ProfilePages: React.FC = () => {
  const { t } = useTranslation();
  const [range, setRange] = useState<ProfileRange>(30);
  // The report always ends with today, which is still in progress, so 30
  // complete days need the 90-day report. currentData stays empty while
  // another report loads, so a range never shows the previous report's
  // numbers under its label.
  const {
    currentData: data,
    isError,
    error
  } = useGetPageVisitsReportQuery({
    days: range === 7 ? 30 : 90
  });

  const reportRows = data?.rows ?? NO_ROWS;
  const reportDays = useMemo(
    () => (data ? periodDays(data.since, data.days) : []),
    [data]
  );
  const days = useMemo(
    () => reportDays.slice(0, -1).slice(-range),
    [reportDays, range]
  );
  const shares = useMemo(
    () => pageShares(reportRows, reportDays, days),
    [reportRows, reportDays, days]
  );

  const failed = isError || !!data?.error;
  const status = failed ? (
    <p className={tableStyles.empty}>
      {isSessionExpired(error)
        ? t('MOD_PAGE.SESSION_EXPIRED')
        : t('MOD_PAGE.PROFILE_LOAD_FAILED')}
    </p>
  ) : !data ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.LOADING')}</p>
  ) : shares.fullDays === 0 ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.PROFILE_EMPTY')}</p>
  ) : null;

  return (
    <div className={styles.stack}>
      <div className={styles.top}>
        {!status && (
          <p className={styles.site}>
            <span className={styles.siteValue}>
              {Math.round(shares.sitePlayersPerDay).toLocaleString()}
            </span>
            <span className={styles.siteText}>
              {t('MOD_PAGE.PROFILE_SITE_PLAYERS')}
            </span>
          </p>
        )}
        <div className={styles.range}>
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_RANGE')}
            options={RANGES.map((count) => ({
              id: count,
              text: t('MOD_PAGE.SETTINGS_RANGE_DAYS', { days: count })
            }))}
            value={range}
            onChange={setRange}
          />
        </div>
      </div>

      <section className={tableStyles.panel}>
        <div>
          <h2 className={tableStyles.title}>{t('MOD_PAGE.PROFILE_TITLE')}</h2>
          <p className={tableStyles.description}>
            {t('MOD_PAGE.PROFILE_DESCRIPTION')}
          </p>
        </div>

        {status ?? (
          <ul className={styles.pages}>
            {shares.pages.map((page) => (
              <li key={page.page} className={styles.page}>
                <h3 className={styles.pageName}>{t(page.labelKey)}</h3>
                <DotGrid share={page.share} />
                <div className={styles.figures}>
                  <span className={styles.value}>
                    {t('MOD_PAGE.PROFILE_OF_100', {
                      value: ofHundred(page.share)
                    })}
                  </span>
                  <span className={styles.players}>
                    {t('MOD_PAGE.PROFILE_PLAYERS_PER_DAY', {
                      count: Math.round(page.playersPerDay),
                      players: Math.round(page.playersPerDay).toLocaleString()
                    })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={styles.notes}>
        {!status && shares.fullDays < days.length && (
          <p>{t('MOD_PAGE.PROFILE_DAYS_COUNTED', { days: shares.fullDays })}</p>
        )}
        <p>{t('MOD_PAGE.PROFILE_NOTE')}</p>
      </div>
    </div>
  );
};

export default ProfilePages;
