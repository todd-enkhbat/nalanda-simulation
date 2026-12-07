import type { Certainty } from "./index";

/**
 * Plain-language meaning of each certainty level, for legends and the first-run introduction.
 * Kept apart from the Zod schemas (`@nalanda/schema/certainty`) so the app can show it without bundling Zod.
 */
export const CERTAINTY_MEANING: Record<Certainty, string> = {
  attested: "Excavated, measured, or directly observed by a reliable witness.",
  inferred: "Follows from excavated evidence by reasoning.",
  analogy: "Borrowed from comparable sites or periods.",
  conjecture: "Our best guess, shown as such.",
};
