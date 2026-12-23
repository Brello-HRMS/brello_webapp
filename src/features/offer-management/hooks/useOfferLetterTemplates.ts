import { useMemo } from 'react';

import { useLetterTemplates } from '../../letter-management/hooks/useLetterTemplates';

/**
 * Published letter templates marked as offer templates (template_type
 * OFFER — set on the template, inferred from its category when it was
 * created). If an org has none yet, every published template is offered so
 * the wizard is never a dead end.
 */
export function useOfferLetterTemplates() {
  const { data: templatesRes, isLoading } = useLetterTemplates({ status: 'PUBLISHED' });

  return useMemo(() => {
    const all = Array.isArray(templatesRes?.data) ? templatesRes.data : [];
    const offerTemplates = all.filter((t) => t.template_type === 'OFFER');
    const isFiltered = offerTemplates.length > 0;
    return {
      templates: isFiltered ? offerTemplates : all,
      isFiltered,
      isLoading,
    };
  }, [templatesRes, isLoading]);
}
