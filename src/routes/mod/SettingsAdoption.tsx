import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CartesianGrid,
  Line,
  LineChart,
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
import { useGetSettingsAdoptionReportQuery } from 'features/api/apiSlice';
import { REPORTED_KEYS } from 'features/settings/settingsSnapshot';
import {
  SettingsAdoptionRange,
  SettingsAdoptionRow
} from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import blockStyles from './BlockReports.module.css';
import styles from './SettingsAdoption.module.css';
import { isSessionExpired } from './sessionExpired';
import {
  ADOPTION_FEATURES,
  ADOPTION_FEATURE_KEYS
} from './settingsAdoptionFeatures';
import SettingsBreakdown from './SettingsBreakdown';
import SettingsDailyPlayers from './SettingsDailyPlayers';
import SettingsSegmented from './SettingsSegmented';
import {
  DailyPoint,
  DeviceFilter,
  OrientationFilter,
  dailyPoints,
  filterRows,
  formatShare,
  periodDays,
  periodUsage,
  shareOf
} from './settingsAdoptionData';

const RANGES: SettingsAdoptionRange[] = [1, 7, 14, 30, 90];

const DEVICES: { id: DeviceFilter; labelKey: string }[] = [
  { id: 'all', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_ALL' },
  { id: 'phone', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_PHONE' },
  { id: 'tablet', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_TABLET' },
  { id: 'desktop', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_DESKTOP' }
];

const ORIENTATIONS: { id: OrientationFilter; labelKey: string }[] = [
  { id: 'all', labelKey: 'MOD_PAGE.SETTINGS_ORIENTATION_ALL' },
  { id: 'portrait', labelKey: 'MOD_PAGE.SETTINGS_ORIENTATION_PORTRAIT' },
  { id: 'landscape', labelKey: 'MOD_PAGE.SETTINGS_ORIENTATION_LANDSCAPE' }
];

// Categorical colours in a fixed order (blue, orange, aqua, yellow, magenta),
// stepped for the site's dark surfaces and checked for colour-blind
// separation. Each line also has its own dash pattern, so the lines can be
// told apart without colour. Following more features needs more entries here.
const SERIES = [
  { color: '#338ced', dash: undefined },
  { color: '#e76624', dash: '6 4' },
  { color: '#00a888', dash: '2 3' },
  { color: '#d28e05', dash: '10 3 2 3' },
  { color: '#e24d8b', dash: '1 5' }
];
const seriesAt = (index: number) => SERIES[index % SERIES.length];

// Above this many days the line alone reads better than a dot per day.
const MAX_DAYS_WITH_DOTS = 31;

const NO_ROWS: SettingsAdoptionRow[] = [];

const SeriesSwatch = ({ index }: { index: number }) => {
  const { color, dash } = seriesAt(index);
  return (
    <svg className={styles.swatch} width="22" height="6" aria-hidden="true">
      <line
        x1="1"
        y1="3"
        x2="21"
        y2="3"
        stroke={color}
        strokeWidth="2"
        strokeDasharray={dash}
        strokeLinecap="round"
      />
    </svg>
  );
};

const SettingsAdoption: React.FC = () => {
  const { t } = useTranslation();
  const [range, setRange] = useState<SettingsAdoptionRange>(7);
  const [device, setDevice] = useState<DeviceFilter>('all');
  const [orientation, setOrientation] = useState<OrientationFilter>('all');
  const { data, isFetching, isError, error } =
    useGetSettingsAdoptionReportQuery({
      days: range,
      settings: ADOPTION_FEATURE_KEYS
    });
  // Period totals keep the 90-day answer small.
  const { data: periodData, isError: periodIsError } =
    useGetSettingsAdoptionReportQuery({
      days: range,
      settings: REPORTED_KEYS,
      by: 'period'
    });

  const rows = useMemo(
    () => filterRows(data?.rows ?? NO_ROWS, device, orientation),
    [data, device, orientation]
  );
  const periodRows = useMemo(
    () => filterRows(periodData?.rows ?? NO_ROWS, device, orientation),
    [periodData, device, orientation]
  );
  const usage = useMemo(() => periodUsage(rows, ADOPTION_FEATURES), [rows]);
  const days = useMemo(
    () => (data ? periodDays(data.since, data.days) : []),
    [data]
  );
  const points = useMemo(
    () => (data ? dailyPoints(rows, ADOPTION_FEATURES, days) : []),
    [data, rows, days]
  );
  // Every snapshot reports the fanned-hand setting, so the largest total is
  // the number of snapshots.
  const snapshots = Math.max(
    0,
    ...Array.from(usage.values(), (featureUsage) => featureUsage.total)
  );

  const failed = isError || !!data?.error;
  const status = failed ? (
    <p className={tableStyles.empty}>
      {isSessionExpired(error)
        ? t('MOD_PAGE.SESSION_EXPIRED')
        : t('MOD_PAGE.SETTINGS_LOAD_FAILED')}
    </p>
  ) : !data ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.LOADING')}</p>
  ) : snapshots === 0 ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.SETTINGS_EMPTY')}</p>
  ) : null;
  const breakdownStatus =
    periodIsError || !!periodData?.error ? (
      <p className={tableStyles.empty}>{t('MOD_PAGE.SETTINGS_LOAD_FAILED')}</p>
    ) : !periodData ? (
      <p className={tableStyles.empty}>{t('MOD_PAGE.LOADING')}</p>
    ) : null;

  const renderTooltip = ({
    active,
    label,
    payload
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as DailyPoint;
    return (
      <div className={styles.tooltip}>
        <div className={styles.tooltipDay}>{label}</div>
        {ADOPTION_FEATURES.map((feature, index) => {
          const value = point[feature.key];
          return (
            <div key={feature.key} className={styles.tooltipRow}>
              <SeriesSwatch index={index} />
              <span>{t(feature.labelKey)}</span>
              <span className={styles.tooltipValue}>
                {typeof value === 'number'
                  ? t('MOD_PAGE.SETTINGS_CHART_POINT', {
                      percent: formatShare(value / 100),
                      using: Number(
                        point[`${feature.key}_u`] ?? 0
                      ).toLocaleString(),
                      count: Number(
                        point[`${feature.key}_n`] ?? 0
                      ).toLocaleString()
                    })
                  : t('MOD_PAGE.SETTINGS_CHART_NO_DATA')}
              </span>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className={blockStyles.tabStack}>
      <div className={styles.toolbar}>
        <div className={tableStyles.controls}>
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_RANGE')}
            options={RANGES.map((days) => ({
              id: days,
              text:
                days === 1
                  ? t('MOD_PAGE.SETTINGS_RANGE_TODAY')
                  : t('MOD_PAGE.SETTINGS_RANGE_DAYS', { days })
            }))}
            value={range}
            onChange={setRange}
          />
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_DEVICE')}
            options={DEVICES.map((option) => ({
              id: option.id,
              text: t(option.labelKey)
            }))}
            value={device}
            onChange={setDevice}
          />
          <SettingsSegmented
            label={t('MOD_PAGE.SETTINGS_ORIENTATION')}
            options={ORIENTATIONS.map((option) => ({
              id: option.id,
              text: t(option.labelKey)
            }))}
            value={orientation}
            onChange={setOrientation}
          />
        </div>
        {data && !failed && (
          <p className={tableStyles.summary}>
            {t('MOD_PAGE.SETTINGS_SUMMARY', {
              since: data.since,
              count: snapshots.toLocaleString()
            })}
            {isFetching && (
              <span className={tableStyles.muted}>
                {' '}
                {t('MOD_PAGE.LOADING')}
              </span>
            )}
          </p>
        )}
      </div>

      <section className={tableStyles.panel}>
        <div className={tableStyles.header}>
          <div>
            <h2 className={tableStyles.title}>
              {t('MOD_PAGE.SETTINGS_TITLE')}
            </h2>
            <p className={tableStyles.description}>
              {t('MOD_PAGE.SETTINGS_DESCRIPTION')}
            </p>
          </div>
        </div>

        {status ?? (
          <>
            {points.length > 1 && (
              <figure className={styles.chart}>
                <figcaption className={styles.chartTitle}>
                  {t('MOD_PAGE.SETTINGS_CHART_TITLE')}
                </figcaption>
                <div className={styles.legend}>
                  {ADOPTION_FEATURES.map((feature, index) => (
                    <span key={feature.key} className={styles.legendItem}>
                      <SeriesSwatch index={index} />
                      {t(feature.labelKey)}
                    </span>
                  ))}
                </div>
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart
                    data={points}
                    margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      stroke="rgba(255,255,255,0.07)"
                    />
                    <XAxis
                      dataKey="day"
                      tickFormatter={(day: string) => day.slice(5)}
                      stroke="rgba(255,255,255,0.25)"
                      tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 11 }}
                      minTickGap={16}
                    />
                    <YAxis
                      domain={[0, 100]}
                      ticks={[0, 25, 50, 75, 100]}
                      tickFormatter={(value: number) => `${value}%`}
                      stroke="rgba(255,255,255,0.25)"
                      tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 11 }}
                      width={44}
                    />
                    <Tooltip
                      content={renderTooltip}
                      cursor={{ stroke: 'rgba(255,255,255,0.25)' }}
                    />
                    {ADOPTION_FEATURES.map((feature, index) => (
                      <Line
                        key={feature.key}
                        type="linear"
                        dataKey={feature.key}
                        name={t(feature.labelKey)}
                        stroke={seriesAt(index).color}
                        strokeDasharray={seriesAt(index).dash}
                        strokeWidth={2}
                        dot={
                          points.length <= MAX_DAYS_WITH_DOTS
                            ? { r: 2.5, strokeDasharray: '' }
                            : false
                        }
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </figure>
            )}

            <div className={tableStyles.tableWrap}>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('MOD_PAGE.SETTINGS_COL_FEATURE')}</th>
                    <th scope="col" className={tableStyles.numeric}>
                      {t('MOD_PAGE.SETTINGS_COL_USING')}
                    </th>
                    <th scope="col" className={tableStyles.numeric}>
                      {t('MOD_PAGE.SETTINGS_COL_SNAPSHOTS')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ADOPTION_FEATURES.map((feature, index) => {
                    const featureUsage = usage.get(feature.key) ?? {
                      using: 0,
                      total: 0
                    };
                    return (
                      <tr key={feature.key}>
                        <td>
                          <span className={styles.featureCell}>
                            <SeriesSwatch index={index} />
                            {t(feature.labelKey)}
                          </span>
                        </td>
                        <td className={tableStyles.numeric}>
                          {t('MOD_PAGE.SETTINGS_SHARE_COUNT', {
                            percent: formatShare(shareOf(featureUsage)),
                            count: featureUsage.using.toLocaleString()
                          })}
                        </td>
                        <td className={tableStyles.numeric}>
                          {featureUsage.total.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <ul className={styles.notes}>
          <li>{t('MOD_PAGE.SETTINGS_NOTE_HAVE')}</li>
          <li>{t('MOD_PAGE.SETTINGS_NOTE_DAYS')}</li>
          <li>{t('MOD_PAGE.SETTINGS_NOTE_HIDDEN')}</li>
          <li>{t('MOD_PAGE.SETTINGS_NOTE_ORIENTATION')}</li>
        </ul>
      </section>

      {!status && (
        <SettingsDailyPlayers
          rows={rows}
          days={days}
          device={device}
          orientation={orientation}
        />
      )}
      <SettingsBreakdown rows={periodRows} status={breakdownStatus} />
    </div>
  );
};

export default SettingsAdoption;
