// Central place for Clerk mode detection (used by both server gate and client).
// A publishable key enables Clerk sign-in/up + sessions; when empty the app falls
// back to local password auth. MUST mirror the layout.tsx provider choice.
export const CLERK_ENABLED = !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;