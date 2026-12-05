import { DiscordMessage } from '../../services/contentService';
import { toPlainText } from './releaseNoteContent';

const MAX_HEIGHT = 420;

export interface ReleaseNoteMedia {
  key: string;
  kind: 'image' | 'video' | 'gif';
  src: string;
  href: string;
  width?: number;
  height?: number;
  fromEmbed: boolean;
}

type MediaDraft = Omit<ReleaseNoteMedia, 'key' | 'src' | 'href'> & {
  src?: string;
  href?: string;
};

const fitHeight = (width?: number, height?: number) =>
  width && height && height > MAX_HEIGHT
    ? { width: Math.round((width * MAX_HEIGHT) / height), height: MAX_HEIGHT }
    : { width, height };

export const getReleaseNoteMedia = (
  message: DiscordMessage
): ReleaseNoteMedia[] => {
  const drafts: MediaDraft[] = [];

  (message.attachments ?? []).forEach((attachment) => {
    const type = attachment.content_type ?? '';
    const kind = type.startsWith('image/')
      ? 'image'
      : type.startsWith('video/')
      ? 'video'
      : null;
    if (!kind) return;
    drafts.push({
      kind,
      src: attachment.url,
      href: attachment.url,
      width: attachment.width,
      height: attachment.height,
      fromEmbed: false
    });
  });

  (message.embeds ?? []).forEach((embed) => {
    if (embed.type === 'gifv' && embed.video) {
      const src = embed.video.proxy_url ?? embed.video.url;
      drafts.push({
        kind: 'gif',
        src,
        href: embed.url ?? src,
        width: embed.video.width,
        height: embed.video.height,
        fromEmbed: true
      });
    } else if (embed.type === 'image') {
      const src =
        embed.thumbnail?.proxy_url ?? embed.thumbnail?.url ?? embed.url;
      drafts.push({
        kind: 'image',
        src,
        href: embed.url ?? src,
        width: embed.thumbnail?.width,
        height: embed.thumbnail?.height,
        fromEmbed: true
      });
    }
  });

  return drafts.flatMap((draft, index) => {
    if (!draft.src) return [];
    return [
      {
        ...draft,
        ...fitHeight(draft.width, draft.height),
        key: `${index}-${draft.src}`,
        src: draft.src,
        href: draft.href ?? draft.src
      }
    ];
  });
};

export const isOnlyMediaLink = (
  html: string,
  media: ReleaseNoteMedia[]
): boolean => {
  const text = toPlainText(html);
  return media.some((item) => item.fromEmbed && item.href === text);
};
