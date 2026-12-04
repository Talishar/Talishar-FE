import React, { useCallback, useEffect, useRef } from 'react';
import { useAppSelector, useAppDispatch } from 'app/Hooks';
import { RootState } from 'app/Store';
import Displayrow from 'interface/Displayrow';
import CardDisplay from '../../elements/cardDisplay/CardDisplay';
import FloatingPopup from '../../elements/floatingPopup/FloatingPopup';
import { Card } from 'features/Card';
import {
  removeDamagePopup,
  addDamagePopup,
  addHealingPopup,
  removeHealingPopup
} from 'features/game/GameSlice';
import { selectIsP2View } from 'features/game/perspective';
import HeroTransformEventCard from '../../elements/eventsHandler/HeroTransformEventCard';
import HeroVideo from '../../elements/heroVideo/HeroVideo';
import { useZonePlayerID } from '../../elements/destroyAnimation/useEquipDestroy';
import styles from './HeroZone.module.css';

const NO_POPUPS: never[] = [];

export const HeroZone = React.memo((prop: Displayrow) => {
  const { isPlayer } = prop;
  const dispatch = useAppDispatch();
  const isP2View = useAppSelector(selectIsP2View);
  const zonePlayerID = useZonePlayerID(!!isPlayer);
  const previousHealthRef = useRef<number | undefined>();
  const flipping = useAppSelector(
    (state: RootState) =>
      !!state.game.heroFlip?.flips.some((f) => f.player === zonePlayerID)
  );

  const cardToDisplay = useAppSelector((state: RootState) =>
    isPlayer ? state.game.playerOne.Hero : state.game.playerTwo.Hero
  );

  const soulCards = useAppSelector((state: RootState) =>
    isPlayer ? state.game.playerOne.Soul : state.game.playerTwo.Soul
  );

  const heroVideo = React.useMemo(
    () => <HeroVideo isPlayer={isPlayer} />,
    [isPlayer]
  );

  const cardWithSoul = React.useMemo(() => {
    if (!cardToDisplay) return cardToDisplay;
    const soulSubcards = soulCards?.map((c: Card) => c.cardNumber) ?? [];
    if (soulSubcards.length === 0) return cardToDisplay;
    return { ...cardToDisplay, subcards: soulSubcards };
  }, [cardToDisplay, soulCards]);

  const transformCard = useAppSelector((state: RootState) => {
    const viewerPlayerID = state.game.gameInfo.playerID;
    const displayedPlayerID =
      viewerPlayerID === 1 || viewerPlayerID === 2
        ? isPlayer
          ? viewerPlayerID
          : 3 - viewerPlayerID
        : isPlayer
        ? 1
        : 2;

    return displayedPlayerID === 1
      ? state.game.heroTransformP1Card
      : state.game.heroTransformP2Card;
  });
  const transformTrigger = useAppSelector(
    (state: RootState) => state.game.heroTransformTrigger
  );

  // Use the same logic as HealthDisplay/TurnWidget - isPlayer determines the health
  const health = useAppSelector((state: RootState) =>
    isPlayer ? state.game.playerOne.Health : state.game.playerTwo.Health
  );

  const damagePopups = useAppSelector((state: RootState) => {
    const popups = isPlayer
      ? state.game.damagePopups?.playerOne
      : state.game.damagePopups?.playerTwo;
    return Array.isArray(popups) ? popups : NO_POPUPS;
  });

  const healingPopups = useAppSelector((state: RootState) => {
    const popups = isPlayer
      ? state.game.healingPopups?.playerOne
      : state.game.healingPopups?.playerTwo;
    return Array.isArray(popups) ? popups : NO_POPUPS;
  });

  // Track health changes and spawn damage/healing popups
  useEffect(() => {
    if (previousHealthRef.current !== undefined && health !== undefined) {
      const healthDifference = previousHealthRef.current - health;
      if (healthDifference > 0) {
        dispatch(
          addDamagePopup({
            isPlayer,
            amount: healthDifference
          })
        );
      } else if (healthDifference < 0) {
        dispatch(
          addHealingPopup({
            isPlayer,
            amount: Math.abs(healthDifference)
          })
        );
      }
    }
    previousHealthRef.current = health;
  }, [health, dispatch, isPlayer]);

  const handleDamagePopupComplete = useCallback(
    (id: string) => {
      dispatch(removeDamagePopup({ isPlayer, id }));
    },
    [dispatch, isPlayer]
  );

  const handleHealingPopupComplete = useCallback(
    (id: string) => {
      dispatch(removeHealingPopup({ isPlayer, id }));
    },
    [dispatch, isPlayer]
  );

  return (
    <div
      className={styles.heroZone}
      data-fan-unhover-anchor={isPlayer !== isP2View ? '' : undefined}
      data-anim-anchor="hero"
      data-player={zonePlayerID}
      data-hero-flip={zonePlayerID}
      style={flipping ? { visibility: 'hidden' } : undefined}
    >
      {transformCard ? (
        <HeroTransformEventCard
          key={`heroTransform-${transformTrigger}`}
          cardNumber={transformCard}
        >
          <CardDisplay
            card={cardWithSoul}
            isPlayer={isPlayer}
            artOverlay={heroVideo}
          />
        </HeroTransformEventCard>
      ) : (
        <CardDisplay
          card={cardWithSoul}
          isPlayer={isPlayer}
          artOverlay={heroVideo}
        />
      )}
      {damagePopups.map((popup) => (
        <FloatingPopup
          key={popup.id}
          id={popup.id}
          amount={popup.amount}
          variant="damage"
          onComplete={handleDamagePopupComplete}
        />
      ))}
      {healingPopups.map((popup) => (
        <FloatingPopup
          key={popup.id}
          id={popup.id}
          amount={popup.amount}
          variant="healing"
          onComplete={handleHealingPopupComplete}
        />
      ))}
    </div>
  );
});

HeroZone.displayName = 'HeroZone';

export default HeroZone;
