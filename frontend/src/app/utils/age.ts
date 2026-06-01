/** Computes age in years from an ISO birthdate string. Returns null if absent/invalid. */
export function ageFromDdn(ddn: string | null | undefined): number | null {
  if (!ddn) return null;
  const d = new Date(ddn);
  if (isNaN(d.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age >= 0 ? age : null;
}
