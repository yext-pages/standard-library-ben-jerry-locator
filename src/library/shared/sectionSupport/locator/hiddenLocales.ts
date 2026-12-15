/**
 * Returns true when `locale` is in a comma (or pipe/new line) separated list of locales,
 * e.g. "fr, es". Matching ignores case and treats "_" and "-" the same ("fr_CA" = "fr-ca").
 */
export const isLocaleInList = (
  locale: string | undefined,
  locales: string | undefined
): boolean => {
  if (!locale || !locales) return false;
  const normalize = (value: string) =>
    value.trim().toLowerCase().replace(/_/g, "-");
  const target = normalize(locale);
  return locales
    .split(/[,|\n]/)
    .map(normalize)
    .some((entry) => !!entry && entry === target);
};
