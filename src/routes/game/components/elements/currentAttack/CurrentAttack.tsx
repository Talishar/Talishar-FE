import { RootState } from 'app/Store';
import { useTranslation } from 'react-i18next';
import { BiTargetLock } from 'react-icons/bi';
import classNames from 'classnames';
import styles from './CurrentAttack.module.css';
import attackSymbol from '../../../../../img/symbols/symbol-attack.png';
import defSymbol from '../../../../../img/symbols/symbol-defense.png';
import CardDisplay from '../cardDisplay/CardDisplay';
import CardPopUp from '../cardPopUp/CardPopUp';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { showChainLinkSummary } from 'features/game/GameSlice';
import { useMediaQuery } from 'hooks/useMediaQuery';

export default function CurrentAttack() {
  const { t } = useTranslation();
  const activeCombatChain = useAppSelector(
    (state: RootState) => state.game.activeChainLink
  );
  const playerID = useAppSelector(
    (state: RootState) => state.game.gameInfo.playerID
  );
  const canHover = useMediaQuery('(hover: hover)');
  const dispatch = useAppDispatch();
  if (
    activeCombatChain === undefined ||
    activeCombatChain.attackingCard === undefined ||
    activeCombatChain.attackingCard.cardNumber === 'blank'
  ) {
    return <div className={styles.currentAttack} />;
  }
  const showSheet = () => {
    dispatch(showChainLinkSummary({ chainLink: -1, view: 'sheet' }));
  };
  const showDialog = () => {
    dispatch(showChainLinkSummary({ chainLink: -1 }));
  };

  const powerValue = activeCombatChain.totalPower;
  const defValue = activeCombatChain.totalDefense;
  const attCard = activeCombatChain.attackingCard;
  const isPlayer = playerID === attCard.controller;

  const targets = activeCombatChain.attackTarget?.split('|');
  const tooltipText =
    targets && targets.length > 1
      ? t('CURRENT_ATTACK.TARGETS', { targets: targets.join(', ') })
      : t('CURRENT_ATTACK.TARGET', { target: targets?.[0] });

  return (
    <div className={styles.currentAttack}>
      <div className={styles.attDefRow}>
        <CardPopUp
          cardNumber={attCard.cardNumber}
          containerClass={styles.power}
          isOpponent={!isPlayer}
          effectsLink={-1}
          onClick={canHover ? showDialog : showSheet}
          onTouchPreview={showSheet}
          disableTilt
          disableTapToPreview
        >
          <div className={styles.attDiv} data-testid="attack-value">
            {powerValue}
          </div>
          <div className={styles.attackSymbol}>
            <img
              className={styles.chainSymbols}
              src={attackSymbol}
              alt={t('CURRENT_ATTACK.ATTACK_SYMBOL')}
            />
          </div>
        </CardPopUp>
        <div className={styles.defSymbol}>
          <img
            className={styles.chainSymbols}
            src={defSymbol}
            alt={t('CURRENT_ATTACK.DEFENSE_SYMBOL')}
          />
        </div>
        <div className={styles.defDiv} data-testid="defense-value">
          {defValue}
        </div>
        {activeCombatChain.attackTarget ? (
          <div className={styles.icon} data-tooltip={tooltipText}>
            <BiTargetLock />
          </div>
        ) : null}
      </div>
      <div
        className={classNames(styles.attack, {
          [styles.tapOpensEffects]: !attCard.action
        })}
        data-anim-anchor="attack"
      >
        <CardDisplay
          key={attCard.cardNumber}
          card={attCard}
          activeCombatChain={activeCombatChain}
          isPlayer={isPlayer}
          preventUseOnClick={!attCard.action}
          effectsLink={-1}
        />
      </div>
    </div>
  );
}
