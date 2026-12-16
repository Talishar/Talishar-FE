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
  HeroArtDecksRow,
  HeroArtHeroRow,
  HeroArtPlayedRow,
  HeroArtVideoRow
} from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import blockStyles from './BlockReports.module.css';
import settingsStyles from './SettingsAdoption.module.css';
import profileStyles from './ProfilePages.module.css';
import styles from './HeroArts.module.css';
import { isSessionExpired } from './sessionExpired';
import SettingsSegmented from './SettingsSegmented';
import { formatShare, periodDays } from './settingsAdoptionData';
import { PROFILE_DEVICES } from './profilePagesData';
import {
  HERO_ART_RANGES,
  HeroArtDevice,
  HeroArtRange,
  HeroSort,
  PlayedDay,
  decksSummary,
  headline,
  heroShares,
  playedDays,
  reportDaysFor,
  videoOff,
  weeklyDelta
} from './heroArtsData';

const DEVICE_LABEL_KEYS: Record<HeroArtDevice, string> = {
  all: 'MOD_PAGE.SETTINGS_DEVICE_ALL',
  phone: 'MOD_PAGE.SETTINGS_DEVICE_PHONE',
  tablet: 'MOD_PAGE.SETTINGS_DEVICE_TABLET',
  desktop: 'MOD_PAGE.SETTINGS_DEVICE_DESKTOP'
};

const DEVICES: HeroArtDevice[] = ['all', ...PROFILE_DEVICES];

const SORTS: { id: HeroSort; labelKey: string }[] = [
  { id: 'least', labelKey: 'MOD_PAGE.HERO_ARTS_SORT_LEAST' },
  { id: 'most', labelKey: 'MOD_PAGE.HERO_ARTS_SORT_MOST' }
];

const ON_COLOR = '#e8e3dc';
const OFF_COLOR = '#4a525c';
const SPARK_WIDTH = 140;
const SPARK_HEIGHT = 34;

const GRID_STROKE = 'rgba(255,255,255,0.07)';
const AXIS_STROKE = 'rgba(255,255,255,0.25)';
const AXIS_TICK = { fill: 'rgba(255,255,255,0.55)', fontSize: 11 };

// Small slices (tablets, first days) average under one player a day; whole numbers would read "0 of 1" next to 42%.
const formatPerDay = (value: number) =>
  (value < 10
    ? Math.round(value * 10) / 10
    : Math.round(value)
  ).toLocaleString();
const WEEKEND_FILL = 'rgba(255,255,255,0.045)';

const NO_PLAYED: HeroArtPlayedRow[] = [];
const NO_DECKS: HeroArtDecksRow[] = [];
const NO_HEROES: HeroArtHeroRow[] = [];
const NO_VIDEO: HeroArtVideoRow[] = [];
const NO_VALUE = '–';

const arrow = (value: number) => (value >= 0 ? '▲' : '▼');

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

const Sparkline = ({ values, label }: { values: number[]; label: string }) => {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const points = values.map((value, index) => [
    3 + (index * (SPARK_WIDTH - 6)) / (values.length - 1),
    3 + (SPARK_HEIGHT - 6) * (1 - (value - low) / span)
  ]);
  const [lastX, lastY] = points[points.length - 1];
  return (
    <svg
      width={SPARK_WIDTH}
      height={SPARK_HEIGHT}
      viewBox={`0 0 ${SPARK_WIDTH} ${SPARK_HEIGHT}`}
      role="img"
      aria-label={label}
    >
      <polyline
        points={points
          .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' ')}
        fill="none"
        stroke={ON_COLOR}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lastX} cy={lastY} r="3" fill={ON_COLOR} />
    </svg>
  );
};

const HeroArts: React.FC = () => {
  const { t } = useTranslation();
  const [range, setRange] = useState<HeroArtRange>(30);
  const [device, setDevice] = useState<HeroArtDevice>('all');
  const [sort, setSort] = useState<HeroSort>('least');
  // currentData stays empty while another range loads, so 30 days never shows
  // the previous 14 under its label.
  const {
    currentData: data,
    isError,
    error
  } = useGetHeroArtReportQuery({ days: reportDaysFor(range) });

  const reportDays = useMemo(
    () => (data ? periodDays(data.since, data.days) : []),
    [data]
  );
  const days = useMemo(() => reportDays.slice(-range), [reportDays, range]);
  const playedRows = data?.played ?? NO_PLAYED;
  const reportPoints = useMemo(
    () => playedDays(playedRows, reportDays, device),
    [playedRows, reportDays, device]
  );
  const points = useMemo(
    () => reportPoints.slice(-range),
    [reportPoints, range]
  );
  const head = useMemo(() => headline(points), [points]);
  const delta = useMemo(() => weeklyDelta(reportPoints), [reportPoints]);
  const decks = useMemo(
    () => decksSummary(data?.decks ?? NO_DECKS, days),
    [data, days]
  );
  const video = useMemo(
    () => videoOff(data?.video ?? NO_VIDEO, reportDays, days),
    [data, reportDays, days]
  );
  const heroes = useMemo(
    () => heroShares(data?.heroes?.rows ?? NO_HEROES, sort),
    [data, sort]
  );
  const heroesDay = data?.heroes?.day ?? null;

  const formatPoints = (value: number | null) =>
    value === null
      ? NO_VALUE
      : t('MOD_PAGE.HERO_ARTS_POINTS', {
          value: `${arrow(value)} ${Math.abs(value).toFixed(1)}`
        });
  const hasGames = points.some((point) => point.played > 0);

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
    const point = payload[0].payload as PlayedDay;
    return (
      <div className={settingsStyles.tooltip}>
        <div className={settingsStyles.tooltipDay}>
          {point.weekend
            ? `${point.day} · ${t('MOD_PAGE.PROFILE_WEEKEND')}`
            : point.day}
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
            options={HERO_ART_RANGES.map((count) => ({
              id: count,
              text: t('MOD_PAGE.SETTINGS_RANGE_DAYS', { days: count })
            }))}
            value={range}
            onChange={setRange}
          />
          {days.length > 0 && (
            <span className={tableStyles.summary}>
              {t('MOD_PAGE.HERO_ARTS_PERIOD', {
                from: days[0],
                to: days[days.length - 1]
              })}
            </span>
          )}
        </div>
      </div>

      <section className={tableStyles.panel}>
        <div className={tableStyles.header}>
          <h2 className={tableStyles.title}>
            {t('MOD_PAGE.HERO_ARTS_PLAYED_TITLE')}
          </h2>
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

        {status ??
          (!hasGames ? (
            <p className={tableStyles.empty}>{t('MOD_PAGE.HERO_ARTS_EMPTY')}</p>
          ) : (
            <div className={styles.headline}>
              <div className={styles.big}>
                <span className={styles.bigShare}>
                  {formatShare(head.share)}
                </span>
                <p className={styles.bigText}>
                  <strong className={styles.bigOf}>
                    {t('MOD_PAGE.HERO_ARTS_OF', {
                      on: formatPerDay(head.animatedPerDay),
                      total: formatPerDay(head.playedPerDay)
                    })}
                  </strong>{' '}
                  {t('MOD_PAGE.HERO_ARTS_PLAYED_TEXT')}
                </p>
                <span className={styles.delta}>
                  {t('MOD_PAGE.HERO_ARTS_VS_WEEK', {
                    value: formatPoints(delta)
                  })}
                </span>
                <p className={styles.bigNote}>
                  {t('MOD_PAGE.HERO_ARTS_SUPPORTERS_NOTE')}
                </p>
              </div>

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
                  <span className={settingsStyles.legendItem}>
                    {t('MOD_PAGE.HERO_ARTS_WEEKENDS')}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart
                    data={points}
                    margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
                    barCategoryGap="12%"
                  >
                    <CartesianGrid vertical={false} stroke={GRID_STROKE} />
                    {points
                      .filter((point) => point.weekend)
                      .map((point) => (
                        <ReferenceArea
                          key={point.day}
                          x1={point.day}
                          x2={point.day}
                          fill={WEEKEND_FILL}
                          stroke="none"
                        />
                      ))}
                    <XAxis
                      dataKey="day"
                      tickFormatter={(day: string) => day.slice(5)}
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
            </div>
          ))}
      </section>

      {!status && (
        <section className={tableStyles.panel}>
          <div className={tableStyles.header}>
            <h2 className={tableStyles.title}>
              {t('MOD_PAGE.HERO_ARTS_DECKS_TITLE')}
            </h2>
          </div>
          <div className={tableStyles.tableWrap}>
            <table className={`${tableStyles.table} ${styles.compactTable}`}>
              <thead>
                <tr>
                  <th scope="col">{t('MOD_PAGE.HERO_ARTS_COL_MEASURE')}</th>
                  <th scope="col" className={tableStyles.numeric}>
                    {t('MOD_PAGE.HERO_ARTS_COL_VALUE')}
                  </th>
                  <th scope="col" className={tableStyles.numeric}>
                    {t('MOD_PAGE.PROFILE_COL_WEEK')}
                  </th>
                  <th scope="col" className={profileStyles.sparkCell}>
                    {t('MOD_PAGE.HERO_ARTS_COL_DAILY')}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className={profileStyles.rowHead}>
                    <span className={styles.measure}>
                      <span className={styles.measureName}>
                        {t('MOD_PAGE.HERO_ARTS_DECKS_NAME')}
                      </span>
                      <span className={styles.measureSub}>
                        {t('MOD_PAGE.HERO_ARTS_DECKS_SUB')}
                      </span>
                    </span>
                  </th>
                  <td className={tableStyles.numeric}>
                    <span className={profileStyles.bigCell}>
                      {decks.last === null
                        ? NO_VALUE
                        : decks.last.toLocaleString()}
                    </span>
                    <span className={styles.valueNote}>
                      {t('MOD_PAGE.HERO_ARTS_DECKS_NOTE')}
                    </span>
                  </td>
                  <td className={tableStyles.numeric}>
                    <span className={tableStyles.muted}>
                      {decks.change === null
                        ? NO_VALUE
                        : `${arrow(decks.change)} ${Math.abs(
                            decks.change
                          ).toLocaleString()}`}
                    </span>
                  </td>
                  <td className={profileStyles.sparkCell}>
                    <Sparkline
                      values={decks.daily}
                      label={t('MOD_PAGE.HERO_ARTS_COL_DAILY')}
                    />
                  </td>
                </tr>
                <tr>
                  <th scope="row" className={profileStyles.rowHead}>
                    <span className={styles.measure}>
                      <span className={styles.measureName}>
                        {t('MOD_PAGE.HERO_ARTS_VIDEO_NAME')}
                      </span>
                      <span className={styles.measureSub}>
                        {t('MOD_PAGE.HERO_ARTS_VIDEO_SUB')}
                      </span>
                      <span className={styles.measureSub}>
                        {PROFILE_DEVICES.map(
                          (key) =>
                            `${t(DEVICE_LABEL_KEYS[key])} ${formatShare(
                              video.byDevice[key]
                            )}`
                        ).join(' · ')}
                      </span>
                    </span>
                  </th>
                  <td className={tableStyles.numeric}>
                    <span className={profileStyles.bigCell}>
                      {formatShare(video.share)}
                    </span>
                    <span className={styles.valueNote}>
                      {t('MOD_PAGE.HERO_ARTS_VIDEO_NOTE', {
                        days: days.length
                      })}
                    </span>
                  </td>
                  <td className={tableStyles.numeric}>
                    <span className={tableStyles.muted}>
                      {formatPoints(video.change)}
                    </span>
                  </td>
                  <td className={profileStyles.sparkCell}>
                    <Sparkline
                      values={video.daily}
                      label={t('MOD_PAGE.HERO_ARTS_COL_DAILY')}
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!status && (
        <section className={tableStyles.panel}>
          <div className={tableStyles.header}>
            <div>
              <h2 className={tableStyles.title}>
                {t('MOD_PAGE.HERO_ARTS_HEROES_TITLE')}
              </h2>
              <p className={tableStyles.description}>
                {t('MOD_PAGE.HERO_ARTS_HEROES_DESCRIPTION')}
                {heroesDay &&
                  ` ${t('MOD_PAGE.HERO_ARTS_HEROES_DAY', { day: heroesDay })}`}
              </p>
            </div>
          </div>
          {heroes.length === 0 ? (
            <p className={tableStyles.empty}>
              {t('MOD_PAGE.HERO_ARTS_HEROES_EMPTY')}
            </p>
          ) : (
            <>
              <div className={tableStyles.controls}>
                <SettingsSegmented
                  label={t('MOD_PAGE.HERO_ARTS_SORT')}
                  options={SORTS.map((option) => ({
                    id: option.id,
                    text: t(option.labelKey)
                  }))}
                  value={sort}
                  onChange={setSort}
                />
              </div>
              <div className={tableStyles.tableWrap}>
                <table
                  className={`${tableStyles.table} ${styles.compactTable}`}
                >
                  <thead>
                    <tr>
                      <th scope="col">{t('MOD_PAGE.HERO_ARTS_COL_HERO')}</th>
                      <th scope="col" className={tableStyles.numeric}>
                        {t('MOD_PAGE.HERO_ARTS_COL_PUT_ON')}
                      </th>
                      <th scope="col" className={styles.shareHead}>
                        {t('MOD_PAGE.HERO_ARTS_SHARE')}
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
                          <span className={styles.measure}>
                            <span className={styles.measureName}>
                              {hero.name}
                            </span>
                            {hero.few && (
                              <span className={styles.measureSub}>
                                {t('MOD_PAGE.HERO_ARTS_FEW')}
                              </span>
                            )}
                          </span>
                        </th>
                        <td className={tableStyles.numeric}>
                          {t('MOD_PAGE.HERO_ARTS_OF', {
                            on: hero.on.toLocaleString(),
                            total: hero.players.toLocaleString()
                          })}
                        </td>
                        <td>
                          <span className={styles.shareCell}>
                            <span className={styles.shareTrack}>
                              <span
                                className={styles.shareFill}
                                style={{ width: `${hero.share * 100}%` }}
                              />
                            </span>
                            <span className={styles.shareValue}>
                              {formatShare(hero.share)}
                            </span>
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      <ul className={settingsStyles.notes}>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_PLAYER')}</li>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_DECKS')}</li>
        <li>{t('MOD_PAGE.HERO_ARTS_NOTE_START')}</li>
      </ul>
    </div>
  );
};

export default HeroArts;
