import { Link } from 'react-router-dom';

/**
 * Renders captions/comments with clickable #hashtags and @mentions.
 */
export function RichText({ text = '', className = '' }) {
  if (!text) return null;
  const tokens = text.split(/(#[a-zA-Z0-9_]{1,60}|@[a-zA-Z0-9._]{3,30})/g);

  return (
    <span className={`whitespace-pre-wrap break-words ${className}`}>
      {tokens.map((part, idx) => {
        if (part.startsWith('#') && part.length > 1) {
          const tag = part.slice(1).toLowerCase();
          return (
            <Link
              key={idx}
              to={`/explore?tag=${encodeURIComponent(tag)}`}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              {part}
            </Link>
          );
        }
        if (part.startsWith('@') && part.length > 3) {
          const uname = part.slice(1).toLowerCase();
          return (
            <Link
              key={idx}
              to={`/profile/${encodeURIComponent(uname)}`}
              className="text-sky-600 dark:text-sky-400 hover:underline font-medium"
            >
              {part}
            </Link>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </span>
  );
}
