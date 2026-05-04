# Workflows

The 9 workflows that ship with Trades-Base — 7 customer-facing flows plus 2 helper workflows for tag hygiene. Each is documented as a spec — trigger, steps, templates referenced, exit conditions, and edge cases. These map to the GHL workflow builder more or less 1:1; if you're rebuilding from scratch, follow the steps in order.

## Conventions

- **Wait times** are absolute durations from the previous step, unless stated.
- **Branch conditions** are evaluated at the moment the contact reaches that step.
- **Exit conditions** halt the workflow for that contact entirely. Once exited, they stay out unless re-enrolled.
- **Edge cases** lists known pitfalls and how the workflow handles them.

---

## Workflow 1: Missed-Call Text-Back

**Goal:** Text the customer back within 60 seconds of a missed inbound call so they don't immediately call the next business in their search results.

**Trigger:** Inbound call event, ended without connecting to a person (no answer, busy, hung up before pickup).
**Filter:** Caller's number is not on the `status:dnc-sms` list. Caller is not an internal staff number.

**Steps:**

1. **Wait 30 seconds.** (Gives the customer a beat — texting back instantly looks bot-ish.)
2. **Branch on time of day:**
   - **Business hours** (per `custom_values.office_hours`) → send **MCT-001 Variant A**
   - **After hours** → if `trade:hvac` OR `trade:electric` OR `trade:septic`, send **MCT-001 Variant C** (with emergency phone). Otherwise send **MCT-001 Variant B**.
3. **Wait 30 minutes.** Check if a human has logged any outbound activity to this contact. If yes → exit (human took over). If no → continue.
4. **Add tag** `priority:hot` and notify staff via internal channel (`{{custom_values.dispatch_email}}`).
5. **End.**

**Templates used:** MCT-001 (A/B/C).
**Exit conditions:**
- Customer replies STOP at any time → halt SMS, add `status:dnc-sms`, exit
- Human logs outbound contact → exit
- Customer calls back and connects → exit

**Edge cases:**
- **Spam/robocall numbers:** filter these at the trigger via a phone number reputation check, OR add a "is voicemail length under 3 seconds" filter (GHL field). Don't text back robocalls.
- **Existing customer calls:** still send MCT-001, but use the repeat-customer greeting (handled via `tone_greeting_repeat` if the contact has tag `status:won` or `status:repeat`).
- **Same number called multiple times in 5 minutes:** only fire once per 5-min window. Add a guard tag `mct:cooldown` that auto-expires.

---

## Workflow 2: New Lead Intake

**Goal:** Acknowledge every inbound lead within minutes, gather missing info if needed, and create the opportunity.

**Trigger:** Contact created via web form, GBP message, Facebook lead form, or manual entry with tag `source:*`.
**Filter:** Not on DNC. Tag `stage:new-lead` is added on entry.

**Steps:**

1. **Create opportunity** in pipeline `Jobs`, stage `New Lead`. Set `Lead Source` from the source tag.
2. **Send NEW-001** (variant by whether form captured details — A if minimal, C if address+job type already known).
3. **Wait 30 minutes.**
4. **Check:** has the contact replied OR has staff logged any outbound activity?
   - **Yes** → exit this workflow (human handed off).
   - **No** → continue.
5. **Send NEW-002** (variant A or B random).
6. **Wait 24 hours.**
7. **Check again** for reply or staff activity.
   - **Yes** → exit.
   - **No** → add `priority:hot` and send internal alert to `{{custom_values.dispatch_email}}` and SMS to `{{custom_values.owner_phone}}` with subject "Stalled new lead: {{contact.first_name}}".
8. **Wait 48 hours more** (total 72h since intake).
9. **Final check.** If still no contact, change tag to `priority:cold`, opportunity stays in New Lead for manual triage. End workflow.

**Templates used:** NEW-001, NEW-002.
**Exit conditions:**
- Customer replies STOP → halt SMS portion, continue with internal alerts only
- Customer replies any other content → exit (the human takes over)
- Opportunity moved to any stage past New Lead → exit

**Edge cases:**
- **Form spam:** if the form has reCAPTCHA, fine. If not, gate this workflow on a "looks like a real lead" check — minimum name length, valid phone format.
- **Duplicate contact:** if the inbound matches an existing contact (phone or email), add a tag `lead:duplicate-of-existing` and SKIP NEW-001 — instead send a shorter "Got your message, {{owner_name}} here" follow-up.
- **Repeat customer:** if the contact has tag `status:won` or `status:repeat`, route through `tone_greeting_repeat` and skip NEW-002 entirely.

---

## Workflow 3: Quote Follow-up Drip

**Goal:** Touch a quoted lead three times over 7 days, then quietly close the loop on day 14.

**Trigger:** Opportunity enters stage `Quoted`.
**Filter:** Custom field `Quote Amount` is set. Not on DNC.

**Steps:**

1. **Send EMAIL-QUOTE-001** if not already sent manually (with quote PDF attached). Set custom field `Quote Sent Date` to today.
2. **Wait 24 hours.**
3. **Check:** has the customer replied (any channel) OR has the opportunity moved to Scheduled?
   - **Yes** → exit.
4. **Send QF-001** (SMS) and/or **EMAIL-QF-001** (if `Preferred Contact Method` includes email).
5. **Wait 48 hours** (total day 3).
6. **Check** for reply or stage move. Yes → exit.
7. **Send QF-002** (SMS variant — if `Quote Amount >= financing_threshold`, use Variant B which mentions financing). Send **EMAIL-QF-002** in parallel for email-preferred contacts.
8. **Wait 96 hours** (total day 7).
9. **Check.** Yes → exit.
10. **Send QF-003** (SMS) and **EMAIL-QF-003**. Add tag `priority:warm`.
11. **Wait 7 days** (total day 14).
12. **Check.** If no reply still:
    - Set opportunity status = lost, `Lost Reason = No response`. Stage stays at `Quoted` for the historical record.
    - Add tag `status:lost`, `priority:cold`.
    - Schedule for `90-Day Reactivation`.
13. **End.**

**Templates used:** EMAIL-QUOTE-001, QF-001, QF-002, QF-003, EMAIL-QF-002, EMAIL-QF-003.
**Exit conditions:**
- Reply received → exit (human handles)
- Stage moved to Scheduled, In Progress, or Completed → exit
- Opportunity status set to won, lost, or abandoned → exit
- STOP received → halt SMS, continue email portion if not unsubscribed

**Edge cases:**
- **Customer says "let me think about it":** human responds, drip continues (it's still a no-decision). Staff can manually pause if they want.
- **Customer accepts via email:** GHL detects the inbound email, moves opportunity manually. Drip exits on stage move.
- **Quote re-sent:** if `Quote Sent Date` is updated (re-quote), the drip restarts from step 2. Use a tag `quote:revised` to gate this so we don't loop forever.

---

## Workflow 4: Appointment Confirmation + Reminders

**Goal:** Confirm a booked job, then remind the customer at 24h and 2h, then alert when the tech is en route.

**Trigger:** Opportunity enters stage `Scheduled`. Custom field `Scheduled Date` is set.
**Filter:** Not on DNC. `Scheduled Date` is in the future.

**Steps:**

1. **Send APT-001** (SMS) and **EMAIL-APT-001** (parallel).
2. **Wait until 24 hours before `Scheduled Date`.**
3. **Send APT-002** (SMS only — email at this point is noise).
4. **Branch on reply:**
   - Customer replies "C" or "confirmed" → tag `apt:confirmed`, continue.
   - Customer replies "R" or "reschedule" → tag `apt:reschedule-requested`, alert dispatcher, exit (human handles).
   - No reply → continue (don't block on confirmation).
5. **Wait until 2 hours before `Scheduled Date`.**
6. **Send APT-003.**
7. **Wait for manual `Tech Dispatched` action** OR tech-app status change.
8. **Send APT-004** (with tech name from `Tech Assigned` field).
9. **End.** (Stage transition to In Progress is human-driven from here.)

**Templates used:** APT-001, APT-002, APT-003, APT-004, EMAIL-APT-001.
**Exit conditions:**
- Opportunity moves to In Progress or Completed → exit
- Opportunity status set to won, lost, or abandoned → exit
- Customer replies cancel → tag and exit; human reschedules
- STOP received → halt SMS, exit

**Edge cases:**
- **Same-day scheduled job:** the 24h reminder is in the past — workflow skips that step automatically (GHL handles past-date waits by not waiting).
- **Reschedule:** human moves the `Scheduled Date` forward. Workflow detects and re-runs from step 2 with new date. Guard tag prevents APT-001 from re-firing.
- **No tech assigned:** APT-004 uses Variant C (generic "we're on the way") instead of named tech.

---

## Workflow 5: Job Complete -> Review Request

**Goal:** Acknowledge job completion, then ask for a review 2 hours later (when the customer's still in a good mood but the job is done enough to evaluate).

**Trigger:** Opportunity enters stage `Completed`. Custom field `Completion Date` is set.
**Filter:** Not on DNC. `Review Sent` is false (prevents double-asks on rescheduled stage transitions).

**Steps:**

1. **Send COMP-001** immediately.
2. **Wait 2 hours.**
3. **Send REV-001** (SMS) and **EMAIL-REV-001** in parallel based on Preferred Contact Method (SMS-only customers get SMS; Email-preferred get both, sent ~5 min apart).
4. **Set `Review Sent = true`.**
5. **Move opportunity to stage `Review Requested`.**
6. **Wait 3 days.**
7. **Check:** has `Review Left = true`? (Set automatically by Google review webhook OR manually by staff.)
   - **Yes** → exit (Workflow 6 handles thanks).
   - **No** → continue.
8. **Send REV-002** (SMS).
9. **Wait 11 more days** (total 14 days post-completion).
10. **Final check.** If still no review:
    - Add tag `status:review-not-left`.
    - Set opportunity status = won (job was done; customer just didn't review). Stage stays at `Review Requested`.
    - Schedule for `90-Day Reactivation`.
11. **End.**

**Templates used:** COMP-001, REV-001, REV-002, EMAIL-REV-001.
**Exit conditions:**
- `Review Left = true` → exit (Workflow 6 fires)
- STOP → halt SMS, email continues if not unsubscribed
- Customer replies negatively to COMP-001 ("hey there's a problem") → tag `escalation:open`, alert owner, exit. Don't ask for a review on a problem job.

**Edge cases:**
- **Job complete but customer still owes money:** review request still goes out — we ask anyway. Owner can manually pause if they want.
- **Multi-day jobs:** stage moves to Completed only on the last day. If staff marks it early, the timer is correct. Don't pre-mark.
- **Repeat customer:** REV-001 still goes out; many will leave a second review and Google de-duplicates.

---

## Workflow 6: Review Reply Auto-Thanks (5★ vs <5★ branching)

**Goal:** Acknowledge any review immediately. Thank 5-star reviews publicly. Alert the owner privately on anything below 5 stars before responding publicly.

**Trigger:** Google review webhook (or manual trigger by staff with `Review Star Rating` set).
**Filter:** None.

**Steps:**

1. **Read `Review Star Rating` field.**
2. **Branch on rating:**
   - **Rating >= `custom_values.min_review_for_auto_thanks`** (default 5) → **Path A**.
   - **Rating < threshold** → **Path B**.

### Path A — 5-star auto-thanks

3a. **Send SMS** (template inline, no separate ID — too short to library):
   ```
   {{contact.first_name}}, just saw your review. Means a lot - thank you.
   - {{owner_name}}
   ```
   (Plain ASCII hyphens — keeps the message GSM-7 single-segment.)
4a. **Generate a draft public reply** for staff to post on Google (GHL doesn't auto-post; this is a draft in the staff dashboard). Default body:
   ```
   Thanks {{contact.first_name}}! Glad we could help with the {{opportunity.job_type}}. Appreciate you taking the time to leave a review.
   ```
5a. **Add tag** `status:review-left`.
6a. **End.**

### Path B — Less than 5-star (alert + careful handling)

3b. **DO NOT auto-respond to the customer.** Silence is correct here.
4b. **Alert the owner** via SMS to `{{custom_values.owner_phone}}` and email to `{{custom_values.dispatch_email}}`:
   ```
   Low review alert: {{contact.first_name}} left {{opportunity.review_star_rating}}★ — "{{review_excerpt}}". Job: {{opportunity.job_type}}, completed {{opportunity.completion_date}}.
   ```
5b. **Create a task** in GHL assigned to the owner: "Respond to {{contact.first_name}}'s {{opportunity.review_star_rating}}-star review". Due in 24 hours.
6b. **Add tags** `status:review-left`, `priority:hot`, `review:low`.
7b. **End.** Owner takes it from here — manually call the customer, post a thoughtful public reply, etc. Automation should not handle this.

**Templates used:** Inline (short enough not to need library entries).
**Exit conditions:** Always single-pass; no waits.

**Edge cases:**
- **Spam reviews:** if the reviewer name doesn't match any contact, still alert owner but skip the customer SMS (we don't have their phone number).
- **Review left without us asking:** workflow still fires. Path A or B as appropriate.
- **Star rating threshold:** `min_review_for_auto_thanks` defaults to 5. Some clients prefer 4+ as "thank publicly" — they can change the custom value without touching the workflow.

---

## Workflow 7: 90-Day Reactivation

**Goal:** Re-engage past customers at the 90-day mark and again at seasonal windows (HVAC, roofing, septic).

**Trigger:** Time-based — runs daily at 10 AM client local time. Selects contacts where:
- `status:won` OR `status:lost` (any closed customer)
- `Completion Date` is exactly 90 days ago (or, for seasonal, today matches the seasonal window for their trade)
- Not on DNC
- Not currently in any active opportunity (don't reactivate someone who's mid-quote)

**Steps:**

1. **At day 90:**
   - **Branch by trade:**
     - HVAC → REACT-001 Variant B (HVAC-specific)
     - Roofing → REACT-001 Variant A (general) — roofing seasonal handled separately at storm windows
     - Other → REACT-001 Variant A
   - Send via SMS if Preferred Contact Method = SMS, otherwise email equivalent.
2. **Wait 14 days.** Check for reply or new opportunity.
   - **Yes** → exit.
   - **No** → continue.
3. **Add tag** `priority:cold`. End the day-90 branch.

### Seasonal sub-branch (continues separately for HVAC, roofing, septic)

4. **HVAC fall:** between Aug 15 – Sep 30, send REACT-002 Variant A or EMAIL-REACT-002 (HVAC fall) to all `trade:hvac` + `status:won` contacts who haven't been touched in 60 days.
5. **HVAC spring:** between Mar 15 – Apr 30, send REACT-002 Variant B.
6. **Roofing annual:** anniversary of `Completion Date`, send REACT-002 Variant C.
7. **Septic 3-year cycle:** at 30 months past `Completion Date`, send REACT-002 Variant D.
8. **Each seasonal touch:** wait 14 days, check for reply, exit on response.

**Templates used:** REACT-001 (A/B/C), REACT-002 (A/B/C/D), EMAIL-REACT-002.
**Exit conditions per cycle:**
- Customer replies or starts a new opportunity → exit current cycle (re-eligible at next seasonal window)
- DNC or unsubscribe → halt that channel
- `status:won` tag removed (somehow no longer a closed customer) → exit

**Edge cases:**
- **Customer in active opportunity:** the trigger filter prevents this. Double-check before launch.
- **Customer recently contacted (within 60 days):** skip seasonal touch this cycle.
- **Wrong trade tag:** if `Trade Type` is wrong, the seasonal branch fires the wrong message. Validate `Trade Type` is set on every won contact.
- **Sleeping customers:** after 3 missed seasonal touches, demote `priority:cold` to `priority:nurture` and reduce frequency to annual only.

---

## Workflow 8: Stage Mirror

**Goal:** Keep the contact-level `stage:*` tag synchronized with the contact's most-progressed opportunity stage in the Jobs pipeline. Audience filtering and segmentation read the contact tag, not the opportunity, so this tag has to stay accurate.

**Trigger:** Opportunity stage change OR opportunity created OR opportunity deleted.
**Filter:** Contact has at least one opportunity in the Jobs pipeline.

**Steps:**

1. **Find the contact's most-progressed open opportunity** in the Jobs pipeline (highest stage index of any opportunity with status = open). If no open opportunities, fall back to the most recently closed opportunity (most recent `Updated At`).
2. **Read its current stage.**
3. **Remove all `stage:*` tags** from the contact.
4. **Add `stage:<current-stage-kebab>`** tag — e.g., `stage:quoted`, `stage:review-requested`.
5. **End.**

**Templates used:** None (pure tagging).
**Exit conditions:** None — single-pass on each trigger.

**Edge cases:**
- **Multiple simultaneous opportunities:** uses the highest-progressed open one. If a contact has one in Quoted and one in Scheduled, the contact gets `stage:scheduled`.
- **All opportunities closed:** uses the most recently closed opportunity's stage.
- **No opportunities at all:** filter prevents the workflow from firing.

---

## Workflow 9: Tag Hygiene

**Goal:** Clean up stale tags on a daily schedule so audiences and reports stay accurate without manual upkeep.

**Trigger:** Daily at 3 AM client local time.
**Filter:** None — sweeps the full contact list.

**Steps:**

1. **For each contact with `priority:hot` and no activity in the last 14 days** → remove `priority:hot`, add `priority:warm` (downgrade).
2. **For each contact with both `status:won` and `status:lost`** (multi-job customer where one job won and one lost) → no action; both are valid simultaneously and reflect real history.
3. **For each contact with `mct:cooldown` older than 5 minutes** → remove tag (the cooldown window has expired).
4. **For each contact with `apt:confirmed` or `apt:reschedule-requested` older than the related opportunity's `Completion Date`** → remove tag (the job is past, the appointment-state tag no longer applies).
5. **End.**

**Templates used:** None.
**Exit conditions:** Per-contact pass; no waits.

**Edge cases:**
- **GHL workflow throttling:** if the contact list is large (10k+), batch the per-contact passes to stay within GHL's per-minute action ceiling. The workflow builder supports a "process N contacts per batch" setting.
- **Timezone drift:** the 3 AM trigger uses the sub-account's configured timezone. Confirm in Step 6 of the deploy checklist.

---

## Workflow inventory (table view)

| # | Name | Trigger | Templates | Stage on entry |
|---|------|---------|-----------|----------------|
| 1 | Missed-Call Text-Back | Inbound call missed | MCT-001 | (none — contact-level) |
| 2 | New Lead Intake | Contact created via source | NEW-001, NEW-002 | New Lead |
| 3 | Quote Follow-up Drip | Stage = Quoted | QF-001/002/003, EMAIL-QUOTE-001, EMAIL-QF-002, EMAIL-QF-003 | Quoted |
| 4 | Appointment Confirmation + Reminders | Stage = Scheduled | APT-001/002/003/004, EMAIL-APT-001 | Scheduled |
| 5 | Job Complete -> Review Request | Stage = Completed | COMP-001, REV-001/002, EMAIL-REV-001 | Completed |
| 6 | Review Reply Auto-Thanks | Review webhook | (inline) | (any) |
| 7 | 90-Day Reactivation | Time-based daily | REACT-001/002, EMAIL-REACT-002 | (closed contacts) |
| 8 | Stage Mirror | Opportunity stage change / create / delete | (none — tags only) | (any) |
| 9 | Tag Hygiene | Daily at 3 AM client local | (none — tags only) | (any) |

## Universal exit conditions (apply to all customer-facing workflows)

These apply to Workflows 1–7. The two helper workflows (Stage Mirror and Tag Hygiene) run independently and don't gate on customer-side state — they're tag-maintenance utilities, not customer-facing flows.

- Customer replies STOP via SMS → tag `status:dnc-sms`, halt all SMS for this contact across all workflows
- Customer unsubscribes from email → tag `status:dnc-email`, halt all email
- Contact merged into another contact → workflow re-evaluates against merged contact
- Owner manually pauses a contact → all customer-facing workflows halt for that contact (Stage Mirror and Tag Hygiene continue, since they're internal-only)

## Universal monitoring

A `Workflow Health` dashboard surfaces:
- Workflows with >5% error rate in the last 7 days
- Templates that haven't fired in 30 days (likely stuck)
- Contacts with conflicting tags (e.g., both `status:won` and `status:dead`)
- Opportunities stalled in any stage past SLA

Check weekly. The snapshot is only as good as the hygiene around it.
