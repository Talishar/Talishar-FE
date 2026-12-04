const HERO_VIDEOS: Record<string, { name: string; type: string }> = {
  arakni_5lp3d_7hru_7h3_cr4x: {
    name: 'Arakni, 5L!p3d 7hRu 7h3 cR4X',
    type: 'Chaos Assassin Hero'
  },
  arakni_huntsman: { name: 'Arakni, Huntsman', type: 'Assassin Hero' },
  arakni_marionette: {
    name: 'Arakni, Marionette',
    type: 'Chaos Assassin Hero'
  },
  aurora_legacy_of_tempest: {
    name: 'Aurora, Legacy of Tempest',
    type: 'Lightning Runeblade Hero'
  },
  aurora_shooting_star: {
    name: 'Aurora, Shooting Star',
    type: 'Elemental Runeblade Hero'
  },
  azalea_ace_in_the_hole: {
    name: 'Azalea, Ace in the Hole',
    type: 'Ranger Hero'
  },
  baalghor_omen_of_the_end: {
    name: 'Baalghor, Omen of the End',
    type: 'Shadow Hero - Young Demon'
  },
  benji_the_piercing_wind: {
    name: 'Benji, the Piercing Wind',
    type: 'Ninja Hero - Young'
  },
  betsy_skin_in_the_game: {
    name: 'Betsy, Skin in the Game',
    type: 'Guardian Hero'
  },
  blaze_firemind: { name: 'Blaze, Firemind', type: 'Wizard Hero - Young' },
  bravo_flattering_showman: {
    name: 'Bravo, Flattering Showman',
    type: 'Guardian Hero - Young'
  },
  bravo_showstopper: { name: 'Bravo, Showstopper', type: 'Guardian Hero' },
  bravo_star_of_the_show: {
    name: 'Bravo, Star of the Show',
    type: 'Elemental Guardian Hero'
  },
  brevant_civic_protector: {
    name: 'Brevant, Civic Protector',
    type: 'Guardian Hero - Young'
  },
  briar_warden_of_thorns: {
    name: 'Briar, Warden of Thorns',
    type: 'Elemental Runeblade Hero'
  },
  chane_bound_by_shadow: {
    name: 'Chane, Bound by Shadow',
    type: 'Shadow Runeblade Hero'
  },
  cindra_dracai_of_retribution: {
    name: 'Cindra, Dracai of Retribution',
    type: 'Royal Draconic Ninja Hero'
  },
  dash_inventor_extraordinaire: {
    name: 'Dash, Inventor Extraordinaire',
    type: 'Mechanologist Hero'
  },
  dash_io: { name: 'Dash I/O', type: 'Mechanologist Hero' },
  data_doll_mkii: {
    name: 'Data Doll MKII',
    type: 'Mechanologist Hero - Young'
  },
  dorinthea_ironsong: { name: 'Dorinthea Ironsong', type: 'Warrior Hero' },
  dorinthea_quicksilver_prodigy: {
    name: 'Dorinthea, Quicksilver Prodigy',
    type: 'Warrior Hero - Young'
  },
  dr_mortimer_blight_of_the_pits: {
    name: 'Dr. Mortimer, Blight of the Pits',
    type: 'Assassin Hero'
  },
  dromai_ash_artist: {
    name: 'Dromai, Ash Artist',
    type: 'Draconic Illusionist Hero'
  },
  emperor_dracai_of_aesir: {
    name: 'Emperor, Dracai of Aesir',
    type: 'Royal Draconic Warrior Wizard Hero - Young'
  },
  enigma_ledger_of_ancestry: {
    name: 'Enigma, Ledger of Ancestry',
    type: 'Mystic Illusionist Hero'
  },
  fai_rising_rebellion: {
    name: 'Fai, Rising Rebellion',
    type: 'Draconic Ninja Hero'
  },
  fang_dracai_of_blades: {
    name: 'Fang, Dracai of Blades',
    type: 'Royal Draconic Warrior Hero'
  },
  florian_rotwood_harbinger: {
    name: 'Florian, Rotwood Harbinger',
    type: 'Elemental Runeblade Hero'
  },
  frankie_make_ends_meat: {
    name: 'Frankie, Make Ends Meat',
    type: 'Necromancer Hero - Young'
  },
  genis_wotchuneed: { name: 'Genis Wotchuneed', type: 'Merchant Hero - Young' },
  gravy_bones_shipwrecked_looter: {
    name: 'Gravy Bones, Shipwrecked Looter',
    type: 'Pirate Necromancer Hero'
  },
  hala_bladesaint_of_the_vow: {
    name: 'Hala, Bladesaint of the Vow',
    type: 'Warrior Hero'
  },
  ira_scarlet_revenger: { name: 'Ira, Scarlet Revenger', type: 'Ninja Hero' },
  iyslander_stormbind: {
    name: 'Iyslander, Stormbind',
    type: 'Elemental Wizard Hero'
  },
  jarl_vetreidi: { name: 'Jarl Vetreiði', type: 'Elemental Guardian Hero' },
  kano_dracai_of_aether: {
    name: 'Kano, Dracai of Aether',
    type: 'Wizard Hero'
  },
  kassai_cintari_sellsword: {
    name: 'Kassai, Cintari Sellsword',
    type: 'Warrior Hero - Young'
  },
  kassai_of_the_golden_sand: {
    name: 'Kassai of the Golden Sand',
    type: 'Warrior Hero'
  },
  katsu_the_wanderer: { name: 'Katsu, the Wanderer', type: 'Ninja Hero' },
  kavdaen_trader_of_skins: {
    name: 'Kavdaen, Trader of Skins',
    type: 'Merchant Hero - Young'
  },
  kayo_armed_and_dangerous: {
    name: 'Kayo, Armed and Dangerous',
    type: 'Brute Hero'
  },
  kayo_berserker_runt: {
    name: 'Kayo, Berserker Runt',
    type: 'Brute Hero - Young'
  },
  kayo_underhanded_cheat: {
    name: 'Kayo, Underhanded Cheat',
    type: 'Reviled Brute Hero'
  },
  killjoy_the_crooked_blade: {
    name: 'Killjoy, the Crooked Blade',
    type: 'Reviled Warrior Thief Hero - Young'
  },
  levia_shadowborn_abomination: {
    name: 'Levia, Shadowborn Abomination',
    type: 'Shadow Brute Hero'
  },
  lexi_livewire: { name: 'Lexi, Livewire', type: 'Elemental Ranger Hero' },
  lyath_goldmane_vile_savant: {
    name: 'Lyath Goldmane, Vile Savant',
    type: 'Reviled Guardian Hero'
  },
  malice_domina_of_the_dead: {
    name: 'Malice, Domina of the Dead',
    type: 'Shadow Necromancer Hero'
  },
  marlynn_treasure_hunter: {
    name: 'Marlynn, Treasure Hunter',
    type: 'Pirate Ranger Hero'
  },
  maxx_the_hype_nitro: {
    name: "Maxx 'The Hype' Nitro",
    type: 'Mechanologist Hero'
  },
  melody_sing_along: { name: 'Melody, Sing-along', type: 'Bard Hero - Young' },
  nuu_alluring_desire: {
    name: 'Nuu, Alluring Desire',
    type: 'Mystic Assassin Hero'
  },
  oldhim_grandfather_of_eternity: {
    name: 'Oldhim, Grandfather of Eternity',
    type: 'Elemental Guardian Hero'
  },
  olympia_prized_fighter: {
    name: 'Olympia, Prized Fighter',
    type: 'Warrior Hero'
  },
  oscilio_constella_intelligence: {
    name: 'Oscilio, Constella Intelligence',
    type: 'Elemental Wizard Hero'
  },
  oscilio_forked_continuum: {
    name: 'Oscilio, Forked Continuum',
    type: 'Lightning Wizard Hero'
  },
  pleiades_superstar: {
    name: 'Pleiades, Superstar',
    type: 'Revered Guardian Hero'
  },
  prism_awakener_of_sol: {
    name: 'Prism, Awakener of Sol',
    type: 'Light Illusionist Hero'
  },
  prism_sculptor_of_arc_light: {
    name: 'Prism, Sculptor of Arc Light',
    type: 'Light Illusionist Hero'
  },
  puffin_hightail: {
    name: 'Puffin, Hightail',
    type: 'Pirate Mechanologist Hero'
  },
  rhinar_reckless_rampage: {
    name: 'Rhinar, Reckless Rampage',
    type: 'Brute Hero'
  },
  riptide_lurker_of_the_deep: {
    name: 'Riptide, Lurker of the Deep',
    type: 'Ranger Hero'
  },
  scurv_stowaway: {
    name: 'Scurv, Stowaway',
    type: 'Pirate Thief Hero - Young'
  },
  ser_boltyn_breaker_of_dawn: {
    name: 'Ser Boltyn, Breaker of Dawn',
    type: 'Light Warrior Hero'
  },
  shiyana_diamond_gemini: {
    name: 'Shiyana, Diamond Gemini',
    type: 'Shapeshifter Hero - Young'
  },
  teklovossen_esteemed_magnate: {
    name: 'Teklovossen, Esteemed Magnate',
    type: 'Mechanologist Hero'
  },
  terra: { name: 'Terra', type: 'Elemental Guardian Hero - Young' },
  tuffnut_bumbling_hulkster: {
    name: 'Tuffnut, Bumbling Hulkster',
    type: 'Revered Brute Hero'
  },
  uzuri_switchblade: { name: 'Uzuri, Switchblade', type: 'Assassin Hero' },
  valda_seismic_impact: {
    name: 'Valda, Seismic Impact',
    type: 'Guardian Hero'
  },
  verdance_thorn_of_the_rose: {
    name: 'Verdance, Thorn of the Rose',
    type: 'Elemental Wizard Hero'
  },
  victor_goldmane_high_and_mighty: {
    name: 'Victor Goldmane, High and Mighty',
    type: 'Guardian Hero'
  },
  viserai_rune_blood: { name: 'Viserai, Rune Blood', type: 'Runeblade Hero' },
  vynnset_iron_maiden: {
    name: 'Vynnset, Iron Maiden',
    type: 'Shadow Runeblade Hero'
  },
  yoji_royal_protector: {
    name: 'Yoji, Royal Protector',
    type: 'Guardian Hero - Young'
  },
  zane_broadly_beloved: {
    name: 'Zane, Broadly Beloved',
    type: 'Revered Warrior Hero - Young'
  },
  zen_tamer_of_purpose: {
    name: 'Zen, Tamer of Purpose',
    type: 'Mystic Ninja Hero'
  },
  zyggy_starlight: {
    name: 'Zyggy Starlight',
    type: 'Lightning Illusionist Hero'
  }
};

const SAME_ART_ALTS: ReadonlySet<string> = new Set([
  'DYN001-T',
  'EVR417-T',
  'GEM069-T',
  'GEM105-T',
  'GEM141-T',
  'GEM184-MV',
  'HER069-T',
  'HER123-T',
  'HER130-T',
  'HER143-T',
  'HER154-T',
  'HER167-T',
  'HNT001-T',
  'HNT054-T',
  'HNT098-T',
  'HNT261-T',
  'IAR159-T',
  'LSS021-T',
  'MPA002-T',
  'MPW003-T',
  'OMN001-T',
  'OMN047-T',
  'OMN094-T',
  'PEN335-T',
  'PEN336-T',
  'ROS007-T',
  'SEA001-T',
  'SEA043-T',
  'SEA082-T',
  'SEA401-T',
  'SUP001-T',
  'SUP009-T',
  'SUP063-T',
  'SUP071-T'
]);

export const heroVideoCaption = (cardId: string) => HERO_VIDEOS[cardId];

export const heroVideoSrc = (cardId: string) => `/heroVideos/${cardId}.mp4`;

export const isSameArtAlt = (altPath: string) => SAME_ART_ALTS.has(altPath);
