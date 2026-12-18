import React, { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from 'app/Hooks';
import classNames from 'classnames';
import {
  GAME_FORMAT,
  GAME_VISIBILITY,
  AI_DECK,
  AI_DECKS_FOR_FORMAT,
  isFixedDeckFormat,
  getFixedDecks,
  PRECON_DECKS,
  FAB_BAZAAR_DECK_URL_BASE,
  normalizeFormat
} from 'appConstants';
import {
  useCreateGameMutation,
  useGetFavoriteDecksQuery,
  useGetHeroMasteryQuery,
  useGetBazaarDecksQuery,
  useClearRustCountersMutation,
  useGetLegalHeroesQuery,
  useGetLegalHeroIdsQuery,
  useGetFriendsListQuery,
  useSendGameInviteMutation
} from 'features/api/apiSlice';
import { isHeroLegalIn } from 'utils/heroLegality';
import {
  selectMetafyId,
  selectCurrentUserName,
  selectMetafyHash,
  selectMetafyTimestamp
} from 'features/auth/authSlice';
import { setGameStart } from 'features/game/GameSlice';
import useAuth from 'hooks/useAuth';
import useSupporterStatus from 'hooks/useSupporterStatus';
import useRustCounters, {
  requestRustPanelAttention
} from 'hooks/useRustCounters';
import { CreateGameAPI } from 'interface/API/CreateGame.php';
import { BazaarDeck } from 'interface/API/GetBazaarDecks';
import { FavoriteDeck } from 'interface/API/GetFavoriteDecks.php';
import { useNavigate, useSearchParams } from 'react-router-dom';
import styles from './CreateGame.module.css';
import { FieldErrors, SubmitHandler, useForm } from 'react-hook-form';
import { ErrorMessage } from '@hookform/error-message';
import { FaQuestionCircle, FaChevronUp, FaChevronDown } from 'react-icons/fa';
import {
  HEROES_OF_RATHE,
  CLASS_OF_RATHE
} from '../../index/components/filter/constants';
import { generateCroppedImageUrl, getHeroCropFocusX } from 'utils/cropImages';
import { ImageSelect, ImageSelectOption } from 'components/ImageSelect';
import { BotDeckPicker } from './BotDeckPicker';
import RustCounterPanel from 'components/RustCounterPanel';
import { useTranslation, Trans } from 'react-i18next';
import { useQuickJoinOptional } from 'routes/index/components/quickJoin';
import {
  buildHeroGameDescription,
  formatSelectedHeroes,
  hasOscilioHero,
  OSCILIO_VARIANTS,
  OscilioVariant,
  parseHeroNames
} from './gameDescription';
import MasteryProgressCard from 'features/mastery/MasteryProgressCard';
import { emptyMastery, masteryHeroId } from 'features/mastery/mastery';
import { getCookie, setCookie } from 'utils/cookies';
import { formatDeckLabel } from 'utils/formatUtils';
import DeckLegality from 'components/DeckLegality';
import Notice, { ServerErrorNotice } from 'components/Notice';
import {
  describeThrownError,
  ServerError,
  toServerError
} from 'utils/serverError';
import FindMatchStatus from 'routes/index/components/findMatch/FindMatchStatus';
import FindMatchQueueList from 'routes/index/components/findMatch/FindMatchQueueList';
import { MAX_FIND_MATCH_QUEUES } from 'routes/index/components/findMatch/useFindMatchQueues';

type CreateGameProps = {
  inUnifiedPanel?: boolean;
  userLayout?: boolean;
};

const VISIBILITY_OPTIONS = [
  {
    value: GAME_VISIBILITY.PUBLIC,
    labelKey: 'MENU.CREATE_GAME.VISIBILITIES.PUBLIC'
  },
  {
    value: GAME_VISIBILITY.PRIVATE,
    labelKey: 'MENU.CREATE_GAME.VISIBILITIES.PRIVATE'
  },
  {
    value: GAME_VISIBILITY.FRIENDS_ONLY,
    labelKey: 'MENU.CREATE_GAME.VISIBILITIES.FRIENDS'
  }
];

const CreateGame = ({
  inUnifiedPanel = false,
  userLayout
}: CreateGameProps) => {
  const quickJoinCtx = useQuickJoinOptional();
  const settingsLabelId = React.useId();
  const {
    isLoggedIn,
    isLoading: isAuthLoading,
    currentUserName: authUserName
  } = useAuth();
  const isAuthPending = isAuthLoading || (isLoggedIn && !authUserName);
  const { isSupporter } = useSupporterStatus();
  const hasUserLayout = userLayout ?? isLoggedIn;
  // Keep the cached user form mounted while actual authentication resolves.
  const isEmbedded = quickJoinCtx !== null && hasUserLayout;
  const useUnifiedPanelStyles = isEmbedded || inUnifiedPanel;
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { data, isLoading, isSuccess } = useGetFavoriteDecksQuery(undefined, {
    skip: isAuthPending || !isLoggedIn
  });
  const { data: masteryData } = useGetHeroMasteryQuery(undefined, {
    skip: isAuthPending || !isLoggedIn || isEmbedded,
    refetchOnMountOrArgChange: true
  });
  const [searchParams] = useSearchParams();
  const urlDeckLink =
    searchParams.get('fabdb') ?? searchParams.get('decksToTry') ?? '';
  const [createGame] = useCreateGameMutation();
  const inviteFriendId = Number(searchParams.get('invite')) || 0;
  const { data: friendsData } = useGetFriendsListQuery(undefined, {
    skip: !inviteFriendId || isAuthPending || !isLoggedIn
  });
  const inviteFriend = inviteFriendId
    ? friendsData?.friends?.find(
        (friend) => Number(friend.friendUserId) === inviteFriendId
      )
    : undefined;
  const inviteFriendName = inviteFriend
    ? inviteFriend.nickname || inviteFriend.username
    : '';
  const [sendGameInvite] = useSendGameInviteMutation();
  const { data: legalHeroesByFormat } = useGetLegalHeroesQuery();
  const [clearRustCounters] = useClearRustCountersMutation();
  const { canViewRustCounters, rustCounters, isRustLocked } = useRustCounters();
  const showsRustPanel = isLoggedIn && canViewRustCounters && !isEmbedded;
  useEffect(() => {
    if (!showsRustPanel) return;
    (window as any)._talishar_onRewardedAdGranted = () => {
      clearRustCounters();
    };
    return () => {
      delete (window as any)._talishar_onRewardedAdGranted;
    };
  }, [showsRustPanel, clearRustCounters]);

  // FaB Bazaar - standalone mode only (embedded mode uses QuickJoinContext)
  const metafyHash = useAppSelector(selectMetafyHash);
  const metafyTimestamp = useAppSelector(selectMetafyTimestamp);
  const metafyId = useAppSelector(selectMetafyId);
  const currentUserName = useAppSelector(selectCurrentUserName);
  const isBazaarEnabled = true;
  const canResolveBazaarAccess =
    !isAuthLoading && (!isLoggedIn || !!currentUserName);
  const [standaloneDeckSource, setStandaloneDeckSourceState] = useState<
    'talishar' | 'bazaar'
  >(() =>
    urlDeckLink
      ? 'talishar'
      : (localStorage.getItem('quickJoin_deckSource') as
          | 'talishar'
          | 'bazaar') ?? 'talishar'
  );
  const [standaloneSelectedBazaarDeck, setStandaloneSelectedBazaarDeck] =
    useState<string>(() => localStorage.getItem('quickJoin_bazaarDeck') ?? '');
  const canFetchBazaarStandalone =
    !isEmbedded &&
    isBazaarEnabled &&
    standaloneDeckSource === 'bazaar' &&
    !!metafyId &&
    !!metafyHash &&
    !!metafyTimestamp;
  const { data: bazaarData, isLoading: isBazaarLoading } =
    useGetBazaarDecksQuery(
      {
        metafyId: metafyId!,
        metafyHash: metafyHash!,
        metafyTimestamp: metafyTimestamp!
      },
      { skip: !canFetchBazaarStandalone }
    );
  const standaloneBazaarDeckOptions = useMemo(() => {
    if (!bazaarData?.decks) return [];
    return bazaarData.decks.map((deck: BazaarDeck) => ({
      value: deck.id ?? deck.deckId ?? '',
      label: formatDeckLabel(deck.name, deck.format ?? null),
      imageUrl: deck.hero ? generateCroppedImageUrl(deck.hero) : undefined,
      imageFocusX: getHeroCropFocusX(deck.hero)
    }));
  }, [bazaarData?.decks]);

  // If FaB Bazaar isn't enabled for this user, reset any stored 'bazaar' selection so
  // the disabled tab doesn't also get the deckTabActive class from a stale localStorage value.
  useEffect(() => {
    if (
      canResolveBazaarAccess &&
      !isBazaarEnabled &&
      standaloneDeckSource === 'bazaar'
    ) {
      setStandaloneDeckSourceState('talishar');
      localStorage.setItem('quickJoin_deckSource', 'talishar');
    }
  }, [canResolveBazaarAccess, isBazaarEnabled, standaloneDeckSource]);

  const setStandaloneDeckSource = (src: 'talishar' | 'bazaar') => {
    setStandaloneDeckSourceState(src);
    localStorage.setItem('quickJoin_deckSource', src);
    if (src === 'bazaar') {
      setValue('favoriteDecks', '');
      setValue(
        'fabdb',
        standaloneSelectedBazaarDeck
          ? `${FAB_BAZAAR_DECK_URL_BASE}${standaloneSelectedBazaarDeck}`
          : ''
      );
    } else {
      // Never retain a Bazaar URL after switching back to another provider.
      setValue('fabdb', '');
      setValue('favoriteDecks', selectedFavoriteDeck);
    }
  };
  const handleStandaloneSelectBazaarDeck = (deckId: string) => {
    setStandaloneSelectedBazaarDeck(deckId);
    localStorage.setItem('quickJoin_bazaarDeck', deckId);
    setValue('fabdb', deckId ? `${FAB_BAZAAR_DECK_URL_BASE}${deckId}` : '');
    setValue('favoriteDecks', '');
  };

  // Initial stuff to allow the lang to change
  const { t } = useTranslation();

  const {
    formState: { isSubmitting, errors },
    register,
    handleSubmit,
    reset,
    setValue,
    watch
  } = useForm<CreateGameAPI>({ mode: 'onBlur' });

  const initialValues: CreateGameAPI = useMemo(() => {
    const savedGameDescription =
      localStorage.getItem('lastGameDescription') || '';
    const urlGameDescription = searchParams.get('gameDescription');
    const gameDescription = urlGameDescription
      ? urlGameDescription
      : savedGameDescription;

    return {
      deck: '',
      fabdb: urlDeckLink,
      deckTestMode: false,
      format:
        searchParams.get('format') ??
        (hasUserLayout
          ? data?.lastFormat !== undefined
            ? data.lastFormat
            : GAME_FORMAT.CLASSIC_CONSTRUCTED
          : GAME_FORMAT.OPEN_CC),
      visibility:
        searchParams.get('visibility') ??
        (hasUserLayout
          ? data?.lastVisibility !== undefined
            ? data.lastVisibility == 1
              ? GAME_VISIBILITY.PUBLIC
              : data.lastVisibility == 2
              ? GAME_VISIBILITY.FRIENDS_ONLY
              : GAME_VISIBILITY.PRIVATE
            : GAME_VISIBILITY.PUBLIC
          : GAME_VISIBILITY.PRIVATE),
      decksToTry: '',
      favoriteDeck: false,
      favoriteDecks:
        !urlDeckLink && data?.lastUsedDeckIndex !== undefined
          ? data.favoriteDecks.find(
              (deck: FavoriteDeck) => deck.index === data.lastUsedDeckIndex
            )?.key
          : '',
      gameDescription,
      deckTestDeck: AI_DECK.DUMMY,
      openHands: false
    };
  }, [isSuccess, hasUserLayout]);

  const [selectedFormat, setSelectedFormat] = React.useState(
    initialValues.format
  );
  const [previousFormat, setPreviousFormat] = React.useState<string>(
    String(initialValues.format || '')
  );
  const [selectedHeroes, setSelectedHeroes] = React.useState<string[]>(() => {
    const saved = localStorage.getItem('lastSelectedHeroes');
    return saved ? JSON.parse(saved) : [];
  });
  const [selectedClasses, setSelectedClasses] = React.useState<string[]>(() => {
    const saved = localStorage.getItem('lastSelectedClasses');
    return saved ? JSON.parse(saved) : [];
  });
  const [oscilioVariant, setOscilioVariant] = React.useState<OscilioVariant>(
    () => {
      const saved = localStorage.getItem('lastOscilioVariant');
      return OSCILIO_VARIANTS.find((variant) => variant === saved) ?? '';
    }
  );
  const [gameDescription, setGameDescription] = React.useState(
    () => initialValues.gameDescription || ''
  );
  const [selectedFavoriteDeck, setSelectedFavoriteDeck] =
    React.useState<string>(initialValues.favoriteDecks || '');
  const effectiveMasteryDeck = isEmbedded
    ? quickJoinCtx!.effectiveFavoriteDecks
    : selectedFavoriteDeck;
  const selectedMasteryHero = data?.favoriteDecks.find(
    (deck: FavoriteDeck) => deck.key === effectiveMasteryDeck
  )?.hero;
  const selectedMasteryProgress = selectedMasteryHero
    ? masteryData?.heroes?.find(
        (hero) => hero.heroId === masteryHeroId(selectedMasteryHero)
      )
    : undefined;
  const [selectedPreconDeck, setSelectedPreconDeck] = React.useState<string>(
    PRECON_DECKS.LINKS[0]
  );
  const [isInitialized, setIsInitialized] = React.useState(false);
  const [isExpanded, setIsExpanded] = useState(() => {
    const savedState = getCookie('createGamePanelExpanded');
    return savedState !== 'false';
  });
  const [heroSearch, setHeroSearch] = React.useState<string>('');
  const [classSearch, setClassSearch] = React.useState<string>('');

  useEffect(() => {
    setCookie('createGamePanelExpanded', String(isExpanded));
  }, [isExpanded]);

  const formFormat = watch('format');
  const deckTestMode = watch('deckTestMode');
  const deckTestDeck = watch('deckTestDeck');
  const formVisibility = watch('visibility');
  const formGameDescription = watch('gameDescription');
  const isPrivateGame =
    !hasUserLayout || formVisibility === GAME_VISIBILITY.PRIVATE;
  const activeFormat = normalizeFormat(formFormat || selectedFormat) ?? '';
  const fixedDecks = getFixedDecks(activeFormat);
  const standaloneDeckHero =
    standaloneDeckSource === 'bazaar'
      ? bazaarData?.decks?.find(
          (deck: BazaarDeck) =>
            (deck.id ?? deck.deckId) === standaloneSelectedBazaarDeck
        )?.hero
      : data?.favoriteDecks.find(
          (deck: FavoriteDeck) => deck.key === selectedFavoriteDeck
        )?.hero;
  const canFindMatch = isEmbedded && isLoggedIn && !deckTestMode;
  const findMatchSummary = quickJoinCtx?.findMatchStatus?.summary;
  const isHeroIllegalForQueue =
    findMatchSummary?.format === activeFormat &&
    findMatchSummary.heroLegal === false;
  const { data: legalHeroIds } = useGetLegalHeroIdsQuery();
  const isDeckHeroIllegal =
    isHeroIllegalForQueue ||
    isHeroLegalIn(
      isEmbedded ? quickJoinCtx?.selectedDeckHero : standaloneDeckHero,
      activeFormat,
      legalHeroIds
    ) === false;
  const [serverError, setServerError] = useState<ServerError | null>(null);

  // A failure from the last attempt no longer applies once the deck or format changes.
  const activeDeckKey = quickJoinCtx
    ? `${quickJoinCtx.effectiveFabdb}|${quickJoinCtx.effectiveFavoriteDecks}`
    : `${standaloneDeckSource}|${selectedFavoriteDeck}|${standaloneSelectedBazaarDeck}`;
  useEffect(() => {
    setServerError(null);
  }, [activeFormat, activeDeckKey]);

  // Find match uses the same format and hero preference as the lobby.
  const setFindMatchCriteria = quickJoinCtx?.setFindMatchCriteria;
  const preconHero = isFixedDeckFormat(activeFormat)
    ? fixedDecks.HEROES[fixedDecks.LINKS.indexOf(selectedPreconDeck)] ?? null
    : null;
  useEffect(() => {
    if (!isEmbedded || !setFindMatchCriteria) return;
    setFindMatchCriteria(activeFormat, formGameDescription ?? '', preconHero);
  }, [
    isEmbedded,
    setFindMatchCriteria,
    activeFormat,
    formGameDescription,
    preconHero
  ]);

  const aiDeckOptions: ImageSelectOption[] = React.useMemo(
    () =>
      AI_DECKS_FOR_FORMAT(formFormat).map((aiDeck) => ({
        value: aiDeck.value,
        label: t(aiDeck.labelKey),
        imageUrl: generateCroppedImageUrl(aiDeck.hero),
        imageFocusX: getHeroCropFocusX(aiDeck.hero)
      })),
    [formFormat, t]
  );

  React.useEffect(() => {
    const allowed = AI_DECKS_FOR_FORMAT(formFormat);
    if (!allowed.some((aiDeck) => aiDeck.value === deckTestDeck)) {
      setValue('deckTestDeck', allowed[0].value);
    }
  }, [formFormat, deckTestDeck, setValue]);

  // When inside QuickJoinProvider (main menu), sync deck values from the shared context
  React.useEffect(() => {
    if (isEmbedded) {
      setValue('favoriteDecks', quickJoinCtx!.effectiveFavoriteDecks);
      setValue('fabdb', quickJoinCtx!.effectiveFabdb);
    }
  }, [
    quickJoinCtx?.effectiveFavoriteDecks,
    quickJoinCtx?.effectiveFabdb,
    setValue
  ]);

  // Normalize localStorage on mount - extract base option from expanded descriptions
  React.useEffect(() => {
    const stored = localStorage.getItem('lastGameDescription') || '';
    // If it contains hero/class names (has commas), extract the base option
    if (stored && stored.includes(',')) {
      let baseDescription = '';
      const words = stored.split(',').map((w) => w.trim());
      const classLabels = CLASS_OF_RATHE.map((classObj) => classObj.label);
      const isClassSelection = words.some((word) => classLabels.includes(word));

      if (stored.startsWith('Looking to play against ')) {
        baseDescription = isClassSelection
          ? 'Looking to play against a specific class'
          : 'Looking to play against a specific hero';
      } else if (
        stored.startsWith('No interest') ||
        stored.startsWith('Avoiding')
      ) {
        baseDescription = 'No interest in playing against specific hero';
        // Handle legacy formats
      } else if (stored.startsWith('Looking for ')) {
        baseDescription = isClassSelection
          ? 'Looking to play against a specific class'
          : 'Looking to play against a specific hero';
      }
      if (baseDescription) {
        localStorage.setItem('lastGameDescription', baseDescription);
      }
    }
  }, []);

  // Debug logging
  React.useEffect(() => {}, [selectedFormat, formFormat]);

  // Sync selectedFormat with form field
  React.useEffect(() => {
    setValue('format', selectedFormat);
  }, [selectedFormat, setValue]);

  // Sync selectedPreconDeck with form field for precon formats
  React.useEffect(() => {
    if (isFixedDeckFormat(formFormat || selectedFormat) && isInitialized) {
      setValue('fabdb', selectedPreconDeck);
    }
  }, [selectedPreconDeck, formFormat, selectedFormat, isInitialized, setValue]);

  // Use the same format legality list as the lobby.
  const uniqueHeroes = useMemo(() => {
    const currentFormat = normalizeFormat(formFormat || selectedFormat);
    return [...(legalHeroesByFormat?.[currentFormat ?? ''] ?? [])].sort();
  }, [formFormat, selectedFormat, legalHeroesByFormat]);

  useEffect(() => {
    if (!legalHeroesByFormat) return;
    const allowed = new Set(uniqueHeroes);
    const validHeroes = selectedHeroes.filter((hero) => allowed.has(hero));
    if (validHeroes.length === selectedHeroes.length) return;
    setSelectedHeroes(validHeroes);
    if (!hasOscilioHero(validHeroes)) setOscilioVariant('');
    if (
      gameDescription === 'Looking to play against a specific hero' ||
      gameDescription === 'No interest in playing against specific hero'
    ) {
      setValue(
        'gameDescription',
        buildHeroGameDescription(
          validHeroes,
          gameDescription === 'No interest in playing against specific hero',
          hasOscilioHero(validHeroes) ? oscilioVariant : ''
        )
      );
    }
  }, [legalHeroesByFormat, uniqueHeroes, selectedHeroes, gameDescription, oscilioVariant, setValue]);

  const uniqueClasses = useMemo(() => {
    const classNames = new Set(
      CLASS_OF_RATHE.map((classObj) => classObj.label)
    );
    return Array.from(classNames).sort();
  }, []);

  const handleFormatChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    applyFormat(e.target.value);
  };

  const selectFormat = (newFormat: string) => {
    applyFormat(newFormat);
    setValue('format', newFormat, { shouldDirty: true });
  };

  function applyFormat(newFormat: string) {
    const wasPrecon = isFixedDeckFormat(previousFormat);
    const isNewPrecon = isFixedDeckFormat(newFormat);

    setSelectedFormat(newFormat);
    setPreviousFormat(newFormat);

    if (isNewPrecon) {
      const firstDeck = getFixedDecks(newFormat).LINKS[0];
      setSelectedPreconDeck(firstDeck);
      setValue('fabdb', firstDeck);
    } else if (wasPrecon && !isNewPrecon) {
      // Only clear when switching OUT of precon format
      setValue('fabdb', '');
    }
    // If switching between non-precon formats, don't touch fabdb
  }

  const handleGameDescriptionChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const value = e.target.value;
    setGameDescription(value);
    setHeroSearch('');
    setClassSearch('');

    if (
      value !== 'Looking to play against a specific hero' &&
      value !== 'Looking to play against a specific class' &&
      value !== 'No interest in playing against specific hero'
    ) {
      setSelectedHeroes([]);
      setSelectedClasses([]);
      setValue('gameDescription', value);
    } else if (
      value === 'Looking to play against a specific hero' ||
      value === 'No interest in playing against specific hero'
    ) {
      if (selectedHeroes.length > 0) {
        setValue(
          'gameDescription',
          buildHeroGameDescription(
            selectedHeroes,
            value === 'No interest in playing against specific hero',
            oscilioVariant
          )
        );
      } else {
        setValue('gameDescription', value);
      }
    } else if (value === 'Looking to play against a specific class') {
      if (selectedClasses.length > 0) {
        const classList = selectedClasses.join(', ');
        setValue('gameDescription', `Looking to play against ${classList}`);
      } else {
        setValue('gameDescription', value);
      }
    }
  };

  const handleHeroSelection = (heroName: string, isChecked: boolean) => {
    let newSelectedHeroes: string[];

    if (isChecked) {
      // Add hero if not already selected and under limit of 3
      if (selectedHeroes.length < 3 && !selectedHeroes.includes(heroName)) {
        newSelectedHeroes = [...selectedHeroes, heroName];
      } else {
        return; // Don't add if limit reached or already selected
      }
    } else {
      // Remove hero
      newSelectedHeroes = selectedHeroes.filter((hero) => hero !== heroName);
    }

    setSelectedHeroes(newSelectedHeroes);

    if (!hasOscilioHero(newSelectedHeroes)) {
      setOscilioVariant('');
      localStorage.removeItem('lastOscilioVariant');
    }

    // Update the gameDescription field with the formatted string
    if (
      (newSelectedHeroes.length > 0 &&
        gameDescription === 'No interest in playing against specific hero') ||
      gameDescription === 'Looking to play against a specific hero'
    ) {
      setValue(
        'gameDescription',
        buildHeroGameDescription(
          newSelectedHeroes,
          gameDescription === 'No interest in playing against specific hero',
          oscilioVariant
        )
      );
    } else {
      setValue('gameDescription', initialValues.gameDescription || '');
    }
  };

  const handleOscilioVariantChange = (
    e: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const variant = e.target.value as OscilioVariant;
    setOscilioVariant(variant);
    if (variant) {
      localStorage.setItem('lastOscilioVariant', variant);
    } else {
      localStorage.removeItem('lastOscilioVariant');
    }
    setValue(
      'gameDescription',
      buildHeroGameDescription(selectedHeroes, false, variant)
    );
  };

  const handleClassSelection = (className: string, isChecked: boolean) => {
    let newSelectedClasses: string[];

    if (isChecked) {
      if (selectedClasses.length < 3 && !selectedClasses.includes(className)) {
        newSelectedClasses = [...selectedClasses, className];
      } else {
        return; // Don't add if limit reached or already selected
      }
    } else {
      newSelectedClasses = selectedClasses.filter(
        (classNameItem) => classNameItem !== className
      );
    }

    setSelectedClasses(newSelectedClasses);

    if (newSelectedClasses.length > 0) {
      const classList = newSelectedClasses.join(', ');
      setValue('gameDescription', `Looking to play against ${classList}`);
    } else {
      setValue('gameDescription', 'Looking to play against a specific class');
    }
  };

  const clearSelections = () => {
    setSelectedHeroes([]);
    setSelectedClasses([]);
    setOscilioVariant('');
    setHeroSearch('');
    setClassSearch('');
    localStorage.setItem('lastSelectedHeroes', JSON.stringify([]));
    localStorage.setItem('lastSelectedClasses', JSON.stringify([]));
    localStorage.removeItem('lastOscilioVariant');
    setGameDescription(
      gameDescription === 'Looking to play against a specific hero'
        ? 'Looking to play against a specific hero'
        : gameDescription === 'No interest in playing against specific hero'
        ? 'No interest in playing against specific hero'
        : 'Looking to play against a specific class'
    );
    setValue(
      'gameDescription',
      gameDescription === 'Looking to play against a specific hero'
        ? 'Looking to play against a specific hero'
        : gameDescription === 'No interest in playing against specific hero'
        ? 'No interest in playing against specific hero'
        : 'Looking to play against a specific class'
    );
  };

  useEffect(() => {
    reset(initialValues);
    setGameDescription(initialValues.gameDescription || '');

    const urlGameDescription = searchParams.get('gameDescription');

    if (urlGameDescription) {
      const isNoInterest = urlGameDescription.startsWith(
        'No interest in playing against '
      );
      const heroMatch = urlGameDescription.match(
        /^(?:Looking to play against|No interest in playing against) (.+)$/
      );
      if (heroMatch) {
        const names = heroMatch[1]
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const classLabels = new Set(CLASS_OF_RATHE.map((c) => c.label));
        const heroLabels = new Set(HEROES_OF_RATHE.map((h) => h.label));
        const parsedHeroes = parseHeroNames(heroMatch[1], [...heroLabels]);
        const validHeroes = (parsedHeroes ?? []).filter((n) => heroLabels.has(n));
        const validClasses = names.filter((n) => classLabels.has(n));
        if (validClasses.length > 0) {
          setSelectedClasses(validClasses.slice(0, 3));
          setSelectedHeroes([]);
          setGameDescription('Looking to play against a specific class');
          setValue(
            'gameDescription',
            `Looking to play against ${validClasses.slice(0, 3).join(', ')}`
          );
        } else if (validHeroes.length > 0) {
          setSelectedHeroes(validHeroes.slice(0, 3));
          setSelectedClasses([]);
          const baseDesc = isNoInterest
            ? 'No interest in playing against specific hero'
            : 'Looking to play against a specific hero';
          setGameDescription(baseDesc);
          setValue(
            'gameDescription',
            isNoInterest
              ? `No interest in playing against ${validHeroes
                  .slice(0, 3)
                  .join(', ')}`
              : `Looking to play against ${validHeroes.slice(0, 3).join(', ')}`
          );
        }
      }
    } else {
      const savedHeroes = localStorage.getItem('lastSelectedHeroes');
      const savedClasses = localStorage.getItem('lastSelectedClasses');
      const parsedHeroes = savedHeroes ? JSON.parse(savedHeroes) : [];
      const parsedClasses = savedClasses ? JSON.parse(savedClasses) : [];

      if (parsedHeroes.length > 0) {
        setSelectedHeroes(parsedHeroes);
      }
      if (parsedClasses.length > 0) {
        setSelectedClasses(parsedClasses);
      }

      const desc = initialValues.gameDescription || '';
      if (parsedHeroes.length > 0) {
        if (desc === 'No interest in playing against specific hero') {
          setValue(
            'gameDescription',
            buildHeroGameDescription(parsedHeroes, true)
          );
        } else if (desc === 'Looking to play against a specific hero') {
          setValue(
            'gameDescription',
            buildHeroGameDescription(parsedHeroes, false, oscilioVariant)
          );
        }
      } else if (parsedClasses.length > 0) {
        const classList = parsedClasses.join(', ');
        setValue('gameDescription', `Looking to play against ${classList}`);
      }
    }

    setSelectedFavoriteDeck(initialValues.favoriteDecks || '');
    const firstFixedDeck = getFixedDecks(initialValues.format).LINKS[0];
    setSelectedPreconDeck(firstFixedDeck);
    // Only set fabdb to a fixed deck if the format uses them
    if (isFixedDeckFormat(initialValues.format)) {
      setValue('fabdb', firstFixedDeck);
    } else if (isEmbedded && quickJoinCtx) {
      // Re-apply context deck values that were cleared by reset(initialValues).
      setValue('favoriteDecks', quickJoinCtx.effectiveFavoriteDecks);
      setValue('fabdb', quickJoinCtx.effectiveFabdb);
    }
    setIsInitialized(true);
  }, [initialValues, reset, setValue]);

  // Convert favorite decks to ImageSelect options
  const favoriteDeckOptions: ImageSelectOption[] = React.useMemo(() => {
    if (!data?.favoriteDecks) return [];
    return data.favoriteDecks.map((deck: FavoriteDeck) => ({
      value: deck.key,
      label: formatDeckLabel(deck.name, deck.format),
      imageUrl: generateCroppedImageUrl(deck.hero),
      imageFocusX: getHeroCropFocusX(deck.hero)
    }));
  }, [data?.favoriteDecks]);

  // Convert precon decks to ImageSelect options
  const preconDeckOptions: ImageSelectOption[] = React.useMemo(() => {
    return fixedDecks.LINKS.map((link, index) => ({
      value: link,
      label: fixedDecks.NAMES[index],
      imageUrl: generateCroppedImageUrl(fixedDecks.HEROES[index]),
      imageFocusX: getHeroCropFocusX(fixedDecks.HEROES[index])
    }));
  }, [fixedDecks]);

  // The values CreateGame.php gets for this form, also snapshotted by Find match queues.
  const prepareCreateValues = (values: CreateGameAPI): CreateGameAPI => {
    // if you're not logged in you can ONLY make a private game.
    if (!isLoggedIn) values.visibility = GAME_VISIBILITY.PRIVATE;
    values.openHands =
      values.visibility === GAME_VISIBILITY.PRIVATE && !!values.openHands;
    values.user = searchParams.get('user') ?? undefined;

    // When inside QuickJoinProvider (main menu), use deck from shared context.
    // For precon formats, keep the precon deck URL already set in values.fabdb via the form.
    if (isEmbedded && !isFixedDeckFormat(values.format)) {
      values.favoriteDecks = quickJoinCtx!.effectiveFavoriteDecks;
      values.fabdb = quickJoinCtx!.effectiveFabdb;
      // Only save deck if "Save Deck" is checked and a new deck URL is being used (not a saved favorite or bazaar)
      values.favoriteDeck =
        quickJoinCtx!.saveDeck &&
        quickJoinCtx!.deckSource === 'talishar' &&
        quickJoinCtx!.importDeckUrl.trim() !== '';
    }

    // Extract base game description (remove hero/class names) - always store in English
    // so the description is language-neutral and can be translated on display
    let baseGameDescription = values.gameDescription || '';
    if (selectedClasses.length > 0) {
      baseGameDescription = 'Looking to play against a specific class';
    } else if (selectedHeroes.length > 0) {
      if (gameDescription.startsWith('No interest')) {
        baseGameDescription = 'No interest in playing against specific hero';
      } else {
        baseGameDescription = 'Looking to play against a specific hero';
      }
    } else if (
      baseGameDescription.startsWith('Looking to play against ') &&
      baseGameDescription.includes(',')
    ) {
      baseGameDescription = 'Looking to play against a specific hero';
    } else if (
      baseGameDescription.startsWith('No interest in playing against') &&
      baseGameDescription.includes(',')
    ) {
      baseGameDescription = 'No interest in playing against specific hero';
    }

    // Save the base option and selected heroes/classes to localStorage
    localStorage.setItem('lastGameDescription', baseGameDescription);
    localStorage.setItem('lastSelectedHeroes', JSON.stringify(selectedHeroes));
    localStorage.setItem(
      'lastSelectedClasses',
      JSON.stringify(selectedClasses)
    );
    if (
      gameDescription === 'Looking to play against a specific hero' &&
      oscilioVariant &&
      hasOscilioHero(selectedHeroes)
    ) {
      localStorage.setItem('lastOscilioVariant', oscilioVariant);
    } else {
      localStorage.removeItem('lastOscilioVariant');
    }
    return values;
  };

  const onSubmit: SubmitHandler<CreateGameAPI> = async (
    values: CreateGameAPI
  ) => {
    if (isAuthPending) return;
    // Guard against implicit form submission (e.g. Enter key) while locked
    if (isRustLocked) {
      requestRustPanelAttention();
      return;
    }
    setServerError(null);
    try {
      prepareCreateValues(values);
      const response = await createGame(values).unwrap();
      if (response.error) {
        setServerError(toServerError(response.error, response.errorCards));
      } else {
        if (!response.playerID || !response.gameName || !response.authKey) {
          throw new Error('A required param is missing');
        }
        dispatch(
          setGameStart({
            playerID: response.playerID ?? 0,
            gameID: response.gameName ?? 0,
            authKey: response.authKey ?? '',
            bazaarDeckId:
              !isEmbedded &&
              standaloneDeckSource === 'bazaar' &&
              standaloneSelectedBazaarDeck
                ? standaloneSelectedBazaarDeck
                : isEmbedded &&
                  quickJoinCtx?.deckSource === 'bazaar' &&
                  quickJoinCtx?.selectedBazaarDeck
                ? quickJoinCtx.selectedBazaarDeck
                : undefined
          })
        );
        if (inviteFriend) {
          try {
            await sendGameInvite({
              friendUserId: inviteFriendId,
              gameName: response.gameName,
              authKey: response.authKey
            }).unwrap();
          } catch (error) {
            console.warn(error);
          }
        }
        // Reset save deck checkbox after successful game creation
        quickJoinCtx?.setSaveDeck(false);
        navigate(`/game/lobby/${response.gameName}`, {
          state: { playerID: response.playerID ?? 0 }
        });
      }
    } catch (error) {
      console.warn(error);
      setServerError({
        title: describeThrownError(error, t('NOTICE.CREATE_FAILED'))
      });
    }
  };

  const findMatchQueues = quickJoinCtx?.findMatchQueues;
  const queuedSearches = findMatchQueues?.queues ?? [];
  const isActiveFormatQueued = queuedSearches.some(
    (queue) => queue.format === activeFormat
  );
  const queueSearchError = findMatchQueues?.searchError ?? null;
  useEffect(() => {
    if (queueSearchError) setServerError(queueSearchError);
  }, [queueSearchError]);

  const selectedDeckLabel = (): string => {
    if (isFixedDeckFormat(activeFormat)) {
      return (
        fixedDecks.NAMES[fixedDecks.LINKS.indexOf(selectedPreconDeck)] ?? ''
      );
    }
    if (!quickJoinCtx) return '';
    const isBazaar = quickJoinCtx.deckSource === 'bazaar';
    const options = isBazaar
      ? quickJoinCtx.bazaarDeckOptions
      : quickJoinCtx.favoriteDeckOptions;
    const value = isBazaar
      ? quickJoinCtx.selectedBazaarDeck
      : quickJoinCtx.selectedFavoriteDeck;
    const label = value
      ? options.find((option) => option.value === value)?.label
      : undefined;
    return typeof label === 'string' && label !== ''
      ? label
      : t('FIND_MATCH.IMPORTED_DECK');
  };

  // Queues this format, deck and hero preference and starts searching it right away.
  const handleJoinQueue = async () => {
    if (!quickJoinCtx || !findMatchQueues || isSubmitting) return;
    if (isRustLocked) {
      requestRustPanelAttention();
      return;
    }
    const isPrecon = isFixedDeckFormat(activeFormat);
    if (!isPrecon && !quickJoinCtx.hasDeckConfigured) {
      setServerError({ title: t('FIND_MATCH.NEED_DECK') });
      return;
    }
    setServerError(null);
    findMatchQueues.setSearchError(null);
    await handleSubmit((values) => {
      const createValues = prepareCreateValues({
        ...values,
        visibility: GAME_VISIBILITY.PUBLIC,
        deckTestMode: false,
        favoriteDeck: false
      });
      const hero =
        (isPrecon ? preconHero : quickJoinCtx.selectedDeckHero) ?? '';
      findMatchQueues.joinQueue({
        format: activeFormat,
        hero,
        preference: createValues.gameDescription ?? '',
        deckLabel: selectedDeckLabel(),
        heroImage: hero ? generateCroppedImageUrl(hero) : undefined,
        deck: isPrecon
          ? { fabdb: selectedPreconDeck, favoriteDecks: '' }
          : {
              fabdb: quickJoinCtx.effectiveFabdb,
              favoriteDecks: quickJoinCtx.effectiveFavoriteDecks,
              bazaarDeckId:
                quickJoinCtx.deckSource === 'bazaar'
                  ? quickJoinCtx.selectedBazaarDeck
                  : undefined
            },
        createValues
      });
    }, onInvalid)();
  };

  const onInvalid = (formErrors: FieldErrors<CreateGameAPI>) => {
    const message =
      formErrors.favoriteDecks?.message ?? formErrors.fabdb?.message;
    if (message) setServerError({ title: message });
  };

  const buttonClass = classNames(styles.button, 'primary');

  const deckFormatWarning =
    canFindMatch &&
    isHeroIllegalForQueue &&
    (isFixedDeckFormat(activeFormat) || quickJoinCtx?.hasDeckConfigured) ? (
      <FindMatchStatus
        format={activeFormat}
        heroName={quickJoinCtx?.findMatchStatus?.heroShortName}
        heroId={quickJoinCtx?.selectedDeckHero}
        onSelectFormat={selectFormat}
      />
    ) : null;

  // While rust-locked the button stays clickable
  // so it can direct the user to the rust counter panel.
  const createButton = (
    <button
      type={isRustLocked ? 'button' : 'submit'}
      className={classNames(
        buttonClass,
        isEmbedded && styles.embeddedSubmitButton,
        isRustLocked && styles.submitLocked
      )}
      disabled={isSubmitting || isAuthPending || isDeckHeroIllegal}
      aria-disabled={isRustLocked || undefined}
      aria-busy={isSubmitting}
      onClick={
        isRustLocked
          ? (e) => {
              e.preventDefault();
              requestRustPanelAttention();
            }
          : undefined
      }
    >
      {isSubmitting
        ? t('GAME_LOBBY.SUBMITTING')
        : hasUserLayout
        ? t('MENU.CREATE_GAME.TITLE')
        : t('MENU.CREATE_GAME.PRIVATE_TITLE')}
    </button>
  );

  return (
    <div>
      <article
        className={
          useUnifiedPanelStyles ? styles.embeddedForm : styles.formContainer
        }
      >
        {!useUnifiedPanelStyles && (
          <div className={styles.header}>
            <h3 className={styles.title}>{t('MENU.CREATE_GAME.TITLE')}</h3>
            <button
              type="button"
              className={styles.toggleButton}
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-label={
                isExpanded
                  ? t('CREATE_GAME.MINIMIZE_PANEL')
                  : t('CREATE_GAME.EXPAND_PANEL')
              }
            >
              {isExpanded ? (
                <FaChevronUp size={16} />
              ) : (
                <FaChevronDown size={16} />
              )}
            </button>
          </div>
        )}
        {/*
          <p className={styles.fieldError}>
          <FaExclamationCircle /> Warning - SOON! an update will be pushed to the live servers. The games in progress will crash and new games will be required.
          </p> 
        */}
        {showsRustPanel &&
          (useUnifiedPanelStyles ||
            isExpanded ||
            (!isSupporter && rustCounters > 0)) && (
            <RustCounterPanel
              rustCounters={rustCounters}
              isSupporter={isSupporter}
              onFallbackAdComplete={() => clearRustCounters()}
            />
          )}
        {(useUnifiedPanelStyles || isExpanded) && (
          <form
            className={
              useUnifiedPanelStyles ? styles.embeddedFormLayout : undefined
            }
            onSubmit={handleSubmit(onSubmit, onInvalid)}
          >
            <div
              className={classNames(
                useUnifiedPanelStyles
                  ? styles.embeddedFormInner
                  : styles.formInner,
                isEmbedded && styles.inlineForm
              )}
            >
              {/* Register deck fields when inside QuickJoinProvider (values synced from context) */}
              {isEmbedded &&
                !isFixedDeckFormat(formFormat || selectedFormat) && (
                  <>
                    <input type="hidden" {...register('favoriteDecks')} />
                    <input type="hidden" {...register('fabdb')} />
                  </>
                )}
              {/* Deck source tabs - standalone logged-in non-precon only */}
              {!isEmbedded &&
                hasUserLayout &&
                !isFixedDeckFormat(formFormat || selectedFormat) && (
                  <div className={styles.deckTabBar} role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={standaloneDeckSource === 'talishar'}
                      className={`${styles.deckTab} ${
                        standaloneDeckSource === 'talishar'
                          ? styles.deckTabActive
                          : ''
                      }`}
                      onClick={() => setStandaloneDeckSource('talishar')}
                    >
                      {t('MENU.CREATE_GAME.TALISHAR_DECKS')}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={standaloneDeckSource === 'bazaar'}
                      className={`${styles.deckTab} ${
                        standaloneDeckSource === 'bazaar'
                          ? styles.deckTabActive
                          : ''
                      } ${!isBazaarEnabled ? styles.deckTabDisabled : ''}`}
                      onClick={() =>
                        isBazaarEnabled && setStandaloneDeckSource('bazaar')
                      }
                      disabled={!isBazaarEnabled}
                      data-compact-tooltip={
                        !isBazaarEnabled
                          ? t('MENU.CREATE_GAME.COMING_SOON')
                          : undefined
                      }
                    >
                      {t('MENU.CREATE_GAME.BAZAAR_TAB')}
                      {!isBazaarEnabled && (
                        <span className={styles.comingSoonBadge}>
                          {' - '}
                          {t('MENU.CREATE_GAME.COMING_SOON')}
                        </span>
                      )}
                    </button>
                  </div>
                )}
              {/* FaB Bazaar deck picker (standalone) */}
              {!isEmbedded &&
                hasUserLayout &&
                standaloneDeckSource === 'bazaar' &&
                !isFixedDeckFormat(formFormat || selectedFormat) &&
                (metafyHash ? (
                  <label>
                    {t('MENU.CREATE_GAME.SELECTED_DECK')}
                    <ImageSelect
                      id="bazaarDecks"
                      options={standaloneBazaarDeckOptions}
                      value={standaloneSelectedBazaarDeck}
                      onChange={handleStandaloneSelectBazaarDeck}
                      placeholder={
                        isBazaarLoading
                          ? t('MENU.CREATE_GAME.LOADING')
                          : t('MENU.CREATE_GAME.SELECT_BAZAAR_DECK_PLACEHOLDER')
                      }
                      aria-label={t('MENU.CREATE_GAME.SELECTED_DECK')}
                      aria-busy={isBazaarLoading}
                    />
                    {standaloneSelectedBazaarDeck && (
                      <DeckLegality
                        heroId={standaloneDeckHero}
                        format={activeFormat}
                        onSelectFormat={selectFormat}
                      />
                    )}
                  </label>
                ) : (
                  <p className={styles.bazaarMessage}>
                    <Trans
                      i18nKey="MENU.CREATE_GAME.BAZAAR_LINK_MESSAGE"
                      components={{ 1: <a href="/user/profile" /> }}
                    />
                  </p>
                ))}
              {!isEmbedded &&
                hasUserLayout &&
                standaloneDeckSource === 'talishar' &&
                !isFixedDeckFormat(formFormat || selectedFormat) && (
                  <label>
                    {t('MENU.CREATE_GAME.SELECTED_DECK')}
                    <ImageSelect
                      id="favoriteDecks"
                      options={favoriteDeckOptions}
                      value={selectedFavoriteDeck}
                      onChange={(value) => {
                        setSelectedFavoriteDeck(value);
                        setValue('favoriteDecks', value);
                      }}
                      placeholder={t(
                        'MENU.CREATE_GAME.SELECTED_DECK_PLACEHOLDER'
                      )}
                      aria-label={t('MENU.CREATE_GAME.SELECTED_DECK')}
                      aria-busy={isLoading}
                      aria-invalid={
                        errors.favoriteDecks?.message ? 'true' : undefined
                      }
                    />
                    {selectedFavoriteDeck && (
                      <DeckLegality
                        heroId={standaloneDeckHero}
                        format={activeFormat}
                        onSelectFormat={selectFormat}
                      />
                    )}
                    <input
                      type="hidden"
                      {...register('favoriteDecks')}
                      value={selectedFavoriteDeck}
                    />
                  </label>
                )}
              {!isEmbedded && standaloneDeckSource === 'talishar' && (
                <ErrorMessage
                  errors={errors}
                  name="favoriteDecks"
                  render={({ message }) => (
                    <Notice tone="error" title={message} />
                  )}
                />
              )}
              {!isEmbedded &&
                hasUserLayout &&
                selectedMasteryHero &&
                (() => {
                  const mastery =
                    selectedMasteryProgress ??
                    emptyMastery(selectedMasteryHero);
                  return (
                    <MasteryProgressCard
                      heroId={selectedMasteryHero}
                      games={mastery.qualifyingGames}
                      level={mastery.level}
                      nextThreshold={mastery.nextThreshold}
                      gamesToNext={mastery.gamesToNext}
                      compact
                    />
                  );
                })()}
              {(isFixedDeckFormat(formFormat || selectedFormat) ||
                (!isEmbedded && standaloneDeckSource === 'talishar')) && (
                <fieldset>
                  <label>
                    {isFixedDeckFormat(formFormat || selectedFormat) ? (
                      <>
                        <span
                          className={
                            isEmbedded ? styles.inlineLabel : undefined
                          }
                        >
                          {t('MENU.CREATE_GAME.PRECONSTRUCTED_DECK')}
                        </span>
                        <ImageSelect
                          id="preconDecks"
                          options={preconDeckOptions}
                          value={selectedPreconDeck}
                          onChange={(value) => {
                            setSelectedPreconDeck(value);
                            setValue('fabdb', value);
                          }}
                          placeholder={t(
                            'MENU.CREATE_GAME.SELECT_DECK_PLACEHOLDER'
                          )}
                          aria-label={t('MENU.CREATE_GAME.PRECONSTRUCTED_DECK')}
                          aria-invalid={
                            errors.deck?.message ? 'true' : undefined
                          }
                        />
                        <input
                          type="hidden"
                          {...register('fabdb')}
                          value={selectedPreconDeck}
                        />
                      </>
                    ) : (
                      <>
                        {t('MENU.CREATE_GAME.IMPORT')}
                        {''}
                        <span
                          data-compact-tooltip={t('MENU.CREATE_GAME.IMPORT_TITLE')}
                          style={{
                            cursor: 'help',
                            display: 'inline-flex',
                            alignItems: 'center',
                            marginLeft: '4px'
                          }}
                        >
                          <FaQuestionCircle size={14} />
                        </span>
                        <input
                          type="text"
                          id="fabdb"
                          aria-label={t('MENU.CREATE_GAME.IMPORT_HELP')}
                          placeholder="https://fabrary.net/decks/…"
                          {...register('fabdb')}
                          aria-invalid={
                            errors.deck?.message ? 'true' : undefined
                          }
                        />
                      </>
                    )}
                    <ErrorMessage
                      errors={errors}
                      name="fabdb"
                      render={({ message }) => (
                        <Notice tone="error" title={message} />
                      )}
                    />
                  </label>
                  {hasUserLayout && !isEmbedded && (
                    <label>
                      <input
                        type="checkbox"
                        role="switch"
                        id="favoriteDeck"
                        {...register('favoriteDeck')}
                      />
                      {t('MENU.CREATE_GAME.SAVE_DECK_FAVORITES')}
                    </label>
                  )}
                </fieldset>
              )}
              <label>
                <span className={isEmbedded ? styles.inlineLabel : undefined}>
                  {isEmbedded
                    ? t('MENU.CREATE_GAME.FORMAT_SHORT')
                    : t('MENU.CREATE_GAME.FORMAT')}
                </span>
                <select
                  id="format"
                  aria-label={t('MENU.CREATE_GAME.FORMAT')}
                  {...register('format')}
                  aria-invalid={errors.format?.message ? 'true' : undefined}
                  onChange={(e) => {
                    handleFormatChange(e);
                    register('format').onChange(e);
                  }}
                >
                  <optgroup label={t('MENU.CREATE_GAME.FORMATS.POPULAR')}>
                    <option value={GAME_FORMAT.CLASSIC_CONSTRUCTED}>
                      {t('MENU.CREATE_GAME.FORMATS.CC')}
                    </option>
                    <option value={GAME_FORMAT.SAGE}>
                      {t('MENU.CREATE_GAME.FORMATS.SAGE')}
                    </option>
                    <option value={GAME_FORMAT.LLCC}>
                      {t('MENU.CREATE_GAME.FORMATS.LL')}
                    </option>
                  </optgroup>
                  <optgroup label={t('MENU.CREATE_GAME.FORMATS.COMPETITIVE')}>
                    <option value={GAME_FORMAT.COMPETITIVE_CC}>
                      {t('MENU.CREATE_GAME.FORMATS.COMPETITIVE_CC')}
                    </option>
                    <option value={GAME_FORMAT.COMPETITIVE_SAGE}>
                      {t('MENU.CREATE_GAME.FORMATS.COMPETITIVE_SAGE')}
                    </option>
                    <option value={GAME_FORMAT.COMPETITIVE_LL}>
                      {t('MENU.CREATE_GAME.FORMATS.COMPETITIVE_LL')}
                    </option>
                  </optgroup>
                  <optgroup
                    label={t('MENU.CREATE_GAME.FORMATS.FUTURE_FORMATS')}
                  >
                    <option value={GAME_FORMAT.OPEN_CC}>
                      {t('MENU.CREATE_GAME.FORMATS.FUTURE_CC')}
                    </option>
                    <option value={GAME_FORMAT.OPEN_LL_CC}>
                      {t('MENU.CREATE_GAME.FORMATS.FUTURE_LL')}
                    </option>
                    <option value={GAME_FORMAT.OPEN_SAGE}>
                      {t('MENU.CREATE_GAME.FORMATS.FUTURE_SAGE')}
                    </option>
                  </optgroup>
                  <optgroup label={t('MENU.CREATE_GAME.FORMATS.OTHER')}>
                    <option value={GAME_FORMAT.PRECON}>
                      {t('MENU.CREATE_GAME.FORMATS.PRECON')}
                    </option>
                    <option value={GAME_FORMAT.BLITZ}>
                      {t('MENU.CREATE_GAME.FORMATS.BLITZ')}
                    </option>
                    <option value={GAME_FORMAT.DRAFT}>
                      {t('MENU.CREATE_GAME.FORMATS.DRAFT')}
                    </option>
                    <option value={GAME_FORMAT.OPEN}>
                      {t('MENU.CREATE_GAME.FORMATS.OPEN')}
                    </option>
                    <option value={GAME_FORMAT.GAGE}>
                      {t('MENU.CREATE_GAME.FORMATS.GAGE')}
                    </option>
                    <option value={GAME_FORMAT.KANKAN}>
                      {t('MENU.CREATE_GAME.FORMATS.KANKAN')}
                    </option>
                  </optgroup>
                </select>
                {isEmbedded &&
                  !canFindMatch &&
                  !isFixedDeckFormat(activeFormat) && (
                    <DeckLegality
                      heroId={quickJoinCtx?.selectedDeckHero}
                      format={activeFormat}
                      onlyMismatch
                      onSelectFormat={selectFormat}
                    />
                  )}
              </label>
              <label
                className={!hasUserLayout ? styles.guestHiddenField : undefined}
              >
                <span className={isEmbedded ? styles.inlineLabel : undefined}>
                  {isEmbedded
                    ? t('MENU.CREATE_GAME.DESCRIPTION_SHORT')
                    : t('MENU.CREATE_GAME.GAME_DESCRIPTION')}
                </span>
                <select
                  id="gameDescription"
                  aria-label={t('MENU.CREATE_GAME.GAME_DESCRIPTION')}
                  {...register('gameDescription')}
                  aria-invalid={
                    errors.gameDescription?.message ? 'true' : undefined
                  }
                  value={gameDescription}
                  onChange={(e) => {
                    handleGameDescriptionChange(e);
                    register('gameDescription').onChange(e);
                  }}
                >
                  <option value="">
                    {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.DEFAULT')}
                  </option>
                  <optgroup
                    label={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTION_GROUPS.DECK_TYPE'
                    )}
                  >
                    <option value="Looking for best deck in the format">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.BEST_DECK')}
                    </option>
                    <option value="Looking for meta heroes">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.META_HEROES')}
                    </option>
                    <option value="Meme / fun decks only">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.MEME')}
                    </option>
                    <option value="Off-meta / experimental decks">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.SPICY_BREWS')}
                    </option>
                  </optgroup>
                  <optgroup
                    label={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTION_GROUPS.PREFERENCES'
                    )}
                  >
                    <option value="Looking to play against a specific class">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.SPECIFIC_CLASS')}
                    </option>
                    <option value="Looking to play against a specific hero">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.SPECIFIC_HERO')}
                    </option>
                    <option value="No interest in playing against specific hero">
                      {t(
                        'MENU.CREATE_GAME.GAME_DESCRIPTIONS.NOT_SPECIFIC_HERO'
                      )}
                    </option>
                    <option value="Prefer fast decks (aggro)">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.AGGRO')}
                    </option>
                    <option value="Prefer slow decks (control)">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.CONTROL')}
                    </option>
                  </optgroup>
                  <optgroup
                    label={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTION_GROUPS.PLAY_STYLE'
                    )}
                  >
                    <option value="Casual / relaxed play">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.CASUAL')}
                    </option>
                    <option value="Experienced play">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.EXPERIENCED')}
                    </option>
                    <option value="Looking for a quick game">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.QUICK')}
                    </option>
                    <option value="Looking for advice/coaching">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.ADVICE_COACHING')}
                    </option>
                    <option value="New player learning the game">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.NEW_PLAYER')}
                    </option>
                    <option value="Practicing a new hero">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.NEW_HERO')}
                    </option>
                    <option value="Slow play OK">
                      {t('MENU.CREATE_GAME.GAME_DESCRIPTIONS.SLOW_PLAY')}
                    </option>
                  </optgroup>
                </select>
              </label>

              {(gameDescription === 'Looking to play against a specific hero' ||
                gameDescription ===
                  'No interest in playing against specific hero') && (
                <div className={styles.heroSelection}>
                  <div className={styles.heroSelectionHeader}>
                    <label>
                      {t(
                        'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SELECT_HEROES',
                        { amount: '3' }
                      )}
                    </label>
                    {selectedHeroes.length > 0 && (
                      <button
                        type="button"
                        onClick={clearSelections}
                        className={styles.clearSelectionLink}
                      >
                        {t(
                          'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.CLEAR'
                        )}
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SEARCH_HEROES_PLACEHOLDER'
                    )}
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    className={styles.searchInput}
                    aria-label={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SEARCH_HEROES'
                    )}
                  />
                  <div className={styles.heroCheckboxes}>
                    {uniqueHeroes
                      .filter((heroName) =>
                        heroName
                          .toLowerCase()
                          .includes(heroSearch.toLowerCase())
                      )
                      .map((heroName) => (
                        <label key={heroName} className={styles.heroCheckbox}>
                          <input
                            type="checkbox"
                            checked={selectedHeroes.includes(heroName)}
                            onChange={(e) =>
                              handleHeroSelection(heroName, e.target.checked)
                            }
                            disabled={
                              !selectedHeroes.includes(heroName) &&
                              selectedHeroes.length >= 3
                            }
                          />
                          {heroName}
                        </label>
                      ))}
                  </div>
                  {gameDescription ===
                    'Looking to play against a specific hero' &&
                    selectedHeroes.length > 0 &&
                    hasOscilioHero(selectedHeroes) && (
                      <label className={styles.oscilioVariant}>
                        {t(
                          'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.OSCILIO_VARIANT'
                        )}
                        <select
                          value={oscilioVariant}
                          onChange={handleOscilioVariantChange}
                        >
                          <option value="">
                            {t(
                              'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.OSCILIO_VARIANT_NONE'
                            )}
                          </option>
                          <option value="Combo">
                            {t(
                              'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.OSCILIO_VARIANT_COMBO'
                            )}
                          </option>
                          <option value="Spells">
                            {t(
                              'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.OSCILIO_VARIANT_SPELLS'
                            )}
                          </option>
                        </select>
                      </label>
                    )}
                  {selectedHeroes.length > 0 && (
                    <div className={styles.selectedHeroesPreview}>
                      {gameDescription ===
                      'Looking to play against a specific hero' ? (
                        <>
                          {t(
                            'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.PREVIEW'
                          )}
                          {formatSelectedHeroes(selectedHeroes, oscilioVariant)}
                        </>
                      ) : (
                        <>
                          {t(
                            'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.PREVIEW_NOT'
                          )}
                          {selectedHeroes.join(', ')}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
              {gameDescription ===
                'Looking to play against a specific class' && (
                <div className={styles.heroSelection}>
                  <div className={styles.heroSelectionHeader}>
                    <label>
                      {t(
                        'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SELECT_CLASSES',
                        { amount: '3' }
                      )}
                    </label>
                    {selectedClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={clearSelections}
                        className={styles.clearSelectionLink}
                      >
                        {t('MENU.CREATE_GAME.CLEAR_SELECTION')}
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    placeholder={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SEARCH_CLASSES_PLACEHOLDER'
                    )}
                    value={classSearch}
                    onChange={(e) => setClassSearch(e.target.value)}
                    className={styles.searchInput}
                    aria-label={t(
                      'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.SEARCH_CLASSES'
                    )}
                  />
                  <div className={styles.heroCheckboxes}>
                    {uniqueClasses
                      .filter((className) =>
                        className
                          .toLowerCase()
                          .includes(classSearch.toLowerCase())
                      )
                      .map((className) => (
                        <label key={className} className={styles.heroCheckbox}>
                          <input
                            type="checkbox"
                            checked={selectedClasses.includes(className)}
                            onChange={(e) =>
                              handleClassSelection(className, e.target.checked)
                            }
                            disabled={
                              !selectedClasses.includes(className) &&
                              selectedClasses.length >= 3
                            }
                          />
                          {className}
                        </label>
                      ))}
                  </div>
                  {selectedClasses.length > 0 && (
                    <div className={styles.selectedHeroesPreview}>
                      {t(
                        'MENU.CREATE_GAME.GAME_DESCRIPTIONS.HERO_SELECT.PREVIEW'
                      )}
                      {selectedClasses.join(', ')}
                    </div>
                  )}
                </div>
              )}
              <fieldset>
                {hasUserLayout && isEmbedded && (
                  <div className={styles.inlineRow}>
                    <span id="visibilityLabel" className={styles.inlineLabel}>
                      {t('MENU.CREATE_GAME.VISIBILITY')}
                    </span>
                    <div
                      role="group"
                      aria-labelledby="visibilityLabel"
                      className={styles.segmented}
                    >
                      {VISIBILITY_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={formVisibility === option.value}
                          className={classNames(
                            styles.segment,
                            formVisibility === option.value &&
                              styles.segmentActive
                          )}
                          onClick={() =>
                            setValue('visibility', option.value, {
                              shouldDirty: true
                            })
                          }
                        >
                          {t(option.labelKey)}
                        </button>
                      ))}
                    </div>
                    <input type="hidden" {...register('visibility')} />
                  </div>
                )}
                {hasUserLayout && !isEmbedded && (
                  <label>
                    {t('MENU.CREATE_GAME.VISIBILITY')}
                    <select
                      id="visibility"
                      aria-label={t('MENU.CREATE_GAME.VISIBILITY')}
                      {...register('visibility')}
                      aria-invalid={
                        errors.visibility?.message ? 'true' : undefined
                      }
                    >
                      <option value={GAME_VISIBILITY.PUBLIC}>
                        {t('MENU.CREATE_GAME.VISIBILITIES.PUBLIC')}
                      </option>
                      <option value={GAME_VISIBILITY.PRIVATE}>
                        {t('MENU.CREATE_GAME.VISIBILITIES.PRIVATE')}
                      </option>
                      <option value={GAME_VISIBILITY.FRIENDS_ONLY}>
                        {t('MENU.CREATE_GAME.VISIBILITIES.FRIENDS')}
                      </option>
                    </select>
                  </label>
                )}
                {isEmbedded ? (
                  <div className={styles.inlineRow}>
                    <span id={settingsLabelId} className={styles.inlineLabel}>
                      {t('MENU.CREATE_GAME.SETTINGS')}
                    </span>
                    <div
                      role="group"
                      aria-labelledby={settingsLabelId}
                      className={styles.settingsToggles}
                    >
                      <label className={styles.inlineToggle}>
                        <input
                          type="checkbox"
                          role="switch"
                          id="deckTestMode"
                          {...register('deckTestMode')}
                          aria-invalid={
                            errors.deckTestMode?.message ? 'true' : undefined
                          }
                        />
                        {t('MENU.CREATE_GAME.PLAY_VS_BOT')}
                      </label>
                      {isPrivateGame && (
                        <label
                          className={styles.inlineToggle}
                          data-compact-tooltip={t('MENU.CREATE_GAME.OPEN_HANDS_TOOLTIP')}
                        >
                          <input
                            type="checkbox"
                            role="switch"
                            id="openHands"
                            {...register('openHands')}
                          />
                          {t('MENU.CREATE_GAME.OPEN_HANDS')}
                        </label>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className={styles.toggleLabel}>
                    <input
                      type="checkbox"
                      role="switch"
                      id="deckTestMode"
                      aria-label={t('MENU.CREATE_GAME.SINGLE_PLAYER')}
                      {...register('deckTestMode')}
                      aria-invalid={
                        errors.deckTestMode?.message ? 'true' : undefined
                      }
                    />
                    {t('MENU.CREATE_GAME.SINGLE_PLAYER')}
                  </label>
                )}
                {!isEmbedded && isPrivateGame && (
                  <label
                    className={styles.toggleLabel}
                    data-compact-tooltip={t('MENU.CREATE_GAME.OPEN_HANDS_TOOLTIP')}
                  >
                    <input
                      type="checkbox"
                      role="switch"
                      id="openHands"
                      aria-label={t('MENU.CREATE_GAME.OPEN_HANDS')}
                      {...register('openHands')}
                    />
                    {t('MENU.CREATE_GAME.OPEN_HANDS')}
                  </label>
                )}
                {hasUserLayout && deckTestMode && (
                  <>
                    {isEmbedded ? (
                      <div
                        className={classNames(
                          styles.inlineRow,
                          styles.inlineRowTop
                        )}
                      >
                        <span className={styles.inlineLabel} aria-hidden="true">
                          {t('MENU.CREATE_GAME.AI_DECK')}
                        </span>
                        <BotDeckPicker
                          id="deckTestDeck"
                          label={t('MENU.CREATE_GAME.AI_DECK')}
                          options={aiDeckOptions}
                          value={deckTestDeck}
                          onChange={(value) => setValue('deckTestDeck', value)}
                          compact
                        />
                      </div>
                    ) : (
                      <BotDeckPicker
                        id="deckTestDeck"
                        label={t('MENU.CREATE_GAME.AI_DECK')}
                        options={aiDeckOptions}
                        value={deckTestDeck}
                        onChange={(value) => setValue('deckTestDeck', value)}
                      />
                    )}
                    <input type="hidden" {...register('deckTestDeck')} />
                  </>
                )}
              </fieldset>
            </div>
            {canFindMatch ? (
              <div className={styles.findMatchActions}>
                <button
                  type="button"
                  className={classNames(
                    styles.findMatchButton,
                    'secondary',
                    isRustLocked && styles.submitLocked
                  )}
                  disabled={
                    isSubmitting ||
                    isAuthPending ||
                    isDeckHeroIllegal ||
                    (queuedSearches.length >= MAX_FIND_MATCH_QUEUES &&
                      !isActiveFormatQueued)
                  }
                  aria-disabled={isRustLocked || undefined}
                  data-compact-tooltip={t('FIND_MATCH.JOIN_QUEUE_TITLE', {
                    max: MAX_FIND_MATCH_QUEUES
                  })}
                  onClick={handleJoinQueue}
                >
                  {isActiveFormatQueued
                    ? t('FIND_MATCH.UPDATE_QUEUE')
                    : t('FIND_MATCH.JOIN_QUEUE')}
                </button>
                {createButton}
              </div>
            ) : (
              createButton
            )}
            {inviteFriendName && (
              <Notice
                tone="info"
                title={t('FRIENDS_DOCK.INVITE_ON_CREATE', {
                  name: inviteFriendName
                })}
              />
            )}
            {isRustLocked && (
              <div className={styles.rustLockedHint}>
                {t('MENU.CREATE_GAME.RUST_LOCKED_HINT')}
              </div>
            )}
            {serverError && <ServerErrorNotice error={serverError} />}
            {canFindMatch && findMatchQueues && queuedSearches.length > 0 ? (
              <FindMatchQueueList
                queues={queuedSearches}
                statuses={findMatchQueues.statuses}
                startedAt={findMatchQueues.startedAt}
                onLeave={findMatchQueues.leaveQueue}
                onLeaveAll={findMatchQueues.leaveAll}
                footer={deckFormatWarning}
              />
            ) : (
              deckFormatWarning
            )}
          </form>
        )}
      </article>
    </div>
  );
};

export default CreateGame;
