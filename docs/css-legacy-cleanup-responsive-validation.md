# CSS legacy cleanup and responsive validation

## Phase 4 — legacy stylesheet safety audit

- The CSS entrypoint still loads `styles.css`, `homepage-upgrades.css`, and `mobile-responsive.css` before the tokenized component modules.
- A source-wide React className audit also removed unreferenced legacy selector families from `styles.css` (old hero ornaments/stats, old Why/contact blocks, retired CRM and partner-carousel layouts, old property-card metadata/actions, and retired FAQ/mobile-menu markup). Shared selectors in mixed selector groups were retained where still used.
- This cleanup pass removes verified obsolete selector families from both `homepage-upgrades.css` and `mobile-responsive.css`: the retired How MrSa Works section, superseded `.card-meta`/`.view-link` card layout, unused homepage trust-highlight markup, unused card review/date/source labels, and stale CRM/partner-carousel/mobile-menu/contact-form compatibility selectors. Current components use their newer owned classes. Shared legacy base rules remain in place where they still style active routes and shared elements.
- The legacy files still contain active shared styles for pages and components that have not yet been migrated. Removing an entire import or deleting selector families based only on repeated selector names would remove live styling.
- The previous cleanup batches removed only verified identical declarations/rules (PRs #300–#304). This pass found no additional whole-file or selector-family deletion that can be proven safe from the current source audit.
- Therefore the legacy imports are intentionally retained as compatibility layers. The property-detail and admin modules now own the finishing rules for their migrated surfaces. Future deletion should be selector-by-selector after a full rendered-page regression check, not by filename.
- No application data, routes, listing, enquiry, CRM, blog, review, or admin behavior was changed.

## Phase 5 — responsive validation matrix

The component styles explicitly cover these target widths through the existing and updated media-query cascade:

| Target viewport | Responsive rule coverage |
| --- | --- |
| 320px | narrow-phone card/admin rules; mobile detail actions and fixed contact bar |
| 375px | admin compact cards; mobile detail/document/contact layout |
| 620px | single-column detail and form/admin controls; mobile nav/footer; fixed contact actions |
| 768px | tablet detail stack, admin analytics and loan controls |
| 1024px | tablet/compact desktop admin facts and existing site navigation/property grids |
| 1440px | desktop multi-column detail, gallery thumbnails, admin dashboard and property grids |

### Verification boundary

- Source-level check: responsive rules exist for all six requested widths/ranges, with min-width:0 and overflow containment on the main grid/table/form surfaces.
- The repository's configured automated build is `npm run build`; the PR CI result is the build gate.
- A real browser screenshot/interaction pass at each exact viewport is still required to certify visual rendering. No browser automation dependency or screenshot test script is configured in this repository, so this document does not claim pixel-level browser testing.
