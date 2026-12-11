import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { useGetPageVisitsReportQuery } from 'features/api/apiSlice';
import { PageVisitKey } from 'features/settings/pageVisits';
import {
  PageVisitsRow,
  SettingsAdoptionDevice,
  SettingsAdoptionRange
} from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import blockStyles from './BlockReports.module.css';
import settingsStyles from './SettingsAdoption.module.css';
import styles from './ProfilePages.module.css';
import { isSessionExpired } from './sessionExpired';
import SettingsSegmented from './SettingsSegmented';
import { formatShare, periodDays } from './settingsAdoptionData';
import {
  DeviceDay,
  PROFILE_DEVICES,
  PROFILE_PAGES,
  PageMeasure,
  averagePerDay,
  averagingDays,
  deviceDays,
  deviceShares,
  pageSummaries,
  rowsInDays
} from './profilePagesData';

const RANGES: SettingsAdoptionRange[] = [1, 7, 14, 30, 90];

const MEASURES: { id: PageMeasure; labelKey: string }[] = [
  { id: 'players', labelKey: 'MOD_PAGE.PROFILE_MEASURE_PLAYERS' },
  { id: 'visits', labelKey: 'MOD_PAGE.PROFILE_MEASURE_VISITS' }
];

const DEVICE_STYLE: Record<
  SettingsAdoptionDevice,
  { color: string; labelKey: string }
> = {
  phone: { color: '#63ab74', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_PHONE' },
  tablet: { color: '#626eb4', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_TABLET' },
  desktop: { color: '#d282a2', labelKey: 'MOD_PAGE.SETTINGS_DEVICE_DESKTOP' }
};

const SPARK_COLOR = '#63ab74';
const SELECTED_COLOR = '#d282a2';
const SPARK_WIDTH = 140;
const SPARK_HEIGHT = 34;

const GRID_STROKE = 'rgba(255,255,255,0.07)';
const AXIS_STROKE = 'rgba(255,255,255,0.25)';
const AXIS_TICK = { fill: 'rgba(255,255,255,0.55)', fontSize: 11 };
const WEEKEND_FILL = 'rgba(255,255,255,0.045)';

const NO_ROWS: PageVisitsRow[] = [];
const NO_VALUE = '–';

const formatChange = (change: number | null) => {
  if (change === null) return NO_VALUE;
  const percent = Math.round(change * 100);
  return `${percent >= 0 ? '▲' : '▼'} ${Math.abs(percent)}%`;
};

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
        stroke={SPARK_COLOR}
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx={lastX} cy={lastY} r="3" fill={SPARK_COLOR} />
    </svg>
  );
};

const ProfilePages: React.FC = () => {
  const { t } = useTranslation();
  const [range, setRange] = useState<SettingsAdoptionRange>(7);
  const [page, setPage] = useState<PageVisitKey>('profile');
  const [measure, setMeasure] = useState<PageMeasure>('players');
  // Short ranges load 30 days for the weekly change and are sliced here.
  // currentData stays empty while another range loads, so 90 days never shows
  // the previous 30 under its label.
  const {
    currentData: data,
    isError,
    error
  } = useGetPageVisitsReportQuery({
    days: range <= 14 ? 30 : range
  });

  const reportRows = data?.rows ?? NO_ROWS;
  const reportDays = useMemo(
    () => (data ? periodDays(data.since, data.days) : []),
    [data]
  );
  const days = useMemo(() => reportDays.slice(-range), [reportDays, range]);
  const rows = useMemo(() => rowsInDays(reportRows, days), [reportRows, days]);
  const summaries = useMemo(
    () => pageSummaries(reportRows, reportDays, days),
    [reportRows, reportDays, days]
  );
  const points = useMemo(
    () => deviceDays(rows, page, measure, days),
    [rows, page, measure, days]
  );
  const shares = useMemo(() => deviceShares(points), [points]);
  const average = useMemo(
    () => averagePerDay(rows, page, measure, averagingDays(rows, days, page)),
    [rows, page, measure, days]
  );
  const selected = summaries.find((summary) => summary.page === page);
  const totalVisits = rows.reduce(
    (sum, row) => (row.page === 'site' ? sum : sum + row.visits),
    0
  );
  const today = reportDays[reportDays.length - 1];

  const failed = isError || !!data?.error;
  const status = failed ? (
    <p className={tableStyles.empty}>
      {isSessionExpired(error)
        ? t('MOD_PAGE.SESSION_EXPIRED')
        : t('MOD_PAGE.PROFILE_LOAD_FAILED')}
    </p>
  ) : !data ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.LOADING')}</p>
  ) : totalVisits === 0 ? (
    <p className={tableStyles.empty}>{t('MOD_PAGE.PROFILE_EMPTY')}</p>
  ) : null;

  const renderTooltip = ({
    active,
    payload
  }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) return null;
    const point = payload[0].payload as DeviceDay;
    return (
      <div className={settingsStyles.tooltip}>
        <div className={settingsStyles.tooltipDay}>
          {point.weekend
            ? `${point.day} · ${t('MOD_PAGE.PROFILE_WEEKEND')}`
            : point.day}
        </div>
        {PROFILE_DEVICES.map((device) => (
          <div key={device} className={settingsStyles.tooltipRow}>
            <Swatch color={DEVICE_STYLE[device].color} />
            <span>{t(DEVICE_STYLE[device].labelKey)}</span>
            <span className={settingsStyles.tooltipValue}>
              {point[device].toLocaleString()}
            </span>
          </div>
        ))}
        <div className={`${settingsStyles.tooltipRow} ${styles.tooltipTotal}`}>
          <span>{t('MOD_PAGE.PROFILE_TOTAL')}</span>
          <span className={settingsStyles.tooltipValue}>
            {(point.phone + point.tablet + point.desktop).toLocaleString()}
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
            options={RANGES.map((count) => ({
              id: count,
              text:
                count === 1
                  ? t('MOD_PAGE.SETTINGS_RANGE_TODAY')
                  : t('MOD_PAGE.SETTINGS_RANGE_DAYS', { days: count })
            }))}
            value={range}
            onChange={setRange}
          />
        </div>
      </div>

      <section className={tableStyles.panel}>
        <div className={tableStyles.header}>
          <div>
            <h2 className={tableStyles.title}>{t('MOD_PAGE.PROFILE_TITLE')}</h2>
            <p className={tableStyles.description}>
              {t('MOD_PAGE.PROFILE_DESCRIPTION')}
            </p>
          </div>
        </div>

        {status ?? (
          <div className={tableStyles.tableWrap}>
            <table className={tableStyles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('MOD_PAGE.PROFILE_COL_PAGE')}</th>
                  <th scope="col" className={tableStyles.numeric}>
                    {t('MOD_PAGE.PROFILE_COL_PLAYERS')}
                  </th>
                  <th scope="col" className={tableStyles.numeric}>
                    {t('MOD_PAGE.PROFILE_COL_WEEK')}
                  </th>
                  <th scope="col" className={styles.sparkCell}>
                    {t('MOD_PAGE.PROFILE_COL_DAILY')}
                  </th>
                  <th scope="col" className={tableStyles.numeric}>
                    {t('MOD_PAGE.PROFILE_COL_SHARE')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((summary) => {
                  const isSelected = summary.page === page;
                  return (
                    <tr
                      key={summary.page}
                      className={isSelected ? styles.selectedRow : undefined}
                    >
                      <th scope="row" className={styles.rowHead}>
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          className={styles.pageButton}
                          onClick={() => setPage(summary.page)}
                        >
                          <span
                            className={styles.dot}
                            style={{
                              background: isSelected
                                ? SELECTED_COLOR
                                : 'transparent'
                            }}
                            aria-hidden="true"
                          />
                          {t(summary.labelKey)}
                        </button>
                      </th>
                      <td
                        className={`${tableStyles.numeric} ${styles.bigCell}`}
                      >
                        {Math.round(summary.playersPerDay).toLocaleString()}
                      </td>
                      <td className={tableStyles.numeric}>
                        <span className={tableStyles.muted}>
                          {formatChange(summary.weeklyChange)}
                        </span>
                      </td>
                      <td className={styles.sparkCell}>
                        <Sparkline
                          values={summary.dailyPlayers}
                          label={t('MOD_PAGE.PROFILE_COL_DAILY')}
                        />
                      </td>
                      <td className={tableStyles.numeric}>
                        {formatShare(summary.share)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!status && (
        <section className={tableStyles.panel}>
          <div className={tableStyles.header}>
            <div>
              <h2 className={tableStyles.title}>
                {t('MOD_PAGE.PROFILE_DAILY_TITLE')}
              </h2>
              <p className={tableStyles.description}>
                {t('MOD_PAGE.PROFILE_DAILY_DESCRIPTION')}
              </p>
            </div>
          </div>
          <div className={tableStyles.controls}>
            <SettingsSegmented
              label={t('MOD_PAGE.PROFILE_DAILY_PAGE')}
              options={PROFILE_PAGES.map((option) => ({
                id: option.key,
                text: t(option.labelKey)
              }))}
              value={page}
              onChange={setPage}
            />
            <SettingsSegmented
              label={t('MOD_PAGE.PROFILE_MEASURE')}
              options={MEASURES.map((option) => ({
                id: option.id,
                text: t(option.labelKey)
              }))}
              value={measure}
              onChange={setMeasure}
            />
          </div>

          <div className={styles.summary}>
            <div className={styles.average}>
              <span className={styles.averageValue}>
                {Math.round(average).toLocaleString()}
              </span>
              <span className={styles.averageText}>
                <span className={styles.averageLabel}>
                  {measure === 'players'
                    ? t('MOD_PAGE.PROFILE_PLAYERS_PER_DAY')
                    : t('MOD_PAGE.PROFILE_VISITS_PER_DAY')}
                </span>
                <span className={styles.averageNote}>
                  {`${selected ? t(selected.labelKey) : ''} · ${t(
                    'MOD_PAGE.PROFILE_SHARE_OF_PLAYERS',
                    { value: formatShare(selected?.share ?? null) }
                  )}`}
                </span>
              </span>
            </div>
            <div className={styles.mix}>
              <div className={styles.mixBar} aria-hidden="true">
                {shares &&
                  PROFILE_DEVICES.filter((device) => shares[device] > 0).map(
                    (device) => (
                      <span
                        key={device}
                        style={{
                          flexGrow: shares[device],
                          background: DEVICE_STYLE[device].color
                        }}
                      />
                    )
                  )}
              </div>
              <div className={`${settingsStyles.legend} ${styles.mixLegend}`}>
                {PROFILE_DEVICES.map((device) => (
                  <span key={device} className={settingsStyles.legendItem}>
                    <Swatch color={DEVICE_STYLE[device].color} />
                    {t(DEVICE_STYLE[device].labelKey)}
                    <span className={styles.share}>
                      {shares ? formatShare(shares[device]) : NO_VALUE}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <figure className={settingsStyles.chart}>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={points}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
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
                  width={44}
                />
                <Tooltip
                  content={renderTooltip}
                  cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                />
                {PROFILE_DEVICES.map((device) => (
                  <Bar
                    key={device}
                    dataKey={device}
                    stackId="device"
                    fill={DEVICE_STYLE[device].color}
                    maxBarSize={36}
                    isAnimationActive={false}
                  >
                    {points.map((point) => (
                      <Cell
                        key={point.day}
                        fillOpacity={point.day === today ? 0.45 : 1}
                      />
                    ))}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </figure>
        </section>
      )}

      <ul className={settingsStyles.notes}>
        <li>{t('MOD_PAGE.PROFILE_NOTE_PLAYER')}</li>
        <li>{t('MOD_PAGE.PROFILE_NOTE_START')}</li>
        <li>{t('MOD_PAGE.PROFILE_NOTE_SHARE')}</li>
        <li>{t('MOD_PAGE.PROFILE_NOTE_FORGED')}</li>
      </ul>
    </div>
  );
};

export default ProfilePages;
