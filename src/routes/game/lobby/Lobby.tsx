import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
  useMemo,
  useRef
} from 'react';
import { usePageTitle } from 'hooks/usePageTitle';
import useSuppressTouchImageMenu from 'hooks/useSuppressTouchImageMenu';
import Deck from './components/deck/Deck';
import LobbyChat from './components/lobbyChat/LobbyChat';
import testData from './mockdata.json';
import '../GameViewport.css';
import styles from './Lobby.module.css';
import Equipment from './components/equipment/Equipment';
import Loadout, { MyLoadout } from './components/loadout/Loadout';
import classNames from 'classnames';
import { FaExclamationCircle } from 'react-icons/fa';
import { LuEye, LuGlobe, LuUsers } from 'react-icons/lu';
import { RiSpyLine } from 'react-icons/ri';
import { GiCapeArmor } from 'react-icons/gi';
import { SiBookstack } from 'react-icons/si';
import { MdArrowDropDown, MdArrowRight } from 'react-icons/md';
import { Form, Formik, useFormikContext } from 'formik';
import deckValidation from './validation';
import StickyFooter, {
  LobbyPhase
} from './components/stickyFooter/StickyFooter';
import ChangeDeckModal from './components/changeDeck/ChangeDeckModal';
import InviteFriendModal from './components/inviteFriend/InviteFriendModal';
import { consumeRematchDeckChange } from './components/changeDeck/rematchDeckIntent';
import { toast, Toaster } from 'react-hot-toast';
import { TOAST_OPTIONS } from 'constants/toastOptions';
import useAuth from 'hooks/useAuth';
import useAdScript from 'hooks/useAdScript';
import useSupporterStatus from 'hooks/useSupporterStatus';
import { ADS_ENABLED } from 'config/ads';
import { useCookies } from 'react-cookie';
import {
  useGetLobbyInfoQuery,
  useSubmitSideboardMutation,
  useSubmitLobbyInputMutation,
  useGetUserProfileQuery,
  useUpdateBazaarMatchupMutation,
  useKickPlayerMutation,
  useGetHeroMasteryQuery
} from 'features/api/apiSlice';
import { useAppSelector } from 'app/Hooks';
import { shallowEqual } from 'react-redux';
import { Matchup } from 'interface/API/GetLobbyRefresh.php';
import { RootState } from 'app/Store';
import UserBadgeIcons from 'components/UserBadgeIcons/UserBadgeIcons';
import { DeckResponse, Weapon } from 'interface/API/GetLobbyInfo.php';
import LobbyUpdateHandler from './components/updateHandler/SideboardUpdateHandler';
import {
  GAME_FORMAT,
  GAME_VISIBILITY,
  BREAKPOINT_EXTRA_LARGE,
  QUERY_STATUS
} from 'appConstants';
import { JUDGE_HUB_DISCORD_URL } from 'constants/socialLinks';
import { getReadableFormatName, getShortFormatName } from 'utils/formatUtils';
import { masteryLevelPreview } from 'features/mastery/mastery';
import MasteryPlate, { MasteryRank } from 'features/mastery/MasteryPlate';

const COMPETITIVE_FORMATS = new Set([
  GAME_FORMAT.COMPETITIVE_CC,
  GAME_FORMAT.COMPETITIVE_BLITZ,
  GAME_FORMAT.COMPETITIVE_LL,
  GAME_FORMAT.COMPETITIVE_SAGE
]);
import ChooseFirstTurn from './components/chooseFirstTurn/ChooseFirstTurn';
import { useWindowWidth } from 'hooks/useWindowDimensions';
import { useMediaQuery } from 'hooks/useMediaQuery';
import { mouseSeen } from 'utils/mouseInput';
import { SubmitSideboardAPI } from 'interface/API/SubmitSideboard.php';
import { useNavigate } from 'react-router-dom';
import CardPortal from '../components/elements/cardPortal/CardPortal';
import ChatCardDetail from '../components/elements/chatCardDetail/ChatCardDetail';
import Matchups from './components/matchups/Matchups';
import LobbyAd from './components/lobbyAd/LobbyAd';
import { GameLocationState } from 'interface/GameLocationState';
import { saveGameAuthKey } from 'utils/LocalKeyManagement';
import CardPopUp from '../components/elements/cardPopUp/CardPopUp';
import {
  clearGetLobbyRefresh,
  getGameInfo,
  setHeroInfo,
  setLobbyAltArts,
  setRecoveredAuthKey
} from 'features/game/GameSlice';
import useGameSound from 'hooks/useGameSound';
import playerJoined from 'sounds/playerJoinedSound.mp3';
import { createPortal } from 'react-dom';
import { useAppDispatch } from 'app/Hooks';
import { generateCroppedImageUrl, heroCropFocusStyle } from 'utils/cropImages';
import {
  getSettingsEntity,
  fetchAllSettings,
  getSettingsStatus
} from 'features/options/optionsSlice';
import { DISABLE_ALT_ARTS } from 'features/options/constants';
import { useTranslation, Trans } from 'react-i18next';
import { EquipmentSlotName, getEmptyEquipmentSlots } from './equipmentWarning';
import {
  getLobbyPresenceMessage,
  getSelfUnconfirmedPhase
} from 'features/LobbyPresence';
import {
  extractBazaarDeckIdFromLink,
  supportsAutomaticMatchups
} from './deckLinkProviders';
import { PHONE_LANDSCAPE_QUERY } from './phoneLandscape';

const OPPONENT_UNREADY_MESSAGE_MS = 3000;

// FaBrary uses hyphens (e.g. "briar-warden-of-thorns"), Talishar uses underscores.
const normalizeHeroId = (id: string) => id.toLowerCase().replace(/-/g, '_');

// Strip emoji and punctuation from a FaBrary matchup display name for fuzzy matching.
// e.g. "🪴Briar" → "briar", "🏀 Vynnset" → "vynnset"
const normalizeMatchupName = (name: string): string =>
  name
    .replace(
      /[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D]/gu,
      ''
    )
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');

const Lobby = () => {
  const { t } = useTranslation();
  usePageTitle(t('PAGES.LOBBY'));
  useSuppressTouchImageMenu();
  const [activeTab, setActiveTab] = useState<string>('equipment');
  const [unreadChat, setUnreadChat] = useState<boolean>(false);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const width = useWindowWidth();
  const isPhoneLandscape = useMediaQuery(PHONE_LANDSCAPE_QUERY);
  const [isWideScreen, setIsWideScreen] = useState<boolean>(false);
  const { showAds } = useSupporterStatus();
  const showLobbyAd = ADS_ENABLED && showAds && isWideScreen;
  useAdScript(showLobbyAd);
  const [isDeckValid, setIsDeckValid] = useState(true);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [opponentUnready, setOpponentUnready] = useState(false);
  const previousOpponentReadyRef = useRef<boolean>();
  const opponentUnreadyTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const previousLobbyPhaseRef = useRef<LobbyPhase>();
  const [pendingEquipmentSubmission, setPendingEquipmentSubmission] = useState<{
    values: DeckResponse;
    emptySlots: EquipmentSlotName[];
  } | null>(null);
  const [selectedMatchupId, setSelectedMatchupId] = useState<string | null>(
    null
  );
  const deckLinkTrackingRef = useRef<{
    link: string | undefined;
    gameKey: string;
  }>({
    link: undefined,
    gameKey: ''
  });
  const [cookies] = useCookies(['hoverImageSize']);

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--hover-img-scale',
      cookies.hoverImageSize ? String(cookies.hoverImageSize) : '1'
    );
  }, [cookies.hoverImageSize]);

  const settingsStatus = useAppSelector(getSettingsStatus);
  const { isLoggedIn, metafyId, metafyHash, metafyTimestamp, refreshAuth } =
    useAuth();
  const gameInfo = useAppSelector(getGameInfo, shallowEqual);
  const { playerID, gameID, authKey } = gameInfo;
  const { data: masteryData, refetch: refetchMastery } = useGetHeroMasteryQuery(
    { gameName: gameID, scope: 'game' },
    { skip: !isLoggedIn || !gameID }
  );
  const [acceptedDisclaimer, setAcceptedDisclaimer] = useState<boolean>(
    () => localStorage.getItem('openFormatDisclaimerAccepted') === 'true'
  );
  const gameLobby = useAppSelector(
    (state: RootState) => state.game.gameLobby,
    shallowEqual
  );
  const initialGameLobbyRef = useRef(gameLobby);
  const supportsAutomaticMatchupsInLobby = supportsAutomaticMatchups(
    gameLobby?.myDeckLink
  );
  const shouldShowMatchupsUI = (gameLobby?.matchups?.length ?? 0) > 0;
  const [playLobbyJoin, isMuted, lobbyJoinSound] = useGameSound(
    playerJoined,
    'playerJoined'
  );
  const previousOpponentSeatRef = useRef<{
    gameID: number;
    occupied: boolean;
  }>();
  const pendingJoinAlertRef = useRef<number>();
  const settingsData = useAppSelector(getSettingsEntity);
  const isStreamerMode = String(settingsData['IsStreamerMode']?.value) === '1';

  useEffect(() => {
    previousOpponentReadyRef.current = undefined;
    setOpponentUnready(false);
    setIsStartingGame(false);
    if (opponentUnreadyTimerRef.current !== undefined) {
      clearTimeout(opponentUnreadyTimerRef.current);
      opponentUnreadyTimerRef.current = undefined;
    }
  }, [gameID]);

  const lobbyHasPhaseInfo = gameLobby?.isEquipmentPhase !== undefined;
  const isEquipmentPhase = gameLobby?.isEquipmentPhase === true;
  const lobbyPhase: LobbyPhase = !lobbyHasPhaseInfo
    ? 'legacy'
    : isEquipmentPhase
    ? 'equipment'
    : 'deck';
  const opponentPhaseReady = isEquipmentPhase
    ? gameLobby?.opponentEquipmentSubmitted
    : gameLobby?.opponentSideboardSubmitted;

  useEffect(() => {
    if (
      previousLobbyPhaseRef.current === 'deck' &&
      lobbyPhase === 'equipment'
    ) {
      setActiveTab((tab) => (tab === 'deck' ? 'equipment' : tab));
    }
    previousLobbyPhaseRef.current = lobbyPhase;
    previousOpponentReadyRef.current = undefined;
    setOpponentUnready(false);
    if (opponentUnreadyTimerRef.current !== undefined) {
      clearTimeout(opponentUnreadyTimerRef.current);
      opponentUnreadyTimerRef.current = undefined;
    }
  }, [lobbyPhase]);

  useEffect(() => {
    const opponentReady = opponentPhaseReady;
    if (opponentReady === undefined) return;

    if (previousOpponentReadyRef.current === true && !opponentReady) {
      setOpponentUnready(true);
      if (opponentUnreadyTimerRef.current !== undefined) {
        clearTimeout(opponentUnreadyTimerRef.current);
      }
      opponentUnreadyTimerRef.current = setTimeout(() => {
        setOpponentUnready(false);
        opponentUnreadyTimerRef.current = undefined;
      }, OPPONENT_UNREADY_MESSAGE_MS);
    } else if (opponentReady) {
      setOpponentUnready(false);
      if (opponentUnreadyTimerRef.current !== undefined) {
        clearTimeout(opponentUnreadyTimerRef.current);
        opponentUnreadyTimerRef.current = undefined;
      }
    }

    previousOpponentReadyRef.current = opponentReady;
  }, [opponentPhaseReady]);

  useEffect(
    () => () => {
      if (opponentUnreadyTimerRef.current !== undefined) {
        clearTimeout(opponentUnreadyTimerRef.current);
      }
    },
    []
  );

  const hasOpponent =
    !!gameLobby?.theirHero && gameLobby.theirHero !== 'CardBack';
  const lobbyPresenceMessage = getLobbyPresenceMessage({
    hasOpponent,
    isSideboarding: gameLobby?.isSideboarding === true,
    isEquipmentPhase,
    opponentReady: opponentPhaseReady === true,
    opponentUnready,
    bothReady: isStartingGame || gameLobby?.isMainGameReady === true,
    // The backend only sends this field during the choose-first-player phase,
    // so false means that phase is live and the opponent is the one choosing.
    opponentChoosingFirstPlayer: gameLobby?.amIChoosingFirstPlayer === false
  });
  const selfUnconfirmedPhase = getSelfUnconfirmedPhase({
    isSideboarding: gameLobby?.isSideboarding === true,
    isEquipmentPhase,
    mySubmitted: isEquipmentPhase
      ? gameLobby?.myEquipmentSubmitted === true
      : gameLobby?.mySideboardSubmitted === true,
    bothReady: isStartingGame || gameLobby?.isMainGameReady === true,
    choosingFirstPlayer: gameLobby?.amIChoosingFirstPlayer !== undefined
  });
  const selfUnconfirmedMessage =
    selfUnconfirmedPhase === 'equipment'
      ? t('GAME_LOBBY.UNCONFIRMED_ARENA')
      : selfUnconfirmedPhase === 'deck'
      ? t('GAME_LOBBY.UNCONFIRMED_DECK')
      : null;
  const lobbyPresenceState: 'ready' | 'unready' | 'waiting' =
    isStartingGame ||
    gameLobby?.isMainGameReady === true ||
    opponentPhaseReady === true
      ? 'ready'
      : opponentUnready
      ? 'unready'
      : 'waiting';

  useLayoutEffect(() => {
    dispatch(clearGetLobbyRefresh());
  }, []);

  // Load settings when in lobby (same approach as SettingsPage - no active game needed)
  const dummyGameInfo = {
    playerID: 0,
    gameID: 0,
    authKey: '',
    isPrivateLobby: false
  };
  useEffect(() => {
    if (
      settingsStatus === QUERY_STATUS.IDLE ||
      Object.keys(settingsData).length === 0
    ) {
      dispatch(fetchAllSettings({ game: dummyGameInfo }));
    }
  }, []);

  // Get user profile to access Metafy tiers (since Redux might not be populated in lobby)
  const { data: userProfileData } = useGetUserProfileQuery(undefined, {
    skip: !isLoggedIn
  });

  const extractMetafyTiers = () => {
    const tiers: string[] = [];
    const TALISHAR_COMMUNITY_ID = 'be5e01c0-02d1-4080-b601-c056d69b03f6';
    if (
      userProfileData?.metafyCommunities &&
      Array.isArray(userProfileData.metafyCommunities)
    ) {
      for (const community of userProfileData.metafyCommunities) {
        if (
          community.id === TALISHAR_COMMUNITY_ID &&
          community.subscription_tier?.name
        ) {
          tiers.push(community.subscription_tier.name);
        }
      }
    }
    return tiers;
  };

  const userMetafyTiers = extractMetafyTiers();

  // Extract patron status from profile data
  const extractPatronStatus = () => {
    return {
      isContributor: userProfileData?.isContributor ?? false,
      isPvtVoidPatron: userProfileData?.isPvtVoidPatron ?? false,
      isPatron: userProfileData?.isPatreonLinked ?? false
    };
  };

  const userPatronStatus = extractPatronStatus();

  // Note tooltip state
  const [opponentNote, setOpponentNote] = useState('');
  const [isNoteTooltipOpen, setIsNoteTooltipOpen] = useState(false);
  const [noteTooltipPosition, setNoteTooltipPosition] = useState({
    top: 0,
    left: 0
  });
  const opponentNameRef = React.useRef<HTMLHeadingElement>(null);

  const lobbyInfoQuery = useGetLobbyInfoQuery({
    gameName: gameID,
    playerID: playerID,
    authKey: authKey
  });
  let { data } = lobbyInfoQuery;
  const { isLoading, refetch } = lobbyInfoQuery;

  useEffect(() => {
    if (gameLobby?.sideboardWasReset) refetch();
  }, [gameLobby?.sideboardWasReset, refetch]);

  const altArtsFromLobby = data?.altArts;
  const areAltArtsDisabled =
    String(settingsData[DISABLE_ALT_ARTS]?.value) === '1';
  useEffect(() => {
    dispatch(setLobbyAltArts(areAltArtsDisabled ? [] : altArtsFromLobby ?? []));
  }, [altArtsFromLobby, areAltArtsDisabled, dispatch]);

  const [submitSideboardMutation] = useSubmitSideboardMutation();

  const [updateBazaarMatchup] = useUpdateBazaarMatchupMutation();

  const [submitLobbyInput, submitLobbyInputData] =
    useSubmitLobbyInputMutation();

  const [kickPlayerMutation, { isLoading: isKickingPlayer }] =
    useKickPlayerMutation();

  const [isChangeDeckOpen, setIsChangeDeckOpen] = useState(false);
  const [isInviteFriendOpen, setIsInviteFriendOpen] = useState(false);
  const closeInviteFriend = useCallback(() => setIsInviteFriendOpen(false), []);
  const opponentSeated =
    gameLobby?.opponentSeatOccupied ??
    (!!gameLobby?.theirHero && gameLobby.theirHero !== 'CardBack');
  const canInviteFriends =
    isLoggedIn &&
    playerID === 1 &&
    !!gameLobby &&
    !opponentSeated &&
    !gameLobby.isOpponentAI;
  const openInviteFriend = canInviteFriends
    ? () => setIsInviteFriendOpen(true)
    : undefined;
  const canChangeDeck = !!gameLobby?.canChangeDeck && playerID !== 3;

  useEffect(() => {
    if (!canChangeDeck) {
      setIsChangeDeckOpen(false);
      return;
    }
    if (gameLobby?.amIChoosingFirstPlayer) return;
    if (consumeRematchDeckChange(gameID)) setIsChangeDeckOpen(true);
  }, [canChangeDeck, gameLobby?.amIChoosingFirstPlayer, gameID]);

  const handleKickPlayer = async () => {
    try {
      await kickPlayerMutation({
        gameName: gameID,
        playerID: playerID,
        authKey: authKey
      }).unwrap();
      toast.success(t('GAME_LOBBY.KICKED_SUCCESS'));
    } catch (err: any) {
      toast.error(err?.error || t('GAME_LOBBY.KICKED_FAILURE'));
    }
  };

  const handleUnready = async (action: string, failureKey: string) => {
    try {
      await submitLobbyInput({
        gameName: gameID,
        playerID: playerID,
        authKey: authKey,
        action: action
      }).unwrap();
    } catch (err: any) {
      toast.error(err?.error || t(failureKey));
    }
  };

  useEffect(() => {
    // Older servers only expose the opponent's hero, not seat occupancy.
    const occupied =
      gameLobby?.opponentSeatOccupied ??
      (gameLobby?.theirHero
        ? gameLobby.theirHero !== 'CardBack'
        : undefined);
    if (occupied === undefined) return;

    const previous = previousOpponentSeatRef.current;
    const wasOccupied = previous?.gameID === gameID && previous.occupied;
    previousOpponentSeatRef.current = { gameID, occupied };

    if (!occupied || playerID !== 1 || isMuted) {
      pendingJoinAlertRef.current = undefined;
      return;
    }

    // useSound drops play calls made before the MP3 has loaded.
    if (!wasOccupied) pendingJoinAlertRef.current = gameID;
    if (pendingJoinAlertRef.current === gameID && lobbyJoinSound) {
      playLobbyJoin();
      pendingJoinAlertRef.current = undefined;
    }
  }, [
    gameLobby?.opponentSeatOccupied,
    gameLobby?.theirHero,
    gameID,
    playerID,
    isMuted,
    lobbyJoinSound,
    playLobbyJoin
  ]);

  useEffect(() => {
    const hasMousePointer =
      mouseSeen || window.matchMedia('(pointer: fine)').matches;
    setIsWideScreen(width > BREAKPOINT_EXTRA_LARGE && hasMousePointer);
  }, [width]);

  useEffect(() => {
    // New lobby/deck context: clear stale selected matchup from previous session.
    // Skip when myDeckLink is transiently undefined (gameLobby cleared during polling reset on submit).
    // Also skip when polling recovers with the same link - that is not a real deck change.
    const newLink = gameLobby?.myDeckLink;
    if (!newLink) return;
    const gameKey = `${gameID}:${playerID}`;
    const { link: prevLink, gameKey: prevGameKey } =
      deckLinkTrackingRef.current;
    if (gameKey === prevGameKey && newLink === prevLink) return;
    deckLinkTrackingRef.current = { link: newLink, gameKey };
    setSelectedMatchupId(null);
  }, [gameID, playerID, gameLobby?.myDeckLink]);

  useEffect(() => {
    // No opponent yet: clear any previous matchup selection.
    if (!gameLobby?.theirHero || gameLobby.theirHero === 'CardBack') {
      setSelectedMatchupId(null);
    }
  }, [gameLobby?.theirHero]);

  // Mastery is fetched once on mount, usually before the opponent has joined, so
  // their entry is missing from gamePlayers and their frame renders as level 0.
  // Refetch whenever their hero appears or changes.
  useEffect(() => {
    if (!isLoggedIn || !gameID) return;
    if (!gameLobby?.theirHero || gameLobby.theirHero === 'CardBack') return;
    refetchMastery();
  }, [isLoggedIn, gameID, gameLobby?.theirHero, refetchMastery]);

  const handleEquipmentClick = () => {
    setActiveTab('equipment');
  };

  const handleDeckClick = () => {
    setActiveTab('deck');
  };

  const handleChatClick = () => {
    setUnreadChat(false);
    setActiveTab('chat');
  };

  const handleMatchupClick = () => setActiveTab('matchups');

  const suggestedMatchupId = useMemo(() => {
    if (!gameLobby?.theirHero || gameLobby.theirHero === 'CardBack')
      return null;
    if (!supportsAutomaticMatchupsInLobby) return null;
    const opponentHero = normalizeHeroId(gameLobby.theirHero ?? '');
    const matchingMatchup = (gameLobby?.matchups ?? []).find(
      (matchup: Matchup) => {
        if (matchup.heroIdentifiers?.length) {
          return matchup.heroIdentifiers.some(
            (id: string) => normalizeHeroId(id) === opponentHero
          );
        }
        const normalizedId = normalizeHeroId(matchup.matchupId);
        if (normalizedId === opponentHero) return true;
        if (opponentHero.startsWith(normalizedId + '_')) return true;
        const normalizedName = normalizeMatchupName(matchup.name);
        if (normalizedName === opponentHero) return true;
        return opponentHero.startsWith(normalizedName + '_');
      }
    );
    return matchingMatchup?.matchupId ?? null;
  }, [
    gameLobby?.theirHero,
    gameLobby?.matchups,
    supportsAutomaticMatchupsInLobby
  ]);

  // Note functions
  const getPlayerNoteKey = (username: string) => `player_note_${username}`;

  const loadPlayerNote = (username: string) => {
    try {
      return localStorage.getItem(getPlayerNoteKey(username)) || '';
    } catch {
      return '';
    }
  };

  const handleNoteTooltipOpen = () => {
    if (opponentNameRef.current && gameLobby?.theirName) {
      const note = loadPlayerNote(gameLobby.theirName);
      if (note) {
        const rect = opponentNameRef.current.getBoundingClientRect();
        setNoteTooltipPosition({
          top: rect.bottom + window.scrollY + 8,
          left: rect.left + window.scrollX
        });
        setOpponentNote(note);
        setIsNoteTooltipOpen(true);
      }
    }
  };

  const handleNoteTooltipClose = () => {
    setIsNoteTooltipOpen(false);
  };

  if (!data || !data.deck || Object.keys(data).length === 0) {
    data = testData;
  }

  useEffect(() => {
    if (playerID === 3) return;
    if (!gameLobby?.authKey || gameLobby.authKey === authKey) return;
    dispatch(setRecoveredAuthKey({ authKey: gameLobby.authKey }));
  }, [gameLobby?.authKey, authKey, playerID, dispatch]);

  // Navigate to main game when ready - must be in useEffect to avoid setState during render
  useEffect(() => {
    if (gameLobby === initialGameLobbyRef.current) return;
    if (gameLobby?.isMainGameReady) {
      // Dispatch hero info to Redux before navigating
      dispatch(
        setHeroInfo({
          heroName: data?.deck?.heroName,
          yourHeroCardNumber: data?.deck?.hero,
          opponentHeroName: gameLobby?.theirHeroName,
          opponentHeroCardNumber: gameLobby?.theirHero
        })
      );

      navigate(`/game/play/${gameID}`, {
        state: {
          playerID: playerID ?? 0,
          authKey: authKey
        } as GameLocationState
      });
    }
  }, [
    gameLobby?.isMainGameReady,
    gameID,
    playerID,
    authKey,
    navigate,
    dispatch,
    data?.deck?.heroName,
    data?.deck?.hero,
    gameLobby?.theirHeroName,
    gameLobby?.theirHero
  ]);

  // Navigate home if the host kicked us
  useEffect(() => {
    if (playerID === 2 && gameLobby?.wasKicked) {
      toast.error(t('GAME_LOBBY.KICKED'));
      navigate('/');
    }
  }, [gameLobby?.wasKicked, navigate, playerID]);

  const deckCards = data.deck.cards;
  const deckSBCards = data.deck.cardsSB;
  const deckIndexed = useMemo(
    () => [...deckCards].sort().map((card, ix) => `${card}-${ix}`),
    [deckCards]
  );
  const deckSBIndexed = useMemo(
    () =>
      [...deckSBCards]
        .sort()
        .map((card, ix) => `${card}-${ix + deckIndexed.length}`),
    [deckSBCards, deckIndexed.length]
  );
  const deckPool = useMemo(
    () => [...deckIndexed, ...deckSBIndexed],
    [deckIndexed, deckSBIndexed]
  );
  const headClone = [...(data?.deck?.head ?? [])];
  const headSBClone = [...(data?.deck?.headSB ?? [])];
  const legsClone = [...(data?.deck?.legs ?? [])];
  const legsSBClone = [...(data?.deck?.legsSB ?? [])];
  const armsClone = [...(data?.deck?.arms ?? [])];
  const armsSBClone = [...(data?.deck?.armsSB ?? [])];
  const chestClone = [...(data?.deck?.chest ?? [])];
  const chestSBClone = [...(data?.deck?.chestSB ?? [])];

  const leftHero =
    data.deck.hero === 'CardBack' ? 'UNKNOWNHERO' : data.deck.hero;
  const rightHero =
    gameLobby?.theirHero === 'CardBack' ? 'UNKNOWNHERO' : gameLobby?.theirHero;
  const leftMasteryLevel =
    masteryLevelPreview('masteryLevel') ??
    masteryData?.gamePlayers?.[String(playerID)]?.level ??
    0;
  const rightMasteryLevel =
    masteryLevelPreview('opponentMasteryLevel') ??
    masteryData?.gamePlayers?.[String(playerID === 1 ? 2 : 1)]?.level ??
    0;

  const leftPic = `url(${generateCroppedImageUrl(leftHero)})`;
  const lobbyFormatCode = String(gameLobby?.format ?? data.format ?? '');
  const lobbyFormatName = getReadableFormatName(lobbyFormatCode);
  const lobbyFormatShortName = getShortFormatName(lobbyFormatCode);
  const rawLobbyDescription = (gameLobby?.gameDescription ?? '').trim();
  const lobbyDescription =
    rawLobbyDescription && rawLobbyDescription !== 'Game #'
      ? rawLobbyDescription
      : '';
  // Fall back to the legacy boolean while frontend/backend deployments overlap.
  const lobbyVisibility =
    gameLobby?.visibility ??
    (gameLobby?.isPrivateLobby === undefined
      ? undefined
      : gameLobby.isPrivateLobby
      ? GAME_VISIBILITY.PRIVATE
      : GAME_VISIBILITY.PUBLIC);
  const lobbyVisibilityLabel =
    lobbyVisibility === GAME_VISIBILITY.FRIENDS_ONLY
      ? t('MENU.CREATE_GAME.VISIBILITIES.FRIENDS')
      : lobbyVisibility === GAME_VISIBILITY.PRIVATE
      ? t('MENU.CREATE_GAME.VISIBILITIES.PRIVATE')
      : lobbyVisibility === GAME_VISIBILITY.PUBLIC
      ? t('MENU.CREATE_GAME.VISIBILITIES.PUBLIC')
      : '';
  const isOpenHandsLobby = gameLobby?.openHands === true;
  const isRestrictedLobby =
    lobbyVisibility !== undefined && lobbyVisibility !== GAME_VISIBILITY.PUBLIC;
  const lobbyMetaLine = [lobbyVisibilityLabel, lobbyFormatName]
    .filter(Boolean)
    .join(' - ');
  const lobbyTooltipParts = [
    lobbyVisibility === GAME_VISIBILITY.FRIENDS_ONLY
      ? t('MENU.CREATE_GAME.VISIBILITIES.FRIENDS')
      : lobbyVisibility === GAME_VISIBILITY.PRIVATE
      ? t('MENU.CREATE_GAME.VISIBILITIES.PRIVATE_LOBBY')
      : lobbyVisibility === GAME_VISIBILITY.PUBLIC
      ? t('MENU.CREATE_GAME.VISIBILITIES.PUBLIC_LOBBY')
      : '',
    isOpenHandsLobby ? t('MENU.CREATE_GAME.OPEN_HANDS_TOOLTIP') : '',
    lobbyFormatName,
    lobbyDescription
  ].filter(Boolean);
  const lobbyTooltip = lobbyTooltipParts.length
    ? lobbyTooltipParts.join('\n')
    : undefined;
  const lobbyFirstPlayer = gameLobby?.firstPlayer;
  const iGoFirst = lobbyFirstPlayer === playerID;
  const showTurnOrder =
    lobbyFirstPlayer !== undefined && (playerID === 1 || playerID === 2);
  const turnOrderLabel = iGoFirst ? 'You go 1st' : 'You go 2nd';
  const turnOrderTitle = iGoFirst
    ? t('GAME_LOBBY.FIRST')
    : t('GAME_LOBBY.SECOND');
  const showLobbySettings =
    lobbyMetaLine !== '' ||
    lobbyDescription !== '' ||
    lobbyPresenceMessage !== null ||
    selfUnconfirmedMessage !== null;
  const lobbySettingsContent = (
    <>
      <div className={styles.lobbySettingsRow}>
        <div
          className={classNames(styles.lobbySettingsDetails, {
            [styles.lobbySettingsDetailsFull]: !lobbyPresenceMessage
          })}
        >
          {lobbyVisibilityLabel !== '' && (
            <span
              className={classNames(styles.lobbySettingsItem, {
                [styles.lobbySettingsPrivate]: isRestrictedLobby
              })}
            >
              {lobbyVisibility === GAME_VISIBILITY.FRIENDS_ONLY ? (
                <LuUsers aria-hidden="true" />
              ) : isRestrictedLobby ? (
                <RiSpyLine aria-hidden="true" />
              ) : (
                <LuGlobe aria-hidden="true" />
              )}
              <span className={styles.lobbySettingsLabel}>
                {lobbyVisibilityLabel}
              </span>
            </span>
          )}
          {lobbyFormatShortName !== '' && (
            <span className={styles.lobbySettingsItem} title={lobbyFormatName}>
              <span className={styles.lobbySettingsLabel}>
                {lobbyFormatShortName}
              </span>
            </span>
          )}
          {isOpenHandsLobby && (
            <span
              className={styles.lobbySettingsItem}
              title={t('MENU.CREATE_GAME.OPEN_HANDS_TOOLTIP')}
            >
              <LuEye aria-hidden="true" />
              <span className={styles.lobbySettingsLabel}>
                {t('MENU.CREATE_GAME.OPEN_HANDS')}
              </span>
            </span>
          )}
          {showTurnOrder && (
            <span className={styles.lobbySettingsItem} title={turnOrderTitle}>
              <span className={styles.lobbySettingsLabel}>
                {turnOrderLabel}
              </span>
            </span>
          )}
        </div>
        {lobbyPresenceMessage && (
          <span
            className={classNames(styles.lobbyPresence, {
              [styles.lobbyPresenceReady]: lobbyPresenceState === 'ready',
              [styles.lobbyPresenceUnready]: lobbyPresenceState === 'unready'
            })}
            role="status"
            aria-live="polite"
            title={lobbyPresenceMessage}
          >
            <span className={styles.lobbyPresenceDot} aria-hidden="true" />
            <span className={styles.lobbySettingsLabel}>
              {lobbyPresenceMessage}
            </span>
          </span>
        )}
      </div>
      {selfUnconfirmedMessage && (
        <div className={styles.lobbySelfAlert} role="status" aria-live="polite">
          <FaExclamationCircle
            className={styles.lobbySelfAlertIcon}
            aria-hidden="true"
          />
          <span>{selfUnconfirmedMessage}</span>
        </div>
      )}
      {submitError && (
        <div className={styles.lobbySubmitError} role="alert">
          <FaExclamationCircle aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}
      {lobbyDescription !== '' && (
        <span className={styles.lobbySettingsDescription}>
          {lobbyDescription}
        </span>
      )}
    </>
  );
  const rightPic = `url(${generateCroppedImageUrl(
    rightHero ?? 'UNKNOWNHERO'
  )})`;

  const isOpponentLoading = !rightHero || rightHero === 'UNKNOWNHERO';

  const isDeckPhase = lobbyHasPhaseInfo && !isEquipmentPhase;
  const effectiveTab =
    isDeckPhase && activeTab === 'equipment' ? 'deck' : activeTab;
  const showEquipmentTab = !isDeckPhase;
  const buildTab: 'equipment' | 'deck' =
    isDeckPhase || activeTab === 'deck' ? 'deck' : 'equipment';

  const eqClasses = classNames(styles.tabButton, {
    [styles.tabActive]: effectiveTab === 'equipment'
  });
  const deckClasses = classNames(styles.tabButton, {
    [styles.tabActive]: effectiveTab === 'deck'
  });
  const chatClasses = classNames(styles.tabButton, {
    [styles.tabActive]: effectiveTab === 'chat'
  });
  const matchupClasses = classNames(styles.tabButton, {
    [styles.tabActive]: effectiveTab === 'matchups'
  });
  const leaveClasses = classNames(styles.lobbySecondaryButton);

  const handleLeave = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    // Tell the server we are going so the opponent's lobby clears immediately
    submitLobbyInput({
      gameName: gameID,
      playerID: playerID,
      authKey: authKey,
      action: 'Leave Lobby'
    });
    navigate(`/`);
  };

  const { deckSize, maxDeckSize } = useMemo(() => {
    switch (data.format) {
      case GAME_FORMAT.BLITZ:
      case GAME_FORMAT.COMMONER:
      case GAME_FORMAT.COMPETITIVE_BLITZ:
      case GAME_FORMAT.CLASH:
      case GAME_FORMAT.SAGE:
      case GAME_FORMAT.COMPETITIVE_SAGE:
      case GAME_FORMAT.OPEN_SAGE:
        return { deckSize: 40, maxDeckSize: 40 };
      case GAME_FORMAT.SEALED:
      case GAME_FORMAT.DRAFT:
        return { deckSize: 30, maxDeckSize: 30 };
      case GAME_FORMAT.OPEN_BLITZ:
      case GAME_FORMAT.OPEN:
        return { deckSize: 0, maxDeckSize: 99999 };
      case GAME_FORMAT.GAGE:
      case GAME_FORMAT.KANKAN:
        return { deckSize: 60, maxDeckSize: 60 };
      default:
        return { deckSize: 60, maxDeckSize: 99999 };
    }
  }, [data.format]);

  const deckHands = data.deck.hands;
  const deckHandsSB = data.deck.handsSB;
  const weaponsIndexed = useMemo(
    () =>
      [...deckHands].map((card, ix) => {
        return {
          id: `${card.id}-${ix}`,
          is1H: card.is1H,
          img: `${card.id}`,
          numHands:
            card.numHands !== undefined ? card.numHands : card.is1H ? 1 : 2,
          isQuiver: card.isQuiver ?? false,
          isOffhand: card.isOffhand ?? false,
          isCompanion: card.isCompanion ?? false
        } as Weapon;
      }),
    [deckHands]
  );

  const weaponsSBIndexed = useMemo(
    () =>
      [
        ...deckHandsSB,
        { id: `NONE00`, is1H: true, img: `NONE00`, numHands: 0 }
      ].map((card, ix) => {
        return {
          id: `${card.id}-${ix + weaponsIndexed.length}`,
          img: `${card.id}`,
          is1H: card.is1H,
          numHands:
            card.numHands !== undefined ? card.numHands : card.is1H ? 1 : 2,
          isQuiver: card.isQuiver ?? false,
          isOffhand: card.isOffhand ?? false,
          isCompanion: card.isCompanion ?? false
        } as Weapon;
      }),
    [deckHandsSB, weaponsIndexed.length]
  );

  const hasModular = (data.deck.modular?.length ?? 0) > 0;
  // Only auto-select from what was actually equipped on the mainboard
  const initialEquipment = (main: string[]) => {
    if (hasModular) {
      return [...main, 'NONE00'].filter((id) => id !== 'EVO013')[0];
    } else {
      return [...main, 'NONE00'][0];
    }
  };

  type EquipFieldName = 'head' | 'chest' | 'arms' | 'legs';

  const defaultLoadout = React.useMemo(() => {
    const pool = [...(data.deck.modular ?? [])];
    const equipment: Record<EquipFieldName, string> = {
      head: initialEquipment(data.deck.head),
      chest: initialEquipment(data.deck.chest),
      arms: initialEquipment(data.deck.arms),
      legs: initialEquipment(data.deck.legs)
    };
    const assignedModulars: Record<EquipFieldName, string[]> = {
      head: [],
      chest: [],
      arms: [],
      legs: []
    };

    (['head', 'chest', 'arms', 'legs'] as EquipFieldName[]).forEach((field) => {
      if (equipment[field] !== 'NONE00' || pool.length === 0) return;
      const card = pool.shift() as string;
      equipment[field] = card;
      assignedModulars[field] = [card];
    });

    return { equipment, assignedModulars, modular: pool };
  }, [data.deck]);

  const [assigned, setAssigned] = React.useState<
    Record<EquipFieldName, string[]>
  >(defaultLoadout.assignedModulars);

  const hands = React.useMemo(
    () => [...weaponsIndexed, ...weaponsSBIndexed],
    [weaponsIndexed, weaponsSBIndexed]
  );

  const baseEquipment = React.useMemo(
    () => ({
      head: [...data.deck.head, ...data.deck.headSB],
      chest: [...data.deck.chest, ...data.deck.chestSB],
      arms: [...data.deck.arms, ...data.deck.armsSB],
      legs: [...data.deck.legs, ...data.deck.legsSB],
      demi: data.deck.demiHero ?? [],
      modular: data.deck.modular ?? []
    }),
    [data.deck]
  );

  const [modularState, setModularState] = React.useState<string[]>(
    defaultLoadout.modular
  );

  React.useEffect(() => {
    setAssigned(defaultLoadout.assignedModulars);
    setModularState(defaultLoadout.modular);
  }, [defaultLoadout]);

  const oneHandedHeroes = [
    'kayo_armed_and_dangerous',
    'kayo',
    'kayo_underhanded_cheat',
    'kayo_strong_arm'
  ];
  const handsTotal = oneHandedHeroes.includes(data.deck.hero) ? 1 : 2;
  const mainClassNames = classNames(styles.lobbyClass);

  const [showChatModal, setShowChatModal] = useState(true);
  const [modal] = useState(t('GAME_LOBBY.ENABLE_CHAT_QUERY'));

  const clickYes = (e: any) => {
    e.preventDefault();
    setShowChatModal(false);
    submitLobbyInput({
      gameName: gameID,
      playerID: playerID,
      authKey: authKey,
      action: 'Request Chat'
    });
  };

  const clickNo = (e: any) => {
    e.preventDefault();
    setShowChatModal(false);
  };
  const needToDoDisclaimer =
    !acceptedDisclaimer &&
    (data.format === GAME_FORMAT.OPEN_CC ||
      data.format === GAME_FORMAT.OPEN_BLITZ ||
      data.format === GAME_FORMAT.OPEN_LL_CC ||
      data.format === GAME_FORMAT.OPEN_SAGE ||
      data.format === GAME_FORMAT.OPEN);
  // data.format === GAME_FORMAT.OPEN_LL_BLITZ
  //const needToDoDisclaimer = false;
  const showsSettingsInPanel = isPhoneLandscape && showLobbySettings;
  const leaveLobby = classNames(styles.buttonClass, 'outline');

  const handleFormSubmission = async (
    values: DeckResponse,
    equipmentWarningConfirmed = false,
    phase: 'equipment' | 'deck' = 'deck'
  ) => {
    const confirmsEquipment = phase === 'equipment' || !lobbyHasPhaseInfo;
    if (confirmsEquipment && !equipmentWarningConfirmed) {
      const emptyEquipmentSlots = getEmptyEquipmentSlots(
        values,
        data.deck.modular,
        baseEquipment
      );

      if (emptyEquipmentSlots.length > 0) {
        setPendingEquipmentSubmission({
          values,
          emptySlots: emptyEquipmentSlots
        });
        return;
      }
    }

    const matchupIdToRestore = selectedMatchupId;
    setSubmitError(null);
    setIsSubmitting(true);

    const hands = values.weapons.map((item) => item.id.split('-')[0]);
    const deck = values.deck.map((card) => card.split('-')[0]);
    const modularOriginal = [...(data?.deck?.modular ?? [])];
    const assigned = (values as any).assignedModulars || {
      head: [],
      chest: [],
      arms: [],
      legs: []
    };

    const removeOne = (arr: string[], val: string) => {
      const i = arr.indexOf(val);
      if (i === -1) return arr.slice();
      const copy = arr.slice();
      copy.splice(i, 1);
      return copy;
    };

    let modularRemaining = modularOriginal.slice();
    Object.keys(assigned).forEach((k) => {
      const list: string[] = (assigned as any)[k] || [];
      list.forEach((c) => {
        modularRemaining = removeOne(modularRemaining, c);
      });
    });

    const filterWeaponsSB = (
      totalWeapons: Weapon[],
      equippedWeapons: string[]
    ) => {
      const indexedWeapons: any = {};

      for (const weaponName of equippedWeapons) {
        indexedWeapons[weaponName] = (indexedWeapons[weaponName] || 0) + 1;
      }

      return totalWeapons.filter((weapon) => {
        if (indexedWeapons[weapon.img]) {
          //img = name = id
          indexedWeapons[weapon.img]--;
          return false;
        }
        return true;
      });
    };

    const weaponsSB = filterWeaponsSB(
      [...weaponsIndexed, ...weaponsSBIndexed],
      [...hands]
    )
      .filter((item: { id: string }) => item.id !== 'NONE00')
      .map((item: { id: string }) => item.id.split('-')[0]);

    const inventory = [
      ...weaponsSB,
      ...headClone.concat(headSBClone),
      ...chestClone.concat(chestSBClone),
      ...armsClone.concat(armsSBClone),
      ...legsClone.concat(legsSBClone),
      ...(data?.deck?.demiHero ?? []),
      ...modularRemaining,
      ...(deckIndexed
        .concat(deckSBIndexed)
        .filter((x) => !values.deck.includes(x))
        .map((card) => card.split('-')[0]) ?? [])
    ].filter((item) => item !== 'NONE00');

    const submitDeck = {
      hero: data?.deck.hero,
      hands,
      head: values.head,
      chest: values.chest,
      arms: values.arms,
      legs: values.legs,
      deck,
      inventory
    };
    const requestBody: SubmitSideboardAPI = {
      gameName: gameID,
      playerID: playerID,
      authKey: authKey,
      submission: JSON.stringify(submitDeck), // the API unmarshals the JSON inside the unmarshaled JSON.
      phase
    };

    // Save sideboard changes to FaB Bazaar (sticky sideboarding) BEFORE
    // submitting to Talishar, because the Talishar submit may start the game
    // immediately and any lobby refresh that follows could trigger the
    // auto-apply matchup effect with a stale/new key.
    // The deck URL is authoritative. Never send a Fabrary deck ID to Bazaar,
    // even if stale game state still contains a Bazaar ID from an earlier game.
    const bazaarDeckId = extractBazaarDeckIdFromLink(gameLobby?.myDeckLink);
    const opponentHeroId = gameLobby?.theirHero;
    let resolvedMetafyId = metafyId;
    let resolvedMetafyHash = metafyHash;
    let resolvedMetafyTimestamp = metafyTimestamp;

    // If Bazaar deck/opponent are known but metafy credentials are missing,
    // force-refresh TryLoginAPI and retry with fresh values.
    if (
      phase === 'deck' &&
      bazaarDeckId &&
      opponentHeroId &&
      (!resolvedMetafyId || !resolvedMetafyHash || !resolvedMetafyTimestamp)
    ) {
      try {
        const refreshedAuth: any = await refreshAuth();
        const refreshed = refreshedAuth?.data;
        resolvedMetafyId =
          refreshed?.metafyID ?? refreshed?.metafyId ?? resolvedMetafyId;
        resolvedMetafyHash = refreshed?.metafyHash ?? resolvedMetafyHash;
        resolvedMetafyTimestamp =
          refreshed?.timestamp ?? resolvedMetafyTimestamp;
      } catch (authRefreshErr) {
        // Auth refresh failed
      }
    }

    const canSyncBazaarSideboard =
      phase === 'deck' &&
      bazaarDeckId &&
      opponentHeroId &&
      resolvedMetafyId &&
      resolvedMetafyHash &&
      resolvedMetafyTimestamp;

    if (canSyncBazaarSideboard) {
      const multisetDiff = (have: string[], remove: string[]): string[] => {
        const counts = new Map<string, number>();
        for (const card of have) counts.set(card, (counts.get(card) ?? 0) + 1);
        for (const card of remove) {
          const c = counts.get(card) ?? 0;
          if (c <= 1) counts.delete(card);
          else counts.set(card, c - 1);
        }
        return Array.from(counts.entries()).flatMap(([card, n]) =>
          Array(n).fill(card)
        );
      };
      // Use lobby deck data to compute which cards moved in/out of main deck
      const originalMain: string[] = data?.deck?.cards ?? [];
      const sideboardIn = multisetDiff(deck, originalMain);
      const sideboardOut = multisetDiff(originalMain, deck);
      try {
        await updateBazaarMatchup({
          deckId: bazaarDeckId,
          heroId: opponentHeroId,
          metafyId: resolvedMetafyId,
          metafyHash: resolvedMetafyHash,
          metafyTimestamp: resolvedMetafyTimestamp,
          sideboard: { in: sideboardIn, out: sideboardOut }
        }).unwrap();
      } catch (bazaarErr) {
        // Bazaar sync failure should not block the Talishar submit
      }
    }

    try {
      const submitResponse: any = await submitSideboardMutation(
        requestBody
      ).unwrap();

      const submitError = submitResponse?.deckError ?? submitResponse?.error;
      if (submitError) {
        setSubmitError(String(submitError));
        return;
      }

      // If game started, capture and store the auth key for future use
      if (submitResponse?.gameStarted && submitResponse?.authKey && gameID) {
        setIsStartingGame(true);
        saveGameAuthKey(gameID, submitResponse.authKey, playerID);
        // The existing useEffect in this component will navigate to /game/play/{gameID}
        // when gameLobby?.isMainGameReady becomes true
      }
    } catch (err: any) {
      const serverError = err?.data?.error ?? err?.data?.deckError;
      setSubmitError(
        serverError
          ? String(serverError)
          : t('GAME_LOBBY.SUBMIT_FAILED', {
              status: err?.status ?? 'unknown',
              gameId: gameID
            })
      );
    } finally {
      setIsSubmitting(false);
      if (matchupIdToRestore) {
        setSelectedMatchupId(matchupIdToRestore);
      }
    }
  };

  const equipmentSlotLabels: Record<EquipmentSlotName, string> = {
    head: t('GAME_LOBBY.HEAD'),
    chest: t('GAME_LOBBY.CHEST'),
    arms: t('GAME_LOBBY.ARMS'),
    legs: t('GAME_LOBBY.LEGS')
  };

  const confirmEquipmentSubmission = () => {
    if (!pendingEquipmentSubmission) return;

    const { values } = pendingEquipmentSubmission;
    setPendingEquipmentSubmission(null);
    void handleFormSubmission(values, true, 'equipment');
  };

  return (
    <main className={mainClassNames}>
      <Toaster position="top-left" toastOptions={TOAST_OPTIONS} />
      {pendingEquipmentSubmission &&
        createPortal(
          <dialog open className={styles.modal}>
            <article>
              <header>
                {t('GAME_LOBBY.EMPTY_EQUIPMENT_WARNING', {
                  count: pendingEquipmentSubmission.emptySlots.length,
                  slots: pendingEquipmentSubmission.emptySlots
                    .map((slot) => equipmentSlotLabels[slot])
                    .join(', ')
                })}
              </header>
              <div className={styles.modalButtons}>
                <button type="button" onClick={confirmEquipmentSubmission}>
                  {t('GAME_LOBBY.YES')}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingEquipmentSubmission(null)}
                >
                  {t('GAME_LOBBY.NO')}
                </button>
              </div>
            </article>
          </dialog>,
          document.body
        )}
      {gameLobby?.chatInvited &&
        showChatModal &&
        createPortal(
          <>
            <dialog open className={styles.modal}>
              <article>
                <header>{modal}</header>
                <button onClick={clickYes}>{t('GAME_LOBBY.YES')}</button>
                <button onClick={clickNo}>{t('GAME_LOBBY.NO')}</button>
              </article>
            </dialog>
          </>,
          document.body
        )}
      {needToDoDisclaimer &&
        createPortal(
          <>
            <dialog open={needToDoDisclaimer}>
              <article className={styles.disclaimerArticles}>
                <header className={styles.disclaimerHeader}>
                  {t('GAME_LOBBY.OPEN_FORMAT_DISCLAIMER_HEADER')}
                </header>
                <p style={{ marginBottom: '1em' }}>
                  <Trans i18nKey="GAME_LOBBY.OPEN_FORMAT_DISCLAIMER">
                    Note that new cards are added on a &apos;best-effort&apos;
                    basis and there may be more bugs and inaccurate card
                    interactions. It may not be a completely accurate
                    representation of the Rules as written. If you have
                    questions about interactions or rulings, please contact the{' '}
                    <a
                      href={JUDGE_HUB_DISCORD_URL}
                      target="_blank"
                      rel="noreferrer"
                    >
                      JudgeHub Discord
                    </a>{' '}
                    for clarification.
                  </Trans>
                </p>
                <div className={styles.disclaimerAcceptButtons}>
                  <button
                    onClick={() => {
                      localStorage.setItem(
                        'openFormatDisclaimerAccepted',
                        'true'
                      );
                      setAcceptedDisclaimer(true);
                    }}
                  >
                    {t('GAME_LOBBY.I_ACCEPT')}
                  </button>
                </div>
                <div className={styles.disclaimerButtons}>
                  <button
                    onClick={() => {
                      navigate('/');
                    }}
                    className={leaveLobby}
                  >
                    {t('GAME_LOBBY.NO_THANKS')}
                  </button>
                </div>
              </article>
            </dialog>
          </>,
          document.body
        )}
      <LobbyUpdateHandler />
      <Formik
        initialValues={{
          hero: data?.deck.hero,
          deck: deckIndexed,
          weapons:
            weaponsIndexed.length > 0
              ? weaponsIndexed
              : [weaponsSBIndexed.find((w) => w.img === 'NONE00')!],
          head: defaultLoadout.equipment.head,
          chest: defaultLoadout.equipment.chest,
          arms: defaultLoadout.equipment.arms,
          legs: defaultLoadout.equipment.legs,
          assignedModulars: defaultLoadout.assignedModulars
        }}
        onSubmit={(values) =>
          handleFormSubmission(
            values,
            false,
            lobbyPhase === 'equipment' ? 'equipment' : 'deck'
          )
        }
        validationSchema={deckValidation(
          deckSize,
          maxDeckSize,
          handsTotal,
          lobbyPhase !== 'equipment'
        )}
        validateOnChange={true}
        validateOnBlur={true}
        validateOnMount={true}
        enableReinitialize
      >
        <Form className={styles.form}>
          <FormikDebugLogger />
          <PhaseRevalidator phase={lobbyPhase} />
          <div
            className={classNames(styles.gridLayout, {
              [styles.gridLayoutWithAd]: showLobbyAd
            })}
          >
            <div className={styles.titleContainer}>
              <CardPopUp
                cardNumber={data.deck.hero}
                containerClass={classNames(styles.leftCol, styles.rankHost)}
                disableTilt
              >
                <div
                  className={styles.leftCol}
                  style={{
                    backgroundImage: leftPic,
                    ...heroCropFocusStyle(leftHero)
                  }}
                >
                  <MasteryPlate
                    level={leftMasteryLevel}
                    variant="inside"
                    rank="detached"
                  />
                  <MyLoadout />
                  <div className={styles.dimPic}>
                    <h3 aria-busy={isLoading}>
                      <UserBadgeIcons
                        isContributor={userPatronStatus.isContributor}
                        isPvtVoidPatron={userPatronStatus.isPvtVoidPatron}
                        isPatron={userPatronStatus.isPatron}
                        metafyTiers={userMetafyTiers}
                        linkClassName={styles.lobbyIconLink}
                        iconClassName={styles.lobbyIcon}
                      />
                      <span className={styles.lobbyPlayerName}>
                        {String(data.displayName ?? '').substring(0, 15)}
                      </span>
                    </h3>
                  </div>
                </div>
                <MasteryRank level={leftMasteryLevel} />
              </CardPopUp>
              <CardPopUp
                cardNumber={gameLobby?.theirHero ?? 'CardBack'}
                containerClass={classNames(styles.rightCol, styles.rankHost)}
                disableTilt
              >
                <div
                  className={styles.rightCol}
                  style={{
                    backgroundImage: rightPic,
                    ...heroCropFocusStyle(rightHero)
                  }}
                >
                  <MasteryPlate
                    level={rightMasteryLevel}
                    variant="inside"
                    rank="detached"
                  />
                  {gameLobby?.theirArena && (
                    <Loadout
                      loadout={gameLobby.theirArena}
                      mirrored
                      isOpponent
                    />
                  )}
                  {isOpponentLoading && (
                    <div
                      className={styles.opponentLoading}
                      role="status"
                      aria-label={t('GAME_LOBBY.WAITING')}
                    >
                      <span
                        className={styles.opponentSpinner}
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  {openInviteFriend && (
                    <button
                      type="button"
                      className={styles.inviteFriendButton}
                      onClick={openInviteFriend}
                    >
                      {t('GAME_LOBBY.INVITE_FRIEND')}
                    </button>
                  )}
                  {playerID === 1 &&
                    gameLobby?.theirHero &&
                    gameLobby.theirHero !== 'CardBack' &&
                    !COMPETITIVE_FORMATS.has(data.format as string) &&
                    !gameLobby?.amIChoosingFirstPlayer &&
                    !gameLobby?.isOpponentAI && (
                      <button
                        type="button"
                        className={styles.kickButton}
                        onClick={handleKickPlayer}
                        disabled={isKickingPlayer}
                        title={t('GAME_LOBBY.KICK_TITLE', {
                          name: isStreamerMode
                            ? t('GAME_LOBBY.OPPONENT')
                            : gameLobby.theirName
                        })}
                        aria-label={t('GAME_LOBBY.KICK_LABEL')}
                      >
                        {t('GAME_LOBBY.KICK')}
                      </button>
                    )}
                  <div className={styles.dimPic}>
                    {gameLobby?.theirHero &&
                      gameLobby.theirHero !== 'CardBack' && (
                        <h3
                          ref={opponentNameRef}
                          onMouseEnter={handleNoteTooltipOpen}
                          onMouseLeave={handleNoteTooltipClose}
                          aria-busy={!gameLobby}
                          style={{ cursor: opponentNote ? 'help' : 'default' }}
                        >
                          <UserBadgeIcons
                            isContributor={
                              gameLobby?.theirIsContributor ?? false
                            }
                            isPvtVoidPatron={
                              gameLobby?.theirIsPvtVoidPatron ?? false
                            }
                            isPatron={gameLobby?.theirIsPatron ? true : false}
                            metafyTiers={gameLobby?.theirMetafyTiers}
                            linkClassName={styles.lobbyIconLink}
                            iconClassName={styles.lobbyIcon}
                          />
                          <span className={styles.lobbyPlayerName}>
                            {isStreamerMode
                              ? t('GAME_LOBBY.OPPONENT')
                              : String(gameLobby?.theirName ?? '').substring(
                                  0,
                                  15
                                )}
                          </span>
                        </h3>
                      )}
                    <div className={styles.heroName}>
                      {gameLobby?.theirHeroName != ''
                        ? ''
                        : t('GAME_LOBBY.WAITING')}
                    </div>
                  </div>
                </div>
                <MasteryRank level={rightMasteryLevel} />
              </CardPopUp>
              {showsSettingsInPanel && (
                <div className={styles.panelLobbySettings} title={lobbyTooltip}>
                  {lobbySettingsContent}
                </div>
              )}
            </div>

            {!isWideScreen && showLobbySettings && !showsSettingsInPanel && (
              <div className={styles.lobbySettingsBar} title={lobbyTooltip}>
                {lobbySettingsContent}
              </div>
            )}

            {gameLobby?.amIChoosingFirstPlayer && !needToDoDisclaimer
              ? createPortal(<ChooseFirstTurn />, document.body)
              : !isWideScreen && (
                  <nav className={styles.mobileNav}>
                    <ul>
                      {!isWideScreen && (
                        <li>
                          <button
                            aria-label={t('GAME_LOBBY.LEAVE_TITLE')}
                            className={leaveClasses}
                            onClick={handleLeave}
                            type="button"
                          >
                            {t('GAME_LOBBY.LEAVE')}
                          </button>
                        </li>
                      )}
                    </ul>
                    <ul>
                      {shouldShowMatchupsUI && (
                        <li>
                          <button
                            className={matchupClasses}
                            onClick={handleMatchupClick}
                            type="button"
                          >
                            {t('GAME_LOBBY.MATCHUPS')}
                          </button>
                        </li>
                      )}
                      {showEquipmentTab && (
                        <li>
                          <button
                            className={eqClasses}
                            onClick={handleEquipmentClick}
                            type="button"
                          >
                            <div className={styles.icon}>
                              <GiCapeArmor />
                            </div>
                            {t('GAME_LOBBY.EQUIPMENT')}
                          </button>
                        </li>
                      )}
                      <li>
                        <button
                          className={deckClasses}
                          onClick={handleDeckClick}
                          type="button"
                        >
                          <div className={styles.icon}>
                            <SiBookstack />
                          </div>
                          {t('GAME_LOBBY.DECK')}
                        </button>
                      </li>
                      <li>
                        <button
                          className={chatClasses}
                          onClick={handleChatClick}
                          type="button"
                        >
                          {unreadChat && (
                            <>
                              <FaExclamationCircle />{' '}
                            </>
                          )}
                          {t('GAME_LOBBY.CHAT')}
                        </button>
                      </li>
                    </ul>
                  </nav>
                )}
            {isWideScreen ? (
              <div className={styles.deckSelectorContainer}>
                <nav className={styles.inLineNav}>
                  <ul>
                    {showEquipmentTab && (
                      <li>
                        <button
                          className={eqClasses}
                          onClick={handleEquipmentClick}
                          type="button"
                        >
                          <div className={styles.icon}>
                            <GiCapeArmor />
                          </div>
                          {t('GAME_LOBBY.EQUIPMENT')}
                        </button>
                      </li>
                    )}
                    <li>
                      <button
                        className={deckClasses}
                        onClick={handleDeckClick}
                        type="button"
                      >
                        <div className={styles.icon}>
                          <SiBookstack />
                        </div>
                        {t('GAME_LOBBY.DECK')}
                      </button>
                    </li>
                  </ul>
                  <div style={{ marginLeft: 'auto' }}>
                    <DesktopDeckSelectionButtons
                      deckIndexed={deckIndexed}
                      deckSBIndexed={deckSBIndexed}
                      activeTab={buildTab}
                      filtersExpanded={filtersExpanded}
                      setFiltersExpanded={setFiltersExpanded}
                    />
                  </div>
                </nav>
                {buildTab === 'equipment' && (
                  <Equipment
                    lobbyInfo={data}
                    weapons={weaponsIndexed}
                    weaponSB={weaponsSBIndexed}
                    assigned={assigned}
                    setAssigned={setAssigned}
                    baseEquipment={baseEquipment}
                    hands={hands}
                    modularState={modularState}
                    setModularState={setModularState}
                  />
                )}
                {buildTab === 'deck' && (
                  <Deck
                    deck={deckPool}
                    cardDictionary={data?.deck?.cardDictionary}
                    filtersExpanded={filtersExpanded}
                    setFiltersExpanded={setFiltersExpanded}
                    isDesktop={true}
                  />
                )}
              </div>
            ) : (
              <>
                {effectiveTab === 'equipment' && (
                  <Equipment
                    lobbyInfo={data}
                    weapons={weaponsIndexed}
                    weaponSB={weaponsSBIndexed}
                    assigned={assigned}
                    setAssigned={setAssigned}
                    baseEquipment={baseEquipment}
                    hands={hands}
                    modularState={modularState}
                    setModularState={setModularState}
                  />
                )}
                {effectiveTab === 'deck' && (
                  <Deck
                    deck={deckPool}
                    cardDictionary={data?.deck?.cardDictionary}
                    filtersExpanded={filtersExpanded}
                    setFiltersExpanded={setFiltersExpanded}
                    isDesktop={false}
                  />
                )}
              </>
            )}
            {(effectiveTab === 'chat' || isWideScreen) && (
              <div
                className={
                  !isDeckValid
                    ? styles.chatAreaContainerRestrained
                    : styles.chatAreaContainer
                }
              >
                {isWideScreen && showLobbySettings && (
                  <div
                    className={styles.desktopLobbySettingsBar}
                    title={lobbyTooltip}
                  >
                    {lobbySettingsContent}
                  </div>
                )}
                <LobbyChat />
              </div>
            )}

            {shouldShowMatchupsUI &&
              (effectiveTab === 'matchups' || isWideScreen) && (
                <Matchups
                  refetch={refetch}
                  selectedMatchupId={selectedMatchupId}
                  onMatchupSelected={setSelectedMatchupId}
                  suggestedMatchupId={suggestedMatchupId}
                  isReadied={
                    !!(
                      gameLobby?.canUnreadySideboard ||
                      gameLobby?.canUnreadyEquipment ||
                      gameLobby?.amIChoosingFirstPlayer
                    )
                  }
                />
              )}

            {!isWideScreen && effectiveTab !== 'chat' && (
              <div className={styles.mobileBottomActions}></div>
            )}

            {!isWideScreen && effectiveTab !== 'chat' && (
              <div className={styles.spacer}></div>
            )}

            {showLobbyAd && <LobbyAd />}
            <StickyFooter
              deckSize={deckSize}
              submitSideboard={gameLobby?.canSubmitSideboard ?? false}
              canUnreadySideboard={gameLobby?.canUnreadySideboard ?? false}
              isUnreadyLoading={submitLobbyInputData.isLoading}
              isSubmitting={isSubmitting}
              handleLeave={handleLeave}
              isWidescreen={isWideScreen}
              needToDoDisclaimer={needToDoDisclaimer}
              onUnreadySideboard={() =>
                handleUnready(
                  'Unready Sideboard',
                  'GAME_LOBBY.SIDEBOARD_UNREADY_FAILURE'
                )
              }
              onIsValidChange={setIsDeckValid}
              onSendInviteClick={openInviteFriend}
              onChangeDeckClick={
                canChangeDeck ? () => setIsChangeDeckOpen(true) : undefined
              }
              phase={lobbyPhase}
              canSubmitEquipment={gameLobby?.canSubmitEquipment ?? false}
              canUnreadyEquipment={gameLobby?.canUnreadyEquipment ?? false}
              onUnreadyEquipment={() =>
                handleUnready(
                  'Unready Equipment',
                  'GAME_LOBBY.EQUIPMENT_UNREADY_FAILURE'
                )
              }
            />
          </div>
        </Form>
      </Formik>
      <CardPortal />
      <ChatCardDetail />
      <ChangeDeckModal
        isOpen={isChangeDeckOpen && canChangeDeck}
        onClose={() => setIsChangeDeckOpen(false)}
        onChanged={refetch}
        gameID={gameID}
        playerID={playerID}
        authKey={authKey}
        format={lobbyFormatCode}
      />

      <InviteFriendModal
        isOpen={isInviteFriendOpen && canInviteFriends}
        onClose={closeInviteFriend}
        gameID={gameID}
        authKey={authKey}
      />

      {/* Opponent note tooltip in lobby */}
      {opponentNote &&
        isNoteTooltipOpen &&
        createPortal(
          <div
            className={styles.noteTooltip}
            style={{
              top: `${noteTooltipPosition.top}px`,
              left: `${noteTooltipPosition.left}px`
            }}
          >
            {opponentNote}
          </div>,
          document.body
        )}
    </main>
  );
};

const PhaseRevalidator = ({ phase }: { phase: LobbyPhase }) => {
  const { validateForm } = useFormikContext<DeckResponse>();

  useEffect(() => {
    void validateForm();
  }, [phase, validateForm]);

  return null;
};

const FormikDebugLogger = () => {
  const { submitCount, isValid, errors, values, isSubmitting } =
    useFormikContext<DeckResponse>();
  const previousSubmitCount = React.useRef(submitCount);

  useEffect(() => {
    if (submitCount > previousSubmitCount.current) {
      previousSubmitCount.current = submitCount;
    }
  }, [submitCount, isValid, errors, values, isSubmitting]);

  return null;
};

// Component to handle Filters, Select All/None buttons for desktop - has access to Formik context
const DesktopDeckSelectionButtons = ({
  deckIndexed,
  deckSBIndexed,
  activeTab,
  filtersExpanded,
  setFiltersExpanded
}: {
  deckIndexed: string[];
  deckSBIndexed: string[];
  activeTab: string;
  filtersExpanded: boolean;
  setFiltersExpanded: (value: boolean) => void;
}) => {
  const { t } = useTranslation();
  const { setFieldValue } = useFormikContext<DeckResponse>();

  const handleSelectAll = () => {
    const allCards = [...deckIndexed, ...deckSBIndexed];
    setFieldValue('deck', allCards);
  };

  const handleSelectNone = () => {
    setFieldValue('deck', []);
  };

  // Only show buttons when Deck tab is active
  if (activeTab !== 'deck') {
    return null;
  }

  return (
    <div className={styles.selectionButtons}>
      <button
        className={styles.selectionButton}
        onClick={() => setFiltersExpanded(!filtersExpanded)}
        type="button"
        title={
          filtersExpanded
            ? t('GAME_LOBBY.COLLAPSE_FILTERS')
            : t('GAME_LOBBY.EXPAND_FILTERS')
        }
      >
        {filtersExpanded ? (
          <MdArrowDropDown size={24} />
        ) : (
          <MdArrowRight size={24} />
        )}
        {t('GAME_LOBBY.FILTERS')}
      </button>
      <button
        className={styles.selectionButton}
        onClick={handleSelectAll}
        type="button"
        title={t('GAME_LOBBY.SELECT_ALL_TITLE')}
      >
        {t('GAME_LOBBY.SELECT_ALL')}
      </button>
      <button
        className={styles.selectionButton}
        onClick={handleSelectNone}
        type="button"
        title={t('GAME_LOBBY.SELECT_NONE_TITLE')}
      >
        {t('GAME_LOBBY.SELECT_NONE')}
      </button>
    </div>
  );
};

export default Lobby;
