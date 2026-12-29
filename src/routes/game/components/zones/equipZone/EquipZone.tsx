import React from 'react';
import { useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import Displayrow from 'interface/Displayrow';
import CardDisplay from '../../elements/cardDisplay/CardDisplay';
import DestroyAnimation from '../../elements/destroyAnimation/DestroyAnimation';
import StackCount from '../../elements/stackCount/StackCount';
import ValueChip from '../../elements/valueChip/ValueChip';
import {
  EquipDestroySlot,
  useEquipDestroy,
  useZonePlayerID
} from '../../elements/destroyAnimation/useEquipDestroy';
import styles from './EquipZone.module.css';
import { useTranslation } from 'react-i18next';

export interface EquipZoneProps extends Displayrow {
  slot: Extract<EquipDestroySlot, 'Head' | 'Chest' | 'Arms' | 'Legs'>;
  zoneClassName: string;
}

export const EquipZone = React.memo(
  ({ isPlayer, slot, zoneClassName }: EquipZoneProps) => {
    const { t } = useTranslation();

    const cardToDisplay = useAppSelector((state: RootState) =>
      isPlayer
        ? state.game.playerOne[`${slot}Eq`]
        : state.game.playerTwo[`${slot}Eq`]
    );
    const destroy = useEquipDestroy(slot, isPlayer);
    const zonePlayerID = useZonePlayerID(!!isPlayer);

    const subcardCount = cardToDisplay?.subcards?.length ?? 0;

    return (
      <div
        className={zoneClassName}
        data-anim-anchor="equipment"
        data-player={zonePlayerID}
        data-slot={slot}
      >
        {cardToDisplay === undefined ? (
          t(`ZONES.${slot.toUpperCase()}`)
        ) : (
          <>
            <CardDisplay card={cardToDisplay} isPlayer={isPlayer}>
              <ValueChip card={cardToDisplay} />
            </CardDisplay>
            {subcardCount > 0 && (
              <StackCount
                count={subcardCount}
                className={styles.subcardCounter}
                title={t('ZONES.CARDS_UNDERNEATH', { count: subcardCount })}
              />
            )}
          </>
        )}
        {destroy && (
          <DestroyAnimation
            key={`equipDestroyAnim-${destroy.id}`}
            cardNumber={destroy.cardNumber}
            isPlayer={isPlayer}
          />
        )}
      </div>
    );
  }
);

export default EquipZone;
