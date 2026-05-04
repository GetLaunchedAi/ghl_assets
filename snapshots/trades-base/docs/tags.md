# Tag Taxonomy

Tags are the snapshot's lightweight, searchable layer of metadata. They're cheaper to filter on than custom fields and are the right tool when you want fast segmentation, audience building, or workflow gating.

## Rules

1. **All lowercase**, **kebab-case**, **colon-separated**: `category:value`
2. **Single colon only** — exactly one `:` separating category and value. Hyphens *within* the value are fine. So `seasonal:storm-followup` is correct (one colon, then a kebab-case value); `trade:hvac:residential` is wrong (two colons, nested category — use a custom field for sub-segmentation instead).
3. Tags are additive — a contact can have multiple `priority:*` over time as their state changes; the most recent wins logically, but old ones are not auto-removed (use a custom field if you need single-value semantics)
4. Don't tag what a custom field already captures — pick one or the other
5. Tags are cheap; don't be afraid to add them

## Categories

### `trade:*` — which trade

One per contact. Mirrors `Trade Type` custom field for fast filtering in the audience builder.

| Tag | Trade |
|-----|-------|
| `trade:hvac` | HVAC |
| `trade:electric` | Electrical |
| `trade:roofing` | Roofing |
| `trade:septic` | Septic |
| `trade:asphalt` | Asphalt / paving |
| `trade:fence` | Fencing |
| `trade:concrete` | Concrete |
| `trade:other` | Anything else |

### `source:*` — how they came in

One per contact, set on creation, never overwritten.

| Tag | Meaning |
|-----|---------|
| `source:gbp` | Google Business Profile message or call |
| `source:website` | Web form on the client's site |
| `source:referral` | Word of mouth, referred by name |
| `source:yard-sign` | Saw a yard sign at a finished job |
| `source:repeat` | Existing customer coming back |
| `source:facebook` | Facebook lead form or DM |
| `source:phone` | Direct phone call (not GBP) |
| `source:walk-in` | Showed up at the shop |
| `source:other` | Doesn't fit |

### `stage:*` — mirrors pipeline

Auto-applied by workflows when an opportunity enters a pipeline stage. The opportunity-level pipeline is the source of truth; these tags exist on the contact to make audience filtering easy.

| Tag | Stage |
|-----|-------|
| `stage:new-lead` | New Lead |
| `stage:contacted` | Contacted |
| `stage:quoted` | Quoted |
| `stage:scheduled` | Scheduled |
| `stage:in-progress` | In Progress |
| `stage:completed` | Completed |
| `stage:review-requested` | Review Requested |

There's no `stage:closed` — closure is captured by the opportunity status flag, not the stage, so the closed/terminal state is represented by `status:won` or `status:lost` instead.

When a contact has multiple opportunities, the highest-progressed stage wins. Old stage tags are removed on transition; see Workflow 8 (`Stage Mirror`) in `workflows.md`.

### `status:*` — outcome / state flags

Multiple allowed. Persistent — these don't get cleaned up automatically.

| Tag | Meaning |
|-----|---------|
| `status:won` | Has at least one completed job |
| `status:lost` | Has at least one lost opportunity |
| `status:dead` | Manually marked unworkable (bad contact info, abusive, etc.) |
| `status:repeat` | Two or more completed jobs |
| `status:vip` | Owner-flagged high-value customer |
| `status:dnc-sms` | Replied STOP — never SMS again |
| `status:dnc-email` | Unsubscribed from email |
| `status:review-left` | Left a review (any rating) |
| `status:review-not-left` | Was asked, didn't leave one |
| `status:warranty-active` | Within warranty period (HVAC, roofing) |

### `priority:*` — owner attention level

One at a time. Workflows or staff update as state changes.

| Tag | Meaning | Action |
|-----|---------|--------|
| `priority:hot` | New lead this week, or high-value quote pending | Owner sees in daily report |
| `priority:warm` | Engaged but not urgent | Drip handles them |
| `priority:cold` | No response after full drip | Goes into REACT-001 at day 90 |
| `priority:nurture` | Long-term, not ready yet | Quarterly check-in only |

### `seasonal:*` — for trade-specific reactivation

Optional, applied automatically by `90-Day Reactivation` for HVAC and roofing primarily.

| Tag | Meaning |
|-----|---------|
| `seasonal:spring-tuneup` | Eligible for spring HVAC tuneup outreach |
| `seasonal:fall-tuneup` | Eligible for fall HVAC tuneup outreach |
| `seasonal:storm-followup` | Roofing — recently had a regional storm event |
| `seasonal:winter-prep` | Septic, asphalt — pre-winter outreach window |

### Workflow runtime tags (seeded so workflows can add/remove without first-run errors)

| Tag | Set by | Cleared by | Purpose |
|-----|--------|-----------|---------|
| `mct:cooldown` | WF-1 (Missed-Call Text-Back) on send | WF-9 (Tag Hygiene) after 5 min | Prevents duplicate text-back if customer calls twice |
| `compliance:initial-sms-sent` | First outbound SMS in any workflow | Never (sticky) | Marks that the compliance footer has been sent at least once |
| `quote:revised` | Manual or quote-update workflow | Manual | Flags a quote was changed after first send — alters QF drip phrasing |
| `escalation:open` | WF-3 / WF-4 / WF-6 on owner alert | Manual when owner closes loop | Owner sees in daily report; signals an open issue |
| `tech:dispatched` | WF-4 on "tech is on the way" SMS | WF-9 once Completion Date passes | Prevents APT-004 double-send |
| `apt:reminder-sent` | WF-4 after APT-002 (24h) | WF-9 once Completion Date passes | Prevents reminder double-send across reschedules |
| `apt:confirmed` | WF-4 when customer replies confirming | WF-9 once Completion Date passes | Skips final 2h reminder |
| `apt:reschedule-requested` | WF-4 when customer replies requesting reschedule | WF-9 once Completion Date passes | Routes to dispatcher |
| `review:low` | WF-6 Path B (<5★) | Manual | Flags low review for owner queue |

### Yearly reactivation guards

| Tag | Purpose |
|-----|---------|
| `react:fall-sent-YYYY` | WF-7 sets after sending the fall reactivation in year YYYY. Prevents a second fall send same year. |
| `react:spring-sent-YYYY` | Same, for spring. |

Re-run `npm run create:tags` every January to seed the next year's pair (or pre-seed several years out — they're cheap).

## Examples

A complete contact profile might carry:

```
trade:hvac
source:gbp
stage:scheduled
status:won
priority:hot
seasonal:fall-tuneup
```

That's a returning HVAC customer who came in via Google, has a job on the calendar, has been a customer before, is high-priority, and is eligible for fall tuneup outreach later in the year.

## What NOT to tag

- **Trade sub-types** (e.g., "ductless mini-split installer needed") — use a custom field or job notes
- **Trivial transactional state** ("just texted them") — that's what activity log is for
- **Internal staff identifiers** ("for-mike") — use the assigned-user feature or a custom field

Tags should answer audience/segmentation questions, not log day-to-day activity.

## Cleanup

Two helper workflows in `workflows.md` keep tags accurate:

- **Workflow 8 — Stage Mirror:** keeps `stage:*` synced to the contact's most-progressed opportunity. Fires on every opportunity stage change.
- **Workflow 9 — Tag Hygiene:** runs nightly at 3 AM client local time and:
  - Downgrades `priority:hot` to `priority:warm` after 14 days of no activity
  - Removes expired `mct:cooldown` tags (older than 5 minutes)
  - Removes `apt:confirmed` / `apt:reschedule-requested` tags once the related job's `Completion Date` has passed
  - Never touches `status:*`, `source:*`, or `trade:*` (those are sticky)
