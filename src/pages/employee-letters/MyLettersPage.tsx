import { useCallback, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { FileCheck2 } from 'lucide-react';

import { ErrorState, NoDataFound, PageHeader } from '../../components/common';
import { getMyLetterDownloadUrl } from '../../features/letter-management/api/issuedLetter';
import { LetterPreviewModal } from '../../features/letter-management/components/LetterPreviewModal/LetterPreviewModal';
import { MyLetterCard } from '../../features/letter-management/components/MyLetterCard/MyLetterCard';
import {
  useAcknowledgeLetter,
  useMyLetterDownload,
  useMyLetters,
} from '../../features/letter-management/hooks/useIssuedLetters';
import { resolveAssetUrl } from '../../utils/assetUrl';

import styles from './MyLettersPage.module.scss';

import type { IssuedLetter } from '../../features/letter-management/types/letterTypes';

const byNewest = (a: IssuedLetter, b: IssuedLetter) =>
  new Date(b.generated_at).getTime() - new Date(a.generated_at).getTime();

const MyLettersPage = () => {
  const [previewingLetter, setPreviewingLetter] = useState<IssuedLetter | null>(null);

  const queryClient = useQueryClient();
  const { data: response, isLoading, isError, refetch } = useMyLetters();
  const { mutate: downloadLetter } = useMyLetterDownload();
  const { mutate: acknowledgeLetter, isPending: isAcknowledging } = useAcknowledgeLetter();

  const letterList = useMemo(() => response?.data || [], [response]);
  const toAcknowledge = useMemo(
    () => letterList.filter((l) => l.delivery_status !== 'ACKNOWLEDGED').sort(byNewest),
    [letterList],
  );
  const acknowledged = useMemo(
    () => letterList.filter((l) => l.delivery_status === 'ACKNOWLEDGED').sort(byNewest),
    [letterList],
  );

  const handleClosePreview = useCallback(() => setPreviewingLetter(null), []);

  const handleAcknowledge = useCallback(() => {
    if (!previewingLetter) return;
    acknowledgeLetter(previewingLetter.id, { onSuccess: () => setPreviewingLetter(null) });
  }, [previewingLetter, acknowledgeLetter]);

  const header = (
    <PageHeader
      title="My letters"
      titleExtra={
        <span className={styles.pageIcon}>
          <FileCheck2 size={20} />
        </span>
      }
      subtitle="Letters issued to you. Open one to read, download or acknowledge it."
    />
  );

  if (isError) {
    return (
      <div className={styles.container}>
        {header}
        <ErrorState title="Couldn't load your letters" onRetry={() => refetch()} />
      </div>
    );
  }

  if (!isLoading && letterList.length === 0) {
    return (
      <div className={styles.container}>
        {header}
        <NoDataFound
          title="No letters yet"
          description="When your organisation issues you a letter, it will appear here."
        />
      </div>
    );
  }

  const renderGrid = (letters: IssuedLetter[]) => (
    <div className={styles.grid}>
      {letters.map((letter) => (
        <MyLetterCard
          key={letter.id}
          letter={letter}
          onDownload={() => downloadLetter(letter.id)}
          onPreview={() => setPreviewingLetter(letter)}
        />
      ))}
    </div>
  );

  return (
    <div className={`${styles.container} ${isLoading ? styles.loading : ''}`}>
      {header}

      {toAcknowledge.length > 0 && (
        <section aria-labelledby="needs-ack">
          <h2 id="needs-ack" className={styles.sectionTitle}>
            Needs your acknowledgement ({toAcknowledge.length})
          </h2>
          {renderGrid(toAcknowledge)}
        </section>
      )}

      {acknowledged.length > 0 && (
        <section aria-labelledby="acknowledged">
          {toAcknowledge.length > 0 && (
            <h2 id="acknowledged" className={styles.sectionTitle}>
              Acknowledged
            </h2>
          )}
          {renderGrid(acknowledged)}
        </section>
      )}

      <LetterPreviewModal
        letterNumber={previewingLetter?.letter_number ?? ''}
        title={previewingLetter?.title}
        isOpen={!!previewingLetter}
        onClose={handleClosePreview}
        fetchUrl={async () => {
          const { data } = await getMyLetterDownloadUrl(previewingLetter!.id);
          queryClient.invalidateQueries({ queryKey: ['my-letters'] });
          return resolveAssetUrl(data.url) ?? data.url;
        }}
        onAcknowledge={
          previewingLetter && previewingLetter.delivery_status !== 'ACKNOWLEDGED'
            ? handleAcknowledge
            : undefined
        }
        isAcknowledging={isAcknowledging}
      />
    </div>
  );
};

export default MyLettersPage;
