# SMS Library

Every SMS template used by Trades-Base workflows. Variants are provided for A/B testing — pick one, or rotate via GHL's split logic.

## Conventions

- **Tone:** Plain, conversational. Sound like a small-business owner texting from their phone, not a brand.
- **No emoji.** No exclamation marks unless genuinely warranted (rare).
- **Char count target:** Under 160 (single SMS segment). Never over 320 (two segments). Counts shown exclude the compliance footer.
- **Variables:** `{{contact.first_name}}`, `{{custom_values.business_name}}`, etc. Where a contact has no first name, GHL renders the variable empty — templates are written to read fine without it.

> ### Compliance footer (important)
>
> The footer string `Reply STOP to opt out. HELP for help.` lives in the custom value `compliance_sms_footer`. It is **not** baked into template bodies. Workflows append it conditionally — only on the first message of a conversation — by checking `custom_values.compliance_first_message_check_enabled` and the contact's conversation history.
>
> **Example workflow step (pseudocode):**
> ```
> if custom_values.compliance_first_message_check_enabled == true
>    AND contact has no prior outbound SMS in this conversation:
>       message_body = template_body + "\n\n" + custom_values.compliance_sms_footer
> else:
>       message_body = template_body
> ```
>
> Every template flagged "Compliance footer: YES" below uses this conditional. Treat the footer as a workflow-layer concern, not a copy concern.

### Templates referencing `{{opportunity.*}}` after job close

REACT-001, REACT-002, and any post-close template (anything that fires after stage = Completed or after status = won) will pull `{{opportunity.job_type}}`, `{{opportunity.completion_date}}`, etc. from the contact's most recently created opportunity. That is the desired behavior here — when we say "your furnace install last spring," we mean the most recent job. If a contact has multiple closed opportunities, only the most recent is referenced unless the workflow explicitly looks up an older one. Keep this in mind when authoring any new post-close copy.

---

## MCT-001 — Missed-Call Text-Back

**Trigger:** Workflow `Missed-Call Text-Back`, fires within 60 seconds of a missed inbound call.
**Compliance footer:** YES (likely first-of-conversation).

### Variant A (default, business hours)
```
Hi, this is {{owner_name}} at {{custom_values.business_name}}. Sorry I missed your call. What can I help you with? I'll get right back to you.
```
Char count: ~140. Under one segment.

### Variant B (after hours)
```
Hi, this is {{custom_values.business_name}}. We're closed but I saw you called. Send me what you're needing and I'll get back to you first thing in the morning.
```
Char count: ~155.

### Variant C (emergency-trade after hours, HVAC/electric/septic)
```
This is {{custom_values.business_name}}. I missed your call. If it's an emergency call {{custom_values.emergency_phone}}. Otherwise text back what you need and I'll reach out in the morning.
```
Char count: ~190.

---

## NEW-001 — New Lead Intake Confirmation

**Trigger:** Workflow `New Lead Intake`, fires immediately when a new contact is created from web form, GBP, etc.
**Compliance footer:** YES.

### Variant A (default)
```
Hi {{contact.first_name}}, this is {{owner_name}} at {{custom_values.business_name}}. Got your message. What address are we looking at and what's going on?
```
Char count: ~145.

### Variant B (more personal)
```
Hey {{contact.first_name}}, {{owner_name}} here from {{custom_values.business_name}}. Thanks for reaching out. Quick question — is this for a residential or commercial property?
```
Char count: ~160.

### Variant C (form already captured details)
```
Hi {{contact.first_name}}, {{owner_name}} from {{custom_values.business_name}}. Got your request about {{opportunity.job_type}} at {{contact.service_address}}. I'll have a quote over to you shortly.
```
Char count: ~190. Use only when form captures address + job type.

---

## NEW-002 — New Lead Followup (no contact in 30 min)

**Trigger:** Workflow `New Lead Intake`, fires 30 minutes after NEW-001 if no inbound reply AND no human has logged a call/SMS.
**Compliance footer:** NO (continuing conversation).

### Variant A
```
{{contact.first_name}}, just want to make sure my last message came through. When you get a sec, shoot me back what you're needing and I'll get on it.
```
Char count: ~140.

### Variant B
```
Hey {{contact.first_name}}, no rush — whenever you have a minute, let me know what's going on and I'll send over a quote.
```
Char count: ~115.

---

## QF-001 — Quote Follow-up Day 1

**Trigger:** Workflow `Quote Follow-up Drip`, 24 hours after entering Quoted stage, only if no reply.
**Compliance footer:** NO.

### Variant A
```
Hi {{contact.first_name}}, just checking — did the quote come through OK? Happy to walk through any of it.
```
Char count: ~105.

### Variant B
```
{{contact.first_name}}, sent over the quote yesterday for {{opportunity.job_type}}. Any questions on it?
```
Char count: ~95.

### Variant C
```
Hey {{contact.first_name}} — wanted to make sure that quote landed in your inbox. Sometimes they get filtered. Let me know if I should re-send.
```
Char count: ~135.

---

## QF-002 — Quote Follow-up Day 3

**Trigger:** Workflow `Quote Follow-up Drip`, day 3, no reply.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, no rush on a decision — just want to make sure I'm here if you have questions. Happy to tweak the quote if anything didn't fit.
```
Char count: ~145.

### Variant B (when financing applies)
```
Hi {{contact.first_name}}, forgot to mention — we do offer financing on jobs over ${{custom_values.financing_threshold}}. Worth a look if it helps. Here's the info: {{custom_values.financing_link}}
```
Char count: ~190.

### Variant C
```
{{contact.first_name}}, still happy to do that {{opportunity.job_type}} for you whenever you're ready. Schedule's been filling up but I can hold a slot if you want.
```
Char count: ~155.

---

## QF-003 — Quote Follow-up Day 7

**Trigger:** Workflow `Quote Follow-up Drip`, day 7, no reply.
**Compliance footer:** NO.

### Variant A (last touch before marking lost)
```
Hi {{contact.first_name}}, last note from me on this one. If you went with someone else, no worries — just let me know so I can take you off my list. Otherwise I'm here when you're ready.
```
Char count: ~190.

### Variant B
```
{{contact.first_name}}, going to assume you're set unless I hear back. Door's always open if you want to revisit.
```
Char count: ~110.

---

## APT-001 — Appointment Confirmation (booked)

**Trigger:** Workflow `Appointment Confirmation + Reminders`, fires immediately on entering Scheduled stage.
**Compliance footer:** NO (already in conversation by this point).

### Variant A
```
{{contact.first_name}}, you're on the calendar for {{opportunity.scheduled_date}} between {{opportunity.scheduled_time_window}}. Reply if anything changes.
```
Char count: ~150.

### Variant B
```
Confirmed — we'll see you {{opportunity.scheduled_date}}, {{opportunity.scheduled_time_window}}. Address we have: {{contact.service_address}}. Let me know if that's wrong.
```
Char count: ~165.

---

## APT-002 — 24h Reminder

**Trigger:** Workflow `Appointment Confirmation + Reminders`, 24h before scheduled time.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, reminder — we're coming by tomorrow {{opportunity.scheduled_time_window}}. Reply C to confirm or R to reschedule.
```
Char count: ~135.

### Variant B
```
Hey {{contact.first_name}}, just a heads up — we're scheduled for tomorrow at {{contact.service_address}}, {{opportunity.scheduled_time_window}}. Anything I should know before we head out?
```
Char count: ~190.

---

## APT-003 — 2h Reminder

**Trigger:** Workflow `Appointment Confirmation + Reminders`, 2h before scheduled time.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, we're on track for today, {{opportunity.scheduled_time_window}}. Make sure {{tech_assigned}} has access when he gets there.
```
Char count: ~140.

### Variant B
```
Heads up {{contact.first_name}} — heading your way in a couple hours. {{opportunity.scheduled_time_window}}.
```
Char count: ~100.

---

## APT-004 — Tech On The Way (15 min out)

**Trigger:** Manual action by dispatcher, OR workflow trigger when tech "starts route" in field app. Fires ~15 min before arrival.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, {{tech_assigned}} is about 15 min out. Driving a {{tech_vehicle}}.
```
Char count: ~85. Uses the optional opportunity-level `Tech Vehicle` custom field (see `custom-fields.md`). The workflow checks if `Tech Vehicle` is set; if not, it skips to Variant B automatically.

### Variant B
```
{{contact.first_name}}, {{tech_assigned}} is on the way and should be there in 15.
```
Char count: ~75.

### Variant C (no tech name, generic)
```
Heads up — we're about 15 minutes out. See you shortly.
```
Char count: ~55.

---

## COMP-001 — Job Complete Acknowledgment

**Trigger:** Workflow `Job Complete -> Review Request`, fires immediately on entering Completed stage.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, all wrapped up. Thanks for the work. {{custom_values.service_warranty_text}} I'll send a follow-up in a bit.
```
Char count: ~135.

### Variant B
```
All done at {{contact.service_address}}. {{custom_values.service_warranty_text}} Reach out anytime — {{custom_values.business_phone}}.
```
Char count: ~140.

---

## REV-001 — Review Request (2h after job complete)

**Trigger:** Workflow `Job Complete -> Review Request`, 2 hours after entering Completed stage.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, if today went well, would you mind leaving a quick Google review? Means a lot to a small shop. {{custom_values.review_link}}
```
Char count: ~150.

### Variant B (more personal)
```
{{contact.first_name}} — {{owner_name}} here. If you'd take 30 seconds to leave a Google review, it really helps us out. {{custom_values.review_link}}
```
Char count: ~155.

### Variant C (humbler)
```
{{contact.first_name}}, hope everything looks good. If you've got a minute, a Google review goes a long way for a small business: {{custom_values.review_link}}
```
Char count: ~165.

---

## REV-002 — Review Reminder (3 days later, no review)

**Trigger:** Workflow `Job Complete -> Review Request`, day 3, only if `Review Left` = false.
**Compliance footer:** NO.

### Variant A
```
{{contact.first_name}}, no pressure on the review — last nudge from me. {{custom_values.review_link}}
```
Char count: ~100.

### Variant B
```
Hey {{contact.first_name}}, swinging back to ask one more time — if the job went well, a quick Google review really helps: {{custom_values.review_link}}
```
Char count: ~155.

---

## REACT-001 — 90-Day Reactivation

**Trigger:** Workflow `90-Day Reactivation`, fires 90 days after `Completion Date` for `status:won` contacts.
**Compliance footer:** NO (still considered same conversation chain in most cases; if MMS/long gap, footer may be required — confirm with carrier).

### Variant A (general)
```
{{contact.first_name}}, {{owner_name}} from {{custom_values.business_name}}. Been a few months — everything still running good?
```
Char count: ~125.

### Variant B (HVAC-specific)
```
Hi {{contact.first_name}}, {{owner_name}} here. Been a bit since we did your {{opportunity.job_type}}. Anything acting up before the season changes?
```
Char count: ~150.

### Variant C (asks for referral)
```
{{contact.first_name}}, hope all's good on the {{opportunity.job_type}}. If you know anyone else who needs work like that, send them my way.
```
Char count: ~140.

---

## REACT-002 — Annual Maintenance Reminder

**Trigger:** Workflow `90-Day Reactivation`, seasonal sub-branch. Fires per-trade at the right season.
**Compliance footer:** NO.

### Variant A — HVAC fall tuneup
```
{{contact.first_name}}, fall tuneup season. We're running {{custom_values.seasonal_tuneup_offer}} for past customers. Want me to put you on the list?
```
Char count: ~150.

### Variant B — HVAC spring/AC
```
Hi {{contact.first_name}}, before the heat hits — want me to swing by and check the AC? {{custom_values.seasonal_tuneup_offer}} for our customers.
```
Char count: ~150.

### Variant C — Roofing post-storm / annual check
```
{{contact.first_name}}, {{owner_name}} from {{custom_values.business_name}}. Been about a year — happy to do a quick roof check, no charge if you want one.
```
Char count: ~155.

### Variant D — Septic pumping cycle
```
{{contact.first_name}}, you're due for a septic pump if we're on the typical 3-year cycle. Want me to get you on the schedule?
```
Char count: ~130.

---

## Trade-specific copy notes

**Callout — copy varies by trade:**

- **HVAC** uses seasonal language (spring, fall, before-the-season). REACT-002 has spring and fall variants.
- **Roofing** uses storm-driven and annual-inspection language. Avoid "tuneup" (not a roofing word).
- **Septic** uses pumping-cycle language (typically 3-year intervals).
- **Asphalt / concrete** rarely uses REACT-002 — driveways are 10–20 year jobs. Stick with REACT-001 for referral asks.
- **Electric** uses safety-driven language ("panel inspection") rather than seasonal.
- **Fence** is mostly one-and-done; REACT-001 only.

When customizing per-client, swap the body text but keep the trigger and template ID the same — workflows reference the ID, not the copy.

## Char count cheat sheet

GSM-7 encoding (no special chars):
- 1 segment: 0–160 chars
- 2 segments: 161–306 chars (each segment is 153 chars due to header overhead)
- 3 segments: 307–459 chars

If a template uses any character outside GSM-7 (curly quotes, em dash, etc.), the limits drop to 70/134/201. Templates above are written in plain ASCII to avoid this.
