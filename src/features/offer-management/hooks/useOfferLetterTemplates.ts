import { useMemo } from 'react';

import { useLetterCategories } from '../../letter-management/hooks/useLetterCategories';
import { useLetterTemplates } from '../../letter-management/hooks/useLetterTemplates';
import { isOfferCategoryName } from '../utils/offerLetterPreview';

/**
 * Published letter templates that make sense for an offer. Templates have no
 * explicit "type", so we use the category: anything filed under a category
 * whose name mentions "offer" (the seeded "Offer Letter" category). If an org
 * has no such template yet, every published template is offered instead so
 * the wizard is never a dead end.
 */
export function useOfferLetterTemplates() {
  const { data: templatesRes, isLoading: isLoadingTemplates } = useLetterTemplates({
    status: 'PUBLISHED',
  });
  const { data: categoriesRes, isLoading: isLoadingCategories } = useLetterCategories();

  return useMemo(() => {
    const all = Array.isArray(templatesRes?.data) ? templatesRes.data : [];
    const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
    const offerCategoryIds = new Set(
      categories.filter((c) => isOfferCategoryName(c.name)).map((c) => c.id),
    );
    const offerTemplates = all.filter((t) => offerCategoryIds.has(t.category_id));
    const isFiltered = offerTemplates.length > 0;
    return {
      templates: isFiltered ? offerTemplates : all,
      isFiltered,
      isLoading: isLoadingTemplates || isLoadingCategories,
    };
  }, [templatesRes, categoriesRes, isLoadingTemplates, isLoadingCategories]);
}
