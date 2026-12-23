import type { LetterBlock, LetterTemplate, RenderModel } from '../types/letterTypes';

/** Legacy arrays → ordered blocks (paragraphs first, then bullets — how letters printed before blocks). */
export const blocksFromLegacy = (
  paragraphs: string[] | null | undefined,
  bullets: string[] | null | undefined,
): LetterBlock[] => [
  ...(paragraphs ?? []).map((text) => ({ type: 'paragraph' as const, text })),
  ...(bullets ?? []).map((text) => ({ type: 'bullet' as const, text })),
];

/** A template's body in print order, whether or not the server sent `blocks`. */
export const templateBlocks = (
  template: Pick<LetterTemplate, 'blocks' | 'paragraphs' | 'bullet_list'>,
): LetterBlock[] =>
  template.blocks && template.blocks.length > 0
    ? template.blocks
    : blocksFromLegacy(template.paragraphs, template.bullet_list);

/** A render model's body in print order. */
export const modelBlocks = (model: RenderModel): LetterBlock[] =>
  model.blocks && model.blocks.length > 0
    ? model.blocks
    : blocksFromLegacy(model.paragraphs, model.bulletList);

/**
 * Groups consecutive bullets so a renderer can print one <ul> per run:
 * [p, b, b, p] → [{paragraph}, {bullets: [b, b]}, {paragraph}].
 */
export type BlockGroup =
  | { kind: 'paragraph'; text: string; index: number }
  | { kind: 'bullets'; items: string[]; index: number };

export const groupBlocks = (blocks: LetterBlock[]): BlockGroup[] => {
  const groups: BlockGroup[] = [];
  blocks.forEach((block, index) => {
    if (block.type === 'bullet') {
      const last = groups[groups.length - 1];
      if (last && last.kind === 'bullets') last.items.push(block.text);
      else groups.push({ kind: 'bullets', items: [block.text], index });
    } else {
      groups.push({ kind: 'paragraph', text: block.text, index });
    }
  });
  return groups;
};
