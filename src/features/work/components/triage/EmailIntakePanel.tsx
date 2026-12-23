import { useState } from 'react';
import { Check, ChevronDown, Copy, Mail } from 'lucide-react';

import { envVars } from '../../../../utils/envVars';
import { showToast } from '../../../ToastFeature/ShowToast';

import styles from './Triage.module.scss';

interface EmailIntakePanelProps {
  token: string | null;
}

/** Explains the inbound-email webhook and lets admins copy its URL */
export const EmailIntakePanel = ({ token }: EmailIntakePanelProps) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const url = token ? `${envVars.BRELLO_BASE_API}/work/inbound-email/${token}` : null;

  async function handleCopy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not copy — select the URL and copy it manually.', 'error');
    }
  }

  return (
    <section className={styles.intakePanel}>
      <button
        type="button"
        className={styles.intakeToggle}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <Mail size={15} aria-hidden />
        Email intake
        <ChevronDown size={15} className={open ? styles.chevronOpen : undefined} aria-hidden />
      </button>

      {open && (
        <div className={styles.intakeBody}>
          {url ? (
            <>
              <p className={styles.intakeText}>
                Forward a mailbox or connect your email provider’s webhook to this URL. Each request
                lands here as a new intake item, labelled <code>email-intake</code>.
              </p>
              <div className={styles.urlRow}>
                <code className={styles.url}>{url}</code>
                <button
                  type="button"
                  className={styles.copyButton}
                  onClick={() => void handleCopy()}
                  aria-label="Copy webhook URL"
                >
                  {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className={styles.intakeHint}>
                Send a <code>POST</code> with a JSON body:{' '}
                <code>{'{ "subject": "…", "body": "…", "from": "name@company.com" }'}</code>. Only{' '}
                <code>subject</code> is required. Anyone with this URL can create items, so share it
                only with your mail provider.
              </p>
            </>
          ) : (
            <p className={styles.intakeText}>Email intake is not set up for this project.</p>
          )}
        </div>
      )}
    </section>
  );
};
