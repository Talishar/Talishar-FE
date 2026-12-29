import { useMemo } from 'react';
import classNames from 'classnames';
import { useColorblindPreset } from 'features/settings/accessibility';
import { COLORBLIND_PRESET } from 'features/settings/colorblindPresets';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import HeadEqZone from '../zones/headEqZone/HeadEqZone';
import PermanentsZone from '../zones/permanentsZone/PermanentsZone';
import GraveyardZone from '../zones/graveyardZone/GraveyardZone';
import ChestEqZone from '../zones/chestEqZone/ChestEqZone';
import ArmsEqZone from '../zones/armsEqZone/ArmsEqZone';
import WeaponLZone from '../zones/weaponLZone/WeaponLZone';
import WeaponRZone from '../zones/weaponRZone/WeaponRZone';
import HeroZone from '../zones/heroZone/HeroZone';
import PitchZone from '../zones/pitchZone/PitchZone';
import DeckZone from '../zones/deckZone/DeckZone';
import LegsEqZone from '../zones/legsEqZone/LegsEqZone';
import ArsenalZone from '../zones/arsenalZone/ArsenalZone';
import ZoneCounts from '../zones/zoneCountsZone/ZoneCounts';
import BanishZone from '../zones/banishZone/BanishZone';

interface Props {
  isPlayer: boolean;
  styles: { readonly [key: string]: string };
  children?: React.ReactNode;
  inGrid?: React.ReactNode;
  mirrored?: boolean;
}

export default function BoardGrid({
  isPlayer,
  styles,
  children,
  inGrid,
  mirrored = false
}: Props) {
  const p1Playmat = useAppSelector(
    (state: RootState) => state.game.playerOne.Playmat
  );
  const p2Playmat = useAppSelector(
    (state: RootState) => state.game.playerTwo.Playmat
  );

  const colorblindPreset = useColorblindPreset();
  const sidePlaymat = isPlayer ? p1Playmat ?? 'aria' : p2Playmat ?? 'volcor';
  const playmat =
    colorblindPreset === COLORBLIND_PRESET.OFF ? sidePlaymat : 'Default';

  const styleToApply = useMemo(
    () => ({ backgroundImage: `url(/playmats/${playmat}.webp)` }),
    [playmat]
  );

  return (
    <div className={styles.playerPlaymat}>
      <div
        className={styles.playmatFill}
        style={styleToApply}
        aria-hidden="true"
      />
      {/* Customise the playmat here */}
      <div
        className={classNames(styles.playerBoard, {
          [styles.mirrored]: mirrored
        })}
      >
        <HeadEqZone isPlayer={isPlayer} />
        <PermanentsZone isPlayer={isPlayer} />
        <GraveyardZone isPlayer={isPlayer} />
        <ChestEqZone isPlayer={isPlayer} />
        <ArmsEqZone isPlayer={isPlayer} />
        <WeaponLZone isPlayer={isPlayer} />
        <HeroZone isPlayer={isPlayer} />
        <WeaponRZone isPlayer={isPlayer} />
        <PitchZone isPlayer={isPlayer} />
        <DeckZone isPlayer={isPlayer} />
        <LegsEqZone isPlayer={isPlayer} />
        <ArsenalZone isPlayer={isPlayer} />
        <ZoneCounts isPlayer={isPlayer} />
        <BanishZone isPlayer={isPlayer} />
        {inGrid}
      </div>
      {children}
    </div>
  );
}
