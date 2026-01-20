import type { CanonicalSopDoc, ShopSopOverlay, SopLink, SopStatus, SopVersion } from '../../../domain/types';
import { nowIso } from '../../../shared/utils/time';

const TEAM_ID = 'team_demo';
const SHOP_ID = 'shop_demo';

type CanonicalSeed = Omit<CanonicalSopDoc, 'createdAt'> & { createdAt?: string };

export function getSopSeedData(): {
  canonical: CanonicalSopDoc[];
  versions: SopVersion[];
  overlays: ShopSopOverlay[];
  links: SopLink[];
} {
  const createdAt = nowIso();
  const mkCanonical = (d: CanonicalSeed): CanonicalSopDoc => ({
    ...d,
    createdAt: d.createdAt ?? createdAt,
  });

  const canonical: CanonicalSopDoc[] = [
    mkCanonical({ id: 'sop_001', canonicalKey: 'INTAKE_TRIAGE', title: 'Intake: Triage & First Call', area: 'STAGE', status: 'ACTIVE' satisfies SopStatus }),
    mkCanonical({ id: 'sop_002', canonicalKey: 'QUOTE_REQUIRED_INFO', title: 'Quote: Required Info Checklist', area: 'STAGE', status: 'ACTIVE' satisfies SopStatus }),
    mkCanonical({ id: 'sop_003', canonicalKey: 'TEMPLATE_ON_SITE_CHECKS', title: 'Template: On-Site Checks', area: 'STAGE', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_004', canonicalKey: 'CAD_FINAL_REVIEW', title: 'CAD: Final Review Before Cut', area: 'STAGE', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_005', canonicalKey: 'CUT_SLAB_ALLOCATION', title: 'Cut: Slab Allocation & Layout', area: 'STAGE', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_006', canonicalKey: 'CNC_CUTOUTS_HOLES', title: 'CNC: Cutouts + Faucet Holes', area: 'STAGE', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_007', canonicalKey: 'POLISH_EDGE_FINISH', title: 'Polish: Edge & Finish', area: 'STAGE', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_008', canonicalKey: 'INSTALL_FINAL_CHECKS', title: 'Install: Final Checks Before Dispatch', area: 'INSTALL', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_009', canonicalKey: 'FAILURE_MODE_MISSING_SINK', title: 'Failure Mode: Missing Sink', area: 'GENERAL', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_010', canonicalKey: 'FAILURE_MODE_SEAMS', title: 'Failure Mode: Seam Approval', area: 'QUALITY', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_011', canonicalKey: 'SAFETY_DUST_WATER', title: 'Safety: Dust + Water + PPE', area: 'SAFETY', status: 'ACTIVE' }),
    mkCanonical({ id: 'sop_012', canonicalKey: 'TOOLS_GROMMETS', title: 'Tools/Hardware: Grommets & Accessories', area: 'TOOLS', status: 'ACTIVE' }),
  ];

  const versions: SopVersion[] = canonical.map((c, idx) => ({
    id: `sopv_${String(idx + 1).padStart(3, '0')}`,
    canonicalSopId: c.id,
    version: 1,
    createdAt,
    author: { kind: 'system' },
    changeSummary: 'Seed v1',
    markdown: seedMarkdownFor(c.canonicalKey),
  }));

  // Demo shop overlay(s): show shop-specific amendments without editing canonical text.
  const overlays: ShopSopOverlay[] = [
    {
      id: 'overlay_001',
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      canonicalSopId: 'sop_008', // INSTALL_FINAL_CHECKS
      overlayVersion: 1,
      createdAt,
      author: { kind: 'system' },
      changeSummary: 'Demo shop notes',
      markdown: [
        '- Local note: Bring extra shims and silicone (older cabinets on Oak St jobs).',
        '- Local check: Call customer 30 minutes before arrival.',
      ].join('\n'),
    },
    {
      id: 'overlay_002',
      teamId: TEAM_ID,
      shopId: SHOP_ID,
      canonicalSopId: 'sop_003', // TEMPLATE
      overlayVersion: 1,
      createdAt,
      author: { kind: 'system' },
      changeSummary: 'Demo shop notes',
      markdown: ['- Local note: Always photo the sink label + faucet model if present.'].join('\n'),
    },
  ];

  // Links for discoverability (stage + key failure modes)
  const links: SopLink[] = [
    { id: 'link_001', teamId: TEAM_ID, shopId: SHOP_ID, canonicalSopId: 'sop_008', linkType: 'STAGE', linkKey: 'INSTALL', createdAt },
    { id: 'link_002', teamId: TEAM_ID, shopId: SHOP_ID, canonicalSopId: 'sop_003', linkType: 'STAGE', linkKey: 'TEMPLATE', createdAt },
    { id: 'link_003', teamId: TEAM_ID, shopId: SHOP_ID, canonicalSopId: 'sop_009', linkType: 'PROBLEM_FLAG', linkKey: 'MISSING_SINK', createdAt },
    { id: 'link_004', teamId: TEAM_ID, shopId: SHOP_ID, canonicalSopId: 'sop_010', linkType: 'PROBLEM_FLAG', linkKey: 'SEAM_LOCATION_UNAPPROVED', createdAt },
    { id: 'link_005', teamId: TEAM_ID, shopId: SHOP_ID, canonicalSopId: 'sop_006', linkType: 'PROBLEM_FLAG', linkKey: 'FAUCET_HOLE_COUNT_UNKNOWN', createdAt },
  ];

  return { canonical, versions, overlays, links };
}

function seedMarkdownFor(canonicalKey: string): string {
  switch (canonicalKey) {
    case 'INTAKE_TRIAGE':
      return [
        '# Intake: Triage & First Call',
        '',
        '## Checklist',
        '- Confirm best contact (name + phone/email)',
        '- Confirm address (or pickup)',
        '- Summarize scope in 1–2 lines',
        '- If quote: ask for photos + measurements (or schedule template)',
        '',
        '## Stop-if',
        '- Scope is unclear → set flag `SCOPE_UNCLEAR_FROM_INTAKE` and ask 2–3 binary questions',
      ].join('\n');
    case 'QUOTE_REQUIRED_INFO':
      return [
        '# Quote: Required Info Checklist',
        '',
        '- Measurements in hand OR template scheduled',
        '- Sink model known (or “customer will supply before template”)',
        '- Faucet hole count confirmed (0/1/2/3)',
        '- Edge profile approved',
        '- Backsplash height decided (or “none”)',
      ].join('\n');
    case 'TEMPLATE_ON_SITE_CHECKS':
      return [
        '# Template: On-Site Checks',
        '',
        '- Site ready (cabinets level, supports discussed)',
        '- Sink on site (if required)',
        '- Mark seams (if needed) and note seam approvals required',
        '- Capture template artifact (file/photos)',
      ].join('\n');
    case 'CAD_FINAL_REVIEW':
      return [
        '# CAD: Final Review Before Cut',
        '',
        '- Edge profile approved',
        '- Seams approved (or explicitly flagged)',
        '- Cutouts confirmed (sink/cooktop/faucet holes)',
        '- Backsplash height confirmed',
      ].join('\n');
    case 'CUT_SLAB_ALLOCATION':
      return [
        '# Cut: Slab Allocation & Layout',
        '',
        '- Slab allocated (label recorded)',
        '- Inspect slab for defects',
        '- Confirm layout + seam plan',
      ].join('\n');
    case 'CNC_CUTOUTS_HOLES':
      return [
        '# CNC: Cutouts + Faucet Holes',
        '',
        '- Tooling ready',
        '- Cutout positions confirmed',
        '- Faucet hole count confirmed',
        '- Grommets/hardware on hand if needed',
      ].join('\n');
    case 'POLISH_EDGE_FINISH':
      return [
        '# Polish: Edge & Finish',
        '',
        '- Edge profile confirmed',
        '- Seams dry-fit checked (if applicable)',
        '- Finish level confirmed',
      ].join('\n');
    case 'INSTALL_FINAL_CHECKS':
      return [
        '# Install: Final Checks Before Dispatch',
        '',
        '- Access confirmed (time/parking/keys)',
        '- Sink present or sink specs confirmed',
        '- Faucet hole count confirmed',
        '- Seam location approved',
        '- Backsplash height confirmed (if included)',
      ].join('\n');
    case 'FAILURE_MODE_MISSING_SINK':
      return [
        '# Failure Mode: Missing Sink',
        '',
        'If the sink model (or sink itself) is missing, **do not guess**.',
        '',
        '- Set flag `MISSING_SINK`',
        '- Ask: “Is sink model confirmed?” (Yes/No)',
        '- Re-bucket due if install is at risk',
      ].join('\n');
    case 'FAILURE_MODE_SEAMS':
      return [
        '# Failure Mode: Seam Approval',
        '',
        '- If seam locations are not approved, set `SEAM_LOCATION_UNAPPROVED`',
        '- Do not proceed to late stages without explicit approval or documented override',
      ].join('\n');
    case 'SAFETY_DUST_WATER':
      return [
        '# Safety: Dust + Water + PPE',
        '',
        '- PPE on (eye/ear/respirator as needed)',
        '- Wet cutting controls dust',
        '- Keep walkways dry to prevent slips',
      ].join('\n');
    case 'TOOLS_GROMMETS':
      return [
        '# Tools/Hardware: Grommets & Accessories',
        '',
        '- Confirm grommets/hardware before drilling holes',
        '- If missing: set `NEED_GROMMETS`',
      ].join('\n');
    default:
      return `# ${canonicalKey}\n\n- Seed content`;
  }
}

