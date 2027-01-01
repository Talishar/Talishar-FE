import { useAppDispatch, useAppSelector } from 'app/Hooks';
import { RootState } from 'app/Store';
import styles from './ChainLinks.module.css';
import draconic from '../../../../../img/symbols/symbol-draconic.png';
import hit from '../../../../../img/symbols/symbol-hit.png';
import defend from '../../../../../img/symbols/symbol-defense.png';
import { showChainLinkSummary, submitButton } from 'features/game/GameSlice';
import { useMediaQuery } from 'hooks/useMediaQuery';
import CardPopUp from '../cardPopUp/CardPopUp';
import { GiBreakingChain } from 'react-icons/gi';
import { PROCESS_INPUT } from 'appConstants';
import CombatChainLink from 'features/CombatChainLink';
import { useTranslation } from 'react-i18next';

export default function ChainLinks() {
  const { t } = useTranslation();
  const oldCombatChain = useAppSelector(
    (state: RootState) => state.game.oldCombatChain
  );
  const turnPhase = useAppSelector(
    (state: RootState) => state.game.turnPhase?.turnPhase
  );
  const playerID = useAppSelector(
    (state: RootState) => state.game.gameInfo.playerID
  );
  const canHover = useMediaQuery('(hover: hover)');

  const dispatch = useAppDispatch();

  const isGameOver = !!turnPhase && turnPhase === 'OVER';

  const clickChainLink = (key: number) => {
    dispatch(showChainLinkSummary({ chainLink: key, view: 'all' }));
  };
  const showSheet = (key: number) => {
    dispatch(showChainLinkSummary({ chainLink: key, view: 'sheet' }));
  };

  const handleBreakChainClick = () => {
    if (isGameOver) return;
    dispatch(
      submitButton({ button: { mode: PROCESS_INPUT.BREAK_COMBAT_CHAIN } })
    );
  };

  if (oldCombatChain === undefined || oldCombatChain.length === 0) {
    return <div className={styles.chainLinksSpacer} />;
  }

  return (
    <div className={styles.chainLinksRow}>
      {oldCombatChain.map((ChainLink: CombatChainLink, ix: number) => {
        const hitPic = ChainLink.didItHit ? hit : defend;
        return (
          <CardPopUp
            cardNumber={ChainLink.attackingCard?.cardNumber ?? ''}
            containerClass={styles.chainLinkSummary}
            key={ix.toString()}
            isOpponent={
              ChainLink.attackingCard?.controller !== (playerID === 2 ? 2 : 1)
            }
            effectsLink={ix}
            onClick={() => (canHover ? clickChainLink(ix) : showSheet(ix))}
            onTouchPreview={() => showSheet(ix)}
            disableTilt
            disableTapToPreview
          >
            <div
              className={styles.chainLinkSymbol}
              data-anim-anchor="chain-link"
              data-index={ix}
              title={ChainLink.isDraconic ? t('CHAIN_LINKS.DRACONIC') : ''}
            >
              <img src={hitPic} className={styles.chainLinkSymbol} alt="" />
              {ChainLink.isDraconic === true ? (
                <div className={styles.draconicChainLinkContainer}>
                  <img
                    src={draconic}
                    className={styles.draconicChainLinkSymbol}
                    alt=""
                  />
                </div>
              ) : null}
            </div>
          </CardPopUp>
        );
      })}
      {oldCombatChain.length > 0 && (
        <div
          className={`${styles.breakChain} ${
            isGameOver ? styles.breakChainDisabled : ''
          }`}
          onClick={handleBreakChainClick}
          title={isGameOver ? t('CHAIN_LINKS.GAME_OVER') : ''}
        >
          <GiBreakingChain className={styles.breakChainIcon} />
        </div>
      )}
    </div>
  );
}
