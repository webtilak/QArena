// Capture the redirect before the SDK consumes and removes its fragment.
// Never use the browser's normal signed-in account for a reset.
const fragment = new URLSearchParams(location.hash.slice(1))
export const recoveryLink = fragment.get("type") === "recovery" && !!fragment.get("access_token")
export const recoveryPage = recoveryLink || location.pathname.replace(/\/+$/, "") === "/reset-password"
