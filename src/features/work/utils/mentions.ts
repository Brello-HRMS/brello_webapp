/**
 * Comment mentions are stored in the Markdown body as `@[Display Name](user:<id>)`.
 * The server reads the ids to send notifications. While editing, people see
 * plain `@Display Name`; a map of picked names turns them back into tokens.
 */
const TOKEN = /@\[([^\]\n]{1,120})\]\(user:([0-9a-f-]{36})\)/gi;

export type MentionMap = Map<string, string>; // display name → user id

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Names can't contain the characters the token syntax uses */
export const mentionName = (name: string) => name.replace(/[[\]()\n]/g, '').trim();

/** Rendered comment: tokens become bold `@Name` */
export const mentionsForDisplay = (body: string) =>
  body.replace(TOKEN, (_m, name: string) => `**@${name}**`);

/** Stored body → editable text plus the mentions it holds */
export function toEditableText(body: string): { text: string; mentions: MentionMap } {
  const mentions: MentionMap = new Map();
  const text = body.replace(TOKEN, (_m, name: string, id: string) => {
    mentions.set(name, id);
    return `@${name}`;
  });
  return { text, mentions };
}

/**
 * Editable text → stored body. Only names picked from the list become tokens;
 * longer names go first so "@Ana Lima" wins over "@Ana".
 */
export function toStoredBody(text: string, mentions: MentionMap): string {
  const names = [...mentions.keys()].sort((a, b) => b.length - a.length);
  if (names.length === 0) return text;
  const pattern = new RegExp(`(?<![\\w])@(${names.map(escapeRegExp).join('|')})(?![\\w])`, 'g');
  return text.replace(pattern, (_m, name: string) => `@[${name}](user:${mentions.get(name)})`);
}
