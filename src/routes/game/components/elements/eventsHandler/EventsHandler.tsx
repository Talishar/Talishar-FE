import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import useGameSound from 'hooks/useGameSound';
import usePriorityNotification from 'hooks/usePriorityNotification';
import { PROCESS_INPUT } from 'appConstants';
import { getGameInfo, submitButton } from 'features/game/GameSlice';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'react-hot-toast';
import shuffleSound from 'sounds/shuffle.m4a';
import prioritySound from 'sounds/prioritySound.wav';
import {
  GiDiceSixFacesFive,
  GiDiceSixFacesFour,
  GiDiceSixFacesOne,
  GiDiceSixFacesSix,
  GiDiceSixFacesThree,
  GiDiceSixFacesTwo
} from 'react-icons/gi';
import { shallowEqual } from 'react-redux';
import { Toast } from 'react-hot-toast';
import styles from './EventsHandler.module.css';
import { useTranslation } from 'react-i18next';
import MovementEventCard, {
  MOVEMENT_TOAST_OPTIONS,
  MovementEventType
} from './MovementEventCard';

const DismissibleToast = ({
  t,
  children
}: {
  t: Toast;
  children: React.ReactNode;
}) => {
  const { t: tr } = useTranslation();
  return (
    <div
      className={styles.card}
      onClick={() => toast.dismiss(t.id)}
      role="button"
      tabIndex={0}
      title={tr('EVENTS.DISMISS')}
    >
      {children}
    </div>
  );
};
import {
  setShuffling,
  setAddBotDeck,
  setClashReveal,
  setDeckPeek,
  setHeroTransform,
  setArsenalFlip,
  setArsenalDestroy,
  setEquipDestroy,
  clearEquipDestroy
} from 'features/game/GameSlice';
import { DESTROY_ANIMATION_DURATION } from '../destroyAnimation/DestroyAnimation';
import {
  getBottomPlayerID,
  normalizeEquipSlot
} from '../destroyAnimation/useEquipDestroy';

// Each destroyed slot animates independently, so every event gets its own
// handle to clear once its animation is done.
let nextEquipDestroyId = 0;

enum ModalType {
  RequestChat = 0,
  RequestUndo = 1,
  RequestThisTurnUndo = 2,
  RequestLastTurnUndo = 3,
  RequestChainLinkUndo = 4,
  RequestDraw = 5
}

const parseCardEvent = (
  eventValue: string | undefined,
  viewerPlayerID: number
): { cardNumber: string; isPlayer: boolean | undefined } => {
  const raw = eventValue ?? '';
  const colonIndex = raw.indexOf(':');
  if (colonIndex === -1) return { cardNumber: raw, isPlayer: undefined };
  const eventPlayerID = parseInt(raw.slice(0, colonIndex));
  const viewerID = getBottomPlayerID(viewerPlayerID);
  return {
    cardNumber: raw.slice(colonIndex + 1),
    isPlayer: Number.isNaN(eventPlayerID)
      ? undefined
      : eventPlayerID === viewerID
  };
};

export const EventsHandler = React.memo(() => {
  const { t } = useTranslation();
  const events = useAppSelector(
    (state: RootState) => state.game.events,
    shallowEqual
  );
  const lastProcessedEventsRef = React.useRef<typeof events>(undefined);

  const [showModal, setShowModal] = useState(false);
  const [modal, setModal] = useState('');
  const [modalType, setModalType] = useState(ModalType.RequestChat);
  const { playerID, isReplay } = useAppSelector(getGameInfo, shallowEqual);
  const hasPriority = useAppSelector(
    (state: RootState) => state.game.hasPriority
  );
  const [playShuffleSound, isShuffleSoundOff] = useGameSound(
    shuffleSound,
    'shuffle'
  );
  const [playPrioritySound, isPrioritySoundOff] = useGameSound(
    prioritySound,
    'priority'
  );
  usePriorityNotification();
  const dispatch = useAppDispatch();

  const isRequestModal = (type: ModalType) =>
    type === ModalType.RequestUndo ||
    type === ModalType.RequestThisTurnUndo ||
    type === ModalType.RequestLastTurnUndo ||
    type === ModalType.RequestChainLinkUndo ||
    type === ModalType.RequestDraw;

  useEffect(() => {
    const link = document.getElementById('favicon') as HTMLLinkElement;
    if (showModal && isRequestModal(modalType)) {
      if (!isPrioritySoundOff) playPrioritySound();
      if (link) link.href = '/images/priorityGreen.ico';
    } else if (!showModal && link) {
      // Restore favicon to whatever PassTurnDisplay would show
      link.href =
        hasPriority && playerID !== 3
          ? '/images/priorityGreen.ico'
          : '/images/priorityGrey.ico';
    }
  }, [
    showModal,
    modalType,
    isPrioritySoundOff,
    playPrioritySound,
    hasPriority,
    playerID
  ]);

  const clickYes = (e: any) => {
    e.preventDefault();
    setShowModal(false);
    if (modalType == ModalType.RequestUndo)
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.CONFIRM_UNDO } }));
    else if (modalType == ModalType.RequestThisTurnUndo)
      dispatch(
        submitButton({ button: { mode: PROCESS_INPUT.CONFIRM_THIS_TURN_UNDO } })
      );
    else if (modalType == ModalType.RequestLastTurnUndo)
      dispatch(
        submitButton({ button: { mode: PROCESS_INPUT.CONFIRM_LAST_TURN_UNDO } })
      );
    else if (modalType == ModalType.RequestChainLinkUndo)
      dispatch(
        submitButton({
          button: { mode: PROCESS_INPUT.CONFIRM_CHAIN_LINK_UNDO }
        })
      );
    else if (modalType == ModalType.RequestDraw)
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.ACCEPT_DRAW } }));
    else
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.ENABLE_CHAT } }));
  };

  const clickNo = (e: any) => {
    e.preventDefault();
    setShowModal(false);
    if (
      modalType == ModalType.RequestUndo ||
      modalType == ModalType.RequestThisTurnUndo ||
      modalType == ModalType.RequestLastTurnUndo ||
      modalType == ModalType.RequestChainLinkUndo
    )
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.DECLINE_UNDO } }));
    else if (modalType == ModalType.RequestDraw)
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.DECLINE_DRAW } }));
    else
      dispatch(submitButton({ button: { mode: PROCESS_INPUT.DECLINE_CHAT } }));
  };

  useEffect(() => {
    if (events && events !== lastProcessedEventsRef.current) {
      lastProcessedEventsRef.current = events;
      const CLASH_DISPLAY_DURATION = 7600;
      const CLASH_FIRST_DURATION = 3600;

      // Group CLASH events into rounds due to Trounce double clash and similar effects
      const clashRounds: Array<
        Array<{ playerId: number; cardNumber: string }>
      > = [];
      {
        let currentRound: Array<{ playerId: number; cardNumber: string }> = [];
        const seenPlayers = new Set<number>();
        for (const event of events) {
          if (event.eventType !== 'CLASH') continue;
          const [pid, card] = (event.eventValue ?? '').split(':');
          const playerId = parseInt(pid);
          if (seenPlayers.has(playerId)) {
            clashRounds.push(currentRound);
            currentRound = [];
            seenPlayers.clear();
          }
          currentRound.push({ playerId, cardNumber: card });
          seenPlayers.add(playerId);
        }
        if (currentRound.length > 0) clashRounds.push(currentRound);
      }

      const hasMultipleRounds = clashRounds.length > 1;
      let cumulativeDelay = 0;
      clashRounds.forEach((round, roundIndex) => {
        const isLastRound = roundIndex === clashRounds.length - 1;
        const displayDuration =
          hasMultipleRounds && !isLastRound
            ? CLASH_FIRST_DURATION
            : CLASH_DISPLAY_DURATION;
        const startDelay = cumulativeDelay;
        cumulativeDelay += displayDuration;
        setTimeout(() => {
          round.forEach(({ playerId, cardNumber }) => {
            dispatch(setClashReveal({ playerId, cardNumber }));
          });
          if (isLastRound) {
            setTimeout(() => {
              dispatch(setClashReveal({ playerId: null, cardNumber: '' }));
            }, displayDuration);
          }
        }, startDelay);
      });

      for (const event of events) {
        switch (event.eventType) {
          case 'ROLL':
          case 'SCABSKIN_ROLL':
            toast(
              (toastInstance) => (
                <DismissibleToast t={toastInstance}>
                  {t('EVENTS.DIE_ROLLED')}
                  <div className={styles.die}>
                    {dieRoll(event.eventValue?.split(':').pop())}
                  </div>
                </DismissibleToast>
              ),
              { duration: 5000 }
            );
            continue;
          case 'REVEAL': {
            const reveal = parseCardEvent(event.eventValue, playerID);
            toast(
              (t) => (
                <MovementEventCard
                  type={event.eventType as MovementEventType}
                  cardNumber={reveal.cardNumber}
                  isPlayer={reveal.isPlayer}
                  onDismiss={() => toast.dismiss(t.id)}
                />
              ),
              MOVEMENT_TOAST_OPTIONS
            );
            continue;
          }
          case 'PEEK': {
            const [viewerID, peekCardNumber, deckOwnerID] = (
              event.eventValue ?? ''
            ).split(':');
            if (
              !peekCardNumber ||
              (!isReplay && parseInt(viewerID) !== playerID)
            )
              continue;
            dispatch(
              setDeckPeek({
                cardNumber: peekCardNumber,
                isPlayer:
                  parseInt(deckOwnerID || viewerID) ===
                  getBottomPlayerID(playerID)
              })
            );
            continue;
          }
          case 'CLASH':
            continue;
          case 'TURNARSENALFACEUP': {
            const arsenalValue = event.eventValue ?? '';
            const [arsenalPlayerID, arsenalCardNumber] =
              arsenalValue.split(':');
            dispatch(
              setArsenalFlip({
                playerId: parseInt(arsenalPlayerID),
                cardNumber: arsenalCardNumber
              })
            );
            requestAnimationFrame(() => {
              setTimeout(() => {
                dispatch(setArsenalFlip({ playerId: null, cardNumber: '' }));
              }, 300);
            });
            continue;
          }
          case 'ARSENALDESTROY':
          case 'ARSENALBANISH': {
            const destroyValue = event.eventValue ?? '';
            const [destroyPlayerID, destroyCardNumber] =
              destroyValue.split(':');
            dispatch(
              setArsenalDestroy({
                playerId: parseInt(destroyPlayerID),
                cardNumber: destroyCardNumber
              })
            );
            setTimeout(() => {
              dispatch(setArsenalDestroy({ playerId: null, cardNumber: '' }));
            }, DESTROY_ANIMATION_DURATION);
            continue;
          }
          case 'EQUIPDESTROY': {
            const equipValue = event.eventValue ?? '';
            const [equipPlayerID, equipCardNumber, equipSlot] =
              equipValue.split(':');
            const slot = normalizeEquipSlot(equipSlot ?? '');
            const equipPlayerId = parseInt(equipPlayerID);
            if (!slot || Number.isNaN(equipPlayerId)) continue;
            const id = ++nextEquipDestroyId;
            dispatch(
              setEquipDestroy({
                playerId: equipPlayerId,
                cardNumber: equipCardNumber,
                slot,
                id
              })
            );
            setTimeout(() => {
              dispatch(clearEquipDestroy({ playerId: equipPlayerId, slot, id }));
            }, DESTROY_ANIMATION_DURATION);
            continue;
          }
          case 'DISCARD': {
            const discard = parseCardEvent(event.eventValue, playerID);
            toast(
              (t) => (
                <MovementEventCard
                  type={event.eventType as MovementEventType}
                  cardNumber={discard.cardNumber}
                  isPlayer={discard.isPlayer}
                  onDismiss={() => toast.dismiss(t.id)}
                />
              ),
              MOVEMENT_TOAST_OPTIONS
            );
            continue;
          }
          case 'BANISH': {
            const banish = parseCardEvent(event.eventValue, playerID);
            toast(
              (t) => (
                <MovementEventCard
                  type={event.eventType as MovementEventType}
                  cardNumber={banish.cardNumber}
                  isPlayer={banish.isPlayer}
                  onDismiss={() => toast.dismiss(t.id)}
                />
              ),
              MOVEMENT_TOAST_OPTIONS
            );
            continue;
          }
          case 'SOUL': {
            const soul = parseCardEvent(event.eventValue, playerID);
            toast(
              (t) => (
                <MovementEventCard
                  type={event.eventType as MovementEventType}
                  cardNumber={soul.cardNumber}
                  isPlayer={soul.isPlayer}
                  onDismiss={() => toast.dismiss(t.id)}
                />
              ),
              MOVEMENT_TOAST_OPTIONS
            );
            continue;
          }
          case 'HERO_TRANSFORM': {
            const [transformPlayerID, cardNumber] = (
              event.eventValue ?? ''
            ).split(':');
            const playerId = parseInt(transformPlayerID);
            if (!cardNumber || (playerId !== 1 && playerId !== 2)) continue;
            dispatch(setHeroTransform({ playerId, cardNumber }));
            requestAnimationFrame(() => {
              setTimeout(() => {
                dispatch(setHeroTransform({ playerId: null, cardNumber: '' }));
              }, 2350);
            });
            continue;
          }
          case 'REQUESTCHAT':
            if (
              parseInt(event.eventValue ?? '0') !== playerID &&
              playerID !== 3
            ) {
              setShowModal(true);
              setModalType(ModalType.RequestChat);
              setModal('Do you want to enable chat?');
            }
            continue;
          case 'REQUESTUNDO':
            if (
              parseInt(event.eventValue ?? '0') !== playerID &&
              playerID !== 3
            ) {
              setShowModal(true);
              setModalType(ModalType.RequestUndo);
              setModal(
                'Do you want to allow the opponent to undo their last action?'
              );
            }
            continue;
          case 'REQUESTTHISTURNUNDO':
            if (
              parseInt(event.eventValue ?? '0') !== playerID &&
              playerID !== 3
            ) {
              setShowModal(true);
              setModalType(ModalType.RequestThisTurnUndo);
              setModal('Do you want to allow the opponent to undo this turn?');
            }
            continue;
          case 'REQUESTLASTTURNUNDO':
            if (parseInt(event.eventValue ?? '0') !== playerID) {
              setShowModal(true);
              setModalType(ModalType.RequestLastTurnUndo);
              setModal(
                'Do you want to allow the opponent to revert to last turn?'
              );
            }
            continue;
          case 'REQUESTCHAINLINKUNDO':
            if (
              parseInt(event.eventValue ?? '0') !== playerID &&
              playerID !== 3
            ) {
              setShowModal(true);
              setModalType(ModalType.RequestChainLinkUndo);
              setModal(
                'Do you want to allow the opponent to revert to the start of the chain link?'
              );
            }
            continue;
          case 'REQUESTDRAW':
            if (
              parseInt(event.eventValue ?? '0') !== playerID &&
              playerID !== 3
            ) {
              setShowModal(true);
              setModalType(ModalType.RequestDraw);
              setModal(
                'Your opponent is offering to end the game as a draw. No stats will be reported.'
              );
            }
            continue;
          case 'UNDODENIEDNOTICE':
            if (parseInt(event.eventValue ?? '0') === playerID) {
              toast.error(t('EVENTS.UNDO_DENIED_LIMIT'), { duration: 5000 });
            }
            continue;
          case 'SHUFFLE': {
            const PlayerShuffling =
              event.eventValue !== undefined
                ? parseInt(event.eventValue)
                : null;

            if (!isShuffleSoundOff) {
              playShuffleSound();
            }
            dispatch(
              setShuffling({ playerId: PlayerShuffling, isShuffling: true })
            );
            requestAnimationFrame(() => {
              setTimeout(() => {
                dispatch(setShuffling({ playerId: null, isShuffling: false }));
              }, 1000);
            });
            continue;
          }
          case 'ADDBOTDECK': {
            const PlayerAddingCard =
              event.eventValue !== undefined
                ? parseInt(event.eventValue.split(',')[0])
                : null;
            const CardToAdd =
              event.eventValue !== undefined
                ? event.eventValue.split(',')[1]
                : '';
            const animated = events.some((e) => {
              const parts = (e.eventValue ?? '').split(':');
              return (
                e.eventType === 'DECK_PUT' &&
                parts[5] === 'BOTTOM' &&
                Number(parts[4]) === PlayerAddingCard
              );
            });
            if (animated) continue;
            dispatch(
              setAddBotDeck({
                playerId: PlayerAddingCard,
                cardNumber: CardToAdd
              })
            );
            requestAnimationFrame(() => {
              setTimeout(() => {
                dispatch(setAddBotDeck({ playerId: null, cardNumber: '' }));
              }, 1000);
            });
            continue;
          }
          default:
            continue;
        }
      }
    }
  }, [
    events,
    dispatch,
    playerID,
    isReplay,
    isShuffleSoundOff,
    playShuffleSound
  ]);

  if (showModal) {
    const isDrawOffer = modalType === ModalType.RequestDraw;
    const modalTitle = isDrawOffer
      ? t('EVENTS.DRAW_OFFER')
      : isRequestModal(modalType)
      ? t('EVENTS.UNDO_REQUEST')
      : null;
    return (
      <>
        {createPortal(
          <dialog
            open
            className={`${styles.modal} ${isDrawOffer ? styles.drawOffer : ''}`}
          >
            <div className={styles.container}>
              {modalTitle && (
                <div className={styles.dialogTitle}>{modalTitle}</div>
              )}
              <div className={styles.dialogHeader}>
                {modal}
              </div>
              <div className={styles.dialogFooter}>
                <button
                  onClick={clickYes}
                  className={isDrawOffer ? styles.acceptDraw : undefined}
                >
                  {isDrawOffer ? t('EVENTS.ACCEPT_DRAW') : t('GAME_LOBBY.YES')}
                </button>
                <button onClick={clickNo}>
                  {isDrawOffer ? t('EVENTS.DECLINE') : t('GAME_LOBBY.NO')}
                </button>
              </div>
            </div>
          </dialog>,
          document.body
        )}
      </>
    );
  }
  return null;
});

const dieRoll = (rolled: string | undefined) => {
  let fragment = <p>{rolled}</p>;
  fragment = rolled === '1' ? <GiDiceSixFacesOne /> : fragment;
  fragment = rolled === '2' ? <GiDiceSixFacesTwo /> : fragment;
  fragment = rolled === '3' ? <GiDiceSixFacesThree /> : fragment;
  fragment = rolled === '4' ? <GiDiceSixFacesFour /> : fragment;
  fragment = rolled === '5' ? <GiDiceSixFacesFive /> : fragment;
  fragment = rolled === '6' ? <GiDiceSixFacesSix /> : fragment;
  return <>{fragment}</>;
};

EventsHandler.displayName = 'EventsHandler';
export default EventsHandler;
