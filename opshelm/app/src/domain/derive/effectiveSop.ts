import type { CanonicalSopDoc, EffectiveSop, ShopSopOverlay, SopLink, SopVersion, Scope } from '../types';

export function buildEffectiveSop(input: {
  scope: Scope;
  canonical: CanonicalSopDoc;
  canonicalVersion: SopVersion;
  overlay?: ShopSopOverlay;
  links: SopLink[];
}): EffectiveSop {
  const { scope, canonical, canonicalVersion, overlay, links } = input;
  const canonicalMarkdown = canonicalVersion.markdown;
  const overlayMarkdown = overlay?.markdown?.trim();

  const effectiveMarkdown = overlayMarkdown
    ? `${canonicalMarkdown}\n\n---\n\n## Local Notes (This Shop)\n\n${overlayMarkdown}\n`
    : canonicalMarkdown;

  return {
    scope,
    canonical,
    canonicalVersion,
    overlay,
    effectiveMarkdown,
    links,
  };
}

