# Pipeline

The Trades-Base snapshot ships with a single opportunity pipeline named **"Jobs"**. It has 7 stages that match how a trade business actually moves a lead from inbound contact to closed job to repeat customer.

**Won/Lost is not a stage.** In GHL, won/lost is an opportunity *status* flag (open, won, lost, abandoned) that lives independently of the stage. So a job in the Review Requested stage can carry status = won; a job that died at Quoted can stay in Quoted with status = lost. Filter and report on status, not on a terminal stage.

Stages are ordered. Movement is mostly forward, but bouncebacks (e.g., from Scheduled back to Quoted on a re-quote) are allowed and don't break workflows — workflows fire on entry to each stage, not on direction.

## Stage summary

| # | Stage | One-line definition | SLA |
|---|-------|---------------------|-----|
| 1 | New Lead | Lead has come in but no human has touched it yet | Move within 5 min during business hours, 1h after-hours |
| 2 | Contacted | A human (or our automation) has reached out and made contact | 24h to next stage |
| 3 | Quoted | A written quote has been sent to the customer | 7 days, then mark status = lost or follow-up extended |
| 4 | Scheduled | Customer accepted the quote and a job date is on the calendar | Until scheduled date |
| 5 | In Progress | Tech is dispatched or actively on-site | Until job done |
| 6 | Completed | Work is finished and signed off | 2h before review request fires |
| 7 | Review Requested | Review request has been sent | 14 days max in this stage |

## Stage details

### 1. New Lead

- **Definition:** A new contact has come in via web form, missed call, GBP message, manual entry, or chatbot. No human acknowledgment yet.
- **Entry trigger:** Workflow `New Lead Intake` creates the opportunity automatically when a contact is tagged `stage:new-lead` or arrives via a connected source.
- **Exit trigger:** Manual move to **Contacted** by staff, OR automatic move when an outbound SMS/call/email is logged on the contact.
- **SLA:** Move within 5 minutes during business hours; within 1 hour after-hours. The intake workflow auto-sends `NEW-001` to bridge that window.
- **Workflows that fire on entry:** `New Lead Intake`

### 2. Contacted

- **Definition:** Outbound contact has been made. Customer is aware we exist, may be discussing scope, may have asked for a quote.
- **Entry trigger:** Manual, or auto when the first outbound message is logged.
- **Exit trigger:** Quote PDF/document is sent (manual move to Quoted), or marked Lost.
- **SLA:** 24 hours to either send a quote or qualify out.
- **Workflows that fire on entry:** None automatic. Owner alert if stalled >48h (handled by `Stalled Opportunity` watchdog inside `New Lead Intake`).

### 3. Quoted

- **Definition:** A written quote (PDF, email, GHL document) has been sent. Customer is deciding.
- **Entry trigger:** Manual move when quote is sent. Custom field `Quote Amount` should be populated at this point.
- **Exit trigger:** Customer accepts (move to Scheduled), declines (set opportunity status = lost; opportunity stays in Quoted), or goes cold after follow-ups (auto-set status = lost on day 14 of no reply).
- **SLA:** 7 days before drip reaches end. After day 14 with no reply, auto-set status = lost.
- **Workflows that fire on entry:** `Quote Follow-up Drip` (sends QF-001 day 1, QF-002 day 3, QF-003 day 7).

### 4. Scheduled

- **Definition:** Quote accepted, job is on the calendar with a date.
- **Entry trigger:** Manual move + populating `Scheduled Date` custom field. Booking via calendar link auto-moves and auto-fills.
- **Exit trigger:** Tech marks job started (move to In Progress), or customer cancels (set opportunity status = lost with reason; opportunity stays in Scheduled for the historical record).
- **SLA:** Stays here until the scheduled date.
- **Workflows that fire on entry:** `Appointment Confirmation + Reminders` (sends APT-001 immediately, APT-002 24h before, APT-003 2h before).

### 5. In Progress

- **Definition:** Tech is en route or working. Active job.
- **Entry trigger:** Manual move by dispatcher. Mobile app "start job" action also moves the stage.
- **Exit trigger:** Tech marks job complete.
- **SLA:** No fixed SLA. Same-day jobs move within hours; multi-day jobs stay until done.
- **Workflows that fire on entry:** Optional `APT-004` (tech on the way) — fires when staff manually triggers the "Tech Dispatched" action, not on stage entry alone.

### 6. Completed

- **Definition:** Work is finished. Customer has signed off (or job is otherwise wrapped).
- **Entry trigger:** Manual move + populating `Completion Date` custom field.
- **Exit trigger:** Auto-move to Review Requested 2 hours after entry (or sooner if staff manually advances).
- **SLA:** 2 hours before the review request fires.
- **Workflows that fire on entry:** `Job Complete -> Review Request` (sends `COMP-001` immediately, then `REV-001` 2h later).

### 7. Review Requested

- **Definition:** Review request has been sent. We're waiting on the customer to leave a review or respond.
- **Entry trigger:** Auto from `Job Complete -> Review Request` workflow.
- **Exit trigger:** Opportunity status set to won (default) or lost; auto-set won after the 14-day review timeout. Stage stays at Review Requested — the status flag is what closes the loop.
- **SLA:** 14 days max. After that, auto-set status = won and add tag `status:review-not-left`.
- **Workflows that fire on entry:** Continues `Review Request` workflow with `REV-002` reminder on day 3. On status = won, `90-Day Reactivation` is scheduled (REACT-001 at day 90 plus seasonal reminders for HVAC/roofing/septic).

## Closing the loop — opportunity status

Won/Lost is set on the opportunity status field, independent of stage. Combined with the matching tags (`status:won`, `status:lost`), it drives reporting and reactivation:

- A job that completes normally ends up in **Review Requested** with status = **won**.
- A quote that goes cold stays in **Quoted** with status = **lost** and `Lost Reason` populated.
- A scheduled job that gets cancelled stays in **Scheduled** with status = **lost** so the historical timeline is preserved.

Workflows key off the status flag (and the corresponding tags), not a terminal stage. `90-Day Reactivation` filters on `status:won`; lost-job analytics filter on `status:lost`.

## Stage transitions and triggers (table view)

| From | To | Trigger | Workflow fired |
|------|----|---------|----------------|
| (none) | New Lead | Inbound source | New Lead Intake |
| New Lead | Contacted | Outbound logged or manual | — |
| Contacted | Quoted | Manual + quote sent | Quote Follow-up Drip |
| Quoted | Scheduled | Manual or calendar booking | Appointment Confirmation + Reminders |
| Quoted → (status=lost) | (stage stays Quoted) | Day 14 no reply OR manual | — |
| Scheduled | In Progress | Manual or "start job" action | — |
| In Progress | Completed | Manual or "complete job" action | Job Complete -> Review Request |
| Completed | Review Requested | Auto, 2h after entry | (continues Review workflow) |
| Review Requested | (status=won) | Review left or 14d timeout | 90-Day Reactivation |

## Notes

- **Bouncebacks are fine.** Moving from Scheduled back to Quoted (because the customer wanted a revised quote) won't double-fire workflows; each workflow has a "first time entering this stage" guard.
- **STOP replies** halt all SMS workflows immediately and add tag `status:dnc-sms`. Email workflows continue unless the contact also unsubscribes.
- **No-reply triage** at the Contacted and Quoted stages is owned by the human, not automation. The watchdog only sends an internal alert; it doesn't message the customer beyond the scripted drip.
