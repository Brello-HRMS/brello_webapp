export interface RazorpayHandlerArgs {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name?: string;
  description?: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  theme?: { color?: string };
  handler: (args: RazorpayHandlerArgs) => void;
  modal?: { ondismiss?: () => void; escape?: boolean };
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => { open(): void };
  }
}

const RAZORPAY_SDK_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let sdkLoading: Promise<void> | null = null;

/** Loads the checkout SDK on first use instead of on every page load */
const loadRazorpaySdk = (): Promise<void> => {
  if (window.Razorpay) return Promise.resolve();
  sdkLoading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RAZORPAY_SDK_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkLoading = null;
      reject(new Error('Could not load Razorpay. Check your connection and try again.'));
    };
    document.head.appendChild(script);
  });
  return sdkLoading;
};

export const openRazorpayCheckout = async (options: RazorpayOptions): Promise<void> => {
  await loadRazorpaySdk();
  const rzp = new window.Razorpay(options);
  rzp.open();
};

export const openPaymentLinkInSameTab = (shortUrl: string): void => {
  if (!shortUrl) {
    throw new Error('Payment link URL is missing. Please try again.');
  }
  window.location.assign(shortUrl);
};
