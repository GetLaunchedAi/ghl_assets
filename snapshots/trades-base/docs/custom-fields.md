# Custom Fields

All custom fields used by the Trades-Base snapshot. Each field lists its name, type, the GHL object it lives on (contact or opportunity), an example value, and which workflows or templates reference it.

Naming convention: human-readable Title Case for the display label, `snake_case` for the underlying field key (GHL slugifies these automatically when you create them).

## Contact-level fields (core)

| Field | Type | Example | Used by | Notes |
|-------|------|---------|---------|-------|
| Trade Type | Dropdown | `HVAC` | Routing logic, REACT-002 seasonal | Options: HVAC, Electric, Roofing, Septic, Asphalt, Fence, Concrete, Other. Default = client's primary trade. |
| Service Address | Text | `1234 Main St, Kalamazoo MI 49001` | Quote PDF, dispatcher reference | Single-line for simplicity; use full address |
| Lead Source | Dropdown | `Website` | Reporting, REACT-001 personalization | Options: GBP, Website, Referral, Yard Sign, Repeat, Other |
| Last Contact Date | Date | `2026-04-30` | Stalled opportunity watchdog, REACT-001 trigger | Auto-updated when any outbound message is logged |
| Preferred Contact Method | Dropdown | `SMS` | Workflow branching (skip SMS if `Email`) | Options: SMS, Call, Email |

### Where DNC and "Existing Customer" went

We deliberately do not ship custom fields for DNC or Existing Customer. The behavior still exists; it just lives in native GHL features now:

- **DNC SMS / DNC Email** — GHL has built-in opt-out flags on every contact. Replying STOP automatically flips the SMS opt-out (it's an A2P 10DLC carrier-level requirement, not something we have to script). Email unsubscribe is similarly handled by GHL's built-in unsubscribe link. All workflows that previously checked `DNC SMS = false` should instead check the contact's native SMS opt-out flag, and the same for email.
- **Existing Customer** — derived from tags. A contact with tag `status:repeat` (two or more completed jobs) or `status:won` (at least one completed job) is "existing." Workflow conditionals that used to read `Existing Customer = true` now read `contact has tag status:won` (or `status:repeat`, depending on how strict). The `Stage Mirror` and `Tag Hygiene` workflows in `workflows.md` keep these tags accurate.

## Opportunity-level fields

| Field | Type | Example | Used by | Notes |
|-------|------|---------|---------|-------|
| Job Type | Long Text | `Furnace replacement` | Quote PDF, internal reference, COMP-001, calendar/form descriptions | Long-text so multi-line booking-form intake fits. E.g., "Asphalt driveway repair", "20A circuit install — also need outdoor outlet" |
| Quote Amount | Currency | `4850.00` | Quote PDF, reporting, QF-001 personalization | Required when entering Quoted stage |
| Quote Sent Date | Date | `2026-04-25` | Drives QF-001/002/003 timing | Auto-set on entry to Quoted stage |
| Scheduled Date | Date | `2026-05-08` | APT-001/002/003 timing, dispatcher view | Required when entering Scheduled stage |
| Scheduled Time Window | Text | `1:00–3:00 PM` | APT-001/002/003 body | E.g., "Morning (8–11 AM)" |
| Completion Date | Date | `2026-05-08` | REV-001/002 timing, REACT-001 day-90 calc | Required when entering Completed stage |
| Job Cost (Final) | Currency | `4920.00` | Reporting, invoicing | Final billed amount, may differ from quote |
| Review Sent | Boolean | `true` | Prevents double-sends; REV-002 logic | Auto-set true when REV-001 sends |
| Review Left | Boolean | `false` | Auto-detected via Google webhook or manual mark | If true, skip REV-002 |
| Review Star Rating | Number | `5` | Routes 5-star vs <5-star auto-thanks | 1–5 |
| Won Reason | Dropdown | `Referral trust` | Reporting | Options: Price, Speed, Referral trust, Brand, Repeat customer, Other |

> **Lost Reason** is intentionally NOT a custom field. GHL has a native `Lost Reason` on every opportunity when status flips to lost — the snapshot uses that. Per-client option list (e.g., Price, Timing, Went with competitor, Not qualified, No response, Other) is set at deploy time under **Settings → Pipelines → Lost Reasons**.
| Tech Assigned | Dropdown | `Mike` | Internal, APT-004 | Options populated per client (their tech roster) |
| Tech Vehicle | Text | `white Ford F-250` | APT-004 Variant A | Optional. Used in APT-004 Variant A only; if not set, the workflow skips to Variant B. |
| Job Notes | Text (long) | `Customer wants tech to call before arrival` | Internal | Free text |

## Why these specific fields

- **Quote Amount** drives the QF drip personalization and lets us segment "high-value lost leads" for owner attention.
- **Completion Date** vs **Scheduled Date** are kept separate so reschedules don't break review-request timing.
- **Review Star Rating** is the gate for the auto-thanks branching workflow. Without it, you can't send "thanks for the 5 stars" without risking sending it to a 2-star reviewer.
- **Won Reason** is custom (not GHL native) so the dropdown options are tuned for trade businesses and feed our reporting. Lost Reason uses GHL's native field — see callout above.

## Field validation rules (suggested)

- `Quote Amount`: required when stage = Quoted, otherwise warn
- `Scheduled Date`: required when stage = Scheduled, otherwise block
- `Completion Date`: required when stage = Completed, otherwise block
- Native `Lost Reason` (GHL pipeline setting): required when status = lost — configure under Settings → Pipelines per-client
- `Trade Type`: pre-filled to client's primary trade on contact create

## Optional / per-client extensions

These fields used to be in the core set but were trimmed because most deployments either don't fill them in or have native GHL features that cover the same need. They're still well-defined; add them per-client when a specific client wants the extra granularity.

| Field | Type | Example | Why it's optional |
|-------|------|---------|-------------------|
| Best Time To Reach | Dropdown | `Afternoons` | Internal-only. Most dispatchers ignore it; covered by Job Notes when it matters. Options: Morning, Afternoon, Evening, Anytime. |
| Property Type | Dropdown | `Residential` | Few clients segment on this. When a client does, add it. Options: Residential, Commercial, Multi-family, Other. |
| Year of Home Built | Number | `1987` | Useful for HVAC/roofing sizing; rarely populated reliably. |

### Trade-specific extensions

Common per-client adds, by trade:

- **HVAC:** `System Age (years)`, `System Brand`, `Refrigerant Type`
- **Roofing:** `Roof Age`, `Roof Material`, `Insurance Claim` (boolean)
- **Septic:** `Last Pumped Date`, `Tank Size`, `System Type`
- **Asphalt/Concrete:** `Square Footage`, `Driveway Length`
- **Fence:** `Linear Feet`, `Fence Material`, `Gate Count`
- **Electric:** `Panel Size (amps)`, `Permit Required` (boolean)
