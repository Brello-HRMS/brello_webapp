import { toast } from 'react-toastify';

import ToastMessage from './ToastMessage';

import type { SnackbarSeverity } from './ToastMessage';

export interface ToastAction {
  /** Button text, e.g. "Undo" */
  label: string;
  onClick: () => void;
}

/**
 * Show a toast. Pass `action` for an inline button such as Undo; such toasts
 * stay a little longer so there is time to click it.
 */
export const showToast = (message: string, severity: SnackbarSeverity, action?: ToastAction) => {
  toast(
    ({ closeToast }) => (
      <ToastMessage
        message={message}
        severity={severity}
        action={
          action
            ? {
                label: action.label,
                onClick: () => {
                  action.onClick();
                  closeToast?.();
                },
              }
            : undefined
        }
      />
    ),
    action ? { autoClose: 7000 } : undefined,
  );
};
