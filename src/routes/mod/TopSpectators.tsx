import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  useDismissSpectatorMutation,
  useGetTopSpectatorsQuery
} from 'features/api/apiSlice';
import { TopSpectatorRange } from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import blockStyles from './BlockReports.module.css';
import styles from './ModPage.module.css';
import { isSessionExpired } from './sessionExpired';

const RANGES: TopSpectatorRange[] = [1, 7, 14];

const TopSpectators: React.FC = () => {
  const { t } = useTranslation();
  const [range, setRange] = useState<TopSpectatorRange>(1);
  const {
    currentData: data,
    isError,
    error
  } = useGetTopSpectatorsQuery(range, { refetchOnMountOrArgChange: true });
  const [dismissSpectator, { isLoading: isDismissing }] =
    useDismissSpectatorMutation();

  const dismiss = async (username: string) => {
    try {
      const result = await dismissSpectator({ username }).unwrap();
      if (result?.error) throw { data: { error: result.error } };
      toast.success(t('MOD_PAGE.SPECTATOR_DISMISSED', { username }));
    } catch (err: any) {
      toast.error(err?.data?.error || t('MOD_PAGE.SPECTATOR_DISMISS_FAILED'));
    }
  };

  const spectators = data?.spectators;

  return (
    <div className={styles.dataSection}>
      <h2>{t('MOD_PAGE.TOP_SPECTATORS')}</h2>
      <div className={styles.spectatorControls}>
        <p>{t('MOD_PAGE.TOP_SPECTATORS_DESCRIPTION')}</p>
        <div
          className={tableStyles.segmented}
          role="group"
          aria-label={t('MOD_PAGE.SPECTATOR_RANGE')}
        >
          {RANGES.map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={range === days}
              className={
                range === days
                  ? `${tableStyles.segment} ${tableStyles.segmentActive}`
                  : tableStyles.segment
              }
              onClick={() => setRange(days)}
            >
              {days === 1
                ? t('MOD_PAGE.SPECTATOR_RANGE_24H')
                : t('MOD_PAGE.HEALTH_RANGE_DAYS', { days })}
            </button>
          ))}
        </div>
      </div>
      {isError || (data && spectators == null) ? (
        <p>
          {isSessionExpired(error)
            ? t('MOD_PAGE.SESSION_EXPIRED')
            : t('MOD_PAGE.SPECTATOR_HISTORY_UNAVAILABLE')}
        </p>
      ) : !data ? (
        <p>{t('MOD_PAGE.LOADING')}</p>
      ) : spectators && spectators.length ? (
        <ol className={styles.dataList}>
          {spectators.map((spectator) => (
            <li key={spectator.username} className={styles.spectatorRow}>
              <span className={styles.spectatorName}>
                <strong>{spectator.username}</strong>{' '}
                {t('MOD_PAGE.SPECTATOR_GAME_COUNT', {
                  count: spectator.gameCount
                })}
              </span>
              <button
                type="button"
                className={blockStyles.actionButton}
                onClick={() => dismiss(spectator.username)}
                disabled={isDismissing}
                title={t('MOD_PAGE.SPECTATOR_DISMISS_HINT')}
              >
                {t('MOD_PAGE.SPECTATOR_DISMISS')}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p>{t('MOD_PAGE.NO_SPECTATOR_HISTORY')}</p>
      )}
    </div>
  );
};

export default TopSpectators;
