# Supporter Hero Art

## What it is

Talishar supporters (Patreon or the Metafy Talishar community) can pick, per deck, how their hero looks in game:

- **Card**: the normal card (the default).
- **Full art**: a square of the hero's painting with a name/type caption.
- **Animated**: the hero's fabtcg.com video as a looping full art, fading in over the full art.
- **Animated card**: the same video plays in the card's art window; the card frame (name, intellect, life) stays.
- **Printed alts**: alternate paintings (Marvels, PT promos, Japanese/Korean/Māori prints), each as **Framed** or **Full art**.

The pick is made in **My Decks**, in the **Hero Art** row at the top of a deck's panel, and saved with the deck's Save button. Everyone in the game sees it: the opponent, spectators and replays. Hovering the hero always shows the normal card.

## Where things live

| What | Where |
|---|---|
| Catalogue (which heroes have a video, which printed alts exist, English labels) | `src/routes/game/components/elements/heroArt/heroArtCatalog.ts` (`HERO_ART`) |
| In-game overlay | `src/routes/game/components/elements/heroArt/HeroArt.tsx` |
| Deck picker row | `src/routes/user/decks/index.tsx` (`renderHeroArtRow`) |
| Videos (H.264, no audio) | `public/heroVideos/<slug>.mp4` (720x720 full art) and `public/heroVideos/card/<slug>.mp4` (784x600 art window) |
| Full art | `images.talishar.net/public/crops/<slug>_fullart.webp`: a square as wide as the hero crop, cut from the hero's frameless FabCube printing (art variation `FA`, not `AA`, back face) by the backend's `zzCardCodeGenerator.php`. Heroes without that printing, or before it is uploaded, fall back to the card crop `crops/<slug>_cropped.webp` |
| Printed alts | the image CDN, like every card: `cardsquares/english/<print>.webp` (framed; Marvel backs use the front face, `<print>` without `_BACK`) and `crops/<print>_cropped.webp` (full art). A Marvel back's Full art is the exception: it comes straight from the LSS scan `legendstory-production-s3-public.s3.amazonaws.com/media/cards/large/<print>.webp`, cropped in the browser to a square as wide as the hero crop. A print whose CDN picture is missing is hidden from the picker, and the game shows the normal card |
| Per-hero video crops | `scripts/hero-art-crops.json` |
| Asset script | `scripts/hero-art.mjs` |

`<slug>` is the hero's card ID, for example `ira_scarlet_revenger`. `<print>` is a printing ID such as `JA_HER125-CF_BACK`.

## Token contract

The pick is stored as a deck alt art for the hero's card ID, using a reserved `altPath`:

- `heroart:full`
- `heroart:animated`
- `heroart:animatedcard`
- `heroart:framed:<print>`
- `heroart:fullart:<print>`

`<print>` may only contain letters, digits, `_` and `-`. The backend checks the shape only; the frontend catalogue decides what is actually shown. A token the catalogue does not know shows the normal card. `CardImage` never uses these tokens, so every other picture of the hero stays the normal card.

## How gating works

- **Saving**: the backend (`APIs/SaveDeckCosmetics.php`) accepts a `heroart:` token only from a logged-in supporter and only for a hero card. Non-supporters' tokens are dropped silently, so a lapsed supporter can still save playmats and card backs.
- **In game**: `BuildGameState.php` drops a player's `heroart:` tokens unless that player's `IsPatron` flag is set in the game file. A lapsed subscription stops showing in new games.
- **Viewer settings**: the account "Alternate Art" setting off shows every hero as the normal card. The device setting **Animated Hero Art** (Settings, Card visuals) turns the video off; the full art stays. Reduced motion and a tapped hero also stop the video. Levia's blood-debt ability shows her normal card. Animated card shows the normal card whenever the video is off.

Only the videos live in this repo. Every picture comes from the image CDN, except a Marvel back's Full art, which is read straight from the LSS large scan.

## Add a new hero video by hand

1. Get the hero's video. Each fabtcg.com hero page (open it in a real browser; the site blocks plain downloads) contains one `cdn.fabtcg.com` mp4 link. The CDN link itself downloads fine.
2. Run the script twice, once as below and once more with `--card` (ffmpeg must be on PATH, or set `FFMPEG` to its path):

   ```
   node scripts/hero-art.mjs video <slug> <source.mp4 or url> --cx 0.7 --cy 0.5 --zoom 1 --name "Hero Name" --type "Class Hero"
   ```

   - `--cx` / `--cy` place the centre of the square crop (0 to 1 across the source frame), `--zoom` crops tighter (1 = full height), `--flip` mirrors it.
   - Values saved in `scripts/hero-art-crops.json` are used when you leave the flags out. Add the new hero there once you are happy with the crop.
   - Add `--out <dir>` to write somewhere else first and check the result.
   - `--card` makes the 784x600 art-window video. Its `--cx` / `--cy` / `--zoom` place the art-window crop and default to the hero's `card` entry in `scripts/hero-art-crops.json`; `--flip` and the hero's `flip` apply to both.
3. The script writes `public/heroVideos/<slug>.mp4` (with `--card`, `public/heroVideos/card/<slug>.mp4`), then prints the catalogue line. Paste it into `HERO_ART` in `heroArtCatalog.ts`, keeping the list alphabetical.

## Add a printed alt

1. Find the printing on cardvault (for example `https://cardvault.fabtcg.com/card/ira-scarlet-revenger/JA_HER125-CF`) and note its print ID. Its image is `https://legendstory-production-s3-public.s3.amazonaws.com/media/cards/large/<print>.webp`.
2. The print gets its CDN images when the maintainer runs the backend's `zzCardCodeGenerator.php`. Every FabCube printing of a hero gets a square and crop automatically, named by its image file (for example `HER144-RF`). A print FabCube lacks needs a line in `zzImageConverter.php`'s `$manualHeroImageURLs` list (its LSS image URL => `<print>`), which makes the large hero-banner crop. For a Marvel back (`..._BACK`), add only the front face (`<print>` without `_BACK`); the framed square uses the front. The back's Full art comes straight from the LSS scan above, cropped in the browser, so there is nothing to convert or upload for it.
3. Add `{ print: '<print>', label: '<English label>' }` to the hero's `alts` in `HERO_ART` (create the entry with `name` and `type` and no `video` if the hero has no video).
4. Add the label under `DECKS.HERO_ART_PRINTS.<print>` in every `public/locales/*/translation.json`, next to the other prints. The `label` in `HERO_ART` is the English fallback.

## Prompt for a coding agent

```
In Talishar-FE, add supporter hero art for <hero name> (slug <slug>).
Read HERO_ART.md first and follow it.
- Video: <source mp4 or url>. Run scripts/hero-art.mjs video twice: once for the square,
  with a crop that keeps the hero's face and upper body in it, and once with --card for
  the art-window video. Try --out into a temp folder first, check both videos, then write
  into public/. Save both the square crop and the `card` crop in scripts/hero-art-crops.json.
- Printed alt (if any): <print>, label "<label>". Its CDN images come from the backend's
  zzCardCodeGenerator.php (see HERO_ART.md); add the alts entry and the label to
  DECKS.HERO_ART_PRINTS in every locale.
- Add or update the HERO_ART entry in heroArtCatalog.ts with the printed line.
- The token format already covers new heroes. The only backend change is for a print
  FabCube lacks: add its line to $manualHeroImageURLs in zzImageConverter.php.
- Run npx tsc --noEmit -p . and npm run lint, then test in a local game (checklist in HERO_ART.md).
```

## Checklist

- [ ] `HERO_ART` entry added in `heroArtCatalog.ts` (name, type, `video: true` and/or `alts`).
- [ ] Both videos for a video hero, in `public/heroVideos` and `public/heroVideos/card`; CDN square exists for each printed alt, and a CDN crop for each printed alt that is not a Marvel back (`_BACK`).
- [ ] Printed alt labels added to `DECKS.HERO_ART_PRINTS` in all locales.
- [ ] Crops saved in `scripts/hero-art-crops.json` (video heroes), including the `card` entry.
- [ ] In a local game, as a supporter: pick each new option in My Decks, save, start a game, and check the hero square for you, your opponent and a spectator; hover shows the normal card; tapping the hero stops the video and shows the full art for Animated and the normal card for Animated card.
