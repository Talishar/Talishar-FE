import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLanguageSelector } from 'hooks/useLanguageSelector';
import CardImage from '../cardImage/CardImage';
import styles from './CardPortal.module.css';
import { clearCardPreview, useCardPreview } from './cardPreviewStore';
import {
  getDoubleFacedCardNumber,
  getViseraiMarvelBackFaceImageId
} from './constants';
import classNames from 'classnames';
import useWindowDimensions from 'hooks/useWindowDimensions';
import {
  CARD_IMAGES_PATH,
  DEFAULT_LANGUAGE,
  getCollectionCardImagePath
} from 'utils';
import { useCookieString } from 'utils/cookieStore';
import { createPortal } from 'react-dom';
import { isMeldCard } from 'constants/meldCards';
import CardKeywordStrip from './CardKeywordStrip';
import { useTranslation } from 'react-i18next';
import { MdArrowBack, MdArrowForward, MdClose } from 'react-icons/md';
import { useAppSelector } from 'app/Hooks';
import type { RootState } from 'app/Store';
import { DISABLE_ALT_ARTS } from 'features/options/constants';
import { useMediaQuery } from 'hooks/useMediaQuery';
import {
  AttackEffectsPanel,
  AttackEffectsSheet
} from '../attackEffects/AttackEffects';

const popUpGap = 130;
const viewportPadding = 12;
const NO_NUDGE = { x: 0, y: 0 };

// Shift needed to bring [start, end] inside the viewport, keeping the start
// visible when the preview is larger than the viewport.
const fitOffset = (start: number, end: number, size: number): number => {
  if (start < viewportPadding) return viewportPadding - start;
  if (end > size - viewportPadding) {
    return Math.max(size - viewportPadding - end, viewportPadding - start);
  }
  return 0;
};

function CardDetails({
  src,
  containerClass,
  containerStyle,
  isOpponent,
  isMeld,
  cardNumber,
  showKeywords = true
}: {
  src: string;
  containerClass?: string;
  containerStyle?: Record<string, string>;
  isOpponent?: boolean;
  isMeld?: boolean;
  cardNumber?: string;
  showKeywords?: boolean;
}) {
  const containerClassName = classNames(
    containerClass != null
      ? containerClass
      : classNames(styles.defaultPos, styles.popUp),
    { [styles.meldWrap]: isMeld }
  );
  return (
    <div className={containerClassName} style={containerStyle}>
      <div className={styles.popUpInside}>
        <CardImage
          src={src}
          className={classNames(styles.img, { [styles.meldImg]: isMeld })}
          isOpponent={isOpponent}
          preferEnglishArt
          eager
        />
      </div>
      {showKeywords && <CardKeywordStrip cardNumber={cardNumber} />}
    </div>
  );
}

function getSrcs({
  locale,
  cardNumber,
  originalHeroCardNumber,
  originalHeroAltArtPath
}: {
  locale: string;
  cardNumber: string;
  originalHeroCardNumber?: string;
  originalHeroAltArtPath?: string;
}): Array<string> {
  const cardNumbers = [cardNumber];
  const doubleFacedCardNumber = getDoubleFacedCardNumber(
    cardNumber,
    originalHeroCardNumber
  );
  if (doubleFacedCardNumber != null) {
    cardNumbers.push(doubleFacedCardNumber);
  }
  const marvelBackFaceImageId = getViseraiMarvelBackFaceImageId(
    originalHeroCardNumber,
    originalHeroAltArtPath
  );

  return cardNumbers.map((currentCardNumber) => {
    if (
      marvelBackFaceImageId &&
      ['viserai_usurper', 'IAR506'].includes(currentCardNumber)
    ) {
      return getCollectionCardImagePath({
        path: CARD_IMAGES_PATH,
        locale: DEFAULT_LANGUAGE,
        cardNumber: marvelBackFaceImageId
      });
    }

    return getCollectionCardImagePath({
      path: CARD_IMAGES_PATH,
      locale,
      cardNumber: currentCardNumber
    });
  });
}

function MobileCardPreview({
  src,
  dfcSrc,
  cardNumber,
  dfcCardNumber,
  isOpponent,
  isMeld,
  effectsLink
}: {
  src: string;
  dfcSrc?: string;
  cardNumber: string;
  dfcCardNumber?: string;
  isOpponent?: boolean;
  isMeld: boolean;
  effectsLink?: number;
}) {
  const { t } = useTranslation();
  const [showOtherFace, setShowOtherFace] = useState(false);
  const isDFC = dfcSrc != null;
  const activeSrc = showOtherFace && dfcSrc ? dfcSrc : src;
  const otherSrc = showOtherFace ? src : dfcSrc;
  const activeCardNumber =
    showOtherFace && dfcCardNumber ? dfcCardNumber : cardNumber;
  const faceButton = isDFC ? (
    <button
      type="button"
      className={styles.mobileFaceButton}
      onClick={() => setShowOtherFace((previous) => !previous)}
      aria-label={t('CARD_PORTAL.SHOW_OTHER_FACE')}
    >
      {showOtherFace ? (
        <MdArrowBack aria-hidden="true" />
      ) : (
        <MdArrowForward aria-hidden="true" />
      )}
      <span>{t('CARD_PORTAL.SHOW_OTHER_FACE')}</span>
      <span className={styles.mobileFaceCount}>
        {showOtherFace ? '2 / 2' : '1 / 2'}
      </span>
    </button>
  ) : null;

  if (effectsLink !== undefined) {
    return (
      <AttackEffectsSheet
        linkIndex={effectsLink}
        onClose={() => clearCardPreview()}
        card={
          <>
            <CardDetails
              key={activeSrc}
              src={activeSrc}
              containerClass={styles.sheetCard}
              isOpponent={isOpponent}
              cardNumber={activeCardNumber}
              showKeywords={false}
            />
            {faceButton}
          </>
        }
        notes={<CardKeywordStrip cardNumber={activeCardNumber} />}
      />
    );
  }

  return (
    <div
      className={styles.mobileBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) clearCardPreview();
      }}
    >
      <div
        className={styles.mobileDialog}
        role="dialog"
        aria-modal="true"
        aria-label={t('PLAYER_INPUT.CLOSE_POPUP')}
      >
        <button
          type="button"
          className={styles.mobileCloseButton}
          aria-label={t('PLAYER_INPUT.CLOSE_POPUP')}
          onClick={() => clearCardPreview()}
        >
          <MdClose aria-hidden="true" />
        </button>
        <div className={styles.mobileCardGroup}>
          {otherSrc && (
            <div className={styles.mobileCardBehind} aria-hidden="true">
              <CardImage
                src={otherSrc}
                className={styles.img}
                isOpponent={isOpponent}
                preferEnglishArt
                eager
              />
            </div>
          )}
          <CardDetails
            key={activeSrc}
            src={activeSrc}
            containerClass={styles.popUp}
            isOpponent={isOpponent}
            isMeld={isMeld && !showOtherFace}
            showKeywords={false}
          />
        </div>
        {faceButton}
        <CardKeywordStrip cardNumber={activeCardNumber} />
      </div>
    </div>
  );
}

export default function CardPortal() {
  const popup = useCardPreview();
  const hoverImageSize = Number(useCookieString('hoverImageSize')) || 1;
  const { getLanguage } = useLanguageSelector();
  const [windowWidth, windowHeight] = useWindowDimensions();
  const canShowEffects = useMediaQuery(
    '(hover: hover) and (orientation: landscape)'
  );
  const originalHeroCardNumber = useAppSelector((state: RootState) =>
    popup?.isOpponent
      ? state.game.gameInfo.opponentHeroCardNumber
      : state.game.gameInfo.yourHeroCardNumber
  );
  const originalHeroAltArts = useAppSelector((state: RootState) =>
    popup?.isOpponent
      ? state.game.gameInfo.opponentAltArts
      : state.game.gameInfo.altArts
  );
  const altArtsDisabled = useAppSelector(
    (state: RootState) =>
      String(state.settings?.entities?.[DISABLE_ALT_ARTS]?.value) === '1'
  );
  const originalHeroAltArtPath = useMemo(() => {
    if (altArtsDisabled || !originalHeroCardNumber) return undefined;

    for (
      let index = (originalHeroAltArts?.length ?? 0) - 1;
      index >= 0;
      index -= 1
    ) {
      const altArt = originalHeroAltArts?.[index];
      if (altArt?.cardId === originalHeroCardNumber) return altArt.altPath;
    }

    return undefined;
  }, [altArtsDisabled, originalHeroAltArts, originalHeroCardNumber]);

  // useMemo must come before any early return (rules of hooks).
  // getSrcs only recomputes when the hovered card changes, not on every mouse-position update.
  const cardNumber = popup?.popupCard?.cardNumber;
  const isMeld = isMeldCard(cardNumber);
  const [src, dfcSrc] = useMemo(
    () =>
      cardNumber
        ? getSrcs({
            locale: getLanguage(),
            cardNumber,
            originalHeroCardNumber,
            originalHeroAltArtPath
          })
        : (['', undefined] as const),
    [cardNumber, getLanguage, originalHeroAltArtPath, originalHeroCardNumber]
  );

  // The anchored position ignores the preview's real size (meld cards, the
  // keyword strip, hover scale), so measure it and nudge it back on screen.
  // Portrait previews are centred by CSS instead.
  const containerRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(NO_NUDGE);
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (container === null || windowHeight >= windowWidth) {
      setNudge(NO_NUDGE);
      return;
    }
    const children = Array.from(container.children);
    const fit = () => {
      let top = Infinity;
      let bottom = -Infinity;
      let left = Infinity;
      let right = -Infinity;
      for (const child of children) {
        const rect = child.getBoundingClientRect();
        top = Math.min(top, rect.top);
        bottom = Math.max(bottom, rect.bottom);
        left = Math.min(left, rect.left);
        right = Math.max(right, rect.right);
      }
      setNudge((previous) => {
        const x = Math.round(
          fitOffset(left - previous.x, right - previous.x, windowWidth)
        );
        const y = Math.round(
          fitOffset(top - previous.y, bottom - previous.y, windowHeight)
        );
        return x === previous.x && y === previous.y ? previous : { x, y };
      });
    };
    fit();
    // Images and the keyword strip can finish loading after this render.
    const observer = new ResizeObserver(fit);
    for (const child of children) observer.observe(child);
    return () => observer.disconnect();
  }, [popup, src, dfcSrc, windowWidth, windowHeight, hoverImageSize]);

  if (
    popup === undefined ||
    popup.popupOn === false ||
    popup.popupCard === undefined
  ) {
    return null;
  }

  const isDFC = dfcSrc != null;

  if (popup.presentation === 'mobile-modal') {
    return createPortal(
      <MobileCardPreview
        key={popup.popupCard.cardNumber}
        src={src}
        dfcSrc={dfcSrc}
        cardNumber={popup.popupCard.cardNumber}
        dfcCardNumber={getDoubleFacedCardNumber(
          popup.popupCard.cardNumber,
          originalHeroCardNumber
        )}
        isOpponent={popup.isOpponent}
        isMeld={isMeld}
        effectsLink={popup.effectsLink}
      />,
      document.body
    );
  }

  if (popup.xCoord === undefined || popup.yCoord === undefined) {
    return createPortal(
      <CardDetails src={src} isMeld={isMeld} cardNumber={cardNumber} />,
      document.body
    );
  }

  const popUpStyle: Record<string, string> = {};

  if (isDFC) {
    const cardWidth = windowHeight * 0.5 * hoverImageSize * 0.7166;
    const reverseFaceOffset = windowHeight * 0.38 * hoverImageSize;
    const preferredLeft =
      popup.xCoord > windowWidth / 2
        ? popup.xCoord - popUpGap * hoverImageSize - cardWidth
        : popup.xCoord + popUpGap * hoverImageSize * 3.5;
    const minLeft = reverseFaceOffset + viewportPadding;
    const maxLeft = Math.max(
      minLeft,
      windowWidth - cardWidth - viewportPadding
    );
    const clampedLeft = Math.min(Math.max(preferredLeft, minLeft), maxLeft);

    popUpStyle.left = clampedLeft.toString() + 'px';
  } else {
    // For single cards, use the existing logic to position left or right of cursor
    if (popup.xCoord > windowWidth / 2) {
      popUpStyle.right =
        (windowWidth - (popup.xCoord - popUpGap * hoverImageSize)).toString() +
        'px';
    } else {
      popUpStyle.left =
        (popup.xCoord + popUpGap * hoverImageSize).toString() + 'px';
    }
  }

  if (popup.yCoord < windowHeight / 2) {
    popUpStyle.top = ((popup.yCoord + popUpGap) / 2).toString() + 'px';
  } else {
    if (hoverImageSize < 1.1) {
      popUpStyle.bottom = (windowHeight - popup.yCoord).toString() + 'px';
    } else {
      popUpStyle.bottom = '10vh';
    }
  }

  const effectsLink = canShowEffects ? popup.effectsLink : undefined;

  return createPortal(
    <div
      ref={containerRef}
      className={classNames(styles.popUpContainer, {
        [styles.withEffects]: effectsLink !== undefined,
        [styles.effectsOnLeft]: popUpStyle.right !== undefined
      })}
      style={{ ...popUpStyle, translate: `${nudge.x}px ${nudge.y}px` }}
    >
      {isDFC && (
        <CardDetails
          src={dfcSrc}
          containerClass={classNames(styles.popUp, styles.doubleFacedCard)}
          isOpponent={popup.isOpponent}
          showKeywords={false}
        />
      )}
      <CardDetails
        src={src}
        containerClass={styles.popUp}
        containerStyle={popUpStyle}
        isOpponent={popup.isOpponent}
        isMeld={isMeld}
        cardNumber={cardNumber}
      />
      {effectsLink !== undefined && (
        <AttackEffectsPanel linkIndex={effectsLink} />
      )}
    </div>,
    document.body
  );
}
