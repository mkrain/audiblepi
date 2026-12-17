/**
 * Build identifier shown on the About screen.
 *
 * metro.config.js rewrites this file with the short git SHA of HEAD
 * (plus "-dirty" when the working tree has uncommitted changes) every
 * time Metro starts or bundles, so the running build identifies itself.
 * The committed value is only a fallback for contexts that never load
 * Metro, such as Jest. Do not commit the generated value.
 */
export const BUILD_SHA = 'dev';
