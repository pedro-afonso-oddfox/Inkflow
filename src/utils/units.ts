/**
 * Tattoo size is entered and shown in centimetres. Requests made before the
 * switch stored inches; convert those for display.
 */
export function tattooSizeCm(req: {
  estimatedSizeCm?: number | null;
  estimatedSizeInches?: number | null;
}): number | null {
  if (req.estimatedSizeCm) return req.estimatedSizeCm;
  if (req.estimatedSizeInches) return Math.round(req.estimatedSizeInches * 2.54);
  return null;
}

export function formatTattooSize(req: Parameters<typeof tattooSizeCm>[0]): string | null {
  const cm = tattooSizeCm(req);
  return cm ? `~${cm} cm` : null;
}
