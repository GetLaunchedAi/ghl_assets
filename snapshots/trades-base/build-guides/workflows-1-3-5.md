# Trades-Base Workflow Build Guide — Workflows 1, 3, 5

Operator-facing build guide for the GHL workflow builder. Each workflow below is built by hand inside Settings → Automation → Workflows. Follow the numbered steps in order. Don't skip the pre-build checklist; if any dependency is missing, the workflow will save but fail at runtime.

Live IDs are pulled from `snapshots/trades-base/scripts/output/snapshot-manifest.json` (generated 2026-05-02). Pipeline `Jobs` id is `IxxnY72brmfhyp0vfcmx`. Re-run `npm run export` if anything has been re-created since.

> **Read the Appendix first.** Three patterns repeat across the three workflows: business-hours branching, compliance-footer-on-first-message, and stage-tag rotation. They're documented once at the bottom and referenced from each workflow.

---

## Workflow 1: Missed-Call Text-Back

### 1. Header

- **Name:** Trades — Missed-Call Text-Back
- **Internal ID:** WF-001
- **Goal:** Text the caller back within ~60 seconds of a missed inbound call so they don't immediately call the next business in their search results.
- **Status:** not built

### 2. Pre-build checklist

Confirm these exist in the GHL sub-account before starting. IDs are from the manifest.

**Pipeline:**
- `Jobs` — id `IxxnY72brmfhyp0vfcmx` (no stage transitions in this workflow, but pipeline must exist for cross-workflow dependencies)

**Custom values (all required, must be filled before publish):**
- `business_name` — id `rQhoyhCWKhZKdb2oYwQM`
- `business_phone` — id `Rmxgj5pF6lJy53sjYahn`
- `owner_name` — id `ihX5DowD8vG3PXhIfXTv`
- `office_hours` — id `HwtE8BnowgD2kFVk2J3x` (referenced for documentation only — see Appendix on business hours)
- `after_hours_message` — id `dUEAGInoXlYkCTGNY3lK`
- `emergency_phone` — id `f7GZbuqQ8N2yfttz6R4m` (optional but required for Variant C trades)
- `dispatch_email` — id `xMWYXdi55bYdZ11D8gbh`
- `compliance_sms_footer` — id `XGjFIRFnEc1ys5ULTQNP`
- `compliance_first_message_check_enabled` — id `YES5e4qJSSFL8d96VDqt`

**Tags used (all confirmed seeded):**
- `trade:hvac`
- `trade:electric`
- `trade:septic`
- `status:dnc-sms`
- `status:won`
- `status:repeat`
- `priority:hot`
- `mct:cooldown` — **NOT in current seed list.** Operator must create this tag manually before publishing the workflow. (Flagged for human review.)
- `compliance:initial-sms-sent` — **NOT in current seed list.** Operator must create this tag manually. See Appendix B.

**Templates referenced:** MCT-001 Variant A / B / C — bodies pasted inline below.

### 3. Step-by-step UI build

1. Navigate: Sidebar → Automation → Workflows.
2. Click "+ Create Workflow" (top right).
3. Pick "Start from Scratch" → Continue.
4. In the workflow name field at the top, type: `Trades — Missed-Call Text-Back`.
5. Click "Add New Workflow Trigger".
6. In the trigger search, type "Call Status" → select "Call Status".
7. Trigger name: `Inbound missed call`.
8. Add filter: Field = "Call Direction", Operator = "is", Value = "inbound".
9. Add filter: Field = "Call Status", Operator = "is one of", Values = "Missed", "Voicemail", "No Answer".
10. Add filter: Field = "Contact Tags", Operator = "doesn't include", Value = `status:dnc-sms`.
11. Add filter: Field = "Contact Tags", Operator = "doesn't include", Value = `mct:cooldown`. (Cooldown guard — see edge cases.)
12. Click "Save Trigger".
13. Click the "+" icon below the trigger node → "Wait" action.
14. Wait config: "Wait for a duration" → 30 seconds. Save.
15. Click "+" below the Wait → "Add Contact Tag" action.
16. Tag to add: `mct:cooldown`. Save. (This tag, combined with the trigger filter, prevents repeat fires within 5 minutes. Workflow 9 — Tag Hygiene — sweeps it later.)
17. Click "+" below the Add Tag → "If/Else" action.
18. If/Else node name: `Business hours?`.
19. **Branch 1 — IF** condition: use the GHL "Day & Time" filter (see Appendix A). Set: Mon–Fri 8:00 AM – 6:00 PM, Sat 9:00 AM – 1:00 PM. Sub-account timezone. (Operator: adjust per client.)
20. Save the If/Else.

#### YES branch (Business hours)

21. Inside the YES path, click "+" → "If/Else" action. Name: `First-of-conversation?`.
22. Condition: Field = "Contact Tags", Operator = "doesn't include", Value = `compliance:initial-sms-sent`. (See Appendix B.)
23. Save the If/Else.

24. **Sub-branch YES (no prior SMS) — first-of-conversation path:**
    - Click "+" inside YES → "Send SMS" action. Name: `MCT-001A first-of-conversation`.
    - Message body (paste exactly, including the appended footer separated by a blank line):
      ```
      Hi, this is {{custom_values.owner_name}} at {{custom_values.business_name}}. Sorry I missed your call. What can I help you with? I'll get right back to you.

      Reply STOP to opt out. HELP for help.
      ```
    - Save SMS.
    - Click "+" → "Add Contact Tag" → `compliance:initial-sms-sent`. Save.

25. **Sub-branch NO (already in conversation) — no footer path:**
    - Click "+" inside NO → "Send SMS" action. Name: `MCT-001A repeat`.
    - Message body:
      ```
      Hi, this is {{custom_values.owner_name}} at {{custom_values.business_name}}. Sorry I missed your call. What can I help you with? I'll get right back to you.
      ```
    - Save SMS.

26. After both first-of-conversation sub-branches re-converge (via the If/Else exit), click "+" below the merged path → "Wait" → 30 minutes. Save.

27. Click "+" → "If/Else" action. Name: `Human contacted them?`.
28. Condition: Field = "Contact's Last Outbound Activity (any channel) Date", Operator = "is after", Value = "Workflow start time". (If GHL UI doesn't expose this field directly, use: Field = "Last Contact Date" custom field, Operator = "updated since workflow start". Verify in UI: this field is exposed under "Contact Activity" or via the contact custom field `Last Contact Date` — id `IjxU2u9pH1YkATtyxi2l`.)
29. Save the If/Else.

30. **Sub-branch YES (human took over):** Click "+" → "End workflow" action. Save.
31. **Sub-branch NO (still no contact):**
    - Click "+" → "Add Contact Tag" → `priority:hot`. Save.
    - Click "+" → "Send Internal Email" action. Name: `Stalled missed-call alert`.
      - To: `{{custom_values.dispatch_email}}`
      - Subject: `Missed-call follow-up needed: {{contact.first_name}} {{contact.last_name}}`
      - Body: `30 minutes since auto-text. No human contact yet. Phone: {{contact.phone}}. Tags: {{contact.tags}}.`
      - Save.
    - Click "+" → "End workflow". Save.

#### NO branch (After hours)

32. Back on the main `Business hours?` If/Else, inside the NO path, click "+" → "If/Else" action. Name: `Emergency trade?`.
33. Condition (OR-grouped):
    - Field = "Contact Tags", Operator = "includes", Value = `trade:hvac`, OR
    - Field = "Contact Tags", Operator = "includes", Value = `trade:electric`, OR
    - Field = "Contact Tags", Operator = "includes", Value = `trade:septic`.
34. Save.

35. **Sub-branch YES (emergency trade) — MCT-001 Variant C:**
    - Click "+" → "If/Else": `First-of-conversation?` (same pattern as step 21–22, gated on `compliance:initial-sms-sent`).
    - On the YES sub-sub-branch (no prior SMS):
      - "Send SMS" action. Name: `MCT-001C first-of-conversation`.
      - Body:
        ```
        This is {{custom_values.business_name}}. I missed your call. If it's an emergency call {{custom_values.emergency_phone}}. Otherwise text back what you need and I'll reach out in the morning.

        Reply STOP to opt out. HELP for help.
        ```
      - Save.
      - "+ Add Contact Tag" → `compliance:initial-sms-sent`. Save.
    - On the NO sub-sub-branch:
      - "Send SMS" → name `MCT-001C repeat`.
      - Body:
        ```
        This is {{custom_values.business_name}}. I missed your call. If it's an emergency call {{custom_values.emergency_phone}}. Otherwise text back what you need and I'll reach out in the morning.
        ```
      - Save.

36. **Sub-branch NO (non-emergency trade) — MCT-001 Variant B:**
    - Same first-of-conversation If/Else pattern.
    - YES sub-sub-branch SMS body:
      ```
      Hi, this is {{custom_values.business_name}}. We're closed but I saw you called. Send me what you're needing and I'll get back to you first thing in the morning.

      Reply STOP to opt out. HELP for help.
      ```
    - NO sub-sub-branch SMS body (no footer):
      ```
      Hi, this is {{custom_values.business_name}}. We're closed but I saw you called. Send me what you're needing and I'll get back to you first thing in the morning.
      ```

37. After-hours branches (Variant B and C) re-converge. Click "+" below the merge → "Wait" → 30 minutes → save.
38. Repeat the `Human contacted them?` If/Else logic from steps 27–31 on the after-hours path. (Same node config; build the second instance fresh — GHL doesn't allow node-level reuse across branches.)

39. Top right → click "Save" on the workflow.
40. Configure exit conditions and settings — see sections 7 and 8 below.

### 4. Branches and waits diagram

```
[Trigger: Inbound missed call]
  - Filter: not status:dnc-sms
  - Filter: not mct:cooldown
  ↓
[Wait 30s]
  ↓
[Add tag mct:cooldown]
  ↓
[If/Else: Business hours?]
  ├─ YES (Mon–Fri 8a–6p, Sat 9a–1p)
  │    ↓
  │    [If/Else: first-of-conversation?]
  │      ├─ YES → [SMS MCT-001A + compliance footer] → [Add tag compliance:initial-sms-sent]
  │      └─ NO  → [SMS MCT-001A no footer]
  │    ↓ (merge)
  │    [Wait 30 min]
  │    ↓
  │    [If/Else: human contacted?]
  │      ├─ YES → END
  │      └─ NO  → [Add tag priority:hot] → [Internal email to dispatch] → END
  │
  └─ NO (after hours)
       ↓
       [If/Else: emergency trade?]
         ├─ YES (hvac/electric/septic)
         │    ↓
         │    [If/Else: first-of-conversation?]
         │      ├─ YES → [SMS MCT-001C + footer] → [Add tag compliance:initial-sms-sent]
         │      └─ NO  → [SMS MCT-001C no footer]
         │    ↓ (merge)
         │    [Wait 30 min] → [If/Else human contacted?] → (same YES/NO as above)
         │
         └─ NO (non-emergency)
              ↓
              [If/Else: first-of-conversation?]
                ├─ YES → [SMS MCT-001B + footer] → [Add tag compliance:initial-sms-sent]
                └─ NO  → [SMS MCT-001B no footer]
              ↓ (merge)
              [Wait 30 min] → [If/Else human contacted?] → (same YES/NO as above)
```

### 5. Edge cases

- **Same number rapid-firing within 5 min:** trigger filter at step 11 excludes contacts already tagged `mct:cooldown`. Tag is added at step 16 right after the wait. Workflow 9 (Tag Hygiene) removes it after 5 minutes.
- **Customer on DNC list:** trigger filter at step 10 excludes `status:dnc-sms` contacts.
- **Spam / robocall:** GHL doesn't expose voicemail length on the trigger natively. Operator should add a manual "Block Caller" pattern or rely on carrier-level spam scoring. Document this explicitly to the client — the workflow will text spam numbers if they ring through.
- **Existing customer (won/repeat):** workflow still fires. Tone is generic; a tone variant per `status:won` is left for a future enhancement (flagged in spec inconsistency notes).
- **Emergency-trade after hours:** step 33 OR-group routes HVAC/electric/septic contacts to Variant C with the emergency phone interpolated.
- **Compliance footer on first message only:** see Appendix B. Implemented at steps 21–22, 35, 36.

### 6. Test plan

1. Pre-flight: confirm `business_name`, `owner_name`, `business_phone`, and `compliance_sms_footer` custom values are populated (not still placeholder text).
2. Create test contact: name "Workflow1 Test", phone = a number you control, tag `trade:hvac` (so we can also test the after-hours emergency path on a follow-up run).
3. From the test phone, call the GHL business number and hang up before the agent picks up (or let it go to voicemail).
4. Within 60 seconds, verify SMS arrives. Body should match MCT-001A or B or C depending on time of day and trade.
5. First test run: verify the message includes the compliance footer and that the contact now carries `compliance:initial-sms-sent`.
6. Second test run from same number within 5 min: workflow should NOT fire (cooldown tag blocks).
7. After 5 minutes, retry: workflow fires again, but SMS should NOT include the compliance footer.
8. Wait 30 min without responding from the test phone or logging any outbound from staff: verify `priority:hot` tag is added and the internal alert email lands in the dispatch inbox.
9. Reply STOP from the test phone: confirm `status:dnc-sms` is auto-applied (carrier-level) and that subsequent missed calls do NOT trigger the workflow.
10. Open Automation → Workflows → click into this workflow → "Execution Log" tab. Each test run should appear with timestamps for each node.

### 7. Exit conditions configured

In the workflow → Settings tab → Exit Conditions section, add:

- Customer replies any inbound SMS (any content) → exit. (GHL exposes this as "Contact replies" with channel = SMS.)
- Contact gets tagged `status:dnc-sms` → exit.
- Customer calls back and connects (Call Status = "Connected") → exit.
- Manual: owner-pause flag (any project-level "halt all" tag, e.g., `status:dead`) → exit.

### 8. Settings tab configuration

Workflow → Settings tab:

- **Allow re-entry:** YES. Each new missed call should re-trigger.
- **Stop on response:** YES. Inbound SMS halts the workflow for that contact.
- **Time window restrictions:** none at the workflow level; business-hours logic is handled inside the tree.
- **Quiet hours (SMS):** 9 PM – 8 AM customer local time. (GHL Settings → "Time Window" — set quiet hours; messages queued during quiet hours send at 8 AM the next day. For missed-call text-back specifically, the Variant B/C after-hours messages are intended to send immediately, so consider disabling quiet hours on this workflow OR accepting that 9 PM – 8 AM calls won't get an immediate text back. **Recommended:** disable quiet hours for WF-001 only, since after-hours coverage is the entire point.)

---

## Workflow 3: Quote Follow-up Drip

### 1. Header

- **Name:** Trades — Quote Follow-up Drip
- **Internal ID:** WF-003
- **Goal:** Touch a quoted lead three times over 7 days, then quietly close the loop on day 14 if still no response.
- **Status:** not built

### 2. Pre-build checklist

**Pipeline:**
- `Jobs` — id `IxxnY72brmfhyp0vfcmx`
- Stage `Quoted` — id `a4ef3bc6-ae38-45ac-b2a6-0c93835e0682` (trigger)
- Stage `Scheduled` — id `d024ecde-77aa-48b8-b8a2-072debe55fa7` (exit signal)
- Stage `In Progress` — id `adb3b34b-a725-43ed-8471-d102ab678252` (exit signal)
- Stage `Completed` — id `2ea5a3ea-a795-4a1e-b76d-05b7c54a80f2` (exit signal)

**Opportunity custom fields:**
- `Job Type` — id `FVLoCzMXuWcKGyWrxUJF`
- `Quote Amount` — id `J4HwK9mDCyMcqycgZlhH`
- `Quote Sent Date` — id `CkjHKV4csZk6KiLMfOMc`
- `Lost Reason` — **id is null in manifest; field NOT present.** (Flagged for human review — the spec calls for setting Lost Reason = "No response" at day 14, but the field is missing from the live snapshot. Operator must create this dropdown field before publish, or remove that step from the workflow.)

**Contact custom fields:**
- `Preferred Contact Method` — id `lrGGkKLfVsgBdISJvqUM`
- `Last Contact Date` — id `IjxU2u9pH1YkATtyxi2l`

**Custom values:**
- `business_name` — id `rQhoyhCWKhZKdb2oYwQM`
- `business_phone` — id `Rmxgj5pF6lJy53sjYahn`
- `business_email` — id `RKHlFMHUjOXA20eP0485`
- `business_address` — id `U8Fkvk5kEilIIfyFp7em`
- `owner_name` — id `ihX5DowD8vG3PXhIfXTv`
- `financing_link` — id `VZd0PCllNllZmX9kGcTN`
- `financing_threshold` — id `0lu31DEza2CTw524lzII`
- `typical_lead_time` — id `XWsqTHFG5rtVZ1n67MkL`
- `compliance_sms_footer` — id `XGjFIRFnEc1ys5ULTQNP`
- `compliance_first_message_check_enabled` — id `YES5e4qJSSFL8d96VDqt`
- `compliance_email_unsub_html` — id `DUl31EnKTbg41dClPtwa`

**Tags used:**
- `stage:quoted` — present
- `priority:warm` — present
- `priority:cold` — present
- `status:lost` — present
- `compliance:initial-sms-sent` — operator-created
- `quote:revised` — **NOT in seed list.** Operator must create. Used as edge-case guard so re-quotes don't restart the drip indefinitely.

**Templates referenced (bodies inline in steps below):**
- EMAIL-QUOTE-001
- QF-001 Variant A (SMS)
- EMAIL-QF-001 (email)
- QF-002 Variant A (default SMS) and Variant B (financing)
- EMAIL-QF-002
- QF-003 Variant A (SMS)
- EMAIL-QF-003

### 3. Step-by-step UI build

1. Navigate: Automation → Workflows → "+ Create Workflow" → Start from Scratch.
2. Workflow name: `Trades — Quote Follow-up Drip`.
3. Click "Add New Workflow Trigger".
4. Trigger search → "Pipeline Stage Changed" → select.
5. Trigger name: `Opportunity entered Quoted`.
6. Filters:
    - Pipeline = "Jobs"
    - To Stage = "Quoted"
    - Quote Amount (opportunity custom field) = "is not empty"
    - Contact Tags doesn't include `status:dnc-sms`
7. Save Trigger.

**Step 1 — initial quote send (only if not already sent manually):**

8. Click "+" below trigger → "If/Else" action. Name: `Quote already sent manually?`.
9. Condition: Opportunity custom field `Quote Sent Date` is NOT empty.
10. Save.

11. **NO branch (auto-send the quote email):**
    - "+" → "Send Email" action. Name: `EMAIL-QUOTE-001`.
    - From name: `{{custom_values.owner_name}} at {{custom_values.business_name}}`
    - From email: `{{custom_values.business_email}}`
    - Subject: `Your quote from {{custom_values.business_name}}`
    - Preheader: `Attached and ready when you are. Any questions, just reply.`
    - Body (paste; GHL email builder accepts plain text or HTML — switch to "Plain Text" or "Custom HTML" if needed):
      ```
      Hi {{contact.first_name}},

      Thanks for the chance to quote your {{opportunity.job_type}}. Quote is attached as a PDF.

      Quick summary:
      - Scope: {{opportunity.job_type}}
      - Address: {{contact.service_address}}
      - Total: ${{opportunity.quote_amount}}

      This price is good for 30 days. If you want to move ahead, just reply or give me a call at {{custom_values.business_phone}} and we'll get you on the schedule.

      If anything in there doesn't make sense, ask. I'd rather over-explain than have you guess.

      Thanks,
      {{custom_values.owner_name}}
      {{custom_values.business_name}}
      {{custom_values.business_phone}}

      ---
      {{custom_values.business_address}}
      {{custom_values.compliance_email_unsub_html}}
      ```
    - Attachment: configure to attach the quote PDF if generated (left to per-deploy GHL document setup; if not configured, leave blank and rely on staff-attached emails).
    - Save.
    - "+" → "Update Opportunity" → set `Quote Sent Date` = today. Save.

12. **YES branch:** No-op. Drip continues from the next step.

13. After the If/Else merge, click "+" → "Wait" → 24 hours. Save.

**Day 1 check:**

14. "+" → "If/Else" action. Name: `Replied or moved past Quoted?`.
15. Condition (OR-grouped, exit if either is true):
    - Inbound SMS or Email reply since workflow start, OR
    - Opportunity stage is now "Scheduled", "In Progress", or "Completed".
16. Save.

17. **YES branch (replied or moved):** "+" → "End workflow". Save.
18. **NO branch:** continue to step 19.

19. "+" → "Send SMS" action. Name: `QF-001 SMS`. Use the first-of-conversation pattern from Appendix B:
    - Wrap in If/Else: `First-of-conversation?` (gated on tag `compliance:initial-sms-sent`).
    - YES sub-branch (already messaged before; no footer):
      ```
      Hi {{contact.first_name}}, just checking — did the quote come through OK? Happy to walk through any of it.
      ```
    - NO sub-branch (first message; append footer):
      ```
      Hi {{contact.first_name}}, just checking — did the quote come through OK? Happy to walk through any of it.

      Reply STOP to opt out. HELP for help.
      ```
      then add tag `compliance:initial-sms-sent`.

20. After the SMS sub-branches merge, click "+" → "If/Else" action. Name: `Email-preferred contact?`.
21. Condition: Contact custom field `Preferred Contact Method` includes "Email".
22. Save.

23. **YES branch (send email in parallel):**
    - "+" → "Send Email" → `EMAIL-QF-001`.
    - Subject: `Did the quote land OK?`
    - Preheader: `Just making sure it didn't end up in spam.`
    - Body:
      ```
      Hi {{contact.first_name}},

      Just checking in — wanted to make sure the quote I sent for {{opportunity.job_type}} actually landed in your inbox. Sometimes they get filtered, especially with the PDF attached.

      If you've got it, no need to reply — just letting you know I'm here if anything didn't make sense.

      If you didn't get it, hit reply and I'll re-send.

      Thanks,
      {{custom_values.owner_name}}
      {{custom_values.business_name}}

      ---
      {{custom_values.business_address}}
      {{custom_values.compliance_email_unsub_html}}
      ```
    - Save.

24. **NO branch:** no-op.
25. After merge, "+" → "Wait" → 48 hours. Save. (Total day 3 since trigger.)

**Day 3 check:**

26. "+" → "If/Else" `Replied or moved past Quoted?` (same logic as step 14–16). YES → End workflow. NO → continue.
27. "+" → "If/Else" → `Quote >= financing threshold?`.
    - Condition: Opportunity custom field `Quote Amount` >= custom value `financing_threshold`. Note: GHL's filter UI may not support comparing a custom field directly to a custom value. Workaround: hardcode the threshold per client at build time (e.g., `2500`). Document this; operator updates per client.
    - Save.

28. **YES branch (quote large enough — Variant B with financing mention):**
    - "+" → "Send SMS" → `QF-002B`. Use first-of-conversation pattern.
    - YES sub-branch (no footer):
      ```
      Hi {{contact.first_name}}, forgot to mention — we do offer financing on jobs over ${{custom_values.financing_threshold}}. Worth a look if it helps. Here's the info: {{custom_values.financing_link}}
      ```
    - NO sub-branch: same body + footer + add `compliance:initial-sms-sent` tag.

29. **NO branch (Variant A — default):**
    - "+" → "Send SMS" → `QF-002A`. First-of-conversation pattern.
    - Body (no footer / with footer per Appendix B):
      ```
      {{contact.first_name}}, no rush on a decision — just want to make sure I'm here if you have questions. Happy to tweak the quote if anything didn't fit.
      ```

30. After QF-002 merge, "+" → "If/Else" → `Email-preferred contact?` again.
31. **YES branch:** "+" → "Send Email" → `EMAIL-QF-002`.
    - Subject: `Quick check on your quote`
    - Preheader: `No rush — just want to make sure I'm here if you have questions.`
    - Body:
      ```
      Hi {{contact.first_name}},

      Just circling back on the quote I sent for {{opportunity.job_type}}. No rush on a decision — wanted to make sure it landed and that I'm here if anything wasn't clear.

      A few common questions I get at this point:

      - Can the price move? Sometimes, depending on what we find or what materials you pick. Happy to walk through options.
      - How fast can we start? Usually within {{custom_values.typical_lead_time}} once you green-light it.
      - Financing? See the link if interested: {{custom_values.financing_link}}

      Whenever you're ready, just hit reply.

      Thanks,
      {{custom_values.owner_name}}
      {{custom_values.business_name}}

      ---
      {{custom_values.business_address}}
      {{custom_values.compliance_email_unsub_html}}
      ```
    - Save.
32. After merge, "+" → "Wait" → 96 hours. Save. (Total day 7.)

**Day 7 check:**

33. "+" → "If/Else" `Replied or moved past Quoted?`. YES → End. NO → continue.
34. "+" → "Send SMS" → `QF-003`. First-of-conversation pattern.
    - Body:
      ```
      Hi {{contact.first_name}}, last note from me on this one. If you went with someone else, no worries — just let me know so I can take you off my list. Otherwise I'm here when you're ready.
      ```
35. "+" → "If/Else" → email-preferred branch.
36. **YES branch:** "+" → "Send Email" → `EMAIL-QF-003`.
    - Subject: `Last note on your quote`
    - Preheader: `No pressure — just want to clean up my list.`
    - Body:
      ```
      Hi {{contact.first_name}},

      Last note from me on the {{opportunity.job_type}} quote.

      If you went a different direction, totally fine — just reply with a quick "no thanks" so I can take you off my follow-up list.

      If you're still thinking about it, take your time. Quote is good for another few weeks.

      Thanks either way,
      {{custom_values.owner_name}}
      {{custom_values.business_name}}

      ---
      {{custom_values.business_address}}
      {{custom_values.compliance_email_unsub_html}}
      ```
    - Save.
37. After merge, "+" → "Add Contact Tag" → `priority:warm`. Save.
38. "+" → "Wait" → 7 days. Save. (Total day 14.)

**Day 14 final check:**

39. "+" → "If/Else" `Replied or moved past Quoted?`. YES → End. NO → continue.
40. "+" → "Update Opportunity" action. Configure:
    - Status = `Lost`
    - Lost Reason = `No response` (only if Lost Reason field exists — see Pre-build flag)
    - Stage stays = `Quoted` (do NOT move; the spec wants the stage to stay for historical record)
    - Save.
41. "+" → "Add Contact Tag" → `status:lost`. Save.
42. "+" → "Add Contact Tag" → `priority:cold`. Save.
43. "+" → "Remove Contact Tag" → `priority:warm`. Save.
44. (Optional, if Workflow 7 — 90-Day Reactivation — uses opt-in tagging) "+" → "Add Contact Tag" → `react:eligible-90d`. Save. *Spec note: Workflow 7 enrolls based on `Completion Date` and tags, so this enrollment tag may not be needed. Verify against WF-007 build doc.*
45. "+" → "End workflow". Save.
46. Top right → "Save".

### 4. Branches and waits diagram

```
[Trigger: Opportunity entered Quoted]
  Filters: Quote Amount not empty, not status:dnc-sms
  ↓
[If/Else: Quote Sent Date set?]
  ├─ NO  → [Send EMAIL-QUOTE-001] → [Set Quote Sent Date = today]
  └─ YES → (no-op)
  ↓ (merge)
[Wait 24h]
  ↓
[If/Else: replied OR stage past Quoted?]
  ├─ YES → END
  └─ NO  → [SMS QF-001 (first-of-conv branch)]
              ↓
              [If/Else: email-preferred?]
                ├─ YES → [Send EMAIL-QF-001]
                └─ NO  → (no-op)
              ↓ (merge)
              [Wait 48h]
                ↓
              [If/Else: replied OR moved?]
                ├─ YES → END
                └─ NO  → [If/Else: Quote >= financing_threshold?]
                            ├─ YES → [SMS QF-002B (financing variant)]
                            └─ NO  → [SMS QF-002A]
                          ↓ (merge)
                          [If/Else: email-preferred?]
                            ├─ YES → [Send EMAIL-QF-002]
                            └─ NO  → (no-op)
                          ↓ (merge)
                          [Wait 96h]
                            ↓
                          [If/Else: replied OR moved?]
                            ├─ YES → END
                            └─ NO  → [SMS QF-003]
                                       ↓
                                     [If/Else: email-preferred?]
                                       ├─ YES → [Send EMAIL-QF-003]
                                       └─ NO  → (no-op)
                                     ↓ (merge)
                                     [Add tag priority:warm]
                                       ↓
                                     [Wait 7d]
                                       ↓
                                     [If/Else: replied OR moved?]
                                       ├─ YES → END
                                       └─ NO  → [Update Opp: status=Lost, Lost Reason=No response]
                                                  ↓
                                                [Add tag status:lost]
                                                  ↓
                                                [Add tag priority:cold]
                                                  ↓
                                                [Remove tag priority:warm]
                                                  ↓
                                                END
```

### 5. Edge cases

- **Customer says "let me think about it":** customer reply triggers exit at the next If/Else check. If staff want the drip to continue, they can manually re-enroll the contact. Spec acknowledges this — humans handle.
- **Customer accepts via email:** GHL detects inbound email reply → "replied" condition fires → exit. If staff manually moves the opportunity to Scheduled, the stage-move condition also fires.
- **Quote re-sent:** if `Quote Sent Date` is updated mid-drip, we don't loop the trigger automatically (trigger is stage-change, not field-update). To explicitly support re-quotes restarting the drip, operator would build a separate "stage Quoted re-entry" workflow OR add a manual re-enrollment path. Use tag `quote:revised` as a guard. Out of scope for v1; flagged.
- **Quote Amount missing:** trigger filter at step 6 prevents fire. Document this — staff must set Quote Amount before moving to Quoted.
- **DNC SMS:** trigger filter excludes; carrier-level STOP also enforced via exit conditions.
- **Financing threshold gate:** see step 27 note — GHL filter UI limitations may force hardcoding the threshold. Operator must update per client.

### 6. Test plan

1. Pre-flight: confirm all required custom values populated, `Quote Amount` field exists, and pipeline stage `Quoted` exists.
2. Create test contact + opportunity in pipeline `Jobs`. Set Job Type = "Test job". Set Preferred Contact Method = "SMS" first.
3. Move the opportunity to stage `Quoted`. Set Quote Amount = `1000` (below financing threshold). Do NOT pre-set Quote Sent Date.
4. Verify: workflow fires (check Execution Log). Step 1 — EMAIL-QUOTE-001 sends. Step 2 — Quote Sent Date now set to today.
5. Wait 24h (or use GHL's "skip wait" override on the test execution if available — Settings → Test Mode). Verify QF-001 SMS arrives. No email (Preferred = SMS).
6. Wait 48h. Verify QF-002 Variant A arrives (Quote Amount under threshold).
7. Wait 96h. Verify QF-003 SMS arrives. Tag `priority:warm` applied.
8. Wait 7d. Verify opportunity status = Lost, Lost Reason = "No response", stage still `Quoted`. Tags `status:lost` and `priority:cold` applied. `priority:warm` removed.
9. Re-test with new contact: Preferred Contact Method = "Email", Quote Amount = `5000` (above threshold). Verify all email parallel-sends fire AND Variant B financing SMS fires at day 3.
10. Re-test reply-exit: at any wait stage, send an inbound SMS from test phone. Verify workflow exits at the next If/Else.
11. Check Execution Log for any errors.

### 7. Exit conditions configured

Workflow → Settings → Exit Conditions:

- Customer replies inbound SMS or email (any content) → exit.
- Opportunity stage moves to `Scheduled`, `In Progress`, or `Completed` → exit.
- Opportunity status set to `Won`, `Lost`, or `Abandoned` (any non-Open) → exit.
- Contact tagged `status:dnc-sms` → halt SMS portion. (Email portion continues unless `status:dnc-email` is also present.)

Note: GHL's exit-condition UI may not natively support "halt SMS only, continue email." If it doesn't, set the exit condition to fully halt on `status:dnc-sms` and document the limitation.

### 8. Settings tab configuration

- **Allow re-entry:** NO. A contact who exits this drip should not re-enter automatically on a stage bounce. (Edge case — re-quote — handled manually or by separate workflow.)
- **Stop on response:** YES.
- **Time window restrictions:** none at workflow level.
- **Quiet hours (SMS):** 9 PM – 8 AM customer local time.

---

## Workflow 5: Job Complete -> Review Request

### 1. Header

- **Name:** Trades — Job Complete -> Review Request
- **Internal ID:** WF-005
- **Goal:** Acknowledge job completion, then ask for a review 2 hours later (still in good mood, but enough time to evaluate). Follow up at day 3 and day 14.
- **Status:** not built

### 2. Pre-build checklist

**Pipeline:**
- `Jobs` — id `IxxnY72brmfhyp0vfcmx`
- Stage `Completed` — id `2ea5a3ea-a795-4a1e-b76d-05b7c54a80f2` (trigger)
- Stage `Review Requested` — id `df660633-b51f-48bb-817a-5a353946eb71` (workflow moves opp here)

**Opportunity custom fields:**
- `Job Type` — id `FVLoCzMXuWcKGyWrxUJF`
- `Completion Date` — id `HlBNjnti0JeY2ZnTL50C`
- `Review Sent` — id `UtwBUbr1HADW3DrhIwgK`
- `Review Left` — id `0f8n1oGGFU6qQ58RFPIq`

**Contact custom fields:**
- `Service Address` — id `s2qDkdR9YDzs6TamD3cY`
- `Preferred Contact Method` — id `lrGGkKLfVsgBdISJvqUM`

**Custom values:**
- `business_name` — id `rQhoyhCWKhZKdb2oYwQM`
- `business_phone` — id `Rmxgj5pF6lJy53sjYahn`
- `business_email` — id `RKHlFMHUjOXA20eP0485`
- `business_address` — id `U8Fkvk5kEilIIfyFp7em`
- `owner_name` — id `ihX5DowD8vG3PXhIfXTv`
- `review_link` — id `LrA2pJX9E5SKJ1RgqgsX`
- `service_warranty_text` — id `9M2bVnosoXd7xDrsjcRg`
- `compliance_sms_footer` — id `XGjFIRFnEc1ys5ULTQNP`
- `compliance_first_message_check_enabled` — id `YES5e4qJSSFL8d96VDqt`
- `compliance_email_unsub_html` — id `DUl31EnKTbg41dClPtwa`
- `dispatch_email` — id `xMWYXdi55bYdZ11D8gbh`
- `owner_phone` — id `raIefPh7GCXX3XxxxClw`

**Tags used:**
- `stage:completed` — present
- `stage:review-requested` — present
- `status:review-not-left` — present
- `status:won` — present
- `escalation:open` — **NOT in seed list.** Operator must create. Used when customer replies negatively to COMP-001.
- `compliance:initial-sms-sent` — operator-created (see Appendix B)

**Templates referenced:**
- COMP-001 Variant A (SMS)
- REV-001 Variant A (SMS)
- EMAIL-REV-001
- REV-002 Variant A (SMS)

### 3. Step-by-step UI build

1. Navigate: Automation → Workflows → "+ Create Workflow" → Start from Scratch.
2. Workflow name: `Trades — Job Complete -> Review Request`.
3. Click "Add New Workflow Trigger".
4. Trigger: "Pipeline Stage Changed".
5. Trigger name: `Opportunity entered Completed`.
6. Filters:
    - Pipeline = "Jobs"
    - To Stage = "Completed"
    - Opportunity custom field `Review Sent` = `false` (or empty)
    - Opportunity custom field `Completion Date` = "is not empty"
    - Contact Tags doesn't include `status:dnc-sms`
7. Save Trigger.

**Step 1 — COMP-001 immediate acknowledgment:**

8. Click "+" below trigger → wrap with "If/Else" → `First-of-conversation?` (Appendix B). Save.
9. **YES sub-branch (first-of-conv):**
    - "+" → "Send SMS" → name `COMP-001 first-of-conversation`.
    - Body:
      ```
      {{contact.first_name}}, all wrapped up. Thanks for the work. {{custom_values.service_warranty_text}} I'll send a follow-up in a bit.

      Reply STOP to opt out. HELP for help.
      ```
    - Save.
    - "+" → "Add Contact Tag" → `compliance:initial-sms-sent`. Save.
10. **NO sub-branch:**
    - "+" → "Send SMS" → name `COMP-001`.
    - Body:
      ```
      {{contact.first_name}}, all wrapped up. Thanks for the work. {{custom_values.service_warranty_text}} I'll send a follow-up in a bit.
      ```
    - Save.
11. After merge, "+" → "Wait" → 2 hours. Save.

**Step 2 — Check for negative reply, then send REV-001:**

12. "+" → "If/Else" → name `Negative reply received?`.
13. Condition: Inbound SMS or Email since workflow start contains keyword (any of) "problem", "issue", "broken", "wrong", "complaint", "not working", "not happy". (GHL keyword filter on the "Customer Replied" event — may need to be implemented as a "Customer Replied" sub-trigger reading the message body. If the UI doesn't expose body-keyword matching natively, simpler approach: skip this auto-detection and rely on staff manually pausing the workflow if a negative reply comes in. **Document this limitation.**)
14. **YES branch:**
    - "+" → "Add Contact Tag" → `escalation:open`. Save.
    - "+" → "Send Internal Email" → to `{{custom_values.dispatch_email}}` AND CC `{{custom_values.owner_phone}}` (if SMS internal alert is preferred, swap to "Send Internal SMS").
      - Subject: `Escalation: {{contact.first_name}} replied negatively after job complete`
      - Body: `Customer just sent a complaint-style reply on {{opportunity.job_type}} (completed {{opportunity.completion_date}}). Workflow paused — please reach out before any review request goes out.`
    - Save.
    - "+" → "End workflow". Save.
15. **NO branch:** continue.

16. "+" → "Send SMS" → wrap in `First-of-conversation?` If/Else (Appendix B).
    - Sub-branch first-of-conv body (note: should never trigger this branch in practice since COMP-001 already fired, but include the conditional for safety):
      ```
      {{contact.first_name}}, if today went well, would you mind leaving a quick Google review? Means a lot to a small shop. {{custom_values.review_link}}

      Reply STOP to opt out. HELP for help.
      ```
    - No-footer body (the realistic path):
      ```
      {{contact.first_name}}, if today went well, would you mind leaving a quick Google review? Means a lot to a small shop. {{custom_values.review_link}}
      ```
    - Save.

17. "+" → "If/Else" → `Email-preferred contact?`.
18. Condition: Contact `Preferred Contact Method` = "Email".
19. Save.
20. **YES branch (send email ~5 min after SMS):**
    - "+" → "Wait" → 5 minutes. Save.
    - "+" → "Send Email" → `EMAIL-REV-001`.
    - Subject: `Quick favor?`
    - Preheader: `If today went well, a Google review really helps a small shop.`
    - Body:
      ```
      Hi {{contact.first_name}},

      Hope everything looks and works the way you wanted on the {{opportunity.job_type}}.

      If you've got a minute, would you mind leaving us a quick Google review? It's the single biggest thing that helps a small shop like ours — way more than ads.

      Leave a review: {{custom_values.review_link}}

      Doesn't need to be long. A sentence or two about how it went is plenty.

      If anything wasn't right, please tell me first — reply to this email or call {{custom_values.business_phone}} and I'll make it right before you do anything else.

      Thanks,
      {{custom_values.owner_name}}
      {{custom_values.business_name}}

      ---
      {{custom_values.business_address}}
      {{custom_values.compliance_email_unsub_html}}
      ```
    - Save.
21. **NO branch:** no-op.

**Step 3 — Mark Review Sent and move opportunity:**

22. After merge, "+" → "Update Opportunity" action.
    - `Review Sent` = `true`
    - Stage = `Review Requested` (id `df660633-b51f-48bb-817a-5a353946eb71`)
    - Save.
23. "+" → "Add Contact Tag" → `stage:review-requested`. Save. (Belt-and-suspenders; Workflow 8 — Stage Mirror — should also do this. See Appendix C.)
24. "+" → "Remove Contact Tag" → `stage:completed`. Save.

**Step 4 — Day-3 nudge:**

25. "+" → "Wait" → 3 days. Save.
26. "+" → "If/Else" → name `Review left?`.
27. Condition: Opportunity `Review Left` = `true`.
28. **YES branch:** "+" → "End workflow". Save. (Workflow 6 picks it up.)
29. **NO branch:**
    - "+" → "Send SMS" → name `REV-002`. Use first-of-conv pattern (in practice will be the no-footer path).
      ```
      {{contact.first_name}}, no pressure on the review — last nudge from me. {{custom_values.review_link}}
      ```
    - Save.

**Step 5 — Day-14 final:**

30. "+" → "Wait" → 11 days. Save. (Total 14 days post-completion.)
31. "+" → "If/Else" → `Review left?` again.
32. **YES branch:** End workflow.
33. **NO branch:**
    - "+" → "Add Contact Tag" → `status:review-not-left`. Save.
    - "+" → "Update Opportunity" → status = `Won`. Stage stays `Review Requested`. Save.
    - "+" → "Add Contact Tag" → `status:won`. Save. (If not already present from prior workflow.)
    - "+" → "End workflow". Save.

34. Top right → "Save".
35. Configure exit conditions and settings — see sections 7 and 8.

### 4. Branches and waits diagram

```
[Trigger: Opportunity entered Completed]
  Filters: Review Sent = false, Completion Date set, not status:dnc-sms
  ↓
[If/Else: first-of-conv?]
  ├─ YES → [SMS COMP-001 + footer] → [Add tag compliance:initial-sms-sent]
  └─ NO  → [SMS COMP-001 no footer]
  ↓ (merge)
[Wait 2h]
  ↓
[If/Else: negative reply detected?]
  ├─ YES → [Add tag escalation:open] → [Internal alert] → END
  └─ NO  → [SMS REV-001 (first-of-conv pattern)]
              ↓
              [If/Else: email-preferred?]
                ├─ YES → [Wait 5 min] → [Send EMAIL-REV-001]
                └─ NO  → (no-op)
              ↓ (merge)
              [Update opp: Review Sent=true, stage=Review Requested]
                ↓
              [Add tag stage:review-requested] → [Remove tag stage:completed]
                ↓
              [Wait 3d]
                ↓
              [If/Else: Review Left = true?]
                ├─ YES → END
                └─ NO  → [SMS REV-002]
                            ↓
                          [Wait 11d]
                            ↓
                          [If/Else: Review Left = true?]
                            ├─ YES → END
                            └─ NO  → [Add tag status:review-not-left]
                                       ↓
                                     [Update opp: status=Won]
                                       ↓
                                     [Add tag status:won]
                                       ↓
                                     END
```

### 5. Edge cases

- **Job complete but customer owes money:** review request still goes out. Spec says owner can manually pause if they want — handled by manual workflow halt (operator owner can mark contact `status:dead` or move opp out of the trigger path).
- **Multi-day jobs:** stage moves to Completed only on the last day. If staff marks early, the timer is correct. Workflow has no protection against premature stage move; relies on staff process.
- **Repeat customer:** REV-001 still goes out. Google de-duplicates reviews. Acceptable per spec.
- **Negative reply auto-detection:** step 13 keyword approach has GHL UI limitations — may need staff-driven manual escalation as fallback. Flagged.
- **Review Sent already true (re-entry guard):** trigger filter at step 6 prevents re-fire on stage-bounce.
- **`Review Left` set true before day 3:** step 27 If/Else exits cleanly. No double-asks.

### 6. Test plan

1. Pre-flight: ensure `review_link`, `service_warranty_text`, `business_name`, `owner_name` custom values populated. Confirm pipeline stages `Completed` and `Review Requested` exist with the expected IDs.
2. Create test contact + opportunity. Set Service Address, Job Type = "Test", Completion Date = today, Preferred Contact Method = "SMS". Review Sent and Review Left should be false/empty.
3. Move opportunity to stage `Completed`.
4. Within 30 seconds, verify COMP-001 SMS arrives. First test = with footer. Verify `compliance:initial-sms-sent` tag added.
5. Wait 2h (or use test-mode skip-wait). Verify REV-001 SMS arrives. Verify opportunity now in stage `Review Requested`. Verify `stage:review-requested` tag on contact, `stage:completed` removed. Verify Review Sent = true.
6. From the test phone, do nothing for 3 days (or skip). Verify REV-002 SMS arrives.
7. Wait 11 more days (or skip). Verify `status:review-not-left` tag added, opportunity status = Won.
8. Re-test path: new contact with Preferred Contact Method = "Email". Verify both SMS and email fire 5 min apart at REV-001.
9. Re-test escalation path: at the 2h wait, send "there's a problem with the work" SMS reply from test phone. (Only valid if step 13 keyword detection was successfully implemented; otherwise simulate by manually adding `escalation:open` tag.)
10. Re-test exit-on-review: after REV-001 sends, manually set Review Left = true on the opportunity. Verify the day-3 If/Else exits the workflow.
11. Execution Log review.

### 7. Exit conditions configured

Workflow → Settings → Exit Conditions:

- `Review Left` = true → exit (Workflow 6 — Review Reply Auto-Thanks — handles the rest).
- Customer replies STOP → carrier-level halt of SMS. Email continues if not unsubscribed.
- Customer replies negatively (escalation:open tag added) → exit via step 14.
- Opportunity status = `Lost` or `Abandoned` (rare for completed jobs but possible) → exit.

### 8. Settings tab configuration

- **Allow re-entry:** NO. The `Review Sent = false` trigger filter is the gate. Once true, can't re-enter.
- **Stop on response:** PARTIAL — don't blanket stop on customer reply, since a one-word "thanks" reply shouldn't kill the review request. Configure: stop only on STOP keyword (carrier handles) or on negative-keyword match (step 13). Otherwise continue.
- **Time window restrictions:** none.
- **Quiet hours (SMS):** 9 PM – 8 AM customer local time. Critical here — REV-001 fires 2h after job complete; if a job wraps at 9 PM, REV-001 would queue for 8 AM next day. That's the desired behavior.

---

# Appendix

## Appendix A — Business hours implementation

GHL has no native filter that parses arbitrary office-hours strings. Two options:

### Option 1 (recommended): GHL Day & Time filter

Inside any If/Else node, the GHL UI exposes a "Day & Time" condition. Configure:

- **Mon:** 8:00 AM – 6:00 PM
- **Tue:** 8:00 AM – 6:00 PM
- **Wed:** 8:00 AM – 6:00 PM
- **Thu:** 8:00 AM – 6:00 PM
- **Fri:** 8:00 AM – 6:00 PM
- **Sat:** 9:00 AM – 1:00 PM
- **Sun:** Closed

Timezone: sub-account default (Settings → Business Profile → Timezone).

Per-client: operator updates these hours when the client's `office_hours` custom value differs from the default. This is duplicative with the custom value (which is display-only — used in template bodies for "we're open Mon–Fri 7–6" copy), but GHL's filter doesn't parse the custom value text, so the duplication is unavoidable.

### Option 2: Custom Code node

GHL's "Code" action (advanced) can read `{{custom_values.office_hours}}` as a string and apply regex parsing. Not recommended for non-developers; only use if a client has highly variable hours that can't be statically configured.

## Appendix B — Compliance footer (first-of-conversation pattern)

The footer string `Reply STOP to opt out. HELP for help.` should attach only to the FIRST outbound SMS this contact has ever received from this business. After the first send, all subsequent SMS in the same conversation chain omit the footer.

Implementation pattern (used inside every Send SMS step in workflows 1, 3, 5):

```
[If/Else: Contact has tag compliance:initial-sms-sent?]
  ├─ YES (already messaged before)
  │    └─ [Send SMS — body only, no footer]
  └─ NO (first-ever message)
       ├─ [Send SMS — body + "\n\nReply STOP to opt out. HELP for help."]
       └─ [Add Contact Tag: compliance:initial-sms-sent]
  ↓ (merge — both paths converge)
```

The custom value `compliance_sms_footer` = `Reply STOP to opt out. HELP for help.` is reference-only; copy/paste the footer text literally into the SMS body in the YES sub-branch (GHL won't reliably interpolate a custom value mid-line; literal paste avoids surprises).

The custom value `compliance_first_message_check_enabled` defaults to `true` and is documentation of the policy. The actual gate is the contact tag `compliance:initial-sms-sent`.

**Operator setup:** before publishing any of these workflows, manually create the tag `compliance:initial-sms-sent` (Settings → Tags → "+ New Tag"). It's not in the manifest seed list.

## Appendix C — Stage tag rotation (belt and suspenders)

Workflow 8 — Stage Mirror — handles `stage:*` tag rotation on every opportunity stage change. However, Stage Mirror runs on its own trigger and may have a small lag.

When a workflow itself moves an opportunity to a new stage (e.g., WF-005 step 22 moves opp to `Review Requested`), the workflow should also explicitly:

1. Add the new `stage:<kebab>` tag to the contact.
2. Remove the previous `stage:<kebab>` tag from the contact.

Don't rely on Stage Mirror alone in the same execution path. The redundancy is intentional — if Stage Mirror is paused, broken, or slow, in-workflow tag actions keep audience filtering accurate during the brief window.

---

## Cross-workflow dependencies

- Workflow 1 (Missed-Call) and Workflow 5 (Review Request) both rely on the `compliance:initial-sms-sent` tag pattern. The first workflow that messages a given contact creates the tag; subsequent workflows just check it. This means workflows can be built in any order, but the tag must exist before any workflow is published.
- Workflow 3 (Quote Drip) and Workflow 5 (Review Request) both need pipeline `Jobs` stages to exist with the IDs in the manifest. If stages are renamed or re-created, the manifest is stale — re-run `npm run export` and regenerate this guide.
- Workflow 5 implicitly depends on Workflow 6 (Review Reply Auto-Thanks) to handle the `Review Left = true` follow-up. WF-006 is owned by Agent B; coordinate the trigger handoff.

## Pre-publish checklist for all three workflows

Before flipping any workflow to "Published":

1. All required custom values populated, no `stillPlaceholder: true` entries (check manifest).
2. Tags `mct:cooldown`, `compliance:initial-sms-sent`, `quote:revised`, `escalation:open` manually created.
3. Custom field `Lost Reason` created (currently missing per manifest — `present: false`).
4. Test plan executed end-to-end on each workflow with a controlled phone number.
5. Quiet hours configured on each workflow's Settings tab.
6. Internal alert recipients (`dispatch_email`, `owner_phone`) verified to point to staff who actually monitor those channels.
7. Pipeline `Jobs` and all 7 stages confirmed present (cross-check with manifest stage IDs).
