import styles from './OpponentBoardGrid.module.css';
import BoardGrid from '../boardGrid/BoardGrid';
import Effects from '../elements/effects/Effects';
import useSetting from 'hooks/useSetting';
import { MIRRORED_BOARD_LAYOUT } from 'features/options/constants';
import { useShowsPortraitFan } from '../zones/playerHand/useShowsPortraitFan';

interface Props {
  swapPlayers?: boolean;
}

export default function OpponentBoardGrid({ swapPlayers = false }: Props) {
  const showsPortraitFan = useShowsPortraitFan();
  const mirrored =
    useSetting({ settingName: MIRRORED_BOARD_LAYOUT })?.value === '1';
  return (
    <BoardGrid
      isPlayer={swapPlayers}
      styles={styles}
      mirrored={mirrored}
      inGrid={
        showsPortraitFan && (
          <div className={styles.boardEffects}>
            <Effects isPlayer={false} inBoard />
          </div>
        )
      }
    />
  );
}
