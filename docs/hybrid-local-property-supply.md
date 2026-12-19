# MrSa hybrid local property supply

## Business model

MrSa Properties remains the customer-facing local property-selling brand. Inventory can come from:

- `mrsa_direct`: property directly handled by MrSa Properties.
- `owner_direct`: property submitted/authorized directly by its owner.
- `builder_direct`: property supplied directly by a builder or developer.
- `channel_partner`: property attributed to an active channel partner through the existing `partner_id` relationship.

## Data safety

- Existing listings are not backfilled. Their new `listing_source` remains NULL until the source is confirmed.
- Do not infer source from `user_id`; the current authentication model does not prove commercial ownership or marketing authority.
- Keep `partner_id` as the existing partner relationship. Do not replace it.
- Keep the existing admin approval workflow. New submissions remain pending until approved.
- Keep customer enquiries in the existing CRM and preserve their listing IDs and history.
- Do not delete, merge, or rewrite listings during source classification.

## Migration

Apply `supabase/migrations/20261219180000_hybrid_listing_source_attribution.sql` in Supabase SQL Editor after reviewing it. It is additive and idempotent for the column, constraint, index, and trigger. It does not change existing listing rows.

## Next implementation steps

1. Add an admin-only source selector to listing creation/editing.
2. Display source information internally in Admin and Partner Portal.
3. Keep public cards focused on property facts; show partner identity only where the partner has consented to public attribution.
4. Add source-aware enquiry assignment in the existing CRM without creating a second CRM.
5. Add a source filter and inventory counts to admin analytics.
6. Test owner, admin, partner, and anonymous public access before production release.
