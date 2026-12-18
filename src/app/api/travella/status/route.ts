import { ApiError, errorResponse } from "@/lib/api-error";
import { STATE_NAMES } from "@/data/locations";
import { getStorageBackend } from "@/lib/store";
import {
  getProfile,
  getTravellaMode,
  getWallet,
  isTravellaConfigured,
  TravellaError,
} from "@/lib/travella";

export const dynamic = "force-dynamic";

export async function GET() {
  const mode = getTravellaMode();
  if (!isTravellaConfigured()) {
    return Response.json({
      success: false,
      configured: false,
      mode,
      message: "Travella is not configured yet.",
    });
  }

  try {
    const [profile, wallet] = await Promise.all([getProfile(), getWallet()]);
    return Response.json({
      success: true,
      configured: true,
      mode: wallet.mode,
      test: wallet.test,
      // "postgres" = DATABASE_URL (Neon), "redis" = Upstash/Vercel KV, "file" = local JSON, "ephemeral" = serverless /tmp fallback.
      storage: getStorageBackend(),
      // The store's live delivery wallet balance is private business data;
      // only the sandbox balance is exposed for testing/demo purposes.
      ...(wallet.mode === "test"
        ? {
            wallet: {
              balance: wallet.wallet.balance,
              currency: wallet.wallet.currency,
              lastUpdated: wallet.wallet.lastUpdated,
            },
          }
        : {}),
      pickup: {
        city: profile.pickupCity || "Akure",
        state: profile.pickupState || "Ondo",
        country: profile.pickupCountry || "Nigeria",
      },
      serviceableStates: STATE_NAMES,
    });
  } catch (error) {
    try {
      if (error instanceof TravellaError) {
        throw new ApiError(error.status === 429 ? 429 : 502, error.code, error.message);
      }
      throw error;
    } catch (mapped) {
      return errorResponse(mapped);
    }
  }
}
