import { useCallback, useMemo, useState } from 'react';
import { Plus, Send } from 'lucide-react';

import {
  Button,
  DataTable,
  ErrorState,
  ListControls,
  NoDataFound,
  PageHeader,
  PermissionGate,
  Select,
} from '../../components/common';
import { issuedLetterColumns } from '../../features/letter-management/columns/issuedLetterColumns';
import { getIssuedLetterDownloadUrl } from '../../features/letter-management/api/issuedLetter';
import { GenerateLetterDrawer } from '../../features/letter-management/components/GenerateLetterDrawer/GenerateLetterDrawer';
import { LetterPreviewModal } from '../../features/letter-management/components/LetterPreviewModal/LetterPreviewModal';
import { useLetterCategories } from '../../features/letter-management/hooks/useLetterCategories';
import {
  useEmployeeSearch,
  useIssuedLetterDownload,
  useIssuedLetters,
} from '../../features/letter-management/hooks/useIssuedLetters';
import { useDebounce } from '../../hooks/useDebounce';
import { useModuleAccess } from '../../hooks/useModuleAccess';
import { ModuleCode, ActionCode } from '../../enum/modules';
import { resolveAssetUrl } from '../../utils/assetUrl';

import styles from './IssuedLettersPage.module.scss';

import type {
  IssuedLetter,
  IssuedLetterDeliveryStatus,
} from '../../features/letter-management/types/letterTypes';

const DELIVERY_STATUS_OPTIONS = [
  { label: 'All', value: '' },
  { label: 'Issued', value: 'ISSUED' },
  { label: 'Viewed', value: 'VIEWED' },
  { label: 'Acknowledged', value: 'ACKNOWLEDGED' },
];

const IssuedLettersPage = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedDeliveryStatus, setSelectedDeliveryStatus] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [previewingLetter, setPreviewingLetter] = useState<IssuedLetter | null>(null);

  const { hasCreateAccess } = useModuleAccess(ModuleCode.LETTER_ISSUED);

  const debouncedSearchQuery = useDebounce(searchQuery, 300);

  const { data: categoriesResponse } = useLetterCategories();
  const categoryList = useMemo(() => categoriesResponse?.data || [], [categoriesResponse]);
  const categoryNameById = useMemo(
    () => Object.fromEntries(categoryList.map((category) => [category.id, category.name])),
    [categoryList],
  );
  const categoryFilterOptions = useMemo(
    () => categoryList.map((category) => ({ label: category.name, value: category.id })),
    [categoryList],
  );

  const { data: employeesResponse } = useEmployeeSearch();
  const employeeNameById = useMemo(
    () =>
      Object.fromEntries(
        (employeesResponse?.data || []).map((employee) => [employee.id, employee.name]),
      ),
    [employeesResponse],
  );

  const {
    data: response,
    isLoading,
    isError,
    refetch,
  } = useIssuedLetters({
    category_id: selectedCategoryId || undefined,
    delivery_status: (selectedDeliveryStatus || undefined) as
      | IssuedLetterDeliveryStatus
      | undefined,
  });
  const { mutate: downloadLetter } = useIssuedLetterDownload();

  const letterList = useMemo(() => response?.data || [], [response]);

  // Flat list, newest first — one click opens a letter.
  const filteredLetters = useMemo(() => {
    const query = debouncedSearchQuery.trim().toLowerCase();
    return [...letterList]
      .filter(
        (letter) =>
          !query ||
          (employeeNameById[letter.employee_id] || '').toLowerCase().includes(query) ||
          letter.letter_number.toLowerCase().includes(query) ||
          letter.title.toLowerCase().includes(query),
      )
      .sort((a, b) => new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime());
  }, [letterList, employeeNameById, debouncedSearchQuery]);

  const hasFilters = !!debouncedSearchQuery || !!selectedCategoryId || !!selectedDeliveryStatus;
  const clearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategoryId('');
    setSelectedDeliveryStatus('');
  }, []);

  const handleOpenDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const handleCloseDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const handleDownload = useCallback(
    (letter: IssuedLetter) => {
      downloadLetter(letter.id);
    },
    [downloadLetter],
  );

  const handleClosePreview = useCallback(() => setPreviewingLetter(null), []);

  const columns = useMemo(
    () =>
      issuedLetterColumns({
        employeeNameById,
        categoryNameById,
        onView: setPreviewingLetter,
        onDownload: handleDownload,
      }),
    [employeeNameById, categoryNameById, handleDownload],
  );

  if (isError) {
    return <ErrorState title="Couldn't load issued letters" onRetry={() => refetch()} />;
  }

  if (
    !isLoading &&
    letterList.length === 0 &&
    !debouncedSearchQuery &&
    !selectedCategoryId &&
    !selectedDeliveryStatus
  ) {
    return (
      <>
        <NoDataFound
          title="No letters issued yet"
          description="Issue a letter to an employee from one of your templates."
          buttonText={hasCreateAccess ? 'Issue letter' : undefined}
          onButtonClick={hasCreateAccess ? handleOpenDrawer : undefined}
          showButtonIcon={hasCreateAccess}
        />
        <GenerateLetterDrawer isOpen={isDrawerOpen} onClose={handleCloseDrawer} />
      </>
    );
  }

  return (
    <div className={`${styles.container} ${isLoading ? styles.loading : ''}`}>
      <PageHeader
        title="Issued letters"
        titleExtra={
          <span className={styles.pageIcon}>
            <Send size={20} />
          </span>
        }
        subtitle="Every letter issued to an employee, newest first."
        actions={
          <PermissionGate module={ModuleCode.LETTER_ISSUED} action={ActionCode.CREATE}>
            <Button variant="primary" onClick={handleOpenDrawer}>
              <Plus size={16} />
              Issue letter
            </Button>
          </PermissionGate>
        }
      />

      <div className={styles.controlsRow}>
        <ListControls
          showSearch
          showFilters={categoryFilterOptions.length > 0}
          showSort={false}
          showViewSwitcher={false}
          showMultiSelect={false}
          searchPlaceholder="Search by employee, letter or number…"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          filterOptions={categoryFilterOptions}
          filterCount={selectedCategoryId ? 1 : 0}
          filterTitle="Category"
          selectedFilter={selectedCategoryId}
          onFilterChange={setSelectedCategoryId}
        />
        <Select
          className={styles.statusFilter}
          options={DELIVERY_STATUS_OPTIONS}
          value={selectedDeliveryStatus}
          onChange={(value) => setSelectedDeliveryStatus(String(value))}
          labelPrefix="Status: "
        />
      </div>

      <DataTable
        columns={columns}
        data={filteredLetters}
        rowIdField="id"
        isLoading={isLoading && letterList.length === 0}
        onRowClick={setPreviewingLetter}
        emptyMessage={
          hasFilters ? (
            <span>
              No letters match these filters.{' '}
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            </span>
          ) : (
            'No letters issued yet.'
          )
        }
      />

      <GenerateLetterDrawer isOpen={isDrawerOpen} onClose={handleCloseDrawer} />

      <LetterPreviewModal
        letterNumber={previewingLetter?.letter_number ?? ''}
        title={previewingLetter?.title}
        isOpen={!!previewingLetter}
        onClose={handleClosePreview}
        fetchUrl={async () => {
          const { data } = await getIssuedLetterDownloadUrl(previewingLetter!.id);
          return resolveAssetUrl(data.url) ?? data.url;
        }}
      />
    </div>
  );
};

export default IssuedLettersPage;
