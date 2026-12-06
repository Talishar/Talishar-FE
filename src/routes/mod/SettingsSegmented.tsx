import React from 'react';
import tableStyles from './ModTable.module.css';
import styles from './SettingsAdoption.module.css';

const SettingsSegmented = <T extends string | number>({
  label,
  options,
  value,
  onChange
}: {
  label: string;
  options: { id: T; text: string }[];
  value: T;
  onChange: (next: T) => void;
}) => (
  <div
    className={`${tableStyles.segmented} ${styles.segmentedWrap}`}
    role="group"
    aria-label={label}
  >
    {options.map((option) => (
      <button
        key={option.id}
        type="button"
        aria-pressed={value === option.id}
        className={
          value === option.id
            ? `${tableStyles.segment} ${tableStyles.segmentActive}`
            : tableStyles.segment
        }
        onClick={() => onChange(option.id)}
      >
        {option.text}
      </button>
    ))}
  </div>
);

export default SettingsSegmented;
