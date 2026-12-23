import React from 'react';

import { groupBlocks } from '../../utils/letterBlocks';

import type { LetterBlock } from '../../types/letterTypes';

interface LetterBlocksProps {
  blocks: LetterBlock[];
  paragraphClassName?: string;
  listClassName?: string;
  /** Optional per-text transform (e.g. highlighting placeholders). */
  renderText?: (text: string) => React.ReactNode;
}

/**
 * A letter body in print order: paragraphs and bullets interleaved exactly as
 * authored, consecutive bullets grouped into one list — the same layout the
 * PDF uses.
 */
export const LetterBlocks: React.FC<LetterBlocksProps> = ({
  blocks,
  paragraphClassName,
  listClassName,
  renderText = (text) => text,
}) => (
  <>
    {groupBlocks(blocks).map((group) =>
      group.kind === 'paragraph' ? (
        group.text.trim() ? (
          <p key={group.index} className={paragraphClassName}>
            {renderText(group.text)}
          </p>
        ) : null
      ) : (
        <ul key={group.index} className={listClassName}>
          {group.items.map((item, i) => (
            <li key={i}>{renderText(item)}</li>
          ))}
        </ul>
      ),
    )}
  </>
);
