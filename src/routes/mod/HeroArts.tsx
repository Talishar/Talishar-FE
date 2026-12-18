import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  TooltipContentProps,
  XAxis,
  YAxis
} from 'recharts';
import type {
  NameType,
  ValueType
} from 'recharts/types/component/DefaultTooltipContent';
import { useGetHeroArtReportQuery } from 'features/api/apiSlice';
import {
  HeroArtGameRow,
  HeroArtPeriodRow,
  HeroArtPlayedRow
} from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import blockStyles from './BlockReports.module.css';
import settingsStyles from './SettingsAdoption.module.css';
import profileStyles from './ProfilePages.module.css';
import styles from './HeroArts.module.css';
import { isSessionExpired } from './sessionExpired';
import SettingsSegmented from './SettingsSegmented';
import { formatShare } from './settingsAdoptionData';
import { PROFILE_DEVICES } from './profilePagesData';
import {
  HERO_ART_PERIODS,
  HeroArtDevice,
  HeroArtPeriod,
  PeriodBucket,
  headline,
  heroGames,
  periodBuckets
} from './heroArtsData';

const DEVICE_LABEL_KEYS: Record<HeroArtDevice, string> = {
  all: 'MOD_PAGE.SETTINGS_DEVICE_ALL',
  phone: 'MOD_PAGE.SETTINGS_DEVICE_PHONE',
  tablet: 'MOD_PAGE.SETTINGS_DEVICE_TABLET',
  desktop: 'MOD_PAGE.SETTINGS_DEVICE_DESKTOP'
};

const DEVICES: HeroArtDevice[] = ['all', ...PROFILE_DEVICES];

const PERIOD_LABEL_KEYS: Record<HeroArtPeriod, string> = {
  day: 'MOD_PAGE.HERO_ARTS_DAY',
  week: 'MOD_PAGE.HERO_ARTS_WEEK',
  month: 'MOD_PAGE.HERO_ARTS_MONTH'
};

const ON_COLOR = '#e8e3dc';
const OFF_COLOR = '#4a525c';

const GRID_STROKE = 'rgba(255,255,255,0.07)';
const AXIS_STROKE = 'rgba(255,255,255,0.25)';
const AXIS_TICK = { fill: 'rgba(255,255,255,0.55)', fontSize: 11 };
const WEEKEND_FILL = 'rgba(255,255,255,0.045)';

const NO_PLAYED: HeroArtPlayedRow[] = [];
const NO_PERIODS: HeroArtPeriodRow[] = [];
const NO_GAMES: HeroArtGameRow[] = [];
const NO_VALUE = '—';

const Swatch = ({ color }: { color: string }) => (
  <svg
    className={settingsStyles.swatch}
    width="10"
    height="10"
    aria-hidden="true"
  >
    <rect width="10" height="10" rx="2" fill={color} />
  </svg>
);

const HeroArts: React.FC = () => {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<HeroArtPeriod>('day');
  const [device, setDevice] = useState<HeroArtDevice>('all');
  const { data, isError, error } = useGetHeroArtReportQuery();

  // Periods follow the clock at load time, so they stay put while the tab
  // is open.
  const now = useMemo(() => new Date(), [data]);
  const playedRows = data?.played ?? NO_PLAYED;
  const periodRows = data?.periods ?? NO_PERIODS;
  const gameRows = data?.games ?? NO_GAMES;
  const buckets = useMemo(
    () => periodBuckets(period, now, playedRows, periodRows, device),
    [period, now, playedRows, periodRows, device]
  );
  const head = useMemo(() => headline(buckets), [buckets]);
  const currentStart = buckets[buckets.length - 1]?.start;
  const heroes = useMemo(
    () => heroGames(gameRows, currentStart),
    [gameRows, currentStart]
  );
  const hasGames = buckets.some((bucket) => bucket.played > 0);
  const hasFew = heroes.some((hero) => hero.few);

  const periodLabel =
    period === 'day'
      ? t('MOD_PAGE.HERO_ARTS_TODAY')
      : period === 'week'
      ? t('MOD_PAGE.HERO_ARTS_THIS_WEEK', { day: currentStart })
      : t('MOD_PAGE.HERO_ARTS_THIS_MONTH');
  const bucketLabel = (start: string) =>
    period === 'month' ? start.slice(0, 7) : start.slice(5);

  const failed = isError || !!data?.error;
  const status = failed ? (
    <p className={tableStyles.empty}>
      {isSessionExpired(error)
        ? t('MOD_PAGE.SESSION_EXPIRED')
        : t('MOD_PAGE.HERO_ARTS_LOAD_FAILED')}
    </p>
  ) : !data ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.LOADING')}</p>
  ) : null;

  const renderTooltip = ({
    active,
    payload
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as PeriodBucket;
    return (
      <div className={settingsStyles.tooltip}>
        <div className={settingsStyles.tooltipDay}>
          {period === 'week'
            ? t('MOD_PAGE.HERO_ARTS_WEEK_FROM', { day: point.start })
            : period === 'month'
            ? point.start.slice(0, 7)
            : point.weekend
            ? `${point.start} · ${t('MOD_PAGE.PROFILE_WEEKEND')}`
            : point.start}
        </div>
        <div className={settingsStyles.tooltipRow}>
          <Swatch color={ON_COLOR} />
          <span>{t('MOD_PAGE.HERO_ARTS_WITH')}</span>
          <span className={settingsStyles.tooltipValue}>
            {point.animated.toLocaleString()}
          </span>
        </div>
        <div className={settingsStyles.tooltipRow}>
          <Swatch color={OFF_COLOR} />
          <span>{t('MOD_PAGE.HERO_ARTS_WITHOUT')}</span>
          <span className={settingsStyles.tooltipValue}>
            {point.without.toLocaleString()}
          </span>
        </div>
        <div
          className={`${settingsStyles.tooltipRow} ${profileStyles.tooltipTotal}`}
        >
          <span>{t('MOD_PAGE.HERO_ARTS_SHARE')}</span>
          <span className={settingsStyles.tooltipValue}>
            {`${t('MOD_PAGE.HERO_ARTS_OF', {
              on: point.animated.toLocaleString(),
              total: point.played.toLocaleString()
            })} · ${formatShare(
              point.played > 0 ? point.animated / point.played : null
            )}`}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className={blockStyles.tabStack}>
      <div className={settingsStyles.toolbar}>
        <div className={tableStyles.controls}>
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_RANGE')}
            options={HERO_ART_PERIODS.map((id) => ({
              id,
              text: t(PERIOD_LABEL_KEYS[id])
            }))}
            value={period}
            onChange={setPeriod}
          />
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_DEVICE')}
            options={DEVICES.map((id) => ({
              id,
              text: t(DEVICE_LABEL_KEYS[id])
            }))}
            value={device}
            onChange={setDevice}
          />
        </div>
      </div>

      <section className={tableStyles.panel}>
        <div className={tableStyles.header}>
          <h2 className={tableStyles.title}>
            {t('MOD_PAGE.HERO_ARTS_PLAYED_TITLE')}
          </h2>
        </div>

        {status ?? (
          <div className={styles.headline}>
            <div className={styles.big}>
              <span className={styles.bigShare}>
                {head.played > 0 ? formatShare(head.share) : NO_VALUE}
              </span>
              {head.played > 0 ? (
                <p className={styles.bigText}>
                  <strong className={styles.bigOf}>
                    {t('MOD_PAGE.HERO_ARTS_OF', {
                      on: head.animated.toLocaleString(),
                      total: head.played.toLocaleString()
                    })}
                  </strong>{' '}
                  {t('MOD_PAGE.HERO_ARTS_PLAYED_TEXT')}
                </p>
              ) : (
                <p className={styles.bigText}>
                  {t('MOD_PAGE.HERO_ARTS_EMPTY')}
                </p>
              )}
              <span className={styles.periodLabel}>{periodLabel}</span>
              <p className={styles.bigNote}>
                {t('MOD_PAGE.HERO_ARTS_SUPPORTERS_NOTE')}
              </p>
            </div>

            {hasGames && (
              <figure className={`${settingsStyles.chart} ${styles.chart}`}>
                <div className={settingsStyles.legend}>
                  <span className={settingsStyles.legendItem}>
                    <Swatch color={ON_COLOR} />
                    {t('MOD_PAGE.HERO_ARTS_WITH')}
                  </span>
                  <span className={settingsStyles.legendItem}>
                    <Swatch color={OFF_COLOR} />
                    {t('MOD_PAGE.HERO_ARTS_WITHOUT')}
                  </span>
                  {period === 'day' && (
                    <span className={settingsStyles.legendItem}>
                      {t('MOD_PAGE.HERO_ARTS_WEEKENDS')}
                    </span>
                  )}
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={buckets}
                    margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                    barCategoryGap="12%"
                  >
                    <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                    {buckets
                      .filter((bucket) => bucket.weekend)
                      .map((bucket) => (
                        <ReferenceArea
                          key={bucket.start}
                          x1={bucket.start}
                          x2={bucket.start}
                          fill={WEEKEND_FILL}
                          stroke="none"
                        />
                      ))}
                    <XAxis
                      dataKey="start"
                      tickFormatter={bucketLabel}
                      stroke={AXIS_STROKE}
                      tick={AXIS_TICK}
                      minTickGap={16}
                    />
                    <YAxis
                      allowDecimals={false}
                      stroke={AXIS_STROKE}
                      tick={AXIS_TICK}
                      width={36}
                    />
                    <Tooltip
                      content={renderTooltip}
                      cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                    />
                    <Bar
                      dataKey="animated"
                      stackId="played"
                      fill={ON_COLOR}
                      maxBarSize={36}
                      isAnimationActive={false}
                    />
                    <Bar
                      dataKey="without"
                      stackId="played"
                      fill={OFF_COLOR}
                      radius={[2, 2, 0, 0]}
                      maxBarSize={36}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </figure>
            )}
          </div>
        )}
      </section>

      {!status && (
        <section className={tableStyles.panel}>
          <div className={tableStyles.header}>
            <div>
              <h2 className={tableStyles.title}>
                {t('MOD_PAGE.HERO_ARTS_HEROES_TITLE')}
              </h2>
              <p className={tableStyles.description}>{periodLabel}</p>
            </div>
          </div>
          {heroes.length === 0 ? (
            <p className={tableStyles.empty}>
              {t('MOD_PAGE.HERO_ARTS_HEROES_EMPTY')}
            </p>
          ) : (
            <>
              <div className={tableStyles.tableWrap}>
                <table className={`${tableStyles.table} ${styles.heroTable}`}>
                  <thead>
                    <tr>
                      <th scope="col">{t('MOD_PAGE.HERO_ARTS_COL_HERO')}</th>
                      <th scope="col" className={tableStyles.numeric}>
                        {t('MOD_PAGE.HERO_ARTS_COL_WITH')}
                      </th>
                      <th scope="col" className={tableStyles.numeric}>
                        {t('MOD_PAGE.HERO_ARTS_COL_GAMES')}
                      </th>
                      <th scope="col" className={tableStyles.numeric}>
                        %
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {heroes.map((hero) => (
                      <tr
                        key={hero.hero}
                        className={hero.few ? styles.fewRow : undefined}
                      >
                        <th scope="row" className={profileStyles.rowHead}>
                          <span className={styles.heroName}>{hero.name}</span>
                        </th>
                        <td className={tableStyles.numeric}>
                          {hero.on.toLocaleString()}
                        </td>
                        <td className={tableStyles.numeric}>
                          {hero.games.toLocaleString()}
                        </td>
                        <td className={tableStyles.numeric}>
                          <span className={styles.shareValue}>
                            {formatShare(hero.share)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasFew && (
                <p className={styles.fewNote}>
                  {t('MOD_PAGE.HERO_ARTS_FEW_NOTE')}
                </p>
              )}
            </>
          )}
        </section>
      )}

      <ul className={settingsStyles.notes}>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_PLAYER')}</li>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_WEEK')}</li>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_START')}</li>
      </ul>
    </div>
  );
};

export default HeroArts;
