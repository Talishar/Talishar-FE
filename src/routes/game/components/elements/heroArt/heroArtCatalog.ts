import { CLOUD_IMAGES_URL } from 'appConstants';
import { generateCroppedImageUrl } from 'utils/cropImages';
import { CARD_SQUARES_PATH } from 'utils/multilanguage/constants';

type HeroArtEntry = {
  name: string;
  type: string;
  video?: true;
  alts?: { print: string; label: string; sameArt?: string[] }[];
};

export const HERO_ART: Record<string, HeroArtEntry> = {
  arakni_5lp3d_7hru_7h3_cr4x: {
    name: 'Arakni, 5L!p3d 7hRu 7h3 cR4X',
    type: 'Chaos Assassin Hero',
    video: true
  },
  arakni_huntsman: {
    name: 'Arakni, Huntsman',
    type: 'Assassin Hero',
    video: true
  },
  arakni_marionette: {
    name: 'Arakni, Marionette',
    type: 'Chaos Assassin Hero',
    video: true
  },
  aurora_legacy_of_tempest: {
    name: 'Aurora, Legacy of Tempest',
    type: 'Lightning Runeblade Hero',
    video: true
  },
  aurora_shooting_star: {
    name: 'Aurora, Shooting Star',
    type: 'Elemental Runeblade Hero',
    video: true
  },
  azalea_ace_in_the_hole: {
    name: 'Azalea, Ace in the Hole',
    type: 'Ranger Hero',
    video: true
  },
  baalghor_omen_of_the_end: {
    name: 'Baalghor, Omen of the End',
    type: 'Shadow Hero - Young Demon',
    video: true
  },
  benji_the_piercing_wind: {
    name: 'Benji, the Piercing Wind',
    type: 'Ninja Hero - Young',
    video: true
  },
  betsy_skin_in_the_game: {
    name: 'Betsy, Skin in the Game',
    type: 'Guardian Hero',
    video: true
  },
  blaze_firemind: {
    name: 'Blaze, Firemind',
    type: 'Wizard Hero - Young',
    video: true
  },
  bravo_flattering_showman: {
    name: 'Bravo, Flattering Showman',
    type: 'Guardian Hero - Young',
    video: true
  },
  bravo_showstopper: {
    name: 'Bravo, Showstopper',
    type: 'Guardian Hero',
    video: true
  },
  bravo_star_of_the_show: {
    name: 'Bravo, Star of the Show',
    type: 'Elemental Guardian Hero',
    video: true
  },
  brevant_civic_protector: {
    name: 'Brevant, Civic Protector',
    type: 'Guardian Hero - Young',
    video: true
  },
  briar_warden_of_thorns: {
    name: 'Briar, Warden of Thorns',
    type: 'Elemental Runeblade Hero',
    video: true
  },
  chane_bound_by_shadow: {
    name: 'Chane, Bound by Shadow',
    type: 'Shadow Runeblade Hero',
    video: true
  },
  cindra_dracai_of_retribution: {
    name: 'Cindra, Dracai of Retribution',
    type: 'Royal Draconic Ninja Hero',
    video: true,
    alts: [{ print: 'HER144-RF', label: 'PT Singapore promo' }]
  },
  dash_inventor_extraordinaire: {
    name: 'Dash, Inventor Extraordinaire',
    type: 'Mechanologist Hero',
    video: true
  },
  dash_io: { name: 'Dash I/O', type: 'Mechanologist Hero', video: true },
  data_doll_mkii: {
    name: 'Data Doll MKII',
    type: 'Mechanologist Hero - Young',
    video: true
  },
  dorinthea_ironsong: {
    name: 'Dorinthea Ironsong',
    type: 'Warrior Hero',
    video: true
  },
  dorinthea_quicksilver_prodigy: {
    name: 'Dorinthea, Quicksilver Prodigy',
    type: 'Warrior Hero - Young',
    video: true
  },
  dr_mortimer_blight_of_the_pits: {
    name: 'Dr. Mortimer, Blight of the Pits',
    type: 'Assassin Hero',
    video: true
  },
  dromai_ash_artist: {
    name: 'Dromai, Ash Artist',
    type: 'Draconic Illusionist Hero',
    video: true
  },
  emperor_dracai_of_aesir: {
    name: 'Emperor, Dracai of Aesir',
    type: 'Royal Draconic Warrior Wizard Hero - Young',
    video: true
  },
  enigma_ledger_of_ancestry: {
    name: 'Enigma, Ledger of Ancestry',
    type: 'Mystic Illusionist Hero',
    video: true,
    alts: [
      {
        print: 'JA_MST025-MVA_BACK',
        label: 'Japanese Marvel',
        sameArt: ['HER116-T']
      }
    ]
  },
  fai_rising_rebellion: {
    name: 'Fai, Rising Rebellion',
    type: 'Draconic Ninja Hero',
    video: true
  },
  fang_dracai_of_blades: {
    name: 'Fang, Dracai of Blades',
    type: 'Royal Draconic Warrior Hero',
    video: true
  },
  florian_rotwood_harbinger: {
    name: 'Florian, Rotwood Harbinger',
    type: 'Elemental Runeblade Hero',
    video: true
  },
  frankie_make_ends_meat: {
    name: 'Frankie, Make Ends Meat',
    type: 'Necromancer Hero - Young',
    video: true
  },
  genis_wotchuneed: {
    name: 'Genis Wotchuneed',
    type: 'Merchant Hero - Young',
    video: true
  },
  gravy_bones_shipwrecked_looter: {
    name: 'Gravy Bones, Shipwrecked Looter',
    type: 'Pirate Necromancer Hero',
    video: true,
    alts: [
      {
        print: 'JA_HER161-RF',
        label: 'PT Yokohama promo (JP)',
        sameArt: ['AGB001-T']
      }
    ]
  },
  hala_bladesaint_of_the_vow: {
    name: 'Hala, Bladesaint of the Vow',
    type: 'Warrior Hero',
    video: true
  },
  ira_scarlet_revenger: {
    name: 'Ira, Scarlet Revenger',
    type: 'Ninja Hero',
    video: true,
    alts: [
      {
        print: 'JA_HER125-CF_BACK',
        label: 'Japanese alt art',
        sameArt: ['HER124-T', 'HER125-T']
      }
    ]
  },
  iyslander_stormbind: {
    name: 'Iyslander, Stormbind',
    type: 'Elemental Wizard Hero',
    video: true
  },
  jarl_vetreidi: {
    name: 'Jarl Vetreiði',
    type: 'Elemental Guardian Hero',
    video: true
  },
  kano_dracai_of_aether: {
    name: 'Kano, Dracai of Aether',
    type: 'Wizard Hero',
    video: true
  },
  kassai_cintari_sellsword: {
    name: 'Kassai, Cintari Sellsword',
    type: 'Warrior Hero - Young',
    video: true
  },
  kassai_of_the_golden_sand: {
    name: 'Kassai of the Golden Sand',
    type: 'Warrior Hero',
    video: true,
    alts: [{ print: 'HER146-RF', label: 'PT Singapore promo' }]
  },
  katsu_the_wanderer: {
    name: 'Katsu, the Wanderer',
    type: 'Ninja Hero',
    video: true
  },
  kavdaen_trader_of_skins: {
    name: 'Kavdaen, Trader of Skins',
    type: 'Merchant Hero - Young',
    video: true
  },
  kayo_armed_and_dangerous: {
    name: 'Kayo, Armed and Dangerous',
    type: 'Brute Hero',
    video: true
  },
  kayo_berserker_runt: {
    name: 'Kayo, Berserker Runt',
    type: 'Brute Hero - Young',
    video: true
  },
  kayo_underhanded_cheat: {
    name: 'Kayo, Underhanded Cheat',
    type: 'Reviled Brute Hero',
    video: true
  },
  killjoy_the_crooked_blade: {
    name: 'Killjoy, the Crooked Blade',
    type: 'Reviled Warrior Thief Hero - Young',
    video: true
  },
  levia_shadowborn_abomination: {
    name: 'Levia, Shadowborn Abomination',
    type: 'Shadow Brute Hero',
    video: true
  },
  lexi_livewire: {
    name: 'Lexi, Livewire',
    type: 'Elemental Ranger Hero',
    video: true
  },
  lyath_goldmane_vile_savant: {
    name: 'Lyath Goldmane, Vile Savant',
    type: 'Reviled Guardian Hero',
    video: true
  },
  malice_domina_of_the_dead: {
    name: 'Malice, Domina of the Dead',
    type: 'Shadow Necromancer Hero',
    video: true,
    alts: [
      {
        print: 'KO_HER171-MV_BACK',
        label: 'Korean alt art',
        sameArt: ['GEM184-MV']
      }
    ]
  },
  marlynn_treasure_hunter: {
    name: 'Marlynn, Treasure Hunter',
    type: 'Pirate Ranger Hero',
    video: true
  },
  maxx_the_hype_nitro: {
    name: "Maxx 'The Hype' Nitro",
    type: 'Mechanologist Hero',
    video: true
  },
  melody_sing_along: {
    name: 'Melody, Sing-along',
    type: 'Bard Hero - Young',
    video: true
  },
  nuu_alluring_desire: {
    name: 'Nuu, Alluring Desire',
    type: 'Mystic Assassin Hero',
    video: true
  },
  oldhim_grandfather_of_eternity: {
    name: 'Oldhim, Grandfather of Eternity',
    type: 'Elemental Guardian Hero',
    video: true
  },
  olympia_prized_fighter: {
    name: 'Olympia, Prized Fighter',
    type: 'Warrior Hero',
    video: true,
    alts: [
      { print: 'HER170', label: 'PT Las Vegas promo', sameArt: ['HER170-T'] }
    ]
  },
  oscilio_constella_intelligence: {
    name: 'Oscilio, Constella Intelligence',
    type: 'Elemental Wizard Hero',
    video: true
  },
  oscilio_forked_continuum: {
    name: 'Oscilio, Forked Continuum',
    type: 'Lightning Wizard Hero',
    video: true
  },
  pleiades_superstar: {
    name: 'Pleiades, Superstar',
    type: 'Revered Guardian Hero',
    video: true,
    alts: [
      {
        print: 'MI_SUP009-MV_BACK',
        label: 'Māori alt art',
        sameArt: ['HER153-T']
      }
    ]
  },
  prism_awakener_of_sol: {
    name: 'Prism, Awakener of Sol',
    type: 'Light Illusionist Hero',
    video: true
  },
  prism_sculptor_of_arc_light: {
    name: 'Prism, Sculptor of Arc Light',
    type: 'Light Illusionist Hero',
    video: true
  },
  puffin_hightail: {
    name: 'Puffin, Hightail',
    type: 'Pirate Mechanologist Hero',
    video: true
  },
  rhinar_reckless_rampage: {
    name: 'Rhinar, Reckless Rampage',
    type: 'Brute Hero',
    video: true,
    alts: [{ print: 'HVY003', label: 'Heavy Hitters art' }]
  },
  riptide_lurker_of_the_deep: {
    name: 'Riptide, Lurker of the Deep',
    type: 'Ranger Hero',
    video: true
  },
  scurv_stowaway: {
    name: 'Scurv, Stowaway',
    type: 'Pirate Thief Hero - Young',
    video: true
  },
  ser_boltyn_breaker_of_dawn: {
    name: 'Ser Boltyn, Breaker of Dawn',
    type: 'Light Warrior Hero',
    video: true,
    alts: [
      {
        print: 'CON005-MV_BACK',
        label: 'Convention Marvel',
        sameArt: ['CON005-MV']
      }
    ]
  },
  shiyana_diamond_gemini: {
    name: 'Shiyana, Diamond Gemini',
    type: 'Shapeshifter Hero - Young',
    video: true
  },
  teklovossen_esteemed_magnate: {
    name: 'Teklovossen, Esteemed Magnate',
    type: 'Mechanologist Hero',
    video: true
  },
  terra: {
    name: 'Terra',
    type: 'Elemental Guardian Hero - Young',
    video: true
  },
  tuffnut_bumbling_hulkster: {
    name: 'Tuffnut, Bumbling Hulkster',
    type: 'Revered Brute Hero',
    video: true
  },
  uzuri_switchblade: {
    name: 'Uzuri, Switchblade',
    type: 'Assassin Hero',
    video: true
  },
  valda_seismic_impact: {
    name: 'Valda, Seismic Impact',
    type: 'Guardian Hero',
    video: true
  },
  verdance_thorn_of_the_rose: {
    name: 'Verdance, Thorn of the Rose',
    type: 'Elemental Wizard Hero',
    video: true
  },
  victor_goldmane_high_and_mighty: {
    name: 'Victor Goldmane, High and Mighty',
    type: 'Guardian Hero',
    video: true,
    alts: [{ print: 'HER145-RF', label: 'PT Singapore promo' }]
  },
  viserai_rune_blood: {
    name: 'Viserai, Rune Blood',
    type: 'Runeblade Hero',
    video: true
  },
  vynnset_iron_maiden: {
    name: 'Vynnset, Iron Maiden',
    type: 'Shadow Runeblade Hero',
    video: true,
    alts: [
      {
        print: 'CON007-MV_BACK',
        label: 'Convention Marvel',
        sameArt: ['CON007-MV']
      }
    ]
  },
  yoji_royal_protector: {
    name: 'Yoji, Royal Protector',
    type: 'Guardian Hero - Young',
    video: true
  },
  zane_broadly_beloved: {
    name: 'Zane, Broadly Beloved',
    type: 'Revered Warrior Hero - Young',
    video: true
  },
  zen_tamer_of_purpose: {
    name: 'Zen, Tamer of Purpose',
    type: 'Mystic Ninja Hero',
    video: true
  },
  zyggy_starlight: {
    name: 'Zyggy Starlight',
    type: 'Lightning Illusionist Hero',
    video: true
  }
};

export type HeroArtPick =
  | { kind: 'full' | 'animated' | 'animatedcard' }
  | { kind: 'framed' | 'fullart'; print: string };

export const DISABLE_ANIMATED_HERO_ART_COOKIE = 'disableAnimatedHeroArt';

const LSS_LARGE_IMAGES =
  'https://legendstory-production-s3-public.s3.amazonaws.com/media/cards/large';

const HERO_ART_TOKEN =
  /^heroart:(?:(full|animated|animatedcard)|(framed|fullart):([A-Za-z0-9_-]+))$/;

export const isHeroArtPath = (altPath?: string) =>
  !!altPath?.startsWith('heroart:');

export const parseHeroArt = (
  cardId: string,
  altPath?: string
): HeroArtPick | undefined => {
  const entry = HERO_ART[cardId];
  const match = entry && altPath ? HERO_ART_TOKEN.exec(altPath) : null;
  if (!entry || !match) return undefined;
  if (match[1]) {
    return entry.video
      ? { kind: match[1] as 'full' | 'animated' | 'animatedcard' }
      : undefined;
  }
  const print = match[3];
  return entry.alts?.some((alt) => alt.print === print)
    ? { kind: match[2] as 'framed' | 'fullart', print }
    : undefined;
};

// The game and the daily hero art mark both use this, so "with animated art"
// in the stats means exactly what the player saw.
export const heroArtVideoPlays = (
  pick: HeroArtPick | undefined,
  {
    reduced,
    osReduced,
    videoOff
  }: { reduced: boolean; osReduced: boolean; videoOff: boolean }
): boolean =>
  (pick?.kind === 'animated' || pick?.kind === 'animatedcard') &&
  !reduced &&
  !osReduced &&
  !videoOff;

// Levia's blood debt ability hides her hero art in the game, so the mark must not count it either.
export const heroArtHidden = (cardId: string, bloodDebtImmune?: boolean) =>
  !!bloodDebtImmune && cardId === 'levia_shadowborn_abomination';

export const heroArtToken = (pick: HeroArtPick) =>
  'print' in pick
    ? `heroart:${pick.kind}:${pick.print}`
    : `heroart:${pick.kind}`;

export const isMarvelFullArt = (pick: HeroArtPick) =>
  pick.kind === 'fullart' && pick.print.endsWith('_BACK');

export const heroArtImage = (cardId: string, pick: HeroArtPick) => {
  if (pick.kind === 'full')
    return `${CLOUD_IMAGES_URL}/crops/${cardId}_fullart.webp`;
  if (!('print' in pick)) return generateCroppedImageUrl(cardId);
  if (isMarvelFullArt(pick)) return `${LSS_LARGE_IMAGES}/${pick.print}.webp`;
  return pick.kind === 'framed'
    ? `${CLOUD_IMAGES_URL}/${CARD_SQUARES_PATH}/english/${pick.print.replace(
        /_BACK$/,
        ''
      )}.webp`
    : generateCroppedImageUrl(pick.print);
};

export const heroArtFallback = (cardId: string, pick: HeroArtPick) =>
  pick.kind === 'full' ? generateCroppedImageUrl(cardId) : undefined;

export const heroVideoSrc = (cardId: string) => `/heroVideos/${cardId}.mp4`;

export const heroCardVideoSrc = (cardId: string) =>
  `/heroVideos/card/${cardId}.mp4`;

export const heroArtOptions = (cardId: string): HeroArtPick[] => {
  const entry = HERO_ART[cardId];
  if (!entry) return [];
  const picks: HeroArtPick[] = entry.video
    ? [{ kind: 'full' }, { kind: 'animated' }, { kind: 'animatedcard' }]
    : [];
  for (const alt of entry.alts ?? []) {
    picks.push({ kind: 'framed', print: alt.print });
    picks.push({ kind: 'fullart', print: alt.print });
  }
  return picks;
};

export const duplicatesOwnedAlt = (
  cardId: string,
  pick: HeroArtPick,
  ownedAlts: string[]
) =>
  pick.kind === 'framed' &&
  ownedAlts.some((altPath) =>
    HERO_ART[cardId]?.alts?.some(
      (alt) => alt.print === pick.print && !!alt.sameArt?.includes(altPath)
    )
  );
