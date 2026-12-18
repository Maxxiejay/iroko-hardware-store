"use client";

/**
 * Loads Paystack Popup JS v2 on demand and resumes a server-initialized
 * transaction with its access_code. No Paystack secret key ever reaches here.
 * Docs: https://paystack.com/docs/payments/accept-payments/#popup
 */

const SCRIPT_SRC = "https://js.paystack.co/v2/inline.js";
const SCRIPT_TIMEOUT_MS = 12_000;

export interface PaystackPopupCallbacks {
  onSuccess?: (response: { reference?: string }) => void;
  onCancel?: () => void;
  onError?: (error: { message?: string }) => void;
  onLoad?: (response: unknown) => void;
}

interface PaystackPopInstance {
  resumeTransaction(accessCode: string, callbacks?: PaystackPopupCallbacks): void;
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadPaystackScript(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Paystack checkout can only open in a browser."));
  }
  if (window.PaystackPop) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (error) {
        scriptPromise = null;
        existing?.remove();
        reject(error);
      } else if (window.PaystackPop) {
        resolve();
      } else {
        scriptPromise = null;
        reject(new Error("Paystack checkout did not load correctly."));
      }
    };

    const timer = window.setTimeout(
      () => finish(new Error("Paystack checkout took too long to load.")),
      SCRIPT_TIMEOUT_MS,
    );

    if (existing) {
      existing.addEventListener("load", () => finish(), { once: true });
      existing.addEventListener("error", () => finish(new Error("Could not load Paystack checkout.")), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.dataset.paystackInline = "true";
    script.addEventListener("load", () => finish(), { once: true });
    script.addEventListener("error", () => finish(new Error("Could not load Paystack checkout.")), {
      once: true,
    });
    document.head.appendChild(script);
  });

  return scriptPromise;
}

/**
 * Opens the Paystack payment sheet for a transaction initialized on our server.
 * Resolves as soon as the popup is opened; completion arrives through callbacks.
 */
export async function openPaystackPopup(
  accessCode: string,
  callbacks: PaystackPopupCallbacks,
): Promise<void> {
  await loadPaystackScript();
  const PaystackPop = window.PaystackPop;
  if (!PaystackPop) {
    throw new Error("Paystack checkout is not available.");
  }
  const popup = new PaystackPop();
  popup.resumeTransaction(accessCode, callbacks);
}
