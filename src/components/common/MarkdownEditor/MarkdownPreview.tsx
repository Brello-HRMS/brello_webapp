import DOMPurify from 'dompurify';
import { marked } from 'marked';
import React, { useMemo } from 'react';

import styles from './MarkdownPreview.module.scss';

// Links in rendered Markdown open in a new tab without access to this window
let linkHookAdded = false;
const ensureLinkHook = () => {
  if (linkHookAdded) return;
  linkHookAdded = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' && node.getAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
  });
};

interface MarkdownPreviewProps {
  value: string;
  className?: string;
}

/**
 * Read-only Markdown (GitHub flavour) rendered to sanitised HTML. About 15 KB,
 * against roughly 650 KB gzipped for the full editor and its code highlighter.
 */
export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({ value, className = '' }) => {
  const html = useMemo(() => {
    ensureLinkHook();
    const raw = marked.parse(value ?? '', { gfm: true, breaks: true, async: false });
    return DOMPurify.sanitize(raw);
  }, [value]);

  return (
    <div
      className={`${styles.markdown} ${className}`}
      // Sanitised by DOMPurify above
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
