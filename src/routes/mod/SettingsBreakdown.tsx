import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SettingsAdoptionRow } from 'interface/API/ModPageAPI';
import {
  SETTINGS_GROUPS,
  SETTINGS_TABS,
  SettingsTabId
} from 'features/settings/settingsRegistry';
import { REPORTED_DEFS, SnapshotDef } from 'features/settings/settingsSnapshot';
import tableStyles from './ModTable.module.css';
import styles from './SettingsAdoption.module.css';
import SettingsSegmented from './SettingsSegmented';
import { ValueCount, formatShare, settingValues } from './settingsAdoptionData';

const TABS = SETTINGS_TABS.filter((tab) =>
  SETTINGS_GROUPS.some(
    (group) =>
      group.tab === tab.id &&
      REPORTED_DEFS.some((def) => def.group === group.id)
  )
);

const TOGGLE_ORDER = ['on', 'off'];

interface ValueItem extends ValueCount {
  label: string;
}

const orderedValues = (
  def: SnapshotDef,
  values: ValueCount[],
  t: (key: string) => string
): ValueItem[] => {
  if (def.kind === 'slider') {
    return [...values]
      .sort((a, b) => Number(a.value) - Number(b.value))
      .map((item) => ({ ...item, label: `${item.value}%` }));
  }
  const known =
    def.kind === 'toggle'
      ? TOGGLE_ORDER.map((value) => ({
          value,
          labelKey:
            value === 'on'
              ? 'MOD_PAGE.SETTINGS_VALUE_ON'
              : 'MOD_PAGE.SETTINGS_VALUE_OFF'
        }))
      : def.options.map((option) => ({
          value: String(option.value),
          labelKey: option.labelKey
        }));
  const listed = known.flatMap((option): ValueItem[] => {
    const item = values.find((value) => value.value === option.value);
    return item ? [{ ...item, label: t(option.labelKey) }] : [];
  });
  const unknown = values
    .filter((value) => !known.some((option) => option.value === value.value))
    .map((item) => ({ ...item, label: item.value }));
  return [...listed, ...unknown];
};

const SettingsBreakdown: React.FC<{
  rows: SettingsAdoptionRow[];
  status?: React.ReactNode;
}> = ({ rows, status }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<SettingsTabId>(TABS[0]?.id ?? 'gameplay');

  const groups = useMemo(
    () =>
      SETTINGS_GROUPS.filter((group) => group.tab === tab).flatMap((group) => {
        const defs = REPORTED_DEFS.filter(
          (def) => def.group === group.id
        ).flatMap((def) => {
          const { total, values } = settingValues(rows, def.key);
          return total > 0 ? [{ def, total, values }] : [];
        });
        return defs.length > 0 ? [{ group, defs }] : [];
      }),
    [rows, tab]
  );

  return (
    <section className={tableStyles.panel}>
      <div className={tableStyles.header}>
        <div>
          <h2 className={tableStyles.title}>
            {t('MOD_PAGE.SETTINGS_ALL_TITLE')}
          </h2>
          <p className={tableStyles.description}>
            {t('MOD_PAGE.SETTINGS_ALL_DESCRIPTION')}
          </p>
        </div>
      </div>

      <div className={tableStyles.controls}>
        <SettingsSegmented
          label={t('MOD_PAGE.SETTINGS_ALL_CATEGORY')}
          options={TABS.map((option) => ({
            id: option.id,
            text: t(option.labelKey)
          }))}
          value={tab}
          onChange={setTab}
        />
      </div>

      {status ? (
        status
      ) : groups.length === 0 ? (
        <p className={tableStyles.empty}>{t('MOD_PAGE.SETTINGS_ALL_EMPTY')}</p>
      ) : (
        groups.map(({ group, defs }) => (
          <div key={group.id} className={styles.group}>
            <h3 className={styles.groupTitle}>{t(group.labelKey)}</h3>
            <div className={tableStyles.tableWrap}>
              <table className={tableStyles.table}>
                <thead>
                  <tr>
                    <th scope="col">{t('MOD_PAGE.SETTINGS_COL_SETTING')}</th>
                    <th scope="col">{t('MOD_PAGE.SETTINGS_COL_VALUES')}</th>
                    <th scope="col" className={tableStyles.numeric}>
                      {t('MOD_PAGE.SETTINGS_COL_SNAPSHOTS')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {defs.map(({ def, total, values }) => (
                    <tr key={def.key}>
                      <td>{t(def.labelKey)}</td>
                      <td>
                        <span className={styles.values}>
                          {orderedValues(def, values, t).map((item) => (
                            <span key={item.value} className={styles.valueItem}>
                              {`${item.label} ${t(
                                'MOD_PAGE.SETTINGS_SHARE_COUNT',
                                {
                                  percent: formatShare(item.count / total),
                                  count: item.count.toLocaleString()
                                }
                              )}`}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td className={tableStyles.numeric}>
                        {total.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </section>
  );
};

export default SettingsBreakdown;
