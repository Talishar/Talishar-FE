import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import styles from '../index/Index.module.css';
import {
  fetchDiscordReleaseNotes,
  peekDiscordReleaseNotes,
  DiscordMessage,
  DiscordReaction
} from '../../services/contentService';
import {
  TALISHAR_CODED_CARDS_URL,
  TALISHAR_DISCORD_URL
} from 'constants/socialLinks';
import { parseHtmlToReactElements } from 'utils/ParseEscapedString';
import { useTranslation } from 'react-i18next';
import {
  getReleaseNoteTopic,
  stripLeadingEmoji,
  ReleaseNoteTopic
} from './releaseNoteTopic';
import { parseReleaseNote, ParsedReleaseNote } from './releaseNoteContent';

const NOTE_COUNT = 6;
const LAST_SEEN_KEY = 'releaseNotesLastSeen';

interface ReleaseNote {
  message: DiscordMessage;
  topic: ReleaseNoteTopic;
  parsed: ParsedReleaseNote;
  unread: boolean;
}

const readLastSeen = (): number | null => {
  try {
    const value = Number(localStorage.getItem(LAST_SEEN_KEY));
    return value > 0 ? value : null;
  } catch {
    return null;
  }
};

const writeLastSeen = (value: number) => {
  try {
    localStorage.setItem(LAST_SEEN_KEY, String(value));
  } catch {
    // localStorage may be unavailable (private browsing)
  }
};

const formatDate = (timestamp: string, locale: string) => {
  const formatted = new Date(timestamp).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  // Ordinal suffixes only make sense in English.
  if (!locale.startsWith('en')) return formatted;

  return formatted.replace(/(\d+)/, (day) => {
    const d = parseInt(day);
    const suffix =
      d % 10 === 1 && d !== 11
        ? 'st'
        : d % 10 === 2 && d !== 12
        ? 'nd'
        : d % 10 === 3 && d !== 13
        ? 'rd'
        : 'th';
    return day + suffix;
  });
};

const formatShortDate = (timestamp: string, locale: string) => {
  const date = new Date(timestamp);
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== new Date().getFullYear() && {
      year: 'numeric'
    })
  });
};

const TopicTag = ({ topic }: { topic: ReleaseNoteTopic }) => {
  const { t } = useTranslation();
  return (
    <span className={styles.newsCardTopic} data-topic={topic}>
      {t(`NEWS.TOPICS.${topic}`)}
    </span>
  );
};

const FeaturedNote = ({ note }: { note: ReleaseNote }) => {
  const { t, i18n } = useTranslation();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [isClamped, setIsClamped] = useState(false);
  const { message, topic, parsed } = note;
  const bodyId = `release-note-${message.id}`;
  const title = parsed.title || t(`NEWS.TOPICS.${topic}`);

  // Only offer "Read more" when the height cap actually hides text.
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el || expanded) return;
    const measure = () => setIsClamped(el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [parsed, expanded]);

  return (
    <div className={styles.newsFeatured}>
      <div className={styles.newsMeta}>
        {note.unread && (
          <span
            className={styles.newsUnreadDot}
            role="img"
            aria-label={t('NEWS.NEW')}
          />
        )}
        <TopicTag topic={topic} />
        <span className={styles.newsDate}>
          {formatDate(message.timestamp, i18n.language)}
        </span>
      </div>
      <h3 className={styles.newsFeaturedTitle}>{title}</h3>
      <div className={styles.newsByline}>
        {t('NEWS.BY')}{' '}
        <span className={styles.newsAuthor}>{message.author}</span>
      </div>
      {parsed.blocks.length > 0 && (
        <div
          id={bodyId}
          ref={bodyRef}
          className={`${styles.newsBody} ${
            expanded ? styles.newsBodyExpanded : ''
          } ${isClamped && !expanded ? styles.newsBodyClamped : ''}`}
        >
          {parsed.blocks.map((block, i) =>
            block.type === 'h' ? (
              <h4 key={i} className={styles.newsBodyHeading}>
                {block.lines[0]}
              </h4>
            ) : block.type === 'ul' ? (
              <ul key={i}>
                {block.lines.map((line, j) => (
                  <li key={j}>{parseHtmlToReactElements(line)}</li>
                ))}
              </ul>
            ) : (
              <p key={i}>
                {block.lines.map((line, j) => (
                  <span key={j}>
                    {j > 0 && <br />}
                    {parseHtmlToReactElements(line)}
                  </span>
                ))}
              </p>
            )
          )}
        </div>
      )}
      {(isClamped || expanded) && (
        <button
          type="button"
          className={styles.newsCardReadMore}
          aria-expanded={expanded}
          aria-controls={bodyId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? t('NEWS.SHOW_LESS') : t('NEWS.READ_MORE')}
        </button>
      )}
      <div className={styles.newsActions}>
        <a
          href={message.url || TALISHAR_DISCORD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.newsDiscordLink}
        >
          {t('NEWS.OPEN_ON_DISCORD')} →
        </a>
        {message.reactions && message.reactions.length > 0 && (
          <div className={styles.newsCardReactions}>
            {message.reactions.map((reaction: DiscordReaction) => (
              <span
                key={reaction.emoji.id ?? reaction.emoji.name}
                className={styles.newsCardReaction}
              >
                {reaction.emoji.id ? (
                  <img
                    src={`https://cdn.discordapp.com/emojis/${reaction.emoji.id}.webp?size=16`}
                    alt={reaction.emoji.name}
                    data-compact-tooltip={reaction.emoji.name}
                  />
                ) : (
                  reaction.emoji.name
                )}
                {reaction.count}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const News = () => {
  const [discordMessages, setDiscordMessages] = useState<DiscordMessage[]>(
    () => peekDiscordReleaseNotes(NOTE_COUNT) ?? []
  );
  const [loading, setLoading] = useState(
    () => peekDiscordReleaseNotes(NOTE_COUNT) === undefined
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lastSeen] = useState(readLastSeen);
  const featuredRef = useRef<HTMLDivElement>(null);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const loadContent = async () => {
      try {
        const messages = await fetchDiscordReleaseNotes(NOTE_COUNT);
        setDiscordMessages(messages);
      } catch (error) {
        console.warn('Error loading release notes:', error);
      } finally {
        setLoading(false);
      }
    };

    loadContent();
    const interval = setInterval(loadContent, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const notes = useMemo<ReleaseNote[]>(
    () =>
      discordMessages.slice(0, NOTE_COUNT).map((message) => ({
        message,
        topic: getReleaseNoteTopic(message.content),
        parsed: parseReleaseNote(stripLeadingEmoji(message.content)),
        unread: lastSeen !== null && Date.parse(message.timestamp) > lastSeen
      })),
    [discordMessages, lastSeen]
  );

  useEffect(() => {
    const newest = Math.max(
      0,
      ...discordMessages.map((m) => Date.parse(m.timestamp) || 0)
    );
    if (newest > (readLastSeen() ?? 0)) writeLastSeen(newest);
  }, [discordMessages]);

  const featured =
    notes.find((note) => note.message.id === selectedId) ?? notes[0];

  const selectNote = (id: string) => {
    setSelectedId(id);
    requestAnimationFrame(() =>
      featuredRef.current?.scrollIntoView({ block: 'nearest' })
    );
  };

  return (
    <div className={styles.newsInner}>
      <div className={styles.newsSectionHeader}>
        <h2 className={styles.newsSectionTitle}>{t('NEWS.TITLE')}</h2>
        <div className={styles.newsSectionLinks}>
          <a
            href={TALISHAR_CODED_CARDS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.codedCardsBadge}
          >
            {t('NEWS.CODED_CARDS')} →
          </a>
          <a
            href={TALISHAR_DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.viewAllLink}
          >
            {t('NEWS.VIEW_ALL')} →
          </a>
        </div>
      </div>
      {loading ? (
        <div className={styles.newsLayout}>
          <div className={styles.newsSkeleton} />
          <div className={styles.newsSkeleton} />
        </div>
      ) : featured ? (
        <div className={styles.newsLayout}>
          <div ref={featuredRef}>
            <FeaturedNote key={featured.message.id} note={featured} />
          </div>
          <nav className={styles.newsList} aria-label={t('NEWS.RECENT')}>
            <div className={styles.newsListLabel}>{t('NEWS.RECENT')}</div>
            {notes.map((note) => (
              <button
                key={note.message.id}
                type="button"
                className={styles.newsListItem}
                aria-current={note === featured}
                onClick={() => selectNote(note.message.id)}
              >
                <span className={styles.newsListTop}>
                  {note.unread && (
                    <span
                      className={styles.newsUnreadDot}
                      role="img"
                      aria-label={t('NEWS.NEW')}
                    />
                  )}
                  <TopicTag topic={note.topic} />
                  <span>
                    {formatShortDate(note.message.timestamp, i18n.language)}
                  </span>
                  <span className={styles.newsListAuthor}>
                    {note.message.author}
                  </span>
                </span>
                <span className={styles.newsListTitle}>
                  {note.parsed.title || t(`NEWS.TOPICS.${note.topic}`)}
                </span>
              </button>
            ))}
          </nav>
        </div>
      ) : (
        <p>{t('NEWS.NO_NEWS')}</p>
      )}
    </div>
  );
};

export default News;
