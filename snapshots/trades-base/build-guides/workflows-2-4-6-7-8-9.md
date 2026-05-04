# Trades-Base Workflow Build Guide — Workflows 2, 4, 6, 7, 8, 9

Operator-facing rebuild guide for the Trades-Base snapshot workflows. One UI action per numbered step. All template bodies are inlined; no ID-only references. ASCII flowcharts for branching.

Companion doc: `workflows-1-3-5.md` (Agent A) covers the remaining customer-facing flows.

Manifest reference (live IDs):
- Pipeline `Jobs` id: `IxxnY72brmfhyp0vfcmx`
- Stage IDs:
  - New Lead: `bbaf184b-54e6-42c3-9bca-0d7a8926b6e9`
  - Contacted: `f9234cff-d549-4193-9044-c562a60722b2`
  - Quoted: `a4ef3bc6-ae38-45ac-b2a6-0c93835e0682`
  - Scheduled: `d024ecde-77aa-48b8-b8a2-072debe55fa7`
  - In Progress: `adb3b34b-a725-43ed-8471-d102ab678252`
  - Completed: `2ea5a3ea-a795-4a1e-b76d-05b7c54a80f2`
  - Review Requested: `df660633-b51f-48bb-817a-5a353946eb71`

Field IDs and custom-value IDs are cited per workflow.

---

## Workflow 2: New Lead Intake

### 1. Header

- **Workflow name (in GHL):** `WF-002 New Lead Intake`
- **Internal ID:** WF-002
- **Goal:** Acknowledge every inbound lead within minutes, gather missing info if needed, and create the opportunity. Escalate to owner if the lead stalls past 30 minutes; cool the lead off after 72 hours of silence.
- **Status on import:** Draft. Publish only after smoke test (see deploy checklist).

### 2. Pre-build checklist

Confirm these exist before building (cite manifest IDs):

- Pipeline `Jobs` id `IxxnY72brmfhyp0vfcmx`
- Pipeline stage `New Lead` id `bbaf184b-54e6-42c3-9bca-0d7a8926b6e9`
- Contact custom field `Lead Source` id `URSIuPp6TNy7xZiiR3tB`
- Contact custom field `Service Address` id `s2qDkdR9YDzs6TamD3cY`
- Contact custom field `Preferred Contact Method` id `lrGGkKLfVsgBdISJvqUM`
- Opportunity custom field `Job Type` id `FVLoCzMXuWcKGyWrxUJF`
- Custom values:
  - `business_name` id `rQhoyhCWKhZKdb2oYwQM`
  - `owner_name` id `ihX5DowD8vG3PXhIfXTv`
  - `dispatch_email` id `xMWYXdi55bYdZ11D8gbh`
  - `owner_phone` id `raIefPh7GCXX3XxxxClw`
  - `compliance_sms_footer` id `XGjFIRFnEc1ys5ULTQNP`
  - `compliance_first_message_check_enabled` id `YES5e4qJSSFL8d96VDqt`
- Tags (must exist): `stage:new-lead`, `priority:hot`, `priority:cold`, `lead:duplicate-of-existing` (create at first use), `compliance:initial-sms-sent` (helper tag, create at first use), `source:gbp`, `source:website`, `source:facebook`, `source:phone`, `source:referral`, `source:walk-in`, `source:yard-sign`, `source:repeat`, `source:other`
- Templates referenced: NEW-001 (A/B/C), NEW-002 (A/B). Bodies inlined in the steps below.

### 3. Step-by-step UI build

Open Settings -> Automation -> Workflows -> "+ Create Workflow" -> "Start from scratch" -> name `WF-002 New Lead Intake` -> Save.

#### Trigger

1. Click the trigger node (top of canvas). Choose `Add New Workflow Trigger`.
2. Pick trigger type `Contact Created`.
3. Add filter `Has Tag` is one of: `source:gbp`, `source:website`, `source:facebook`, `source:phone`, `source:referral`, `source:walk-in`, `source:yard-sign`, `source:repeat`, `source:other`. (In GHL UI: select "any of these tags" multi-pick.)
4. Add filter `DND - SMS` is `false`. (verify label, approximately "DND for SMS = No")
5. Save trigger.

#### Body actions

6. Click "+" below trigger -> `Add Tag` -> select `stage:new-lead`. Save.
7. Click "+" -> `If/Else` (Filter). Branch label: `Repeat customer?`. Condition: `Contact has tag` is one of `status:won`, `status:repeat`. Save. Two paths now exist: YES (repeat) and NO (default).

##### Path NO (default new lead)

8. On NO path, click "+" -> `If/Else`. Branch label: `Duplicate contact?`. Condition: contact has tag `lead:duplicate-of-existing`. Save.
9. On NO -> NO (default new lead, not a duplicate), click "+" -> `Create Opportunity`. Configure:
   - Pipeline: `Jobs`
   - Stage: `New Lead`
   - Opportunity name: `{{contact.first_name}} {{contact.last_name}} - new inquiry`
   - Status: `Open`
   - Source: `{{contact.lead_source}}` (mapped from contact's `Lead Source` field id `URSIuPp6TNy7xZiiR3tB`)
   - Save.
10. Click "+" -> `If/Else`. Branch label: `Form captured details?`. Condition: `Service Address` is not empty AND `Job Type` is not empty (verify both empty checks are AND-combined in the UI; if not, nest the second filter).
11. On YES path of step 10 (form captured details): click "+" -> `Send SMS`. Body (NEW-001 Variant C):
    ```
    Hi {{contact.first_name}}, {{custom_values.owner_name}} from {{custom_values.business_name}}. Got your request about {{opportunity.job_type}} at {{contact.service_address}}. I'll have a quote over to you shortly.

    Reply STOP to opt out. HELP for help.
    ```
    Save. (Footer hard-appended here because this is the first outbound SMS — see appendix on compliance.)
12. After the send, click "+" -> `Add Tag` -> `compliance:initial-sms-sent`. Save.
13. Skip ahead to step 17 (rejoin main wait).
14. On NO path of step 10 (form did NOT capture details): click "+" -> `Send SMS`. Body (NEW-001 Variant A):
    ```
    Hi {{contact.first_name}}, this is {{custom_values.owner_name}} at {{custom_values.business_name}}. Got your message. What address are we looking at and what's going on?

    Reply STOP to opt out. HELP for help.
    ```
    Save.
15. Click "+" -> `Add Tag` -> `compliance:initial-sms-sent`. Save.
16. Rejoin: both branches of step 10 funnel into step 17.
17. Click "+" -> `Wait` -> "Wait Time" -> `30 minutes`. Save.
18. Click "+" -> `If/Else`. Branch label: `Did contact reply or did staff log activity?`. Condition: `Contact Replied` (any channel) within last 30 min OR `Last Outbound Activity By User` within last 30 min. (verify label, approximately "Has Replied" in GHL filter list. If exact label is missing, use `Has Inbound Message` since trigger fire.)
19. On YES path: click "+" -> `End workflow / End this branch`. Save. Add note: "Human took over — exit clean."
20. On NO path: click "+" -> `Send SMS`. Body (NEW-002 Variant A):
    ```
    {{contact.first_name}}, just want to make sure my last message came through. When you get a sec, shoot me back what you're needing and I'll get on it.
    ```
    (No footer — continuing conversation.) Save.
21. Click "+" -> `Wait` -> `24 hours`. Save.
22. Click "+" -> `If/Else`. Same condition as step 18 but window = 24 hours.
23. On YES: `End this branch`.
24. On NO: click "+" -> `Add Tag` -> `priority:hot`. Save.
25. Click "+" -> `Send Internal Notification` -> `Email`. To: `{{custom_values.dispatch_email}}`. Subject: `Stalled new lead: {{contact.first_name}}`. Body:
    ```
    {{contact.first_name}} {{contact.last_name}} reached out 24 hours ago and hasn't replied to either of our follow-ups.

    Phone: {{contact.phone}}
    Source: {{contact.lead_source}}
    Tags: {{contact.tags}}

    Pick this one up manually.
    ```
    Save.
26. Click "+" -> `Send SMS` (internal). To: `{{custom_values.owner_phone}}`. Body: `Stalled new lead: {{contact.first_name}} ({{contact.phone}}). 24h no reply.` Save. (Internal SMS — does not trigger compliance footer logic.)
27. Click "+" -> `Wait` -> `48 hours`. Save.
28. Click "+" -> `If/Else`. Same reply/activity check as step 18, window = 48 hours.
29. On YES: `End this branch`.
30. On NO: click "+" -> `Remove Tag` -> `priority:hot`. Save.
31. Click "+" -> `Add Tag` -> `priority:cold`. Save.
32. Click "+" -> `End workflow`. Save.

##### Path YES of step 8 (Duplicate contact)

33. From step 8 YES (duplicate), click "+" -> `Send SMS`. Body:
    ```
    Hi {{contact.first_name}}, {{custom_values.owner_name}} here. Looks like we may have spoken before. What's going on this time?
    ```
    Save.
34. Click "+" -> `End workflow`. Save. (Skip the multi-day drip — handed off mentally.)

##### Path YES of step 7 (Repeat customer)

35. From step 7 YES (repeat), click "+" -> `Send SMS`. Body (uses repeat-customer greeting per `tone_greeting_repeat`):
    ```
    Hi {{contact.first_name}}, {{custom_values.owner_name}} here. Saw you reached out — what do you need this time?
    ```
    Save.
36. Click "+" -> `Create Opportunity`. Pipeline `Jobs`, Stage `New Lead`, Source `Repeat`. Save.
37. Click "+" -> `End workflow`. Save. (Repeat customers skip NEW-002 entirely per spec.)

#### Save and publish

38. Top right: click `Save`, then in Settings tab toggle to `Publish` only after running the test plan.

### 4. Branches and waits diagram

```
[Contact Created with source:* tag, DND-SMS=false]
                  |
        [Add tag stage:new-lead]
                  |
        [If repeat customer? status:won OR status:repeat]
              /             \
            YES              NO
             |                |
    [Repeat SMS]       [If duplicate contact? lead:duplicate-of-existing]
             |               /          \
           [End]           YES           NO (new)
                            |             |
                  [Duplicate SMS]   [Create Opportunity New Lead]
                            |             |
                          [End]    [If form captured details?]
                                          /              \
                                        YES               NO
                                         |                 |
                                  [Send NEW-001 C]   [Send NEW-001 A]
                                         |                 |
                                  [Tag compliance:initial-sms-sent]
                                          \              /
                                           [Wait 30 min]
                                                |
                                  [If reply OR staff activity?]
                                            /          \
                                          YES           NO
                                           |             |
                                         [End]    [Send NEW-002 A]
                                                       |
                                                [Wait 24 hours]
                                                       |
                                          [If reply OR staff activity?]
                                                  /          \
                                                YES           NO
                                                 |             |
                                               [End]   [Add priority:hot]
                                                              |
                                                  [Internal email + SMS]
                                                              |
                                                       [Wait 48 hours]
                                                              |
                                              [If reply OR staff activity?]
                                                        /          \
                                                      YES           NO
                                                       |             |
                                                     [End]   [Remove priority:hot]
                                                                    |
                                                            [Add priority:cold]
                                                                    |
                                                                  [End]
```

### 5. Edge cases and step coverage

- **Form spam (no name, garbage phone):** Trigger filter "DND - SMS = false" plus a manual or pre-trigger validation on form length. Recommend gating the source form with reCAPTCHA upstream — workflow itself does not validate. Step 1 trigger filter is the only line of defense in-workflow.
- **Duplicate contact:** Step 8 If/Else gates on `lead:duplicate-of-existing` tag (set externally by a contact-merge or import-dedupe script, not by this workflow). Step 33 sends the shorter follow-up and exits at step 34 — bypasses the full drip.
- **Repeat customer:** Step 7 If/Else routes via `status:won` / `status:repeat`. Step 35 sends the personal greeting; step 37 ends. NEW-002 is skipped per spec.
- **Customer replies STOP:** GHL native opt-out flips automatically at the carrier level. No further SMS sends from this workflow because subsequent send nodes inherit the contact's `DND - SMS` flag. Internal email at step 25 still fires on the no-response path because the gate is reply/activity, not opt-out.
- **Customer replies anything else:** Step 18 / step 22 / step 28 If/Else nodes catch this and end the branch.
- **Opportunity moved past New Lead manually:** Add a workflow-level Exit Condition (Settings tab) — see section 7.
- **Same-second double-fire (form double-submit):** GHL workflow re-entry rule prevents double-fire if "Allow re-entry" is set to "No" — see section 8.

### 6. Test plan

Use a test contact with a phone number you control (your own cell on a test SIM is ideal).

1. Create a test contact via web form with `source:website` tag, no service address, no job type. Verify NEW-001 Variant A arrives within 60 seconds with footer.
2. Wait 30 minutes. Do not reply. Verify NEW-002 Variant A arrives.
3. Wait 24 hours. Verify internal email to dispatch and internal SMS to owner phone fire. Verify `priority:hot` is on the contact.
4. Wait another 48 hours (total 72h). Verify `priority:hot` is removed and `priority:cold` is added. Verify workflow shows `Completed` for that contact.
5. Repeat with a contact tagged `status:won` — verify the repeat path fires and workflow ends after step 37.
6. Repeat with a contact tagged `lead:duplicate-of-existing` — verify duplicate SMS and end at step 34.
7. Stop test: reply STOP from your test phone. Confirm `DND - SMS` flips and no further SMS sends.

### 7. Exit conditions configured

In Settings tab of the workflow, add:

- Exit on stage move: `Opportunity stage` is one of `Contacted`, `Quoted`, `Scheduled`, `In Progress`, `Completed`, `Review Requested` -> `Exit workflow`.
- Exit on status: `Opportunity status` is `won` OR `lost` OR `abandoned` -> `Exit`.
- Exit on inbound reply: `Contact replied` -> `Exit` (this is the universal "human took over" signal — already handled in-line via If/Else nodes, but adding as a workflow exit gives belt-and-suspenders coverage).
- Exit on STOP: `Contact tag added` `status:dnc-sms` -> `Exit SMS portion only`. (Internal email alerts continue — they're staff-facing.)

### 8. Settings tab configuration

- **Allow re-entry:** `No`. Prevents double-enrollment on form double-submit.
- **Stop on response:** `Yes` for SMS sends; the in-line If/Else nodes are the primary handoff but the global flag is a safety net.
- **Quiet hours:** `9 PM - 8 AM client local`. SMS sends queue and fire at 8 AM. Internal alerts (steps 25, 26) bypass quiet hours.
- **Time windows:** No additional time-window restriction (leads come in 24/7; quiet hours handle nighttime).
- **Timezone:** Sub-account timezone (set during onboarding).

---

## Workflow 4: Appointment Confirmation + Reminders

### 1. Header

- **Workflow name:** `WF-004 Appointment Confirmation + Reminders`
- **Internal ID:** WF-004
- **Goal:** Confirm a booked job, then remind the customer at 24h and 2h, then alert when the tech is en route.
- **Status on import:** Draft.

### 2. Pre-build checklist

- Pipeline `Jobs` id `IxxnY72brmfhyp0vfcmx`
- Pipeline stage `Scheduled` id `d024ecde-77aa-48b8-b8a2-072debe55fa7`
- Stage `In Progress` id `adb3b34b-a725-43ed-8471-d102ab678252` (used in exit conditions)
- Stage `Completed` id `2ea5a3ea-a795-4a1e-b76d-05b7c54a80f2` (exit condition)
- Opportunity custom field `Scheduled Date` id `Vwxeb0URgHKPgw32tW8G`
- Opportunity custom field `Scheduled Time Window` id `eXwaj1oP3jvisx1BSgya`
- Opportunity custom field `Tech Assigned` id `BeMRyeXLOV2hxvjTBLQX`
- Opportunity custom field `Tech Vehicle` id `0BK9cMCx8ldwFBOewP4t`
- Contact custom field `Service Address` id `s2qDkdR9YDzs6TamD3cY`
- Custom values: `business_name`, `owner_name`, `business_phone` (id `Rmxgj5pF6lJy53sjYahn`), `dispatch_email`
- Tags: `apt:confirmed`, `apt:reschedule-requested`, `apt:reminder-sent` (guard tag, create at first use)
- Templates referenced: APT-001 A, APT-002 A, APT-003 A, APT-004 A/B/C, EMAIL-APT-001. Bodies inlined below.

### 3. Step-by-step UI build

Settings -> Automation -> Workflows -> "+ Create Workflow" -> name `WF-004 Appointment Confirmation + Reminders` -> Save.

#### Trigger

1. Trigger type: `Pipeline Stage Changed`.
2. Pipeline: `Jobs`. To stage: `Scheduled`. From stage: any.
3. Add filter `DND - SMS` is `false`.
4. Add filter `Scheduled Date` is in the future. (verify label, approximately "Custom Field {Scheduled Date} > today")
5. Add filter `Has Tag` does not include `apt:reminder-sent` (guard against re-fire on rescheduled stage transitions).
6. Save.

#### Body actions

7. Click "+" -> `Add Tag` -> `apt:reminder-sent`. Save. (First action so guard is set immediately.)
8. Click "+" -> `Send SMS`. Body (APT-001 Variant A):
   ```
   {{contact.first_name}}, you're on the calendar for {{opportunity.scheduled_date}} between {{opportunity.scheduled_time_window}}. Reply if anything changes.
   ```
   Save.
9. Click "+" -> `Send Email`. From: `{{custom_values.owner_name}} at {{custom_values.business_name}}`. Reply-to: `{{custom_values.business_email}}`. Subject: `Confirmed for {{opportunity.scheduled_date}}`. Preheader: `Details below — reply if anything needs to change.`. Body (EMAIL-APT-001):
   ```
   Hi {{contact.first_name}},

   You're confirmed.

   - Date: {{opportunity.scheduled_date}}
   - Time window: {{opportunity.scheduled_time_window}}
   - Address: {{contact.service_address}}
   - What we're doing: {{opportunity.job_type}}

   A couple of things that help us out:

   - Make sure we have access (gate code, parking, dogs put up, etc.)
   - If you have specific questions for the tech, reply here and I'll pass them along
   - Heads up: we'll send a text about 2 hours before, and another when the tech is 15 minutes out

   If anything changes, just reply or call {{custom_values.business_phone}}.

   Thanks,
   {{custom_values.owner_name}}
   {{custom_values.business_name}}
   ```
   Footer auto-appended: `{{custom_values.compliance_email_unsub_html}}`. Save.
10. Click "+" -> `Wait Until` -> mode `Specific date/time relative to a date field` -> field `{{opportunity.scheduled_date}}` -> offset `24 hours before`. Save. (If the appointment is less than 24h away, GHL skips this wait automatically — verified by spec edge case 1.)
11. Click "+" -> `Send SMS`. Body (APT-002 Variant A):
    ```
    {{contact.first_name}}, reminder — we're coming by tomorrow {{opportunity.scheduled_time_window}}. Reply C to confirm or R to reschedule.
    ```
    Save.
12. Click "+" -> `Wait` -> "Wait for reply" -> max wait `12 hours` (so we don't block the 2h reminder). Save.
13. Click "+" -> `If/Else`. Branch label: `Did customer reply with C or R?`. Condition: inbound message body contains `c` (case-insensitive, exact short token) OR `confirm`. Save. Three paths: confirm-match, reschedule-match, no-match.
14. Confirm-match path: click "+" -> `Add Tag` -> `apt:confirmed`. Save. Continue (no end here — we still want the 2h reminder).
15. Click "+" -> jump to step 19 (rejoin pre-2h-reminder).
16. (In parallel If/Else evaluating reschedule:) Add second `If/Else` after step 12, branch label `Reply contains R or reschedule?`. Condition: inbound body matches `r` or `reschedule`. On YES:
17. Click "+" -> `Add Tag` -> `apt:reschedule-requested`. Save.
18. Click "+" -> `Send Internal Notification` -> Email to `{{custom_values.dispatch_email}}`. Subject: `Reschedule requested: {{contact.first_name}}`. Body: `{{contact.first_name}} wants to reschedule the {{opportunity.scheduled_date}} appointment. Phone: {{contact.phone}}.` Save.
19. Click "+" -> `End this branch`. (Human handles from here.)
20. No-match path (no reply OR reply did not match): click "+" -> rejoin main flow at step 21.
21. Click "+" -> `Wait Until` -> field `{{opportunity.scheduled_date}}` -> offset `2 hours before`. Save.
22. Click "+" -> `Send SMS`. Body (APT-003 Variant A):
    ```
    {{contact.first_name}}, we're on track for today, {{opportunity.scheduled_time_window}}. Make sure {{opportunity.tech_assigned}} has access when he gets there.
    ```
    Save.
23. Click "+" -> `Wait` -> mode `Wait for event` -> event: contact tag `tech:dispatched` is added (helper tag — created either by dispatcher manually, or by an inbound webhook from the field tech app). Max wait: until `{{opportunity.scheduled_date}}` plus 2 hours. Save.
24. Click "+" -> `If/Else`. Branch: `Tech Vehicle field set?`. Condition: `Tech Vehicle` is not empty.
25. YES path: click "+" -> `Send SMS`. Body (APT-004 Variant A):
    ```
    {{contact.first_name}}, {{opportunity.tech_assigned}} is about 15 min out. Driving a {{opportunity.tech_vehicle}}.
    ```
    Save. Skip to step 28.
26. NO path: click "+" -> `If/Else`. Branch: `Tech Assigned set?`. Condition: `Tech Assigned` is not empty.
27. YES (assigned, no vehicle) -> `Send SMS`. Body (APT-004 Variant B):
    ```
    {{contact.first_name}}, {{opportunity.tech_assigned}} is on the way and should be there in 15.
    ```
    Save. NO (no tech assigned) -> `Send SMS`. Body (APT-004 Variant C):
    ```
    Heads up — we're about 15 minutes out. See you shortly.
    ```
    Save.
28. Rejoin main flow. Click "+" -> `End workflow`. Save.

#### Save and publish

29. Save. Run test plan before publishing.

### 4. Branches and waits diagram

```
[Stage entered: Scheduled, DND-SMS=false, Scheduled Date in future, no apt:reminder-sent tag]
                  |
        [Add tag apt:reminder-sent]
                  |
        [Send APT-001 SMS] + [Send EMAIL-APT-001] (parallel)
                  |
        [Wait Until: 24h before Scheduled Date]
                  |
        [Send APT-002 SMS]
                  |
        [Wait for reply, max 12h]
                  |
        [If reply matches C/confirm?]
              /             \
             YES              NO (or no reply)
              |                |
       [Add apt:confirmed]   [If reply matches R/reschedule?]
              |                /          \
        (continue)            YES          NO
                               |            |
                       [Add apt:reschedule-requested]
                               |            |
                       [Internal email]    (continue)
                               |
                             [End branch]
                                            |
                               [Wait Until: 2h before Scheduled Date]
                                            |
                                  [Send APT-003 SMS]
                                            |
                          [Wait for tech:dispatched tag, max +2h post-scheduled]
                                            |
                          [If Tech Vehicle set?]
                                /          \
                              YES            NO
                               |              |
                       [APT-004 A]    [If Tech Assigned set?]
                               |        /              \
                               |      YES               NO
                               |       |                 |
                               |  [APT-004 B]      [APT-004 C]
                                \      |              /
                                 \     |             /
                                   [End workflow]
```

### 5. Edge cases and step coverage

- **Same-day scheduled job (less than 24h away):** Step 10 wait-until-24h-before resolves to a past time and GHL skips it. Step 11 still fires immediately. Step 21 wait-until-2h-before resolves correctly relative to scheduled date.
- **Reschedule via human moving Scheduled Date:** Step 5 trigger filter excludes contacts already tagged `apt:reminder-sent` so the workflow does not double-fire. To re-arm, dispatcher manually removes that tag (document in ops runbook). Wait-until nodes in steps 10 and 21 do not auto-recompute when a date field changes mid-workflow — known GHL limitation.
- **No tech assigned:** Step 26-27 cascade. Variant C catches the case.
- **Tech Vehicle set but Tech Assigned empty:** Edge case not specified. Step 24 YES path uses `{{opportunity.tech_assigned}}` which would render empty — recommend adding a guard. For now, document as "ensure Tech Assigned is filled before Tech Vehicle."
- **Customer replies with anything other than C/R:** Step 13 and step 16 both no-match -> step 21 continues. Reply is captured by GHL conversation log; staff can pick up manually. Workflow does not block.
- **Customer replies STOP between APT-001 and APT-002:** GHL DND flag flips; subsequent SMS nodes auto-skip. Email continues unless `status:dnc-email`.
- **Opportunity moved to In Progress / Completed:** Workflow exit (see section 7).

### 6. Test plan

1. Create test opportunity in stage `Quoted`. Move it to `Scheduled` with `Scheduled Date = today + 3 days`, `Scheduled Time Window = 1:00-3:00 PM`, `Tech Assigned = TestTech`, `Tech Vehicle = white Ford F-250`.
2. Verify APT-001 SMS and EMAIL-APT-001 fire within 60 seconds.
3. Manually fast-forward (in GHL test mode, advance the wait timer or change Scheduled Date to "tomorrow" so the 24h-before wait resolves).
4. Verify APT-002 fires.
5. Reply `C` from test phone. Verify `apt:confirmed` is added.
6. Fast-forward to 2h before. Verify APT-003 fires.
7. Manually add tag `tech:dispatched`. Verify APT-004 Variant A fires (since Tech Vehicle is set).
8. Repeat without Tech Vehicle (clear field) -> Variant B.
9. Repeat without Tech Assigned -> Variant C.
10. Repeat reply path with `R` instead of `C` -> verify `apt:reschedule-requested` and internal alert.
11. Stop: reply STOP -> confirm DND flip and no APT-003/004 sent.

### 7. Exit conditions configured

- Exit on stage move: `Opportunity stage` becomes `In Progress`, `Completed`, or `Review Requested` -> `Exit workflow`.
- Exit on status: opportunity status set to `won`, `lost`, or `abandoned` -> `Exit`.
- Exit on cancel reply: inbound message body contains `cancel` -> `Add tag apt:cancelled`, then `Exit`. (Add as a separate workflow trigger guard or as an in-line If/Else after each wait node — recommend in-line at steps 12 and 23 for safety.)
- Exit on STOP: `status:dnc-sms` added -> `Exit SMS portion`.

### 8. Settings tab configuration

- **Allow re-entry:** `Yes if previous run completed`. Same opportunity moving back through Scheduled (e.g., reschedule that bumps the stage out and back) should re-fire — but the `apt:reminder-sent` guard tag prevents the trigger filter from matching unless dispatcher manually clears it.
- **Stop on response:** `No` for the global flag — we want APT-003 and APT-004 to send even if customer replied to APT-002. The reply-aware branching is in-line.
- **Quiet hours:** `9 PM - 7 AM client local`. Wait-until nodes that would resolve into quiet hours queue until 7 AM.
- **Time windows:** No additional restriction.
- **Timezone:** Sub-account timezone.

---

## Workflow 6: Review Reply Auto-Thanks (5-star vs <5-star)

### 1. Header

- **Workflow name:** `WF-006 Review Reply Auto-Thanks`
- **Internal ID:** WF-006
- **Goal:** Acknowledge any review immediately. Thank 5-star reviews publicly via SMS to customer + draft public reply for staff. Alert owner privately on anything below 5 before any public response.
- **Status on import:** Draft.

### 2. Pre-build checklist

- Opportunity custom field `Review Star Rating` id `5cKlOBFVSdIUlDuaL1rX`
- Opportunity custom field `Job Type` id `FVLoCzMXuWcKGyWrxUJF`
- Opportunity custom field `Completion Date` id `HlBNjnti0JeY2ZnTL50C`
- Custom values:
  - `min_review_for_auto_thanks` id `fXexZeK4tFl4OM7KrUQA`
  - `owner_name` id `ihX5DowD8vG3PXhIfXTv`
  - `owner_phone` id `raIefPh7GCXX3XxxxClw`
  - `dispatch_email` id `xMWYXdi55bYdZ11D8gbh`
- Tags: `status:review-left`, `priority:hot`, `review:low` (create at first use)
- Inbound webhook endpoint (set up in step 3 below)
- Templates: inline only (no library entries).

### 3. Webhook setup (do this BEFORE building the workflow)

GHL does not natively poll Google for new reviews. Use Zapier or Make as the bridge.

3a. In GHL: Settings -> Webhooks -> Add Inbound Webhook. Note the URL GHL generates — it will look like `https://services.leadconnectorhq.com/hooks/{location}/inbound/{workflowId}`. Save this URL.

3b. In Zapier (or Make): create a zap that triggers on `Google My Business -> New Review` and POSTs to the URL from 3a. Map the payload:

```json
{
  "contact_id": "<lookup contact by reviewer name + phone>",
  "review_star_rating": 5,
  "review_text": "<review body>",
  "reviewer_name": "<from Google>"
}
```

3c. The contact lookup is the hard part — Zapier needs to call GHL's `Search Contacts` API by reviewer name (best effort) and pass the matched `contact_id`. If no match, pass a placeholder `unknown` and the workflow will alert the owner with reviewer name only (no SMS to customer).

3d. The webhook trigger in GHL maps `review_star_rating` and `review_text` to the matched contact's most recent opportunity (`Review Star Rating` field and a temporary `review_text` workflow variable).

### 4. Step-by-step UI build

Settings -> Automation -> Workflows -> "+ Create Workflow" -> name `WF-006 Review Reply Auto-Thanks` -> Save.

#### Trigger

1. Trigger type: `Inbound Webhook`. Endpoint URL: paste the URL from step 3a.
2. Map incoming payload fields:
   - `contact_id` -> contact lookup
   - `review_star_rating` -> opportunity custom field `Review Star Rating`
   - `review_text` -> workflow variable `review_text`
3. No filter on the trigger.
4. Save.

#### Body actions

5. Click "+" -> `If/Else`. Branch label: `Star rating >= threshold?`. Condition: `Review Star Rating` >= `{{custom_values.min_review_for_auto_thanks}}`. Save. (GHL filter UI: `Custom Field {Review Star Rating}` greater than or equal to the custom value reference. If the UI does not allow custom-value-as-number, hard-code `5` and document the override limitation.)

##### Path A — 5-star auto-thanks (YES branch)

6. Click "+" -> `Send SMS`. Body:
   ```
   {{contact.first_name}}, just saw your review. Means a lot - thank you.
   - {{custom_values.owner_name}}
   ```
   (Plain ASCII hyphens — both the inline em-dash and the signature en-dash were swapped to keep the SMS GSM-7 single-segment.) Save.
7. Click "+" -> `Create Task`. Assigned to: `Owner` (location's primary user). Title: `Post public reply to {{contact.first_name}}'s review`. Description (this is the suggested public reply body for staff to copy-paste into Google Business Profile):
   ```
   Suggested reply body:

   Thanks {{contact.first_name}}! Glad we could help with the {{opportunity.job_type}}. Appreciate you taking the time to leave a review.
   ```
   Due date: today + 24 hours. Save.
8. Click "+" -> `Add Tag` -> `status:review-left`. Save.
9. Click "+" -> `End workflow`. Save.

##### Path B — Less than 5-star (NO branch)

10. Click "+" -> `Send Internal Notification` -> SMS to `{{custom_values.owner_phone}}`. Body:
    ```
    Low review alert: {{contact.first_name}} left {{opportunity.review_star_rating}} stars. Job: {{opportunity.job_type}}, completed {{opportunity.completion_date}}. Excerpt: "{{review_text}}".
    ```
    Save.
11. Click "+" -> `Send Internal Notification` -> Email to `{{custom_values.dispatch_email}}`. Subject: `Low review alert: {{contact.first_name}} left {{opportunity.review_star_rating}} stars`. Body:
    ```
    Customer: {{contact.first_name}} {{contact.last_name}}
    Phone: {{contact.phone}}
    Email: {{contact.email}}
    Job: {{opportunity.job_type}}
    Completed: {{opportunity.completion_date}}
    Star rating: {{opportunity.review_star_rating}}

    Review excerpt:
    "{{review_text}}"

    Action: Owner to call customer before any public response. Do not auto-reply.
    ```
    Save.
12. Click "+" -> `Create Task`. Assigned to: `Owner`. Title: `Respond to {{contact.first_name}}'s {{opportunity.review_star_rating}}-star review`. Description: `Call customer first. Compose thoughtful public reply only after offline conversation.` Due: today + 24 hours. Priority: High. Save.
13. Click "+" -> `Add Tag` -> `status:review-left`. Save.
14. Click "+" -> `Add Tag` -> `priority:hot`. Save.
15. Click "+" -> `Add Tag` -> `review:low`. Save.
16. Click "+" -> `End workflow`. Save.

### 5. Branches and waits diagram

```
[Inbound webhook: review payload received]
                  |
       [Map review_star_rating to opp field]
                  |
       [If Review Star Rating >= min_review_for_auto_thanks (default 5)?]
                /                      \
             YES (Path A)              NO (Path B)
              |                          |
       [Send thanks SMS]          [Internal SMS to owner]
              |                          |
       [Create draft reply task]  [Internal email to dispatch]
              |                          |
       [Add status:review-left]   [Create task: respond to review]
              |                          |
            [End]                 [Add status:review-left]
                                         |
                                  [Add priority:hot]
                                         |
                                  [Add review:low]
                                         |
                                       [End]
```

### 6. Edge cases and step coverage

- **Spam reviews / no contact match:** Zapier passes `contact_id = unknown`. The trigger maps the rating to a placeholder system contact. Path B internal alerts still fire (owner sees reviewer name in payload via `review_text` field). Path A SMS step 6 will not send because the placeholder contact has no phone. Document in ops runbook: spam reviews surface only via owner email.
- **Review left without prior workflow ask:** Workflow still fires on webhook regardless of upstream. Path A or B as appropriate.
- **Threshold misconfiguration:** If `min_review_for_auto_thanks` is empty, the If/Else evaluates to false-by-default and routes everything to Path B. Conservative failure mode (no false thanks).
- **Customer replies STOP after Path A SMS:** GHL DND flips. Workflow has already completed; no further sends.
- **Multiple reviews from same customer over time:** Each webhook fires the workflow fresh. No re-entry guard needed. `status:review-left` accumulates as a one-time additive tag — no harm.
- **Star rating threshold change client-by-client:** Step 5 condition reads `{{custom_values.min_review_for_auto_thanks}}`. Some clients set 4 instead of 5. No workflow edit needed.

### 7. Test plan

1. Create a test contact with a phone number you control. Create an opportunity with `Job Type = test job`, `Completion Date = today`.
2. Use a tool like Postman to POST to the webhook URL with `{"contact_id": "<test contact id>", "review_star_rating": 5, "review_text": "Great service!"}`.
3. Verify Path A: SMS arrives on test phone, task is created on owner, `status:review-left` is on contact.
4. POST again with `review_star_rating: 3`. Verify Path B: internal SMS to owner phone, internal email to dispatch, task created, three tags added (`status:review-left`, `priority:hot`, `review:low`).
5. Test spam path: POST with `contact_id: unknown`. Verify Path B fires but customer-facing SMS does not (no valid contact phone).
6. Modify `min_review_for_auto_thanks` to 4. POST a 4-star review. Verify Path A fires.

### 8. Exit conditions configured

- No mid-flow exits — workflow is single-pass and always completes.
- Workflow-level: `Allow re-entry: Yes` because each new review is a fresh event.

### 9. Settings tab configuration

- **Allow re-entry:** `Yes`. Each webhook fire is its own run.
- **Stop on response:** `No`. Customer reply to the thanks SMS does not need to halt anything.
- **Quiet hours:** `None`. Reviews can come in at any hour and we want owner alerts immediately. Customer-facing thanks SMS in Path A respects sub-account default quiet hours (set globally to 9 PM - 8 AM if the client wants).
- **Time windows:** None.
- **Timezone:** Sub-account timezone.

---

## Workflow 7: 90-Day Reactivation

### 1. Header

- **Workflow name (parent):** `WF-007 90-Day Reactivation`
- **Sub-workflows:** `WF-007a HVAC Fall`, `WF-007b HVAC Spring`, `WF-007c Roofing Annual`, `WF-007d Septic 3-Year`
- **Internal ID:** WF-007 (and child IDs)
- **Goal:** Re-engage past customers at 90 days after job completion. Hand seasonal-trade customers off to per-trade child workflows that fire at the right time of year.
- **Status on import:** Draft.

### 2. Pre-build checklist

- Pipeline `Jobs` id `IxxnY72brmfhyp0vfcmx`
- Opportunity custom field `Completion Date` id `HlBNjnti0JeY2ZnTL50C`
- Opportunity custom field `Job Type` id `FVLoCzMXuWcKGyWrxUJF`
- Contact custom field `Trade Type` id `4TpCCk3qg6Mrwi2rM2Xy`
- Contact custom field `Preferred Contact Method` id `lrGGkKLfVsgBdISJvqUM`
- Contact custom field `Last Contact Date` id `IjxU2u9pH1YkATtyxi2l`
- Custom values:
  - `owner_name`, `business_name`
  - `seasonal_tuneup_offer` id `VLDmuoBarMmg8k3MfmiN`
  - `booking_link` id `q4SQ5jvUit7XnRCTypm9`
- Tags: `status:won`, `status:lost`, `priority:cold`, `priority:nurture`, `trade:hvac`, `trade:roofing`, `trade:septic`, `trade:asphalt`, `trade:fence`, `trade:concrete`, `trade:electric`, `trade:other`, `seasonal:fall-tuneup`, `seasonal:spring-tuneup`
- Templates: REACT-001 A/B/C, REACT-002 A/B/C/D, EMAIL-REACT-002 (HVAC fall, HVAC spring, Roofing, Septic). Bodies inlined.

### 3. Date-arithmetic limitation (read first)

GHL date filters support:
- `is exactly N days ago`
- `is between A and B days ago` (preferred for timezone safety)
- `is between A and B days from today` (future)

For "exactly 90 days ago," use `between 89 and 91 days ago` to absorb timezone drift. The daily 10 AM trigger plus a 3-day window means a contact can be picked up at most once per cycle (re-entry guard tag prevents double-fire).

For seasonal date windows (e.g., HVAC fall = Aug 15 - Sep 30), use a `Date Field` filter on a synthesized "today" check or a workflow-internal If/Else evaluating month and day. GHL has a `Today's Date` filter in the audience builder; use that.

### 4. Step-by-step UI build — WF-007 (parent: day-90 reactivation)

Settings -> Automation -> Workflows -> "+ Create Workflow" -> name `WF-007 90-Day Reactivation` -> Save.

#### Trigger

1. Trigger type: `Workflow Trigger` -> `Daily Recurring`.
2. Time: `10:00 AM` sub-account timezone.
3. Audience filter (this is GHL's "Trigger Filter" section — applied at fire time):
   - `Has Tag` is one of `status:won` or `status:lost`
   - `DND - SMS` is `false`
   - `Has Tag` does not include `react:90-sent` (re-entry guard)
   - `Opportunity Custom Field {Completion Date}` is between `89 and 91 days ago`
   - `Has open opportunity in Jobs pipeline` is `false` (verify label, approximately "No active opportunity")
4. Save.

#### Body actions

5. Click "+" -> `Add Tag` -> `react:90-sent` (guard against re-entry within the 3-day window). Save.
6. Click "+" -> `If/Else`. Branch label: `Trade?`. Use a multi-branch If/Else with one branch per trade:
   - `trade:hvac`
   - `trade:roofing`
   - all others (default)

##### HVAC branch (uses REACT-001 Variant B)

7. Click "+" -> `If/Else`. Branch: `Preferred Contact Method = SMS or Call?`. Condition: `Preferred Contact Method` in (`SMS`, `Call`).
8. SMS/Call YES path -> `Send SMS`. Body (REACT-001 Variant B):
   ```
   Hi {{contact.first_name}}, {{custom_values.owner_name}} here. Been a bit since we did your {{opportunity.job_type}}. Anything acting up before the season changes?
   ```
   Save.
9. Email-preferred NO path -> `Send Email`. Subject: `Quick check-in`. Body:
   ```
   Hi {{contact.first_name}},

   {{custom_values.owner_name}} here from {{custom_values.business_name}}. It's been about 3 months since we did your {{opportunity.job_type}} — wanted to check in.

   Anything acting up or working not quite right? Easy to fix small stuff before it turns into bigger stuff.

   Thanks,
   {{custom_values.owner_name}}
   {{custom_values.business_name}}
   ```
   Save.

##### Roofing branch (REACT-001 Variant A)

10. Same SMS/Call vs Email branch as above. SMS body:
    ```
    {{contact.first_name}}, {{custom_values.owner_name}} from {{custom_values.business_name}}. Been a few months — everything still running good?
    ```
    Email body: similar to step 9, with roofing-appropriate phrasing.

##### Other-trades branch (REACT-001 Variant A)

11. Same structure. SMS body:
    ```
    {{contact.first_name}}, {{custom_values.owner_name}} from {{custom_values.business_name}}. Been a few months — everything still running good?
    ```

##### Rejoin

12. All trade branches funnel into a `Wait` -> `14 days`. Save.
13. Click "+" -> `If/Else`. Branch: `Reply received OR new opportunity created since trigger?`. Condition: contact has any inbound message OR new opportunity in Jobs pipeline since `react:90-sent` was added.
14. YES -> `End workflow`.
15. NO -> `Add Tag` -> `priority:cold`. Save. `End workflow`.

### 5. Step-by-step UI build — WF-007a (HVAC Fall sub-workflow)

Create new workflow named `WF-007a HVAC Fall Tuneup`.

#### Trigger

1. Trigger: `Daily Recurring` at `10:30 AM` sub-account TZ (offset by 30 min from parent to avoid 10:00 AM congestion).
2. Audience filter:
   - `Has Tag` includes `trade:hvac` AND `status:won`
   - `DND - SMS` is `false`
   - `Has Tag` does not include `react:fall-sent-{{current_year}}` (yearly guard — see step 5 below)
   - `Last Contact Date` is more than 60 days ago
   - `Today's Date` is between `Aug 15` and `Sep 30` (inclusive). GHL: filter on `Current Date >= 8/15/{{current_year}}` AND `<= 9/30/{{current_year}}`. The yearly portion has to be updated each year — document in deploy-checklist.
3. Save.

#### Body actions

4. Click "+" -> `Add Tag` -> `seasonal:fall-tuneup`. Save.
5. Click "+" -> `Add Tag` -> `react:fall-sent-2026` (or whatever current year — replace yearly). Document this in the deploy checklist as an annual maintenance task.
6. Click "+" -> `If/Else`. SMS/Call vs Email split (same pattern as parent).
7. SMS body (REACT-002 Variant A):
   ```
   {{contact.first_name}}, fall tuneup season. We're running {{custom_values.seasonal_tuneup_offer}} for past customers. Want me to put you on the list?
   ```
   Save.
8. Email path: subject `Time for a fall tuneup?`, body (EMAIL-REACT-002 HVAC fall):
   ```
   Hi {{contact.first_name}},

   It's about that time — heating season is coming and a tuneup now beats a no-heat call in January.

   We're offering {{custom_values.seasonal_tuneup_offer}} for past customers. Takes about an hour. We check the burner, change the filter, look for anything that's wearing out so it doesn't surprise you mid-winter.

   Want me to get you on the schedule?

   [Pick a time]({{custom_values.booking_link}}) or just reply with a couple of times that work.

   Thanks,
   {{custom_values.owner_name}}
   {{custom_values.business_name}}
   ```
9. Both paths -> `Wait` -> `14 days`.
10. `If/Else` reply or new opp check. YES -> `End`. NO -> `End` (no tag change for seasonal — just exit).

### 6. Step-by-step UI build — WF-007b (HVAC Spring sub-workflow)

Same pattern as WF-007a. Differences:

- Window: `Today's Date` between `Mar 15` and `Apr 30`
- Yearly guard tag: `react:spring-sent-2026`
- Season tag: `seasonal:spring-tuneup`
- SMS body (REACT-002 Variant B):
  ```
  Hi {{contact.first_name}}, before the heat hits — want me to swing by and check the AC? {{custom_values.seasonal_tuneup_offer}} for our customers.
  ```
- Email subject: `Before the heat hits`. Body:
  ```
  Hi {{contact.first_name}},

  Before the heat hits — figured I'd check if you want me to swing by and look at the AC.

  We're running {{custom_values.seasonal_tuneup_offer}} for past customers. Takes about an hour. We check refrigerant levels, clean the coils, change the filter, make sure the system's ready for the long stretch of cooling weather.

  Easier to catch a weak capacitor in April than the first 90-degree day in July.

  [Pick a time]({{custom_values.booking_link}}) or reply with a couple of times that work.

  Thanks,
  {{custom_values.owner_name}}
  {{custom_values.business_name}}
  ```

### 7. Step-by-step UI build — WF-007c (Roofing Annual sub-workflow)

- Trigger: `Daily Recurring` at `11:00 AM`
- Audience filter: `trade:roofing` AND `status:won` AND `Completion Date` is between `364 and 366 days ago` (anniversary plus drift) AND no `react:annual-sent-{contact_id}` guard. Per-contact guard tag is the cleanest way; create as a tag pattern `react:roofing-annual-sent-2026` or use a per-contact custom field "Last Reactivation Date" if simpler.
- SMS body (REACT-002 Variant C):
  ```
  {{contact.first_name}}, {{custom_values.owner_name}} from {{custom_values.business_name}}. Been about a year — happy to do a quick roof check, no charge if you want one.
  ```
- Email subject: `Annual roof check?`. Body (EMAIL-REACT-002 Roofing):
  ```
  Hi {{contact.first_name}},

  It's been about a year since we did your {{opportunity.job_type}}. If you're up for it, I can swing by for a quick check — make sure nothing's loose, gutters are clear, no surprises before winter.

  No charge for past customers. Takes 15-20 minutes.

  [Pick a time]({{custom_values.booking_link}}) or reply with a day that works.

  Thanks,
  {{custom_values.owner_name}}
  {{custom_values.business_name}}
  ```

### 8. Step-by-step UI build — WF-007d (Septic 3-year sub-workflow)

- Trigger: `Daily Recurring` at `11:30 AM`
- Audience filter: `trade:septic` AND `status:won` AND `Completion Date` is between `899 and 901 days ago` (~30 months).
- SMS body (REACT-002 Variant D):
  ```
  {{contact.first_name}}, you're due for a septic pump if we're on the typical 3-year cycle. Want me to get you on the schedule?
  ```
- Email subject: `Septic pumping window`. Body (EMAIL-REACT-002 Septic):
  ```
  Hi {{contact.first_name}},

  If we're tracking right, you're due for a septic pump within the next few months (typical 3-year cycle for most households).

  Want me to put you on the schedule? Easier to plan it now than wait until something backs up.

  [Pick a time]({{custom_values.booking_link}}) or reply with a couple of dates that work.

  Thanks,
  {{custom_values.owner_name}}
  {{custom_values.business_name}}
  ```

### 9. Branches and waits diagram (parent WF-007)

```
[Daily 10 AM trigger: status:won OR status:lost, Completion Date between 89-91 days ago, no active opp, no react:90-sent tag]
                  |
       [Add tag react:90-sent]
                  |
       [If trade?]
        /        |        \
   trade:hvac  trade:roofing  other
       |          |              |
  [REACT-001 B] [REACT-001 A]  [REACT-001 A]
   (SMS or Email split based on Preferred Contact Method)
        \         |        /
              [Wait 14 days]
                  |
       [If reply or new opportunity?]
              /         \
            YES          NO
             |            |
           [End]   [Add priority:cold]
                          |
                        [End]
```

Each child workflow (WF-007a/b/c/d) follows the same shape: trigger -> guard tag -> SMS/email split -> 14 day wait -> end.

### 10. Edge cases and step coverage (across WF-007 family)

- **Customer in active opportunity:** Step 3 trigger filter "no active opportunity in Jobs pipeline" excludes them. Validate filter is set on every child workflow too.
- **Recently contacted (within 60 days):** Children filter on `Last Contact Date > 60 days ago`. Parent does not (90 days is already past 60). For seasonal children, filter is enforced at trigger.
- **Wrong trade tag:** Audience filter requires explicit trade tag. If the contact's `Trade Type` field disagrees with their tag, the tag wins (filter reads tag). Document: validate `Trade Type` and `trade:*` agree at deploy time.
- **Sleeping customers (3+ missed seasonal touches):** Manual: at 3 missed cycles, owner runs a bulk action to swap `priority:cold` for `priority:nurture`. Workflow does not auto-detect — track via report.
- **Yearly guard tag rollover:** Each year, deploy checklist must be updated to bump `react:fall-sent-{year}` to next year. Failure to bump means contacts double-receive. Mitigation: set calendar reminder Jan 1 of each year.
- **Timezone edge cases at midnight:** 89-91 day window absorbs the +/- 1 day drift across timezones.
- **Customer replies STOP between parent and child seasonal:** GHL DND flips at the carrier level. Subsequent SMS in any workflow auto-skips. Email continues unless `status:dnc-email`.

### 11. Test plan

1. Create a test contact with `status:won`, `trade:hvac`, `Preferred Contact Method = SMS`, and an opportunity with `Completion Date = today - 90 days`.
2. Wait until 10 AM next day (or in GHL test mode, manually fire the daily trigger). Verify REACT-001 Variant B SMS arrives.
3. Verify `react:90-sent` tag is added.
4. Wait 14 days (or fast-forward). Reply nothing. Verify `priority:cold` is added.
5. Repeat with `Preferred Contact Method = Email` -> verify email path.
6. For WF-007a: set test date to Sep 1, contact has `trade:hvac`, `status:won`, `Last Contact Date = today - 90 days`. Fire trigger. Verify REACT-002 fall SMS arrives.
7. For WF-007c: test contact with `trade:roofing`, `Completion Date = 365 days ago`. Fire trigger. Verify roofing annual SMS.
8. For WF-007d: test contact with `trade:septic`, `Completion Date = 900 days ago`. Fire trigger.
9. Stop test: reply STOP. Verify subsequent waves skip SMS.

### 12. Exit conditions configured

Per cycle (parent + each child):
- Reply received OR new opportunity created -> `Exit current cycle` (in-line If/Else).
- DNC SMS or DNC Email -> halt that channel.
- `status:won` removed -> `Exit` (rare; handle via global exit).
- Contact tag `react:90-sent` already present at trigger time -> trigger filter excludes (re-entry prevention).

### 13. Settings tab configuration

- **Allow re-entry:** `No` for parent (one 90-day window per closed opportunity). `No` for children too — yearly/3-year guard tags prevent re-entry.
- **Stop on response:** `Yes`. Customer reply ends the wait early and exits.
- **Quiet hours:** `9 PM - 8 AM`. Daily trigger fires at 10 AM so this is moot, but waits resolving across timezones may queue.
- **Time windows:** Restrict SMS/email sends to `Mon-Sat business hours` per the Day & Time appendix below.
- **Timezone:** Sub-account timezone.

---

## Workflow 8: Stage Mirror

### 1. Header

- **Workflow name:** `WF-008 Stage Mirror`
- **Internal ID:** WF-008
- **Goal:** Keep the contact-level `stage:*` tag synchronized with the contact's most-progressed open opportunity stage. Pure tag mutation, no customer-facing messages.
- **Status on import:** Draft.

### 2. Pre-build checklist

- Pipeline `Jobs` id `IxxnY72brmfhyp0vfcmx`
- All 7 stage IDs (see top of doc).
- Tags (must exist):
  - `stage:new-lead`
  - `stage:contacted`
  - `stage:quoted`
  - `stage:scheduled`
  - `stage:in-progress`
  - `stage:completed`
  - `stage:review-requested`
- No templates referenced (pure tagging).

### 3. GHL limitation: no wildcard tag remove

GHL's `Remove Tag` action takes a single specific tag. There is no `Remove Tag matching pattern stage:*`. Workaround: chain 7 sequential `Remove Tag` actions, one per known stage tag. Only the matching one actually removes anything; the others are no-ops. Cost: 7 actions in series, fast (sub-second total).

### 4. Step-by-step UI build

Settings -> Automation -> Workflows -> "+ Create Workflow" -> name `WF-008 Stage Mirror` -> Save.

#### Trigger

1. Trigger type: `Pipeline Stage Changed`. Pipeline: `Jobs`. From any -> To any.
2. Add a second trigger (OR-combined): `Opportunity Created` in pipeline `Jobs`.
3. Add a third trigger: `Opportunity Status Changed` -> filter to `won` or `lost` (covers closed-state transitions).
4. No additional filters.
5. Save.

#### Body actions — remove all stage:* tags (7 in series)

6. Click "+" -> `Remove Tag` -> `stage:new-lead`. Save.
7. Click "+" -> `Remove Tag` -> `stage:contacted`. Save.
8. Click "+" -> `Remove Tag` -> `stage:quoted`. Save.
9. Click "+" -> `Remove Tag` -> `stage:scheduled`. Save.
10. Click "+" -> `Remove Tag` -> `stage:in-progress`. Save.
11. Click "+" -> `Remove Tag` -> `stage:completed`. Save.
12. Click "+" -> `Remove Tag` -> `stage:review-requested`. Save.

#### Determine new stage and add the right tag

13. Click "+" -> `If/Else`. Branch label: `What stage is most-progressed open opportunity in?`. This needs a multi-branch If/Else evaluating the contact's most-progressed open opp stage. GHL's filter UI offers `Opportunity Stage` as a contact-level dynamic — confirm at build time. If GHL exposes only the triggering opportunity's stage (not "most progressed"), use that as a pragmatic approximation — see Edge cases below.

For each branch (one per stage):

14. Branch `New Lead` -> `Add Tag` -> `stage:new-lead`. End branch.
15. Branch `Contacted` -> `Add Tag` -> `stage:contacted`. End branch.
16. Branch `Quoted` -> `Add Tag` -> `stage:quoted`. End branch.
17. Branch `Scheduled` -> `Add Tag` -> `stage:scheduled`. End branch.
18. Branch `In Progress` -> `Add Tag` -> `stage:in-progress`. End branch.
19. Branch `Completed` -> `Add Tag` -> `stage:completed`. End branch.
20. Branch `Review Requested` -> `Add Tag` -> `stage:review-requested`. End branch.
21. Default / no-stage branch (opportunity deleted, no other open opps) -> no add. End.

22. `End workflow`. Save.

### 5. Branches and waits diagram

```
[Trigger: Pipeline Stage Changed OR Opp Created OR Opp Status Changed (won/lost)]
                  |
       [Remove Tag stage:new-lead]
                  |
       [Remove Tag stage:contacted]
                  |
       [Remove Tag stage:quoted]
                  |
       [Remove Tag stage:scheduled]
                  |
       [Remove Tag stage:in-progress]
                  |
       [Remove Tag stage:completed]
                  |
       [Remove Tag stage:review-requested]
                  |
       [If most-progressed opp stage = ?]
        /    /    /    \    \    \    \    \
   N.Lead Contacted Quoted Sched InProg Comp ReviewReq (none)
       |     |       |      |     |     |      |        |
   [Add tag matching stage]                          [no-op]
        \    \    \    |    /    /    /
                   [End]
```

### 6. Edge cases and step coverage

- **Multiple simultaneous opportunities:** Spec says use the highest-progressed open one. GHL's native `Opportunity Stage` filter typically references the triggering opportunity, not the contact's "most progressed." If GHL does not expose the most-progressed-across-opps lookup, the workaround is a Custom Code action (HTTP webhook to a tiny serverless function) that queries GHL's API for the contact's opportunities and returns the max stage. Simpler workaround: accept the triggering-opp behavior and document the limitation. With the 7-remove pattern, the latest stage transition wins, which is usually correct.
- **All opportunities closed:** Trigger fires on `Opportunity Status Changed`. The 7 removes still run, then the If/Else branches read the most recent stage of the closed opp and apply that tag. End result: contact has the stage tag of their last-known stage.
- **No opportunities at all:** This workflow shouldn't fire (trigger requires an opportunity event). Handle via global filter "Contact has at least one opportunity in Jobs pipeline" if desired — defensive belt-and-suspenders.
- **Race condition with Workflow 4 / 5:** Stage Mirror runs in parallel with stage-driven workflows. Order is not deterministic but tag mutations are idempotent. No correctness issue.

### 7. Test plan

1. Create test contact + opportunity in `New Lead`. Verify `stage:new-lead` tag is added.
2. Move opp to `Contacted`. Verify `stage:new-lead` is removed and `stage:contacted` is added.
3. Move opp to `Quoted`. Same. Confirm only one `stage:*` tag at a time.
4. Move opp to `Completed`, then mark opp status = won. Verify `stage:completed` remains (or transitions to `stage:review-requested` if WF-005 moves it).
5. Create a second opportunity in `Quoted` while the first is in `Completed`. Verify which stage tag the contact ends up with (this exposes the multi-opp behavior — document actual result).
6. Delete the open opportunity. Verify the contact's `stage:*` tag updates (or stays put if no event fires).

### 8. Exit conditions configured

- None. Single-pass on each trigger.

### 9. Settings tab configuration

- **Allow re-entry:** `Yes`. Each stage change is a fresh event.
- **Stop on response:** `No` (no customer-facing sends).
- **Quiet hours:** `None`. Pure tag work — runs anytime.
- **Time windows:** None.
- **Timezone:** Sub-account.

---

## Workflow 9: Tag Hygiene

### 1. Header

- **Workflow name:** `WF-009 Tag Hygiene`
- **Internal ID:** WF-009
- **Goal:** Daily 3 AM cleanup of stale tags. Downgrade old `priority:hot` to `warm`. Remove expired `mct:cooldown` and stale `apt:*` tags.
- **Status on import:** Draft.

### 2. Pre-build checklist

- Opportunity custom field `Completion Date` id `HlBNjnti0JeY2ZnTL50C`
- Contact custom field `Last Contact Date` id `IjxU2u9pH1YkATtyxi2l`
- Tags (must exist): `priority:hot`, `priority:warm`, `mct:cooldown` (helper, create at first use), `apt:confirmed`, `apt:reschedule-requested`
- No templates.

### 3. GHL loop limitation (read first)

GHL workflows process one contact at a time per trigger fire. To sweep the full contact list nightly, use a `Daily Recurring` trigger configured with a contact-list audience filter. The trigger evaluates the filter at fire time and enrolls every matching contact. Each enrolled contact runs the workflow body once.

Practical impact: each scenario in this workflow is its own enrollment branch (separate trigger filter). Easier to manage as 3 separate workflows than one mega-workflow with internal scenario branching. Document below as 3 sub-workflows under WF-009.

For consolidation: if you must keep one workflow, combine via `If/Else` chains evaluating each scenario in sequence. The trade-off is that the trigger has to match all scenarios up-front, so the audience filter becomes an OR across all scenarios — cleaner to split.

### 4. Step-by-step UI build — WF-009a (priority hot downgrade)

Settings -> Automation -> Workflows -> "+ Create Workflow" -> name `WF-009a Tag Hygiene - Priority Hot Downgrade` -> Save.

#### Trigger

1. Trigger: `Daily Recurring` at `3:00 AM` sub-account TZ.
2. Audience filter:
   - `Has Tag` includes `priority:hot`
   - `Last Contact Date` is more than `14 days ago`
3. Save.

#### Body

4. Click "+" -> `Remove Tag` -> `priority:hot`. Save.
5. Click "+" -> `Add Tag` -> `priority:warm`. Save.
6. Click "+" -> `End workflow`. Save.

### 5. Step-by-step UI build — WF-009b (mct cooldown cleanup)

Workflow name: `WF-009b Tag Hygiene - MCT Cooldown Cleanup`.

#### Trigger

1. Trigger: `Daily Recurring` at `3:05 AM`. (Stagger by 5 min to avoid 3 AM spike.)
2. Audience filter:
   - `Has Tag` includes `mct:cooldown`
   - `Tag added date` is more than `5 minutes ago` (verify GHL exposes tag-add timestamp filter; if not, this workflow is moot because all `mct:cooldown` tags will be older than 5 min by 3 AM and a bare "remove if has tag" is sufficient).
3. Save.

#### Body

4. `Remove Tag` -> `mct:cooldown`. Save.
5. `End workflow`. Save.

### 6. Step-by-step UI build — WF-009c (apt tag cleanup post-job)

Workflow name: `WF-009c Tag Hygiene - APT Tags Post-Job`.

#### Trigger

1. Trigger: `Daily Recurring` at `3:10 AM`.
2. Audience filter (OR-combined across two contact conditions):
   - (`Has Tag` includes `apt:confirmed` AND any opportunity's `Completion Date` is in the past)
   OR
   - (`Has Tag` includes `apt:reschedule-requested` AND any opportunity's `Completion Date` is in the past)
3. Save.

#### Body

4. `Remove Tag` -> `apt:confirmed`. Save.
5. `Remove Tag` -> `apt:reschedule-requested`. Save. (Removing a tag the contact does not have is a no-op — safe.)
6. `End workflow`. Save.

### 7. Branches and waits diagram

Each sub-workflow is linear:

```
[Daily 3:00 AM trigger - filter scenario A]
                |
       [Remove priority:hot] -> [Add priority:warm] -> [End]

[Daily 3:05 AM trigger - filter scenario B]
                |
       [Remove mct:cooldown] -> [End]

[Daily 3:10 AM trigger - filter scenario C]
                |
       [Remove apt:confirmed] -> [Remove apt:reschedule-requested] -> [End]
```

Status:* and source:* and trade:* tags are never touched (per spec — they are sticky).

### 8. Edge cases and step coverage

- **Multi-job customer with `status:won` and `status:lost`:** Spec says no action — both are valid. WF-009 does not include any rule to remove these. Confirmed.
- **GHL throttling for 10k+ contacts:** GHL limits actions per minute. With 3 staggered workflows, peak concurrency is per-workflow. If a single sub-workflow's audience exceeds throughput, GHL queues. Document: if any workflow run exceeds 30 minutes, batch by adding a secondary filter (e.g., "first letter of last name in A-M" for one window, "N-Z" for the next).
- **Timezone drift:** 3 AM local is read from sub-account TZ. Confirm in deploy checklist Step 6.
- **Tag-add-timestamp filter unavailable:** WF-009b becomes a "remove tag if present" sweep. Acceptable because by 3 AM, any same-day cooldown is well past 5 min.

### 9. Test plan

1. Create test contact, add `priority:hot` tag, set `Last Contact Date` to 15 days ago. Manually fire WF-009a. Verify `priority:hot` removed, `priority:warm` added.
2. Create test contact with `mct:cooldown`. Fire WF-009b. Verify removed.
3. Create test contact with `apt:confirmed` and an opportunity with `Completion Date = yesterday`. Fire WF-009c. Verify `apt:confirmed` removed.
4. Verify status:* and trade:* tags are untouched on all test contacts.
5. Verify nightly run completes within the SLA (record runtime in workflow logs).

### 10. Exit conditions configured

- None. Single-pass per contact per fire.

### 11. Settings tab configuration

- **Allow re-entry:** `Yes` (daily fire is by design).
- **Stop on response:** `No` (no customer sends).
- **Quiet hours:** None — internal-only, runs at 3 AM intentionally.
- **Time windows:** None.
- **Timezone:** Sub-account timezone. Confirm at deploy.

---

# Shared appendix

## A. Business hours implementation (GHL "Day & Time" filter)

For any customer-facing send (SMS or email) that should respect business hours, add a `Day & Time` filter inside the workflow's Settings tab or as an inline `If/Else` immediately before the send action.

Default business hours for Trades-Base:

- Mon-Fri: 8:00 AM - 6:00 PM
- Sat: 9:00 AM - 1:00 PM
- Sun: closed

GHL's Day & Time filter is configured per-day-of-week. To set:

1. Open the workflow's Settings tab (top right of canvas).
2. Find `Allow Workflow Actions in these windows` (verify label, approximately "Time Window" or "Day & Time").
3. Add window: Mon, 8:00 AM - 6:00 PM
4. Add window: Tue, 8:00 AM - 6:00 PM
5. Add window: Wed, 8:00 AM - 6:00 PM
6. Add window: Thu, 8:00 AM - 6:00 PM
7. Add window: Fri, 8:00 AM - 6:00 PM
8. Add window: Sat, 9:00 AM - 1:00 PM
9. Save.

Sends scheduled outside the window queue and fire at the next window open. Internal alerts (steps that send to `dispatch_email` or `owner_phone`) should NOT be gated by business hours — owners want stalled-lead alerts in real time. Implement those internal alerts on a separate workflow path that bypasses the time window, OR mark the action node with the per-action override `Send outside time window: yes`.

For per-client overrides (e.g., a 24/7 emergency electric client), document the override in `custom_values.office_hours` and adjust the Day & Time filter on each customer-facing workflow at deploy time.

## B. Compliance footer pattern (`compliance:initial-sms-sent` tag)

The compliance footer `Reply STOP to opt out. HELP for help.` lives in custom value `compliance_sms_footer` (id `XGjFIRFnEc1ys5ULTQNP`). Append it to the FIRST outbound SMS of any conversation with a contact, never to follow-up messages.

Implementation pattern:

1. Before any first-of-conversation SMS send, add an `If/Else`:
   - Condition: `Has Tag` does NOT include `compliance:initial-sms-sent`.
   - YES (no tag yet — this is the first SMS) -> send template body + `\n\n{{custom_values.compliance_sms_footer}}` appended in the SMS body field.
   - NO (already sent at least one SMS) -> send template body without footer.
2. After the send action on the YES path, add `Add Tag` -> `compliance:initial-sms-sent`.

Where this is applied across the snapshot:
- WF-001 MCT-001: yes, footer required (typically first SMS).
- WF-002 NEW-001: yes, footer required (first SMS for new lead). Implemented at steps 11-12 and 14-15.
- WF-002 NEW-002: no footer (continuation).
- WF-003 QF-*: no footer (already in conversation post-quote).
- WF-004 APT-*: no footer (already in conversation post-scheduled).
- WF-005 COMP-*, REV-*: no footer.
- WF-006 inline thanks SMS: footer not required (review reply assumes existing relationship).
- WF-007 REACT-*: maybe — if MMS or 60+ day gap, carrier may require re-consent. Confirm with A2P registrar.

The `compliance:initial-sms-sent` tag is sticky — once set, never removed by the system. WF-009 Tag Hygiene does not touch it.

If the client has set `compliance_first_message_check_enabled = false` (rare A2P-special case), the footer is bypassed entirely. Add a top-level If/Else gating the entire footer logic on this custom value if you want to honor it programmatically — most deploys leave it true.

## C. Stage tag rotation belt-and-suspenders pattern

Stage tags (`stage:new-lead` through `stage:review-requested`) are mirrored from opportunity stage by WF-008 Stage Mirror. To prevent drift:

- **Primary mechanism:** WF-008 fires on every opportunity stage transition and runs the 7-remove + 1-add pattern. This is the canonical rotation.
- **Secondary mechanism (belt-and-suspenders):** Each stage-driven customer-facing workflow (WF-002 enters New Lead, WF-003 enters Quoted, WF-004 enters Scheduled, WF-005 enters Completed) runs its own `Add Tag` for the stage it is entering as its first body action. Rationale: if WF-008 ever fails (workflow disabled, GHL incident, race condition), the customer-facing workflows still tag the contact correctly for downstream audience filtering.
- **Tertiary mechanism:** WF-009 Tag Hygiene does NOT clean up stage tags — stage tags are managed by WF-008 only. This is intentional: WF-009 is conservative and only touches priority:* and apt:* and mct:* tags.

Verify after deploy:
- Move a test opportunity through every stage. Check at each transition that the contact has exactly one `stage:*` tag (the current one). Run the test plan in section 7 of WF-008.
- If a contact ends up with two `stage:*` tags simultaneously, WF-008 has a bug or race; manually clean up via bulk action and investigate logs.

---

# End of guide
