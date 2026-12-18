// Maps numeric format codes from backend (FormatCode in PlayerSettings.php) to string names
const numericFormatCodeMap: { [key: string]: string } = {
  '0': 'cc',
  '1': 'compcc',
  '2': 'blitz',
  '3': 'compblitz',
  '4': 'futurecc',
  '5': 'commoner',
  '6': 'sealed',
  '7': 'draft',
  '8': 'llcc',
  '9': 'llblitz',
  '10': 'openformatblitz',
  '-1': 'clash',
  '11': 'futurell',
  '12': 'openformatllblitz',
  '13': 'compllcc',
  '14': 'sage',
  '15': 'compsage',
  '16': 'futuresage',
  '17': 'open',
  '18': 'gage',
  '19': 'kankan',
  '-2': 'precon'
};

export const getReadableFormatName = (format: string): string => {
  if (!format) return '';

  const formatMap: { [key: string]: string } = {
    classicconstructed: 'Classic Constructed',
    sage: 'Silver Age',
    silverage: 'Silver Age',
    compsage: 'Competitive Silver Age',
    competitivesage: 'Competitive Silver Age',
    llcc: 'Living Legend',
    commoner: 'Commoner',
    competitivecc: 'Competitive Classic Constructed',
    competitiveblitz: 'Competitive Blitz',
    competitivell: 'Competitive Living Legend',
    blitz: 'Blitz',
    draft: 'Draft / Limited',
    sealed: 'Sealed',
    clash: 'Clash',
    precon: 'Preconstructed Decks',
    openblitz: 'Open Blitz',
    openformatblitz: 'Open Blitz',
    opencc: 'Open CC',
    openformatcc: 'Open CC',
    openllcc: 'Open Living Legend',
    openformatllcc: 'Open Living Legend',
    cc: 'Classic Constructed',
    compcc: 'Competitive Classic Constructed',
    openformatsage: 'Open Silver Age',
    open: 'Open',
    futurell: 'Future Living Legend',
    futurecc: 'Future Classic Constructed',
    futuresage: 'Future Silver Age',
    gage: 'Golden Age',
    kankan: 'KanKan'
  };

  const resolvedFormat = numericFormatCodeMap[format] ?? format;
  const key = resolvedFormat.toLowerCase().replace(/[_\s]/g, '');
  return formatMap[key] || resolvedFormat;
};

export const getShortFormatName = (format: string): string => {
  const readable = getReadableFormatName(format);
  if (!readable) return '';

  return readable
    .replace(/Classic Constructed/gi, 'CC')
    .replace(/Living Legend/gi, 'LL')
    .replace(/Silver Age/gi, 'SAGE')
    .replace(/Golden Age/gi, 'GAGE')
    .replace(/Competitive/gi, 'Comp')
    .replace(/Preconstructed Decks/gi, 'Precon')
    .replace(/Draft \/ Limited/gi, 'Draft')
    .trim();
};

// Capitalize-first-letter shortener used by the create/join deck pickers
export const capitalizeFormat = (format: string): string => {
  if (!format) return '';
  if (format.toLowerCase() === 'classic constructed') return 'CC';
  return format.charAt(0).toUpperCase() + format.slice(1).toLowerCase();
};

export const formatDeckLabel = (
  deckName: string,
  format: string | null,
  {
    maxLength = 58,
    shorten = capitalizeFormat
  }: { maxLength?: number; shorten?: (format: string) => string } = {}
): string => {
  const name = String(deckName ?? '');
  const formatStr = format ? ` (${shorten(format)})` : '';
  const combined = `${name}${formatStr}`;

  if (combined.length <= maxLength) {
    return combined;
  }

  const availableForName = Math.max(1, maxLength - formatStr.length - 3);
  return `${name.substring(0, availableForName)}...${formatStr}`;
};

// Base format family, so "Open CC", "Competitive CC" and "Classic Constructed" all match
export const getBaseFormatType = (format: string | null): string => {
  if (!format) return '';
  const readable = getReadableFormatName(format).toLowerCase();

  if (readable.includes('living legend') || readable.includes('ll'))
    return 'living legend';
  if (readable.includes('classic constructed') || readable.includes('cc'))
    return 'classic constructed';
  if (readable.includes('blitz')) return 'blitz';
  if (readable.includes('silver age') || readable.includes('sage'))
    return 'silver age';
  if (readable.includes('commoner')) return 'commoner';
  if (readable.includes('clash')) return 'clash';
  if (readable.includes('sealed')) return 'sealed';
  if (readable.includes('draft') || readable.includes('limited'))
    return 'draft / limited';
  if (readable.includes('precon')) return 'preconstructed decks';

  return readable;
};

export const filterDecksForFormat = <T extends { format?: string | null }>(
  decks: T[],
  gameFormat: string | null
): T[] => {
  const isOpenFormat =
    !!gameFormat &&
    getReadableFormatName(gameFormat).toLowerCase().includes('open');
  if (isOpenFormat) return decks;
  const baseGameFormat = getBaseFormatType(gameFormat);
  return decks.filter(
    (deck) => !!deck.format && getBaseFormatType(deck.format) === baseGameFormat
  );
};
