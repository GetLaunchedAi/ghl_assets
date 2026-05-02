# Calendars build guide — Trades-Base

This guide rebuilds the two calendars that ship with the Trades-Base snapshot from scratch in the GHL UI. Both calendars feed the `Jobs` pipeline (id `IxxnY72brmfhyp0vfcmx`) and Workflow 4 (`Appointment Confirmation + Reminders`).

Order of operations matters. Build **Calendar A (Estimate Visit) first**, copy its public booking link into the `booking_link` custom value, then build **Calendar B (Service Visit)**. The forms guide assumes `booking_link` is already populated.

## Prerequisites

- Snapshot imported. Pipeline `Jobs` and stage `Scheduled` (id `d024ecde-77aa-48b8-b8a2-072debe55fa7`) exist.
- Custom fields imported. Specifically `Scheduled Date`, `Scheduled Time Window`, `Job Type`, `Job Notes`, `Service Address`.
- Custom values populated for `business_name`, `business_phone`, `dispatch_email`, `office_hours`, `owner_name`.
- At least one team member exists (the calendar needs an assignee).
- A2P registration complete if you intend SMS confirmations from a phone number — though we keep customer SMS off here and let Workflow 4 do it.

---

## Calendar A: Estimate Visit

### Purpose

Customer books an in-person estimate after an inbound lead. This is the calendar whose link goes in `booking_link` and is referenced by `NEW-001`, `QF-001`, and `REACT-001`.

### Spec at a glance

- Slot length: 60 min
- Buffer: 30 min between bookings
- Availability: Mon–Fri 8 AM – 5 PM, Sat 9 AM – 12 PM (default — operator can adjust per client)
- Round-robin across assigned techs (configurable)
- On booking: auto-creates an opportunity in `Jobs` pipeline → `Scheduled` stage
- Auto-fills `Scheduled Date` opportunity field
- Triggers Workflow 4

### Step-by-step

#### A. Create the calendar

1. In the left nav, click **Calendars**.
2. Click **+ New Calendar** (top right).
3. Choose **Service Calendar** (not Round Robin Calendar — Service Calendar supports the round-robin behavior internally and gives us the right intake form options).
4. Click **Continue**.

#### B. Calendar info tab

5. **Calendar Name:** `Estimate Visit`.
6. **Description:** `Book a free in-person estimate. We'll come measure, talk through what you need, and get you a written quote.`
7. **Calendar Logo:** upload the client's logo (or leave default and override per-client).
8. **Custom URL Slug:** `estimate-visit` (results in `https://link.kalamazoowebsitedesign.com/widget/booking/<slug>`).
9. Click **Continue**.

#### C. Team / availability tab

10. **Calendar Type:** confirm **Service Calendar**.
11. **Group:** leave **No Group** (per-client unless they segment by service line).
12. **Team Members:** add every tech who can run an estimate. For multi-tech clients, click **+ Add Team Member** for each.
13. **Meeting Location:** choose **Custom** and enter `Customer's address — see Service Address field`.
14. **Slot Duration:** `60` minutes.
15. **Slot Interval:** `60` minutes (matches duration — no offset stagger).
16. **Buffer Time:** `30` minutes (after each meeting).
17. **Minimum Scheduling Notice:** `4 hours` (so customers can't book a same-hour estimate).
18. **Date Range (in days):** `30` (how far out customers can book).
19. **Maximum Bookings Per Day:** leave blank unless client wants a cap (recommend 6).
20. **Maximum Bookings Per Slot:** `1`.

#### D. Availability sub-section

21. Click **Office Hours** sub-tab.
22. Set the schedule:
    - **Monday:** 08:00 AM – 05:00 PM
    - **Tuesday:** 08:00 AM – 05:00 PM
    - **Wednesday:** 08:00 AM – 05:00 PM
    - **Thursday:** 08:00 AM – 05:00 PM
    - **Friday:** 08:00 AM – 05:00 PM
    - **Saturday:** 09:00 AM – 12:00 PM
    - **Sunday:** Off
23. **Time Zone:** match the sub-account timezone (set under Settings → Business Profile). Bracket-note: confirm with operator before launch — common drift point.
24. Click **Continue**.

#### E. Forms & payment tab

25. **Form Selector:** choose **Default**, then click **Edit Form**.
26. Confirm the booking form has fields in this order. Add via **+ Add Field** if missing:
    1. First Name (text, required)
    2. Last Name (text, required)
    3. Phone (phone, required)
    4. Email (email, required)
    5. **Service Address** (text, required) — set **Map to:** Contact custom field `Service Address`
    6. **What service do you need?** (text, required) — set **Map to:** Opportunity custom field `Job Type`
    7. **Notes** (textarea, optional) — set **Map to:** Opportunity custom field `Job Notes`
27. **Sticky Contact:** ON.
28. **Confirmation Type:** **Thank You Message** (we let Workflow 4 handle the SMS/email confirmation, so don't redirect off-page or we lose the thank-you context).
29. **Thank You Message:** `You're booked. {{owner_name}} will text confirmation in a minute.`
30. **Auto Confirm New Calendar Sessions:** ON.
31. **Allow Reschedule:** ON. Reschedule link expires `24 hours before appointment`.
32. **Allow Cancellation:** ON. Cancel link expires `24 hours before appointment`.
33. **Payment:** OFF (no deposit for an estimate).
34. **Guests:** OFF.
35. Click **Continue**.

#### F. Notifications & additional options tab

36. **Email notifications:**
    - **Confirmation email to attendee:** ON.
    - Click **Edit** and paste the `EMAIL-APT-001` body. Subject: `Confirmed for {{opportunity.scheduled_date}}`. Body:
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
      {{owner_name}}
      {{custom_values.business_name}}
      ```
    - **Reminder email to attendee:** OFF (Workflow 4 sends APT-002 / APT-003 instead).
    - **Cancellation email to attendee:** ON (use GHL default).
    - **Reschedule email to attendee:** ON (use GHL default).
37. **SMS notifications:**
    - **Confirmation SMS to attendee:** OFF. Workflow 4 sends `APT-001` — leaving this on causes a double-send.
    - **Reminder SMS to attendee:** OFF. Workflow 4 sends `APT-002` and `APT-003`.
38. **Internal notifications:**
    - **Notify assigned user:** ON (email).
    - **Notify additional emails:** add `{{custom_values.dispatch_email}}`.
39. **Google Calendar / Outlook integration:** ON for each assigned tech (per-tech connection happens under their user profile, not here).
40. Click **Continue**.

#### G. Pipeline / opportunity automation tab

41. **Add to Pipeline:** ON.
42. **Pipeline:** `Jobs`.
43. **Stage:** `Scheduled`.
44. **Opportunity Status:** `Open`.
45. **Opportunity Name template:** `{{contact.first_name}} {{contact.last_name}} — Estimate`.
46. **Auto-fill custom fields:**
    - `Scheduled Date` ← booking date
    - `Scheduled Time Window` ← booking time slot
    - `Job Type` ← booking form "What service do you need?"
    - `Job Notes` ← booking form "Notes"
47. Click **Save**.

#### H. Publish + grab the link

48. Toggle calendar to **Active** (top right).
49. Click **Share Link** → copy the public URL. It looks like `https://link.kalamazoowebsitedesign.com/widget/booking/estimate-visit`.
50. Go to **Settings → Custom Values**, edit `booking_link`, paste the URL, save.

That's Calendar A. Move on to Calendar B.

---

## Calendar B: Service Visit

### Purpose

Customer self-books an actual service appointment after a quote is accepted. Used when the operator sends the customer a "pick a time that works" link instead of phone-coordinating. Two-hour blocks because real jobs take longer than estimates.

### Spec at a glance

- Slot length: 2 hours (default block — multi-day jobs use a different per-client process, not this calendar)
- Buffer: 60 min
- Availability: same as Estimate Visit
- On booking: auto-moves opportunity from `Quoted` → `Scheduled` (or creates one in `Scheduled` if none exists)
- Triggers Workflow 4

### Step-by-step

#### A. Create the calendar

1. **Calendars → + New Calendar → Service Calendar → Continue.**
2. **Calendar Name:** `Service Visit`.
3. **Description:** `Book your scheduled service. Pick a 2-hour window that works for you.`
4. **Custom URL Slug:** `service-visit`.
5. Click **Continue**.

#### B. Team / availability

6. **Team Members:** add the techs who run actual jobs (typically the same list as Estimate Visit, but per-client may differ).
7. **Meeting Location:** Custom → `Customer's address — see Service Address field`.
8. **Slot Duration:** `120` minutes.
9. **Slot Interval:** `120` minutes.
10. **Buffer Time:** `60` minutes.
11. **Minimum Scheduling Notice:** `24 hours`.
12. **Date Range (in days):** `60`.
13. **Maximum Bookings Per Day:** leave blank unless client caps it (recommend 4).
14. **Maximum Bookings Per Slot:** `1`.

#### C. Availability

15. **Office Hours** — same as Calendar A:
    - Mon–Fri 08:00 AM – 05:00 PM
    - Sat 09:00 AM – 12:00 PM
    - Sun Off
16. Click **Continue**.

#### D. Forms & payment

17. **Form Selector:** Default → Edit Form.
18. Same field list as Calendar A:
    1. First Name (required)
    2. Last Name (required)
    3. Phone (required)
    4. Email (required)
    5. Service Address (required) → maps to Contact `Service Address`
    6. What service do you need? (required) → maps to Opportunity `Job Type`
    7. Notes (optional) → maps to Opportunity `Job Notes`
19. **Sticky Contact:** ON.
20. **Confirmation Type:** Thank You Message.
21. **Thank You Message:** `You're booked. {{owner_name}} will text you a confirmation shortly.`
22. **Auto Confirm New Calendar Sessions:** ON.
23. **Allow Reschedule / Cancellation:** ON, both expire `24 hours before appointment`.
24. **Payment:** OFF (deposits handled separately by client policy; can be turned on per-client).
25. **Guests:** OFF.
26. Click **Continue**.

#### E. Notifications

27. **Confirmation email to attendee:** ON. Use the same `EMAIL-APT-001` body as Calendar A.
28. **Reminder email to attendee:** OFF.
29. **Confirmation SMS to attendee:** OFF (Workflow 4 sends APT-001).
30. **Reminder SMS to attendee:** OFF.
31. **Cancellation / Reschedule emails:** ON, GHL defaults.
32. **Internal notifications:** assigned user ON, plus `{{custom_values.dispatch_email}}`.
33. **Calendar integrations:** ON per tech.
34. Click **Continue**.

#### F. Pipeline / opportunity automation

35. **Add to Pipeline:** ON.
36. **Pipeline:** `Jobs`.
37. **Stage:** `Scheduled`.
38. **Behavior on existing opportunity:** **Update existing if open** (so a Quoted opportunity is moved to Scheduled rather than a duplicate created). If the GHL UI doesn't expose this option directly, leave default; Workflow 8 (`Stage Mirror`) plus the Workflow 4 enrollment guard tag will reconcile.
39. **Opportunity Status:** `Open`.
40. **Opportunity Name template:** `{{contact.first_name}} {{contact.last_name}} — Service`.
41. **Auto-fill custom fields:**
    - `Scheduled Date` ← booking date
    - `Scheduled Time Window` ← booking time slot
    - `Job Type` ← booking form "What service do you need?"
    - `Job Notes` ← booking form "Notes"
42. Click **Save**.

#### G. Publish

43. Toggle to **Active**.
44. Copy the public link. **Do not** paste it into `booking_link` — that slot belongs to the Estimate Visit link. The Service Visit link is shared per-customer by the operator (typically pasted into a manual SMS or email after quote acceptance).

---

## Notifications config — both calendars (summary)

| Notification | Setting | Why |
|--------------|---------|-----|
| Customer email confirmation | ON, body = `EMAIL-APT-001` | One canonical confirmation email |
| Customer SMS confirmation | OFF | Workflow 4 sends `APT-001` — avoid double-send |
| Customer email reminders | OFF | Workflow 4 sends none by email (24h SMS only) |
| Customer SMS reminders | OFF | Workflow 4 sends `APT-002` (24h) + `APT-003` (2h) |
| Cancellation email to attendee | ON, default | Standard GHL behavior |
| Reschedule email to attendee | ON, default | Standard GHL behavior |
| Internal: notify assigned user | ON | Tech sees it on their calendar |
| Internal: notify additional emails | `{{custom_values.dispatch_email}}` | Dispatch sees every booking |

The duplication-avoidance rule: the **calendar** is for the immediate booking confirmation only. **Workflow 4** owns every reminder and the on-the-way alert. Don't enable both, or customers get the same message twice.

---

## Embed instructions

### Get a calendar's public booking link

1. Open the calendar (Calendars → click row).
2. Top right, click **Share Link** (looks like a chain/share icon).
3. Copy the URL. Format: `https://link.kalamazoowebsitedesign.com/widget/booking/<slug>`.

### Where each link goes

| Calendar | Link destination |
|----------|------------------|
| **Estimate Visit** | Pasted into custom value `booking_link`. This is the link the snapshot's `NEW-001`, `QF-001`, and `REACT-001` templates send out. |
| **Service Visit** | Operator-shared. Pasted manually by the operator into a personal SMS/email after a quote is accepted, OR added to a per-client custom value if they want it baked into a workflow (e.g., `service_booking_link`). Not part of the standard snapshot. |

### Embedding on a website

- **Iframe embed:** the GHL booking widget can be iframed on the client's site. From **Share Link → Embed Code**, copy the iframe snippet. Paste into a code block in the client's CMS.
- **Direct link:** the share link is the same as the iframe `src`. CTAs like "Book Now" can link straight to it; opens in the GHL widget.
- **Branded wrapper:** if you want consistent styling, wrap the iframe in `<div class="kwd-form-wrapper">` and include `https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/style.css` on the page. See `forms.md` for the exact pattern.

---

## Custom field auto-fill mapping (reference)

These map booking form inputs to the contact and opportunity records:

| Booking form field | Maps to | Object | Why |
|---------------------|---------|--------|-----|
| Service Address | `Service Address` | Contact | Used by quote PDF, dispatch view, and several SMS templates |
| What service do you need? | `Job Type` | Opportunity | Drives `COMP-001`, `REV-001`, REACT copy, reporting |
| Notes | `Job Notes` | Opportunity | Free text the tech reads before showing up |

Confirm each mapping is set on the booking form's field settings (click the gear next to the field in the form editor → Map to). If a field doesn't show the right Opportunity option in the dropdown, the custom field probably wasn't imported — check `snapshot-manifest.json` and re-run the snapshot install for that field.

---

## Final checks before launch

- Both calendars: status = Active, public link loads.
- Estimate Visit: `booking_link` custom value points at it.
- Test booking in incognito: confirm the opportunity creates in `Jobs` → `Scheduled`, `Scheduled Date` populates, Workflow 4 fires `APT-001` within a minute, `EMAIL-APT-001` arrives.
- Cancel the test booking; confirm the cancellation email arrives and the opportunity (manually) gets cleaned up.
- Round-robin sanity: book two estimates back-to-back; confirm two different techs are assigned.
- Time zone: open the booking widget from a different time zone and confirm it shows local-to-customer times, not local-to-business times offset incorrectly.
