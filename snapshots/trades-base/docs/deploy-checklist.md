# Deploy Checklist

Per-client deployment of the Trades-Base snapshot. Allow 2–3 hours for the first deploy of your career, 60–90 minutes once you've done a few.

Work top to bottom. Don't skip the smoke test.

## Pre-deploy (do before touching the client account)

- [ ] **Confirm the client owns their GHL sub-account.** If they're on a Solo plan reseller, you may need agency-level access first.
- [ ] **Confirm Twilio / phone number readiness.** A2P 10DLC registration takes 1–7 business days; start it BEFORE deploy day.
- [ ] **Get Google review link.** Format: `https://g.page/r/{cid}/review`. Have the client confirm it goes to *their* business profile and not a stale duplicate.
- [ ] **Get business basics from client.** Name, phone, email, address, hours, emergency phone (if applicable), owner first name.
- [ ] **Get tech roster.** First names are enough.
- [ ] **Confirm trade.** Pick the primary trade for `Trade Type` defaults — single-trade businesses are simpler than mixed shops.

## Step 1 — Load the snapshot

- [ ] In your agency dashboard, locate the `Trades-Base v1.0.1` snapshot.
- [ ] Push to the client's sub-account.
- [ ] Wait for import to complete (5–15 minutes — GHL can be slow).
- [ ] Verify in the client account:
  - [ ] Pipeline `Jobs` exists with 7 stages (New Lead → Review Requested; Won/Lost is the status flag, not a stage)
  - [ ] Custom fields are present (spot-check 5)
  - [ ] Workflows are present but **paused**
  - [ ] Custom values exist but are empty

## Step 2 — Fill custom values

Open Settings → Custom Values. Fill every value flagged Required in `custom-values.md`:

- [ ] `business_name`
- [ ] `business_phone`
- [ ] `business_email`
- [ ] `business_address`
- [ ] `service_area`
- [ ] `review_link`
- [ ] `booking_link`
- [ ] `office_hours`
- [ ] `after_hours_message`
- [ ] `owner_name`
- [ ] `compliance_sms_footer` (use default)
- [ ] `compliance_email_unsub_html` (use default)

Optional but commonly-needed:
- [ ] `emergency_phone` (HVAC / electric / septic)
- [ ] `dispatch_email`
- [ ] `owner_phone`
- [ ] `social_facebook`, `social_instagram`, `website_url`
- [ ] `service_warranty_text`
- [ ] `seasonal_tuneup_offer` (HVAC mostly)

## Step 3 — Connect Twilio (A2P 10DLC)

This is the longest sub-step. Complete the **A2P 10DLC checklist** below first if it isn't already done.

- [ ] In GHL: Settings → Phone Numbers → Connect Twilio
- [ ] Either bring the client's existing Twilio account or have us provision a sub-account
- [ ] Buy a local long-code number in their area code (or port an existing one — porting takes 7–14 days, plan ahead)
- [ ] Assign the number as the default for SMS in this account
- [ ] Send a test SMS from GHL to your own phone — confirm it lands and the from-number is correct
- [ ] Confirm A2P campaign approval status is **Active** (not pending). Workflows will throttle or block on pending campaigns.

### A2P 10DLC checklist (do this 1–2 weeks before deploy)

A2P 10DLC = "Application-to-Person 10-Digit Long Code." It's the carrier registration that lets your messages actually deliver in volume. Skip it and your SMS goes to spam or doesn't deliver at all.

- [ ] **Brand registration:**
  - [ ] Legal business name (must match EIN documents exactly)
  - [ ] EIN (employer identification number)
  - [ ] Business address (must match registered business address)
  - [ ] Business website (must be live and clearly belong to the business)
  - [ ] Business phone (often a different number than the one you're texting from)
  - [ ] Business vertical (Construction / Trades is usually the right fit)
- [ ] **Campaign registration:**
  - [ ] Campaign type: typically "Mixed" or "Customer Care"
  - [ ] Sample messages (use 2–3 from the SMS library — paste real templates with example values, not raw `{{}}`)
  - [ ] Opt-in flow description: "Customers opt in by submitting a contact form on {{website_url}} or by initiating contact via call/text/in-person, and the contact form / signage explicitly notifies them they may receive SMS."
  - [ ] Confirm STOP/HELP language is in the first message
  - [ ] Acceptable use: no loans, no high-risk affiliate offers (n/a for trades, but flag it)
- [ ] Save the **Brand ID** and **Campaign ID** into custom values `a2p_brand_id` and `a2p_campaign_id`
- [ ] Wait for approval (1–7 business days, often 2)
- [ ] On rejection: read the reason carefully — usually it's a website/EIN mismatch. Fix and resubmit.

## Step 4 — Connect Google review link

- [ ] Open Google Business Profile, Manage → Get more reviews → copy the short link
- [ ] Paste into custom value `review_link`
- [ ] Click the link from a non-logged-in browser to confirm it opens the review form for the right business
- [ ] If the client has multiple GBP locations, get the link for the location they actually want reviews on

## Step 5 — Connect calendar / booking link

- [ ] Decide: GHL native calendar, or external (Calendly, etc.)?
- [ ] If GHL: build a Calendar in Settings → Calendars. Set hours, buffer time, booking window.
- [ ] Paste calendar URL (or external link) into `booking_link`
- [ ] Test-book yourself a slot from an incognito window

## Step 6 — Set business hours

- [ ] In GHL Settings → Business Profile, set the actual office hours.
- [ ] Confirm timezone is correct (a Michigan client should be Eastern, not UTC).
- [ ] In `office_hours` custom value, write the human-readable version (e.g., `Mon–Fri 7 AM–6 PM, Sat 8 AM–noon`).
- [ ] Verify the Missed-Call Text-Back workflow's branching logic reads the correct hours.

## Step 7 — Email setup (DKIM / SPF)

- [ ] Get the client's domain DNS access (or coordinate with whoever has it).
- [ ] In GHL Settings → Email Services, get DKIM and Return-Path records.
- [ ] Add CNAME records to the client's DNS.
- [ ] Wait 1–24 hours for verification.
- [ ] Send a test email from GHL to yourself + a Gmail and Yahoo address. Check spam folders. If it lands in spam, the DNS records didn't propagate yet.

## Step 8 — Smoke test (run a dummy lead through the full pipeline)

This is the most important step. Don't skip.

- [ ] Create a contact named "Test Customer" with your own phone and email.
- [ ] Trigger Workflow 2 (New Lead Intake) by manually creating an opportunity in stage New Lead with `source:website` tag.
- [ ] Verify NEW-001 SMS arrives within 60 seconds.
- [ ] Move opportunity to Quoted, set `Quote Amount = 100` and `Quote Sent Date = today`.
- [ ] Wait 1 minute, manually fast-forward QF-001's wait step. Verify SMS + email arrive.
- [ ] Move to Scheduled, set `Scheduled Date` to 2 hours from now, `Scheduled Time Window = 1–3 PM`.
- [ ] Verify APT-001 fires.
- [ ] Move to In Progress, then Completed (set `Completion Date = today`).
- [ ] Verify COMP-001 SMS arrives.
- [ ] Wait 2 hours OR manually advance — verify REV-001 + EMAIL-REV-001 arrive.
- [ ] Confirm the opportunity auto-moves to Review Requested.
- [ ] Click the review link in REV-001 and confirm it lands on the right Google profile.
- [ ] **Close the loop with the status flag, not a stage.** Set the opportunity's status to `won` (or `lost` for the bad-path test). The stage stays at Review Requested (won) or wherever it ended (lost) — there is no Won/Lost stage.
- [ ] Confirm `status:won` (or `status:lost`) tag was added to the contact, and `90-Day Reactivation` is scheduled.
- [ ] Reply STOP to a workflow SMS. Confirm `status:dnc-sms` tag is added and subsequent SMS are blocked.
- [ ] Delete the test contact when done.

## Step 9 — Train the client

- [ ] 30-minute live walkthrough (Zoom or in-person):
  - [ ] How to view the Jobs pipeline and move opportunities
  - [ ] How to add a new lead manually
  - [ ] How to read the inbox (multi-channel)
  - [ ] How to mark an opportunity as Completed (and why timing matters for the review request)
  - [ ] How to handle a STOP reply (it's automatic, but they should know what they see)
  - [ ] How to escalate a low-star review (Workflow 6, Path B — they get an alert)
  - [ ] How to update business hours and review link if anything changes
- [ ] Hand them a 1-page cheat sheet (PDF — generate from this checklist, trimmed).
- [ ] Schedule a 7-day check-in to fix anything weird.

## Step 10 — Go live

- [ ] **Activate workflows.** Settings → Workflows → publish each one.
- [ ] Watch the activity log for the first hour. Look for unexpected sends or stuck flows.
- [ ] Send the client a "you're live" email with their dashboard URL and your support contact.
- [ ] Update internal tracker (which clients are on what snapshot version).

## Post-deploy (first 30 days)

- [ ] Day 1: confirm at least one real lead has flowed through correctly
- [ ] Day 7: review activity log, check workflow health dashboard
- [ ] Day 14: review the SMS deliverability — A2P campaigns sometimes throttle silently
- [ ] Day 30: review with client, gather edits to template copy, plan any per-client overrides

## Common pitfalls

- **A2P approval pending → SMS silently fails.** Check status before activating workflows.
- **Custom value `review_link` left as the default placeholder.** Workflows will send a broken link. Catch this in smoke test.
- **Email DKIM not verified.** Emails go to spam. Test before going live.
- **Wrong timezone.** Reminders fire at 3 AM client time. Set timezone in business profile.
- **Two opportunities for the same contact.** Multiple drips fire simultaneously and the customer gets spammed. Train staff to merge or close before creating a new one.
- **`Tech Assigned` field options not populated for the client's actual techs.** APT-004 fires with an empty name. Add their tech roster on day one.
- **Old phone number in `business_phone`.** A customer calls a disconnected line. Verify by calling it.

## Sign-off

When everything above is checked and the client has done one real lead end-to-end:

- [ ] Snapshot version recorded: `1.0.1`
- [ ] Deploy date: ___________
- [ ] Deployed by: ___________
- [ ] Client contact for issues: ___________
- [ ] First-week check-in scheduled: ___________
