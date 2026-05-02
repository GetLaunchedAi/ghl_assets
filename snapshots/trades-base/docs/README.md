# Trades-Base Snapshot

A GoHighLevel snapshot built for US trade businesses — HVAC, electrical, roofing, septic, asphalt, fence, and concrete. Designed by Kalamazoo Website Design / GetLaunchedAi for deployment across our roster of small-to-mid trade clients.

## Who it's for

Owner-operator and small-team trade businesses (1–25 employees) that need:
- Inbound lead capture from a website, Google Business Profile, and missed calls
- Quote follow-up that doesn't depend on the owner remembering to text back
- Appointment confirmations and tech-on-the-way notifications
- Automated review requests after every completed job
- Reactivation of dormant customers (90-day and seasonal)

It is **not** a replacement for FieldRoutes, ServiceTitan, Jobber, or Housecall Pro. It sits in front of those tools as a CRM + comms layer, or stands alone for businesses still tracking jobs on a whiteboard.

## What it does

- Pipeline with 7 stages from New Lead through Review Requested (Won/Lost is captured as opportunity status, not a stage)
- 7 customer-facing workflows plus 2 helper workflows for tag hygiene
- Tag taxonomy for trade type, lead source, status, and priority
- ~15 core custom fields plus an optional / per-client extensions set
- Custom values that allow the same snapshot to be re-skinned per client without touching workflows
- Pre-written SMS and email libraries with 2–3 variants per template

## How to use these docs

Read in this order if you're deploying for the first time:

1. [`README.md`](./README.md) — you are here
2. [`pipeline.md`](./pipeline.md) — the 7-stage opportunity pipeline
3. [`custom-fields.md`](./custom-fields.md) — every custom field, by object
4. [`tags.md`](./tags.md) — tag taxonomy
5. [`custom-values.md`](./custom-values.md) — per-client overrides
6. [`sms-library.md`](./sms-library.md) — SMS templates (with variants)
7. [`email-library.md`](./email-library.md) — email templates
8. [`workflows.md`](./workflows.md) — the 9 workflows (7 customer-facing + 2 helpers), step-by-step
9. [`deploy-checklist.md`](./deploy-checklist.md) — per-client rollout

The set is 9 markdown files total. The two helper workflows (Stage Mirror, Tag Hygiene) live as sections inside `workflows.md` — they are not separate files.

## Conventions

- All custom value names are `lowercase_snake_case`
- All tags are `lowercase-kebab-case` with `category:value` format
- All template IDs are `PREFIX-NNN` (e.g., `MCT-001`, `REV-002`)
- Times are in client local time unless stated otherwise
- All customer-facing copy is plain, conversational US English — no emoji, no exclamation marks unless warranted

## Trade-specific variants

Where seasonal or trade-specific copy matters (HVAC summer/winter, roofing post-storm, septic pumping cycle), variants are called out inline in the relevant template doc. The default workflow logic stays the same; only the body copy swaps.

## Maintenance

This snapshot is versioned. When updating:
- Bump the version in this README
- Note breaking changes in a `CHANGELOG` section here
- Re-deploy to clients during a scheduled maintenance window — never silently push to live accounts

**Current version:** 1.0.1

## Changelog

### 1.0.1

- Pipeline trimmed from 8 stages to 7. Won/Lost is now captured as the opportunity status flag (open / won / lost / abandoned) rather than a terminal stage. A closed job's stage stays as wherever it ended (typically Review Requested for won, Quoted for lost) and the status flag does the closing.
- Custom fields trimmed to ~15 core fields. `DNC SMS`, `DNC Email`, `Existing Customer`, `Best Time To Reach`, `Property Type`, and `Year of Home Built` were removed from the core set. DNC behavior is now handled by GHL's native opt-out flags; "Existing Customer" is derived from `status:won` / `status:repeat` tags. The three optional fields moved to a new "Optional / per-client extensions" section in `custom-fields.md`. `Tech Vehicle` was added as an optional opportunity-level field for APT-004 Variant A.
- 2 helper workflows added: Workflow 8 (Stage Mirror) keeps the contact-level `stage:*` tag synced to the most-progressed opportunity; Workflow 9 (Tag Hygiene) runs nightly at 3 AM client local time to downgrade stale `priority:hot` and clean up expired `mct:cooldown` and `apt:*` tags.
- Custom value `compliance_first_message_check_enabled` added to make the first-message footer conditional explicit and per-client toggleable.
- Custom values `typical_lead_time` and `payment_link` added (referenced by EMAIL-QF-002 and EMAIL-INV-001 respectively).
- EMAIL-QF-001 added to the email library (referenced by Quote Follow-up Drip workflow but missing from the library).
- EMAIL-REACT-002 gained an HVAC spring variant to match the SMS REACT-002 Variant B.

### 1.0.0

- Initial release.
