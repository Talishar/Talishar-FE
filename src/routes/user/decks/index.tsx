import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import {
  RiArrowDownSLine,
  RiEdit2Line,
  RiDeleteBin5Line
} from 'react-icons/ri';
import { usePageTitle } from 'hooks/usePageTitle';
import useSupporterStatus from 'hooks/useSupporterStatus';
import {
  useGetFavoriteDecksQuery,
  useGetCosmeticsQuery,
  useGetHeroMasteryQuery,
  useLazyGetDeckCardsQuery,
  useSaveDeckCosmeticsMutation,
  useSaveHeroMasteryFrameMutation,
  useDeleteDeckMutation,
  useAddFavoriteDeckMutation,
  useUpdateFavoriteDeckMutation
} from 'features/api/apiSlice';
import { FavoriteDeck } from 'interface/API/GetFavoriteDecks.php';
import { CardBack as CosmeticOption } from 'interface/API/GetCosmeticsResponse.php';
import { DeckCardAltArtOptions } from 'interface/API/GetDeckCards.php';
import { DeleteDeckAPIResponse } from 'interface/API/DeleteDeckAPI.php';
import { AddFavoriteDeckRequest } from 'interface/API/AddFavoriteDeck.php';
import { UpdateFavoriteDeckRequest } from 'interface/API/UpdateFavoriteDeck.php';
import {
  PLAYMATS,
  PLAYMAT_DISPLAY_NAMES,
  CARD_BACK
} from 'features/options/cardBacks';
import {
  CARD_IMAGES_PATH,
  CARD_SQUARES_PATH,
  DEFAULT_LANGUAGE,
  getCollectionCardImagePath
} from 'utils';
import { memberLink } from 'utils/memberLink';
import { generateCroppedImageUrl, heroCropFocusStyle } from 'utils/cropImages';
import { getReadableFormatName } from 'utils/formatUtils';
import { HEROES_OF_RATHE } from 'routes/index/components/filter/constants';
import MasteryFrame from 'features/mastery/MasteryFrame';
import {
  DEFAULT_FRAME,
  ROMAN_LEVELS,
  masteryHeroId
} from 'features/mastery/mastery';
import { describeThrownError } from 'utils/serverError';
import { useReducedMotionSetting } from 'features/settings/accessibility';
import { useMediaQuery } from 'hooks/useMediaQuery';
import {
  HERO_ART,
  HeroArtPick,
  duplicatesOwnedAlt,
  heroArtFallback,
  heroArtImage,
  heroArtOptions,
  heroArtToken,
  heroCardVideoSrc,
  heroVideoSrc,
  isHeroArtPath,
  isMarvelFullArt
} from 'routes/game/components/elements/heroArt/heroArtCatalog';
import { HeroCardVideo } from 'routes/game/components/elements/heroArt/HeroArt';
import styles from './decks.module.css';
import { Trans, useTranslation } from 'react-i18next';

interface DeckEditState {
  cardBackId: string;
  playmatId: string;
  altArts: Record<string, string>;
}

const toEditState = (deck: FavoriteDeck): DeckEditState => ({
  cardBackId: deck.cardBack || '0',
  playmatId: deck.playmat || '0',
  altArts: {}
});

// Unlocked alt arts that stay selectable in the picker but are never chosen for
// the player automatically. Mirrors GetOptInOnlyAltArts() in the backend.
const OPT_IN_ONLY_ALT_ARTS = new Set(['scabskin_leathers-RIP']);

const getAllAltArtSelection = (
  cards: DeckCardAltArtOptions[]
): Record<string, string> => {
  const altArts: Record<string, string> = {};
  cards.forEach((card) => {
    const defaultAlt = card.altArts.find(
      (altPath) => !OPT_IN_ONLY_ALT_ARTS.has(altPath)
    );
    if (defaultAlt) {
      altArts[card.cardId] = defaultAlt;
    }
  });
  return altArts;
};

const withoutHeroArt = (
  altArts: Record<string, string>
): Record<string, string> =>
  Object.fromEntries(
    Object.entries(altArts).filter(([, altPath]) => !isHeroArtPath(altPath))
  );

const getReadableCardName = (card: DeckCardAltArtOptions) =>
  card.cardName ||
  card.cardId
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

const getPlaymatThumbnailPath = (playmatId: string) =>
  `/playmats/thumbnails/${PLAYMATS[playmatId]}.webp`;

const getPlaymatDisplayName = (playmatId: string) =>
  PLAYMAT_DISPLAY_NAMES[playmatId] || PLAYMATS[playmatId] || playmatId;

// Full-card hover preview. Cards are portrait (~1.4 aspect); keep the preview
// small enough to sit beside the cursor without overflowing typical viewports.
const PREVIEW_WIDTH = 240;
const PREVIEW_HEIGHT = Math.round(PREVIEW_WIDTH * 1.396);

interface HoverPreviewState {
  cardNumber: string;
  x: number;
  y: number;
}

const CardHoverPreview = ({ preview }: { preview: HoverPreviewState }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const offset = 24;
    const place = (x: number, y: number) => {
      const flipToLeft = x + offset + PREVIEW_WIDTH > window.innerWidth;
      const left = flipToLeft ? x - offset - PREVIEW_WIDTH : x + offset;
      const top = Math.max(
        8,
        Math.min(
          y - PREVIEW_HEIGHT / 2,
          window.innerHeight - PREVIEW_HEIGHT - 8
        )
      );
      el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    };

    place(preview.x, preview.y);

    let rafId = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => place(e.clientX, e.clientY));
    };
    document.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousemove', onMove);
    };
    // preview.x/y are only the entry coordinates; the listener tracks afterwards
  }, []);

  return createPortal(
    <div ref={ref} className={styles.hoverPreview}>
      <img
        src={getCollectionCardImagePath({
          path: CARD_IMAGES_PATH,
          locale: DEFAULT_LANGUAGE,
          cardNumber: preview.cardNumber
        })}
        alt=""
        draggable={false}
        className={styles.hoverPreviewImg}
      />
    </div>,
    document.body
  );
};

export const DecksPage = () => {
  const { t } = useTranslation();
  usePageTitle(t('PAGES.MY_DECKS'));
  const [searchParams] = useSearchParams();
  const focusDeck = searchParams.get('focus');

  const { isSupporter } = useSupporterStatus();
  const {
    data: decksData,
    isLoading: decksLoading,
    refetch: refetchDecks
  } = useGetFavoriteDecksQuery(undefined);
  const { data: cosmeticsData } = useGetCosmeticsQuery(undefined);
  const { data: masteryData } = useGetHeroMasteryQuery(undefined);
  const [fetchDeckCards] = useLazyGetDeckCardsQuery();
  const [saveDeckCosmetics] = useSaveDeckCosmeticsMutation();
  const [saveHeroMasteryFrame] = useSaveHeroMasteryFrameMutation();
  const [deleteDeck] = useDeleteDeckMutation();
  const [addFavoriteDeck] = useAddFavoriteDeckMutation();
  const [updateFavoriteDeck] = useUpdateFavoriteDeckMutation();

  const [expandedDeck, setExpandedDeck] = useState<string | null>(
    focusDeck ? decodeURIComponent(focusDeck) : null
  );
  const [editState, setEditState] = useState<Record<string, DeckEditState>>({});
  const [deckCards, setDeckCards] = useState<
    Record<string, DeckCardAltArtOptions[]>
  >({});
  const [deckTokens, setDeckTokens] = useState<
    Record<string, DeckCardAltArtOptions[]>
  >({});
  const [deckHeroCardId, setDeckHeroCardId] = useState<Record<string, string>>(
    {}
  );
  const [loadingCards, setLoadingCards] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});
  const [newDeckUrl, setNewDeckUrl] = useState('');
  const [isAddingDeck, setIsAddingDeck] = useState(false);
  const [selectedHeroByDeck, setSelectedHeroByDeck] = useState<
    Record<string, string>
  >({});
  const [updatingDeckLink, setUpdatingDeckLink] = useState<string | null>(null);
  const [deletingDeckLink, setDeletingDeckLink] = useState<string | null>(null);
  const [savingFrameHero, setSavingFrameHero] = useState<string | null>(null);
  const [hoverPreview, setHoverPreview] = useState<HoverPreviewState | null>(
    null
  );

  const showPreview = (cardNumber: string, e: React.MouseEvent) =>
    setHoverPreview({ cardNumber, x: e.clientX, y: e.clientY });
  const hidePreview = () => setHoverPreview(null);

  const rawDecks = decksData?.favoriteDecks ?? [];

  const decks = useMemo(
    () => [...rawDecks].sort((a, b) => b.index - a.index),
    [rawDecks]
  );

  const masteryByHero = useMemo(
    () =>
      new Map((masteryData?.heroes ?? []).map((hero) => [hero.heroId, hero])),
    [masteryData]
  );

  useEffect(() => {
    if (!focusDeck) return;
    setExpandedDeck(decodeURIComponent(focusDeck));
  }, [focusDeck]);

  const cardBacks: CosmeticOption[] = cosmeticsData?.cardBacks ?? [];
  const playmats: CosmeticOption[] = cosmeticsData?.playmats ?? [];

  const ensureEditState = (deck: FavoriteDeck) => {
    if (!editState[deck.link]) {
      setEditState((prev) => ({ ...prev, [deck.link]: toEditState(deck) }));
    }
  };

  const loadDeckCards = async (deck: FavoriteDeck) => {
    if (deckCards[deck.link] || loadingCards[deck.link]) return;
    setLoadingCards((prev) => ({ ...prev, [deck.link]: true }));
    try {
      const result = await fetchDeckCards({ decklink: deck.link }).unwrap();
      const tokens = result.tokens ?? [];
      setDeckCards((prev) => ({ ...prev, [deck.link]: result.cards }));
      setDeckTokens((prev) => ({ ...prev, [deck.link]: tokens }));
      const heroCardId = result.heroCardId ?? '';
      setDeckHeroCardId((prev) => ({ ...prev, [deck.link]: heroCardId }));

      const savedAltArts: Record<string, string> = {};
      [...result.cards, ...tokens].forEach((card) => {
        if (card.selectedAltPath)
          savedAltArts[card.cardId] = card.selectedAltPath;
      });
      if (heroCardId && result.heroArt)
        savedAltArts[heroCardId] = result.heroArt;

      setEditState((prev) => {
        const current = prev[deck.link] ?? toEditState(deck);
        if (Object.keys(current.altArts).length > 0) return prev;
        // Prefer whatever was actually saved for this deck. If the deck has
        // never been customized, default supporters to their unlocked alt
        // arts instead of showing base art.
        const nextAltArts =
          Object.keys(savedAltArts).length > 0
            ? savedAltArts
            : !deck.altArtsCustomized
            ? getAllAltArtSelection([...result.cards, ...tokens])
            : {};
        return { ...prev, [deck.link]: { ...current, altArts: nextAltArts } };
      });
    } catch (err) {
      // Non-fatal: just means alt art picker for this deck stays empty.
    } finally {
      setLoadingCards((prev) => ({ ...prev, [deck.link]: false }));
    }
  };

  const handleToggleDeck = (deck: FavoriteDeck) => {
    ensureEditState(deck);
    const isOpening = expandedDeck !== deck.link;
    setExpandedDeck(isOpening ? deck.link : null);
    if (isOpening) loadDeckCards(deck);
  };

  const handlePlaymatSelect = (deck: FavoriteDeck, playmatId: string) => {
    ensureEditState(deck);
    setEditState((prev) => ({
      ...prev,
      [deck.link]: { ...(prev[deck.link] ?? toEditState(deck)), playmatId }
    }));
  };

  const handleCardBackSelect = (deck: FavoriteDeck, cardBackId: string) => {
    ensureEditState(deck);
    setEditState((prev) => ({
      ...prev,
      [deck.link]: { ...(prev[deck.link] ?? toEditState(deck)), cardBackId }
    }));
  };

  const handleAltArtSelect = (
    deck: FavoriteDeck,
    cardId: string,
    altPath: string
  ) => {
    ensureEditState(deck);
    setEditState((prev) => {
      const current = prev[deck.link] ?? toEditState(deck);
      const nextAltArts = { ...current.altArts };
      if (nextAltArts[cardId] === altPath) {
        delete nextAltArts[cardId];
      } else {
        nextAltArts[cardId] = altPath;
      }
      return { ...prev, [deck.link]: { ...current, altArts: nextAltArts } };
    });
  };

  const handleAltArtClear = (deck: FavoriteDeck, cardId: string) => {
    ensureEditState(deck);
    setEditState((prev) => {
      const current = prev[deck.link] ?? toEditState(deck);
      const nextAltArts = { ...current.altArts };
      delete nextAltArts[cardId];
      return { ...prev, [deck.link]: { ...current, altArts: nextAltArts } };
    });
  };

  const handleSetAllDefaultArt = (deck: FavoriteDeck) => {
    ensureEditState(deck);
    const heroCardId = deckHeroCardId[deck.link];
    setEditState((prev) => {
      const current = prev[deck.link] ?? toEditState(deck);
      const altArts: Record<string, string> = {};
      const heroArt = heroCardId ? current.altArts[heroCardId] : undefined;
      if (heroCardId && heroArt && isHeroArtPath(heroArt))
        altArts[heroCardId] = heroArt;
      return { ...prev, [deck.link]: { ...current, altArts } };
    });
  };

  const handleSetAllAltArt = (deck: FavoriteDeck) => {
    ensureEditState(deck);
    const cards = deckCards[deck.link] ?? [];
    const tokens = deckTokens[deck.link] ?? [];
    const heroCardId = deckHeroCardId[deck.link];
    setEditState((prev) => {
      const current = prev[deck.link] ?? toEditState(deck);
      const altArts = getAllAltArtSelection([...cards, ...tokens]);
      const heroArt = heroCardId ? current.altArts[heroCardId] : undefined;
      if (heroCardId && heroArt && isHeroArtPath(heroArt))
        altArts[heroCardId] = heroArt;
      return { ...prev, [deck.link]: { ...current, altArts } };
    });
  };

  const handleSave = async (deck: FavoriteDeck) => {
    const state = editState[deck.link] ?? toEditState(deck);
    const keepHeroArt = isSupporter;
    setSaving((prev) => ({ ...prev, [deck.link]: true }));
    try {
      await saveDeckCosmetics({
        decklink: deck.link,
        cardBackId: state.cardBackId,
        playmatId: state.playmatId,
        altArts: Object.entries(
          keepHeroArt ? state.altArts : withoutHeroArt(state.altArts)
        ).map(([cardId, altPath]) => ({
          cardId,
          altPath
        }))
      }).unwrap();
      if (!keepHeroArt) {
        setEditState((prev) => {
          const current = prev[deck.link];
          if (!current) return prev;
          return {
            ...prev,
            [deck.link]: {
              ...current,
              altArts: withoutHeroArt(current.altArts)
            }
          };
        });
      }
      toast.success(t('DECKS.CUSTOMIZATION_SAVED'), { position: 'top-center' });
      refetchDecks();
    } catch (err: any) {
      const message =
        err?.data?.message ?? t('DECKS.CUSTOMIZATION_SAVE_FAILED');
      toast.error(message, { position: 'top-center' });
    } finally {
      setSaving((prev) => ({ ...prev, [deck.link]: false }));
    }
  };

  const handleAddDeck = async () => {
    if (!newDeckUrl.trim()) {
      toast.error(t('DECKS.ENTER_DECK_URL'), { position: 'top-center' });
      return;
    }

    setIsAddingDeck(true);
    try {
      const deckPayload: AddFavoriteDeckRequest = { fabdb: newDeckUrl };
      const addDeckPromise = addFavoriteDeck(deckPayload)
        .unwrap()
        .then((response) => {
          if (!response.success) throw new Error(response.message);
          return response;
        });
      toast.promise(
        addDeckPromise,
        {
          loading: t('DECKS.ADDING_DECK'),
          success: () => t('DECKS.DECK_ADDED'),
          error: (err) =>
            t('DECKS.ADD_DECK_FAILED', {
              error: describeThrownError(err, t('DECKS.INVALID_DECK_URL'))
            })
        },
        { style: { minWidth: '250px' }, position: 'top-center' }
      );
      await addDeckPromise;
      setNewDeckUrl('');
    } catch (err) {
      // Non-fatal: toast.promise above already surfaced the error to the user.
    } finally {
      setIsAddingDeck(false);
      refetchDecks();
    }
  };

  const handleEditDeck = (deckLink: string) => {
    window.open(deckLink, '_blank');
  };

  const handleHeroChange = async (deckLink: string, newHeroValue: string) => {
    setUpdatingDeckLink(deckLink);
    try {
      const updatePayload: UpdateFavoriteDeckRequest = {
        decklink: deckLink,
        heroID: newHeroValue
      };
      const updatePromise = updateFavoriteDeck(updatePayload).unwrap();
      toast.promise(
        updatePromise,
        {
          loading: t('DECKS.UPDATING_HERO'),
          success: () => {
            setSelectedHeroByDeck((prev) => ({
              ...prev,
              [deckLink]: newHeroValue
            }));
            return t('DECKS.HERO_UPDATED');
          },
          error: (err) =>
            t('DECKS.HERO_UPDATE_FAILED', {
              error: describeThrownError(err, t('BASE.UNKNOWN_ERROR'))
            })
        },
        { style: { minWidth: '250px' }, position: 'top-center' }
      );
      await updatePromise;
      refetchDecks();
    } catch (err) {
      // Non-fatal: toast.promise above already surfaced the error to the user.
    } finally {
      setUpdatingDeckLink(null);
    }
  };

  const handleMasteryFrameSelect = async (
    heroId: string,
    level: number | null
  ) => {
    setSavingFrameHero(heroId);
    try {
      await saveHeroMasteryFrame({ heroId, level }).unwrap();
      toast.success(t('DECKS.MASTERY_FRAME_SAVED'), { position: 'top-center' });
    } catch (err: any) {
      toast.error(err?.data?.message ?? t('DECKS.MASTERY_FRAME_ERROR'), {
        position: 'top-center'
      });
    } finally {
      setSavingFrameHero(null);
    }
  };

  const handleDeleteDeckMessage = (resp: DeleteDeckAPIResponse): string => {
    if (resp.message === 'Deck deleted successfully.') {
      return t('DECKS.DECK_REMOVED');
    }
    return t('DECKS.DECK_DELETE_PROBLEM');
  };

  const handleDeleteDeck = async (deckLink: string) => {
    if (deletingDeckLink !== null) return;
    setDeletingDeckLink(deckLink);
    try {
      const deleteDeckPromise = deleteDeck({ deckLink }).unwrap();
      toast.promise(
        deleteDeckPromise,
        {
          loading: t('DECKS.DELETING_DECK'),
          success: (data) => handleDeleteDeckMessage(data),
          error: (err) =>
            t('DECKS.DECK_DELETE_FAILED', {
              error: describeThrownError(err, t('BASE.UNKNOWN_ERROR'))
            })
        },
        { style: { minWidth: '250px' }, position: 'top-center' }
      );
      await deleteDeckPromise;
    } catch (err) {
      // Non-fatal: toast.promise above already surfaced the error to the user.
    } finally {
      setDeletingDeckLink(null);
      refetchDecks();
    }
  };

  const showUpsell = !isSupporter;
  const reducedMotion = useReducedMotionSetting();
  const osReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [missingHeroArt, setMissingHeroArt] = useState<Record<string, true>>(
    {}
  );

  const renderMasteryFrames = (heroId: string) => {
    const progress = masteryByHero.get(masteryHeroId(heroId));
    const earned = progress?.level ?? 0;
    const heroName =
      HEROES_OF_RATHE.find((hero) => hero.value === heroId)?.label ?? heroId;

    if (earned === 0) {
      return (
        <>
          <label className={styles.pickerLabel}>
            <strong>{t('DECKS.MASTERY_FRAME')}</strong>
          </label>
          <p className={styles.pickerHint}>
            {t('DECKS.MASTERY_FRAME_LOCKED', { hero: heroName })}
          </p>
        </>
      );
    }

    const options: (typeof DEFAULT_FRAME | number)[] = [
      DEFAULT_FRAME,
      ...Array.from({ length: earned }, (_, index) => index)
    ];
    const displayLevel = progress?.displayLevel ?? null;
    const selected =
      displayLevel === null || displayLevel >= earned
        ? DEFAULT_FRAME
        : displayLevel;
    const isSaving = savingFrameHero === heroId;

    return (
      <>
        <label className={styles.pickerLabel}>
          <strong>{t('DECKS.MASTERY_FRAME')}</strong>
        </label>
        <p className={styles.pickerHint}>
          {t('DECKS.MASTERY_FRAME_HINT', { hero: heroName })}
        </p>
        <div className={styles.thumbGrid}>
          {options.map((option) => {
            const isDefault = option === DEFAULT_FRAME;
            const previewLevel = isDefault ? earned : (option as number);
            const label = isDefault
              ? t('DECKS.MASTERY_FRAME_DEFAULT', {
                  mastery: t('MASTERY.LEVEL', { level: ROMAN_LEVELS[earned] })
                })
              : previewLevel === 0
              ? t('DECKS.MASTERY_FRAME_NONE')
              : t('MASTERY.LEVEL', { level: ROMAN_LEVELS[previewLevel] });
            const isSelected = selected === option;
            return (
              <button
                type="button"
                key={`frame-${heroId}-${option}`}
                className={`${styles.frameThumbWrapper} ${
                  isSelected ? styles.frameSelected : ''
                }`}
                onClick={() =>
                  handleMasteryFrameSelect(
                    heroId,
                    isDefault ? null : previewLevel
                  )
                }
                disabled={isSaving}
                aria-pressed={isSelected}
                title={label}
              >
                <MasteryFrame
                  level={previewLevel}
                  className={styles.framePreview}
                >
                  <img
                    src={generateCroppedImageUrl(heroId)}
                    style={heroCropFocusStyle(heroId)}
                    alt=""
                    draggable={false}
                    loading="lazy"
                  />
                </MasteryFrame>
                <span className={styles.thumbLabel}>{label}</span>
              </button>
            );
          })}
        </div>
      </>
    );
  };

  const renderHeroArtRow = (deck: FavoriteDeck, state: DeckEditState) => {
    const heroCardId = deckHeroCardId[deck.link];
    if (!heroCardId) return null;
    const picks = heroArtOptions(heroCardId);
    const ownedAlts =
      (deckCards[deck.link] ?? []).find((card) => card.cardId === heroCardId)
        ?.altArts ?? [];
    if (picks.length === 0 && ownedAlts.length === 0) return null;

    const missingKey = (token: string) => `${heroCardId}|${token}`;
    const selected = state.altArts[heroCardId];
    const shownPicks = picks.filter(
      (pick) =>
        !missingHeroArt[missingKey(heroArtToken(pick))] &&
        (heroArtToken(pick) === selected ||
          !duplicatesOwnedAlt(heroCardId, pick, ownedAlts))
    );
    const playThumbVideo = !reducedMotion && !osReducedMotion;
    const pickLabel = (pick: HeroArtPick) => {
      if (!('print' in pick))
        return [
          t(
            pick.kind === 'full'
              ? 'DECKS.HERO_ART_FULL'
              : pick.kind === 'animatedcard'
              ? 'DECKS.HERO_ART_ANIMATED_CARD'
              : 'DECKS.HERO_ART_ANIMATED'
          )
        ];
      const { print } = pick;
      const altLabel = t(`DECKS.HERO_ART_PRINTS.${print}`, {
        defaultValue:
          HERO_ART[heroCardId]?.alts?.find((alt) => alt.print === print)
            ?.label ?? print
      });
      return [
        altLabel,
        t(
          pick.kind === 'framed'
            ? 'DECKS.HERO_ART_FRAMED'
            : 'DECKS.HERO_ART_FULL_ART'
        )
      ];
    };
    const thumbClass = (isSelected: boolean, locked = false) =>
      `${styles.altArtThumb} ${isSelected ? styles.thumbSelected : ''} ${
        locked ? styles.lockedThumb : ''
      }`;
    const hoverProps = {
      onMouseEnter: (e: React.MouseEvent) => showPreview(heroCardId, e),
      onMouseLeave: hidePreview
    };

    return (
      <>
        <label className={styles.pickerLabel}>
          <strong>{t('DECKS.HERO_ART')}</strong>
        </label>
        <p className={styles.pickerHint}>{t('DECKS.HERO_ART_HINT')}</p>
        {!isSupporter && (
          <p className={styles.pickerHint}>
            <Trans
              i18nKey="DECKS.HERO_ART_LOCKED"
              components={{
                2: (
                  <a
                    href={memberLink('decks-hero-art')}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                )
              }}
            />
          </p>
        )}
        <div className={styles.thumbGrid}>
          <button
            type="button"
            className={`${styles.altArtThumbWrapper} ${styles.heroArtThumbWrapper}`}
            onClick={() => handleAltArtClear(deck, heroCardId)}
            title={t('DECKS.HERO_ART_CARD')}
          >
            <img
              src={getCollectionCardImagePath({
                path: CARD_SQUARES_PATH,
                locale: DEFAULT_LANGUAGE,
                cardNumber: heroCardId
              })}
              draggable={false}
              loading="lazy"
              alt={t('DECKS.HERO_ART_CARD')}
              {...hoverProps}
              className={thumbClass(
                !selected || !!missingHeroArt[missingKey(selected)]
              )}
            />
            <span className={styles.thumbLabel}>
              {t('DECKS.HERO_ART_CARD')}
            </span>
          </button>
          {shownPicks.map((pick) => {
            const token = heroArtToken(pick);
            const label = pickLabel(pick);
            const isSelected = selected === token;
            const locked = !isSupporter;
            return (
              <button
                type="button"
                key={token}
                className={`${styles.altArtThumbWrapper} ${styles.heroArtThumbWrapper}`}
                onClick={() => handleAltArtSelect(deck, heroCardId, token)}
                disabled={locked}
                aria-pressed={isSelected}
                title={label.join(' · ')}
              >
                {pick.kind === 'animatedcard' ? (
                  <span
                    className={`${thumbClass(isSelected, locked)} ${
                      styles.cardVideoThumb
                    }`}
                    {...hoverProps}
                  >
                    <img
                      src={getCollectionCardImagePath({
                        path: CARD_SQUARES_PATH,
                        locale: DEFAULT_LANGUAGE,
                        cardNumber: heroCardId
                      })}
                      className={styles.cardVideoThumbImage}
                      draggable={false}
                      loading="lazy"
                      alt={label.join(' · ')}
                    />
                    {playThumbVideo && (
                      <HeroCardVideo src={heroCardVideoSrc(heroCardId)} />
                    )}
                  </span>
                ) : pick.kind === 'animated' && playThumbVideo ? (
                  <video
                    src={heroVideoSrc(heroCardId)}
                    poster={heroArtImage(heroCardId, pick)}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="metadata"
                    disablePictureInPicture
                    {...hoverProps}
                    className={thumbClass(isSelected, locked)}
                  />
                ) : isMarvelFullArt(pick) ? (
                  <span
                    className={`${thumbClass(isSelected, locked)} ${
                      styles.marvelThumb
                    }`}
                    {...hoverProps}
                  >
                    <img
                      src={heroArtImage(heroCardId, pick)}
                      className={styles.marvelThumbImage}
                      draggable={false}
                      loading="lazy"
                      alt={label.join(' · ')}
                    />
                  </span>
                ) : (
                  <img
                    src={heroArtImage(heroCardId, pick)}
                    onError={({ currentTarget }) => {
                      const fallback = heroArtFallback(heroCardId, pick);
                      if (fallback && currentTarget.src !== fallback)
                        currentTarget.setAttribute('src', fallback);
                      else
                        setMissingHeroArt((prev) => ({
                          ...prev,
                          [missingKey(token)]: true
                        }));
                    }}
                    draggable={false}
                    loading="lazy"
                    alt={label.join(' · ')}
                    {...hoverProps}
                    className={thumbClass(isSelected, locked)}
                  />
                )}
                <span className={styles.thumbLabel}>
                  {label.map((line) => (
                    <span key={line} className={styles.heroArtLabelLine}>
                      {line}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
          {ownedAlts.map((altPath) => (
            <button
              type="button"
              key={altPath}
              className={`${styles.altArtThumbWrapper} ${styles.heroArtThumbWrapper}`}
              onClick={() => handleAltArtSelect(deck, heroCardId, altPath)}
              aria-pressed={selected === altPath}
              title={
                selected === altPath
                  ? t('DECKS.SELECTED_USE_BASE_ART')
                  : t('DECKS.USE_ALT_ART')
              }
            >
              <img
                src={getCollectionCardImagePath({
                  path: CARD_SQUARES_PATH,
                  locale: DEFAULT_LANGUAGE,
                  cardNumber: altPath
                })}
                draggable={false}
                loading="lazy"
                alt={altPath}
                {...hoverProps}
                className={thumbClass(selected === altPath)}
              />
            </button>
          ))}
        </div>
      </>
    );
  };

  const renderAltArtRow = (
    deck: FavoriteDeck,
    state: DeckEditState,
    card: DeckCardAltArtOptions
  ) => {
    const isBaseSelected = !state.altArts[card.cardId];
    const hasAlts = card.altArts.length > 0;
    return (
      <div className={styles.altArtRow} key={card.cardId}>
        <span className={styles.altArtCardName}>
          {getReadableCardName(card)}
        </span>
        <div className={styles.thumbGrid}>
          {card.baseCardNumber && (
            <button
              type="button"
              className={styles.altArtThumbWrapper}
              onClick={() => handleAltArtClear(deck, card.cardId)}
              title={
                !hasAlts
                  ? getReadableCardName(card)
                  : isBaseSelected
                  ? t('DECKS.SELECTED')
                  : t('DECKS.USE_BASE_ART')
              }
            >
              <img
                src={getCollectionCardImagePath({
                  path: CARD_SQUARES_PATH,
                  locale: DEFAULT_LANGUAGE,
                  cardNumber: card.baseCardNumber
                })}
                draggable={false}
                loading="lazy"
                alt={t('DECKS.DEFAULT')}
                onMouseEnter={(e) => showPreview(card.baseCardNumber, e)}
                onMouseLeave={hidePreview}
                className={`${styles.altArtThumb} ${
                  hasAlts && isBaseSelected ? styles.thumbSelected : ''
                }`}
              />
            </button>
          )}
          {card.altArts.map((altPath) => (
            <button
              type="button"
              key={altPath}
              className={styles.altArtThumbWrapper}
              onClick={() => handleAltArtSelect(deck, card.cardId, altPath)}
              title={
                state.altArts[card.cardId] === altPath
                  ? t('DECKS.SELECTED_USE_BASE_ART')
                  : t('DECKS.USE_ALT_ART')
              }
            >
              <img
                src={getCollectionCardImagePath({
                  path: CARD_SQUARES_PATH,
                  locale: DEFAULT_LANGUAGE,
                  cardNumber: altPath
                })}
                draggable={false}
                loading="lazy"
                alt={altPath}
                onMouseEnter={(e) => showPreview(altPath, e)}
                onMouseLeave={hidePreview}
                className={`${styles.altArtThumb} ${
                  state.altArts[card.cardId] === altPath
                    ? styles.thumbSelected
                    : ''
                }`}
              />
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={styles.wideContainer}>
      {hoverPreview && <CardHoverPreview preview={hoverPreview} />}
      <h1 className={styles.title}>{t('DECKS.PAGE_TITLE')}</h1>
      <p className={styles.intro}>{t('DECKS.INTRO')}</p>

      {showUpsell && (
        <div className={styles.upsellBanner}>
          <Trans
            i18nKey="DECKS.UPSELL_BANNER"
            components={{
              2: (
                <a
                  href={memberLink('decks-banner')}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              )
            }}
          />
        </div>
      )}

      <div className={styles.addDeckSection}>
        <p>
          <Trans
            i18nKey="DECKS.ADD_DECK_HINT"
            components={{
              2: (
                <a
                  href="https://FaBrary.net"
                  target="_blank"
                  rel="noopener noreferrer"
                />
              )
            }}
          />
        </p>
        <div className={styles.addDeckContainer}>
          <input
            type="text"
            placeholder={t('DECKS.PASTE_DECK_URL')}
            value={newDeckUrl}
            onChange={(e) => setNewDeckUrl(e.target.value)}
            disabled={isAddingDeck}
            className={styles.addDeckInput}
          />
          <button
            onClick={handleAddDeck}
            disabled={isAddingDeck || !newDeckUrl.trim()}
            className={styles.addDeckButton}
          >
            {isAddingDeck ? t('DECKS.ADDING') : t('DECKS.ADD_DECK')}
          </button>
        </div>
      </div>

      {decksLoading && <p>{t('DECKS.LOADING_DECKS')}</p>}
      {!decksLoading && decks.length === 0 && (
        <p className={styles.emptyState}>{t('DECKS.EMPTY_STATE')}</p>
      )}

      {decks.map((deck) => {
        const isExpanded = expandedDeck === deck.link;
        const state = editState[deck.link] ?? toEditState(deck);
        const altArtCards = (deckCards[deck.link] ?? []).filter(
          (card) => card.cardId !== deckHeroCardId[deck.link]
        );
        const tokens = deckTokens[deck.link] ?? [];
        const isLoadingCards = !!loadingCards[deck.link];
        const isSaving = !!saving[deck.link];
        const deckHero = selectedHeroByDeck[deck.link] || deck.hero;

        return (
          <div className={styles.deckCard} key={deck.key}>
            <button
              type="button"
              className={styles.deckCardHeader}
              onClick={() => handleToggleDeck(deck)}
            >
              {!!deck.hero && (
                <img
                  src={generateCroppedImageUrl(deck.hero)}
                  style={heroCropFocusStyle(deck.hero)}
                  className={styles.deckHeroImage}
                  alt={deck.hero}
                />
              )}
              <div className={styles.deckMeta}>
                <div className={styles.deckName}>{deck.name}</div>
                <div className={styles.deckSub}>
                  {getReadableFormatName(deck.format || '')}
                </div>
              </div>
              <RiArrowDownSLine
                fontSize={'1.4em'}
                className={`${styles.expandIcon} ${
                  isExpanded ? styles.expandIconOpen : ''
                }`}
              />
            </button>

            {isExpanded && (
              <div className={styles.deckPanel}>
                <div className={styles.deckDetailsRowSticky}>
                  <select
                    value={selectedHeroByDeck[deck.link] || deck.hero || ''}
                    onChange={(e) =>
                      handleHeroChange(deck.link, e.target.value)
                    }
                    disabled={updatingDeckLink === deck.link}
                    className={styles.heroSelect}
                  >
                    <option value="">{t('DECKS.SELECT_HERO')}</option>
                    {HEROES_OF_RATHE.filter(
                      (hero, index, heroes) =>
                        heroes.findIndex(
                          (other) => other.label === hero.label
                        ) === index
                    )
                      .sort((a, b) => a.label.localeCompare(b.label))
                      .map((hero) => (
                        <option key={hero.value} value={hero.value}>
                          {hero.label}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    className={styles.deckActionButton}
                    onClick={() => handleEditDeck(deck.link)}
                    title={t('DECKS.EDIT_DECK')}
                  >
                    <RiEdit2Line fontSize={'1.3em'} /> {t('DECKS.EDIT')}
                  </button>
                  <button
                    type="button"
                    className={styles.deckActionButton}
                    onClick={() => handleDeleteDeck(deck.link)}
                    disabled={deletingDeckLink !== null}
                    title={t('DECKS.DELETE_DECK')}
                  >
                    <RiDeleteBin5Line fontSize={'1.3em'} /> {t('DECKS.DELETE')}
                  </button>
                  <button
                    type="button"
                    className={styles.saveButton}
                    onClick={() => handleSave(deck)}
                    disabled={isSaving}
                  >
                    {isSaving ? t('DECKS.SAVING') : t('DECKS.SAVE')}
                  </button>
                  {(deck.cardBack !== state.cardBackId ||
                    deck.playmat !== state.playmatId) && (
                    <span className={styles.savedHint}>
                      {t('DECKS.UNSAVED_CHANGES')}
                    </span>
                  )}
                </div>

                {renderHeroArtRow(deck, state)}

                {!!deckHero && renderMasteryFrames(deckHero)}

                <label className={styles.pickerLabel}>
                  <strong>{t('DECKS.PLAYMAT')}</strong>
                </label>
                <div className={styles.thumbGrid}>
                  {playmats.map((pm) => {
                    const id = String(pm.id);
                    return (
                      <button
                        type="button"
                        key={`playmat-${id}`}
                        className={styles.playmatThumbWrapper}
                        onClick={() => handlePlaymatSelect(deck, id)}
                        aria-label={getPlaymatDisplayName(id)}
                      >
                        <img
                          src={getPlaymatThumbnailPath(id)}
                          alt={getPlaymatDisplayName(id)}
                          draggable={false}
                          loading="lazy"
                          decoding="async"
                          width={128}
                          height={85}
                          className={`${styles.playmatThumb} ${
                            state.playmatId === id ? styles.thumbSelected : ''
                          }`}
                        />
                        <span className={styles.thumbLabel}>
                          {getPlaymatDisplayName(id)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className={styles.pickerLabel}>
                  <strong>{t('DECKS.CARD_BACK')}</strong>
                </label>
                <div className={styles.thumbGrid}>
                  {cardBacks.map((cb) => {
                    const id = String(cb.id);
                    return (
                      <button
                        type="button"
                        key={`cardback-${id}`}
                        className={styles.cardBackThumbWrapper}
                        onClick={() => handleCardBackSelect(deck, id)}
                        aria-label={cb.name}
                      >
                        <img
                          src={getCollectionCardImagePath({
                            path: CARD_SQUARES_PATH,
                            locale: DEFAULT_LANGUAGE,
                            cardNumber: CARD_BACK[id]
                          })}
                          draggable={false}
                          loading="lazy"
                          alt={cb.name}
                          onMouseEnter={(e) => showPreview(CARD_BACK[id], e)}
                          onMouseLeave={hidePreview}
                          className={`${styles.cardBackThumb} ${
                            state.cardBackId === id ? styles.thumbSelected : ''
                          }`}
                        />
                        <span className={styles.thumbLabel}>{cb.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.pickerLabelRow}>
                  <strong>{t('DECKS.ALT_ART')}</strong>
                  <div className={styles.altArtToggleButtons}>
                    <button
                      type="button"
                      className={styles.altArtToggleButton}
                      onClick={() => handleSetAllDefaultArt(deck)}
                    >
                      {t('DECKS.SELECT_ALL_DEFAULT_ART')}
                    </button>
                    <button
                      type="button"
                      className={styles.altArtToggleButton}
                      onClick={() => handleSetAllAltArt(deck)}
                      disabled={altArtCards.length === 0}
                    >
                      {t('DECKS.SELECT_ALL_ALT_ART')}
                    </button>
                  </div>
                </div>
                {isLoadingCards && (
                  <p className={styles.pickerHint}>
                    {t('DECKS.CHECKING_ALT_ARTS')}
                  </p>
                )}
                {!isLoadingCards && altArtCards.length === 0 && (
                  <p className={styles.pickerHint}>
                    <Trans
                      i18nKey="DECKS.NO_ALT_ARTS"
                      components={{
                        2: (
                          <a
                            href={memberLink('decks-alt-arts')}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        )
                      }}
                    />
                  </p>
                )}
                <div className={styles.altArtGrid}>
                  {altArtCards.map((card) =>
                    renderAltArtRow(deck, state, card)
                  )}
                </div>

                {tokens.length > 0 && (
                  <>
                    <div className={styles.pickerLabelRow}>
                      <strong>{t('DECKS.TOKENS')}</strong>
                    </div>
                    <div className={styles.altArtGrid}>
                      {tokens.map((token) =>
                        renderAltArtRow(deck, state, token)
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default DecksPage;
