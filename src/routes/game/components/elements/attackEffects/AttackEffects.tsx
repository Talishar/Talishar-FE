import { ReactNode, SyntheticEvent, useRef } from 'react';
import { createPortal } from 'react-dom';
import { shallowEqual } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { MdChevronRight, MdClose } from 'react-icons/md';
import classNames from 'classnames';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import { DEFAULT_SHORTCUTS } from 'appConstants';
import { useGetPopUpContentQuery } from 'features/api/apiSlice';
import { getGameInfo, showChainLinkSummary } from 'features/game/GameSlice';
import useShortcut from 'hooks/useShortcut';
import { generateCroppedImageUrl } from 'utils/cropImages';
import attackSymbol from '../../../../../img/symbols/symbol-attack.png';
import CardImage from '../cardImage/CardImage';
import styles from './AttackEffects.module.css';

interface AttackEffect {
  Player: number;
  cardID: string;
  Name: string;
  modifier: number;
  type: string;
  keywords: string[];
}

interface AttackEffectRow extends AttackEffect {
  count: number;
}

const HERO_TYPE = 'C';
const POWER_COUNTER = 'POWERCOUNTER';
const SKELETON_ROWS = 4;

const KEYWORD_LABELS: Record<string, string> = {
  dominate: 'ATTACK_EFFECTS.DOMINATE',
  overpower: 'ATTACK_EFFECTS.OVERPOWER',
  goAgain: 'ATTACK_EFFECTS.GO_AGAIN',
  onHit: 'ATTACK_EFFECTS.ON_HIT'
};

const groupEffects = ([base, ...effects]: AttackEffect[]) => {
  if (!base) return { base, effects: [] };
  const rows = new Map<string, AttackEffectRow>();
  for (const effect of effects) {
    const row = rows.get(effect.cardID);
    rows.set(effect.cardID, {
      ...effect,
      modifier: (row?.modifier ?? 0) + effect.modifier,
      keywords: [...new Set([...(row?.keywords ?? []), ...effect.keywords])],
      count: (row?.count ?? 0) + 1
    });
  }
  const own = rows.get(base.cardID);
  rows.delete(base.cardID);
  return { base, effects: own ? [own, ...rows.values()] : [...rows.values()] };
};

const signed = (value: number) => (value > 0 ? `+${value}` : `−${-value}`);

const useAttackEffects = (linkIndex: number) => {
  const { gameID, playerID, authKey } = useAppSelector(
    getGameInfo,
    shallowEqual
  );
  const lastUpdate = useAppSelector(
    (state: RootState) => state.game.gameDynamicInfo.lastUpdate
  );
  return useGetPopUpContentQuery({
    gameID,
    playerID,
    authKey,
    popupType: linkIndex < 0 ? 'attackSummary' : 'chainLinkPopup',
    index: linkIndex,
    lastUpdate
  });
};

const EffectArt = ({
  cardID,
  isOpponent
}: {
  cardID: string;
  isOpponent: boolean;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const drawSmoothly = (event: SyntheticEvent) => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const image = event.target as HTMLImageElement;
    const { naturalWidth, naturalHeight } = image;
    const crop = Math.min(naturalWidth, naturalHeight);
    const pixels = canvas.clientWidth * window.devicePixelRatio;
    const shrunk = Math.round(pixels * 2);
    const size = Math.round(pixels * 3);
    canvas.width = size;
    canvas.height = size;
    context.imageSmoothingQuality = 'high';
    context.drawImage(
      image,
      (naturalWidth - crop) / 2,
      (naturalHeight - crop) / 2,
      crop,
      crop,
      0,
      0,
      shrunk,
      shrunk
    );
    context.drawImage(canvas, 0, 0, shrunk, shrunk, 0, 0, size, size);
  };

  return (
    <span
      className={classNames(styles.art, styles.smoothArt)}
      onLoadCapture={drawSmoothly}
    >
      <CardImage
        src={generateCroppedImageUrl(cardID)}
        isOpponent={isOpponent}
      />
      <canvas ref={canvasRef} aria-hidden="true" />
    </span>
  );
};

const EffectRow = ({
  effect,
  isBase = false
}: {
  effect: AttackEffect & { count?: number };
  isBase?: boolean;
}) => {
  const { t } = useTranslation();
  const playerID = useAppSelector(
    (state: RootState) => state.game.gameInfo.playerID
  );
  const { cardID, modifier, keywords, count = 1 } = effect;
  const isPowerCounter = cardID === POWER_COUNTER;
  const name = isPowerCounter
    ? t('CHAIN_LINK_SUMMARY.POWER_COUNTER_ALT')
    : cardID === ''
    ? t('CHAIN_LINK_SUMMARY.ACTIVE_COMBAT_EFFECTS')
    : effect.type === HERO_TYPE
    ? effect.Name.split(',')[0]
    : effect.Name;

  return (
    <div className={styles.row}>
      {isPowerCounter || cardID === '' ? (
        <img src={attackSymbol} className={styles.art} alt="" />
      ) : (
        <EffectArt
          cardID={cardID}
          isOpponent={effect.Player !== (playerID === 2 ? 2 : 1)}
        />
      )}
      <span className={styles.name}>
        {name}
        {count > 1 && ` ×${count}`}
      </span>
      {keywords.map((keyword) => (
        <span className={styles.keyword} key={keyword}>
          {t(KEYWORD_LABELS[keyword])}
        </span>
      ))}
      {isBase ? (
        <span className={styles.value}>
          {t('ATTACK_EFFECTS.BASE', { value: modifier })}
        </span>
      ) : (
        modifier !== 0 && (
          <span
            className={classNames(
              styles.value,
              modifier > 0 ? styles.positive : styles.negative
            )}
          >
            {signed(modifier)}
          </span>
        )
      )}
    </div>
  );
};

const AttackEffectsSkeleton = () => {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('CHAIN_LINK_SUMMARY.LOADING')}>
      <div className={styles.header}>
        <span>{t('ATTACK_EFFECTS.POWER')}</span>
        <span className={classNames(styles.bone, styles.boneTotal)} />
      </div>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div className={styles.row} key={index} aria-hidden="true">
          <span className={classNames(styles.bone, styles.art)} />
          <span className={styles.name}>
            <span className={classNames(styles.bone, styles.boneName)} />
          </span>
          <span className={classNames(styles.bone, styles.boneValue)} />
        </div>
      ))}
    </div>
  );
};

const AttackEffectsList = ({
  linkIndex,
  onResultClick
}: {
  linkIndex: number;
  onResultClick?: () => void;
}) => {
  const { t } = useTranslation();
  const { data, isError } = useAttackEffects(linkIndex);
  if (!data && !isError) return <AttackEffectsSkeleton />;
  if (!data?.Effects) {
    return (
      <div className={styles.status}>{t('CHAIN_LINK_SUMMARY.LOAD_FAILED')}</div>
    );
  }

  const { base, effects } = groupEffects(data.Effects);
  const total = Number(data.TotalAttack) || 0;

  let result = null;
  if (linkIndex >= 0) {
    const damage = Number(data.TotalDamageDealt) || 0;
    const blocks = (
      data.Cards as { Player: number; modifier: number }[]
    ).filter((card) => Number(card.Player) !== Number(data.AttackingPlayerID));
    const amount = blocks.length
      ? blocks.reduce((sum, card) => sum + (Number(card.modifier) || 0), 0)
      : Math.max(0, total - damage);
    const key = blocks.length ? 'BLOCKED' : 'PREVENTED';
    const content = (
      <>
        <span>
          {amount > 0 ? t(`ATTACK_EFFECTS.${key}`, { total, amount }) : total}
        </span>
        <span className={styles.damage}>
          {t('ATTACK_EFFECTS.DAMAGE', { damage })}
          {onResultClick && <MdChevronRight aria-hidden="true" />}
        </span>
      </>
    );
    result = onResultClick ? (
      <button type="button" className={styles.result} onClick={onResultClick}>
        {content}
      </button>
    ) : (
      <div className={styles.result}>{content}</div>
    );
  }

  return (
    <>
      <div className={styles.header}>
        <span>{t('ATTACK_EFFECTS.POWER')}</span>
        <span className={styles.total}>
          <img src={attackSymbol} alt="" />
          {total}
        </span>
      </div>
      {base && <EffectRow effect={base} isBase />}
      {effects.map((effect) => (
        <EffectRow effect={effect} key={effect.cardID} />
      ))}
      {result}
    </>
  );
};

export const AttackEffectsPanel = ({ linkIndex }: { linkIndex: number }) => (
  <div className={styles.panel} data-testid="attack-effects-panel">
    <AttackEffectsList key={linkIndex} linkIndex={linkIndex} />
  </div>
);

export const AttackEffectsSheet = ({
  linkIndex,
  onClose,
  card,
  notes
}: {
  linkIndex: number;
  onClose: () => void;
  card?: ReactNode;
  notes?: ReactNode;
}) => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  useShortcut(DEFAULT_SHORTCUTS.CLOSE_WINDOW, onClose);

  return createPortal(
    <div className={styles.backdrop} onClick={onClose}>
      {card && (
        <div
          className={styles.card}
          onClick={(event) => event.stopPropagation()}
        >
          {card}
        </div>
      )}
      <div
        className={styles.sheet}
        role="dialog"
        aria-label={t('ATTACK_EFFECTS.POWER')}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label={t('PLAYER_INPUT.CLOSE_POPUP')}
        >
          <MdClose aria-hidden="true" />
        </button>
        <AttackEffectsList
          key={linkIndex}
          linkIndex={linkIndex}
          onResultClick={() =>
            dispatch(
              showChainLinkSummary({ chainLink: linkIndex, view: 'all' })
            )
          }
        />
        {notes}
      </div>
    </div>,
    document.body
  );
};
