import React from 'react';
import { RootState } from 'app/Store';
import Displayrow from 'interface/Displayrow';
import CardDisplay from '../../elements/cardDisplay/CardDisplay';
import { setCardListFocus, clearCardListFocus } from 'features/game/GameSlice';
import styles from './PitchZone.module.css';
import PitchDisplay from '../../elements/pitchDisplay/PitchDisplay';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { PitchEdge, PitchPips, usePitchCost } from './PitchCue';
import { useZonePlayerID } from '../../elements/destroyAnimation/useEquipDestroy';

const PITCH_ANIMATE = { y: 0 };
const PITCH_TRANSITION = { ease: 'easeIn', duration: 0.2 };
const PITCH_EXIT = { opacity: 0 };

const PITCH_CARD_STYLES: React.CSSProperties[] = [
  { top: '0em', zIndex: '-1' },
  { top: '-1.5em', zIndex: '-2' },
  { top: '-3em', zIndex: '-3' },
  { top: '-4.5em', zIndex: '-4' }
];
const PITCH_CARD_INITIALS = [
  { y: '0em' },
  { y: '1.5em' },
  { y: '3em' },
  { y: '4.5em' }
];

function PitchZone(prop: Displayrow) {
  const { isPlayer } = prop;
  const zonePlayerID = useZonePlayerID(isPlayer);
  const { DisplayRow } = prop;
  const dispatch = useAppDispatch();
  const { t } = useTranslation();

  const pitchZone = useAppSelector((state: RootState) =>
    isPlayer ? state.game.playerOne.Pitch : state.game.playerTwo.Pitch
  );

  const cardListFocus = useAppSelector(
    (state: RootState) => state.game.cardListFocus
  );

  const pitchAmount = useAppSelector((state: RootState) =>
    isPlayer
      ? state.game.playerOne.PitchRemaining
      : state.game.playerTwo.PitchRemaining
  );
  const numericPitch = Number(pitchAmount);

  // Pitch cards still flying in from where they were pitched stay invisible
  // until they land, and skip their slide-in so the flight lands where they sit.
  const flyingPitchUIDs = useAppSelector(
    (state: RootState) =>
      state.game.cardPitch?.flights.map((f) => f.targetUID).join(' ') ?? ''
  );

  const owed = usePitchCost(isPlayer, zonePlayerID);
  const chiAmount = useAppSelector((state: RootState) =>
    isPlayer ? Number(state.game.playerOne.ChiRemaining) || 0 : 0
  );
  const showPips = !!owed && chiAmount === 0;

  const noCards =
    pitchZone === undefined ||
    pitchZone.length === 0 ||
    pitchZone[0].cardNumber === 'blankZone';
  const isEmpty = noCards && numericPitch === 0;

  const pitchZoneDisplay = () => {
    const isPlayerPronoun = isPlayer ? 'Your' : "Opponent's";
    const zoneTitle = `${isPlayerPronoun} Pitch`;

    // Check if this zone is already open
    if (cardListFocus?.active && cardListFocus?.name === zoneTitle) {
      // Close it
      dispatch(clearCardListFocus());
    } else {
      // Open it
      dispatch(
        setCardListFocus({
          cardList: pitchZone,
          name: zoneTitle
        })
      );
    }
  };

  const pitchOrder = pitchZone && !isEmpty ? pitchZone.slice(-4).reverse() : [];
  const showLabel =
    isEmpty ||
    (showPips &&
      (pitchZone ?? []).every(
        (card) =>
          !!card.pitchUID && flyingPitchUIDs.split(' ').includes(card.pitchUID)
      ));

  return (
    <div
      className={styles.pitchZone}
      onClick={isEmpty ? undefined : pitchZoneDisplay}
      data-anim-anchor="pitch"
      data-player={zonePlayerID}
    >
      <AnimatePresence>
        {pitchOrder.map((card, ix) => {
          const flying =
            !!card.pitchUID &&
            flyingPitchUIDs.split(' ').includes(card.pitchUID);
          return (
            <motion.div
              style={
                flying
                  ? { ...PITCH_CARD_STYLES[ix], visibility: 'hidden' }
                  : PITCH_CARD_STYLES[ix]
              }
              className={styles.pitchCard}
              data-pitch-uid={card.pitchUID}
              initial={flying ? false : PITCH_CARD_INITIALS[ix]}
              animate={PITCH_ANIMATE}
              transition={PITCH_TRANSITION}
              exit={PITCH_EXIT}
              key={`${card.cardNumber}-${ix}`}
              data-testid="pitch-motion-div"
            >
              <CardDisplay card={card} preventUseOnClick isPlayer={isPlayer} />
            </motion.div>
          );
        })}
      </AnimatePresence>
      <PitchEdge active={!!owed} />
      <div className={styles.cueStack}>
        {showPips && <PitchPips {...owed} />}
        {showLabel && <span>{t('ZONES.PITCH')}</span>}
      </div>
      {!isEmpty && !showPips && (
        <PitchDisplay isPlayer={isPlayer} DisplayRow={DisplayRow} />
      )}
    </div>
  );
}

export default React.memo(PitchZone);
