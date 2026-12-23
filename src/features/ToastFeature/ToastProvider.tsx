import { ToastContainer } from 'react-toastify';
import './ToastMessage.module.scss';

export const ToastProvider = () => {
  return (
    <ToastContainer
      toastStyle={{
        border: '1px solid var(--color-gray-200)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-lg)',
        paddingInlineStart: '1.25rem',
        paddingInlineEnd: '1.25rem',
        paddingBlock: '1rem',
        width: '400px',
      }}
      position="top-right"
      autoClose={2000}
      hideProgressBar
      newestOnTop
      closeOnClick
      pauseOnHover
      draggable
    />
  );
};
