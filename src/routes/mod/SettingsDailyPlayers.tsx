import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SettingsAdoptionRow } from 'interface/API/ModPageAPI';
import tableStyles from './ModTable.module.css';
import styles from './SettingsAdoption.module.css';
import {
  DeviceFilter,
  OrientationFilter,
  dailyPlayers
} from './settingsAdoptionData';

const DEVICE_LABELS = {
  phone: 'MOD_PAGE.SETTINGS_DEVICE_PHONE',
  tablet: 'MOD_PAGE.SETTINGS_DEVICE_TABLET',
  desktop: 'MOD_PAGE.SETTINGS_DEVICE_DESKTOP'
};

const ORIENTATION_LABELS = {
  portrait: 'MOD_PAGE.SETTINGS_ORIENTATION_PORTRAIT',
  landscape: 'MOD_PAGE.SETTINGS_ORIENTATION_LANDSCAPE'
};

const SettingsDailyPlayers: React.FC<{
  rows: SettingsAdoptionRow[];
  days: string[];
  device: DeviceFilter;
  orientation: OrientationFilter;
}> = ({ rows, days, device, orientation }) => {
  const { t } = useTranslation();
  const players = useMemo(() => dailyPlayers(rows, days), [rows, days]);

  return (
    <section className={tableStyles.panel}>
      <div className={tableStyles.header}>
        <div>
          <h2 className={tableStyles.title}>
            {t('MOD_PAGE.SETTINGS_PLAYERS_TITLE')}
          </h2>
          <p className={tableStyles.description}>
            {t('MOD_PAGE.SETTINGS_PLAYERS_DESCRIPTION')}
          </p>
        </div>
      </div>

      <div className={tableStyles.tableWrap}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th scope="col">{t('MOD_PAGE.SETTINGS_PLAYERS_COL_DEVICE')}</th>
              <th scope="col" className={tableStyles.numeric}>
                {t('MOD_PAGE.SETTINGS_PLAYERS_COL_AVERAGE')}
              </th>
              <th scope="col" className={tableStyles.numeric}>
                {t('MOD_PAGE.SETTINGS_PLAYERS_COL_PEAK')}
              </th>
            </tr>
          </thead>
          <tbody>
            {players.groups
              .filter(
                (group) =>
                  (device === 'all' || group.device === device) &&
                  (orientation === 'all' || group.orientation === orientation)
              )
              .map((group) => (
                <tr key={`${group.device}-${group.orientation}`}>
                  <td>
                    {`${t(DEVICE_LABELS[group.device])} · ${t(
                      ORIENTATION_LABELS[group.orientation]
                    )}`}
                  </td>
                  <td className={tableStyles.numeric}>
                    {Math.round(group.average).toLocaleString()}
                  </td>
                  <td className={tableStyles.numeric}>
                    {group.peak.toLocaleString()}
                  </td>
                </tr>
              ))}
            <tr className={styles.totalRow}>
              <td>{t('MOD_PAGE.SETTINGS_PLAYERS_TOTAL')}</td>
              <td className={tableStyles.numeric}>
                {Math.round(players.average).toLocaleString()}
              </td>
              <td className={tableStyles.numeric}>
                {players.peak.toLocaleString()}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default SettingsDailyPlayers;
