# Forms build guide — Trades-Base

This guide builds the two lead-capture forms that ship with the Trades-Base snapshot. Both write into the `Jobs` pipeline and trigger Workflow 2 (`New Lead Intake`).

**Order of operations:** build calendars first (`calendars.md`). The custom value `booking_link` must already point at the Estimate Visit calendar — Workflow 2's `NEW-001` template references it, so a form-driven lead with no `booking_link` set will send a broken message.

## Prerequisites

- Pipeline `Jobs` and stage `New Lead` (id `bbaf184b-54e6-42c3-9bca-0d7a8926b6e9`) exist.
- Contact custom fields imported: `Service Address`, `Trade Type`, `Lead Source`, `Preferred Contact Method`.
- Opportunity custom fields imported: `Job Type`, `Job Notes`.
- Tags imported: `source:website`, `trade:hvac`, `trade:electric`, etc., and `stage:new-lead`.
- Workflow 2 (`New Lead Intake`) is built and toggled to Published.
- Custom values populated for `business_name`, `owner_name`, `booking_link`.

---

## Form 1: Get a Quote (primary lead capture)

Long-form. Ten fields. The default form on a client's main contact / quote page. Captures enough info to send `NEW-001 Variant C` (the one that name-drops the address and job type).

### Fields, in order

| # | Label | Field type | Required | Notes |
|---|-------|------------|----------|-------|
| 1 | First Name | Text | Yes | Maps to standard contact First Name |
| 2 | Last Name | Text | Yes | Maps to standard contact Last Name |
| 3 | Phone | Phone | Yes | E.164 validation. Maps to standard contact Phone |
| 4 | Email | Email | Yes | Maps to standard contact Email |
| 5 | Service Address | Text | Yes | Maps to Contact custom field `Service Address` |
| 6 | Trade Type | Dropdown | Yes | Options: HVAC, Electric, Roofing, Septic, Asphalt, Fence, Concrete, Other. Maps to Contact custom field `Trade Type`. Per-client deployment can hide this field and pre-fill if the client is a single-trade business. |
| 7 | Job Description | Textarea | Yes | Maps to Opportunity custom field `Job Type` |
| 8 | Photo Upload | File | No | Max 5 files, max 10MB each. For roofing damage photos, plumbing leaks, etc. URLs concatenated and written to Opportunity custom field `Job Notes` |
| 9 | Preferred Contact Method | Radio | Yes | Options: SMS, Call, Email. Maps to Contact custom field `Preferred Contact Method` |
| 10 | How did you hear about us? | Dropdown | No | Options match the `Lead Source` custom field exactly: GBP, Website, Referral, Yard Sign, Repeat, Other. Maps to Contact custom field `Lead Source` |

**Submit button text:** `Get My Quote`

### Build steps

#### A. Create the form

1. Left nav → **Sites** → **Forms**.
2. Click **+ New Form**.
3. Choose **Start from Blank** → **Continue**.
4. **Form Name (internal):** `Get a Quote`.
5. **Form Title (visible):** `Get a Quote` — or hide via the form's heading toggle if the website wraps the form in its own heading.

#### B. Add fields

6. Drag fields from the right-hand panel in the order above. Use the **Standard Fields** panel for First Name, Last Name, Phone, Email; use **Custom Fields** for everything mapped to our custom fields.
7. For **Trade Type**, after dragging the Custom Field block, click the field → **Field Settings** → confirm **Map To:** `Contact: Trade Type`. The dropdown options should auto-populate from the custom field. If they don't, re-import the custom field.
8. For **Job Description**, drag a **Text Area** custom field. **Field Settings** → **Map To:** `Opportunity: Job Type`. Bracket-note: Job Type is single-line text on the opportunity record but the form input is a textarea — GHL accepts the longer string and stores it as-is.
9. For **Photo Upload**, drag a **File Upload** field. **Field Settings:**
    - **Allowed types:** `jpg, jpeg, png, heic, pdf`
    - **Max files:** `5`
    - **Max size per file:** `10 MB`
    - **Map To:** `Opportunity: Job Notes`. The form action will write the uploaded file URLs to that field, comma-separated.
10. For **Preferred Contact Method**, use a **Radio** custom field. Map to `Contact: Preferred Contact Method`. Confirm the radio options match the dropdown options on the underlying field exactly (`SMS`, `Call`, `Email`) — case matters.
11. For **How did you hear about us?**, drag a **Dropdown** custom field. Map to `Contact: Lead Source`. Options: `GBP`, `Website`, `Referral`, `Yard Sign`, `Repeat`, `Other`.

#### C. Field-level requireds

12. For each field marked Yes in the table, click the field → **Required: ON**.

#### D. Submit button

13. Click the submit button → **Button Text:** `Get My Quote`.
14. **Button Style:** apply the `btn-trade` class via the form's custom CSS panel if the surrounding page loads our snapshot stylesheet. Or rely on GHL defaults and let the wrapper handle skinning (see Embed examples below).

#### E. Form settings tab (top of editor)

15. **Sticky Contact:** ON.
16. **Field Validation:** ON for Phone (E.164) and Email.
17. **Confirmation:**
    - **Type:** Show Message (don't redirect — keeps the user where the form is, lets us show our scripted thank-you copy).
    - **Message:** `Got it. {{custom_values.owner_name}} will text you within 30 minutes.`
18. **Allow Multiple Submissions:** ON (one customer might submit twice if they made a typo).

#### F. Tags & opportunity automation tab

19. **On Submit → Add Tags:**
    - `source:website`
    - `trade:<value of Trade Type field>` — use GHL's dynamic tag insertion. Bracket-note: in the form editor's tag automation, choose **Conditional Tag** and set a rule per Trade Type value (e.g., if Trade Type = HVAC, add `trade:hvac`). Repeat for each option, including `trade:other`. There's no "add tag matching field value" shortcut in the form UI; this is a series of conditionals.
    - `stage:new-lead`
20. **On Submit → Create Opportunity:**
    - **Pipeline:** `Jobs`
    - **Stage:** `New Lead`
    - **Opportunity Status:** `Open`
    - **Opportunity Name:** `{{contact.first_name}} {{contact.last_name}} — {{form.trade_type}}`
    - **Auto-fill custom fields:**
      - Opportunity `Job Type` ← form `Job Description`
      - Opportunity `Job Notes` ← form `Photo Upload` (URLs)
21. **On Submit → Trigger Workflow:** select `New Lead Intake` (Workflow 2). Bracket-note: depending on GHL build, the workflow may already trigger on tag `stage:new-lead` being added; if so, leave this off to avoid double-enrollment. Test once and verify the workflow only fires once per submit.

#### G. Style (optional, per-client)

22. Apply the form's brand color in the form editor → **Styles** tab. Keep it close to the client's primary color so the embed feels native.
23. Save and publish: top right, toggle **Status: Published**.

#### H. Embed code

24. Click **Integrate Form** at the top right.
25. Copy the iframe embed snippet for handing to the website.

---

## Form 2: Service Request (alternate, simpler)

Short. Four fields plus submit. Used on emergency-trade landing pages and any context where every extra field cuts conversion. Same backend behavior as Form 1 — same workflow, same opportunity creation — just less captured up front.

### Fields, in order

| # | Label | Field type | Required | Notes |
|---|-------|------------|----------|-------|
| 1 | First Name | Text | Yes | |
| 2 | Phone | Phone | Yes | E.164 validation |
| 3 | Service Address | Text | Yes | Maps to Contact `Service Address` |
| 4 | Job Description | Textarea | Yes | Maps to Opportunity `Job Type` |

**Submit button text:** `Send`

### Build steps

1. **Sites → Forms → + New Form → Start from Blank.**
2. **Form Name:** `Service Request`.
3. Add the four fields above. Configure mapping the same way as Form 1.
4. **Required:** ON for all four.
5. **Submit button text:** `Send`.
6. **Sticky Contact:** ON.
7. **Confirmation Type:** Show Message. Message: `Thanks. {{custom_values.owner_name}} will reach out shortly.`
8. **On Submit → Add Tags:** `source:website`, `stage:new-lead`. (No `trade:*` tag here — the form doesn't capture trade. Workflow 2 will use `NEW-001 Variant A` since the lead is minimal.)
9. **On Submit → Create Opportunity:** same as Form 1: `Jobs` pipeline, `New Lead` stage, name `{{contact.first_name}} — Service Request`, auto-fill `Job Type` from `Job Description`.
10. **On Submit → Trigger Workflow:** `New Lead Intake` (or rely on tag-driven trigger; test once).
11. Save and publish.

### When to deploy each form

- **Get a Quote:** main contact page, full landing pages, post-click ads where the user has high intent.
- **Service Request:** emergency-trade landing pages (e.g., "24/7 plumbing"), header-bar mini-form, mobile-optimized lead magnets.

---

## Embed examples

Three patterns, in order of effort.

### 1. GHL native iframe (zero CSS work)

Drop GHL's iframe snippet into the client's site. GHL serves the form styled by its own theme. No CDN CSS needed.

```html
<iframe
  src="https://link.kalamazoowebsitedesign.com/widget/form/abc123"
  style="width:100%;height:700px;border:none;"
  scrolling="no"
  id="get-a-quote-form"
  title="Get a Quote">
</iframe>
<script src="https://link.msgsndr.com/js/form_embed.js"></script>
```

The trailing `<script>` is GHL's resize helper — it adjusts iframe height to fit content. Always include it.

### 2. Custom-styled wrapper (uses our CDN CSS)

Wraps the GHL iframe in our snapshot's branded container so it sits inside a card with the right padding, shadow, and brand accents. Best when the rest of the page already loads `style.css` from the CDN.

```html
<link rel="stylesheet" href="https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/style.css">

<div class="kwd-form-wrapper">
  <iframe
    src="https://link.kalamazoowebsitedesign.com/widget/form/abc123"
    style="width:100%;height:700px;border:none;"
    scrolling="no"
    id="get-a-quote-form"
    title="Get a Quote">
  </iframe>
</div>

<script src="https://link.msgsndr.com/js/form_embed.js"></script>
<script src="https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/script.js"></script>
```

The CDN script enables click-to-call tracking, phone formatting on any non-GHL inputs on the page, sticky call bar, and UTM capture. See the script source for details.

### 3. Headless API submission (form HTML on client's own site)

Useful when the client wants the form to live entirely on their domain (better Lighthouse, no third-party iframe). HTML lives on the client's site; submission posts to the GHL Forms API. Requires the form's API endpoint and field IDs from the GHL form editor's **Integrate Form → API** tab.

```html
<link rel="stylesheet" href="https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/style.css">

<form id="get-a-quote" class="kwd-form-wrapper" novalidate>
  <label>First name
    <input name="first_name" type="text" required>
  </label>
  <label>Last name
    <input name="last_name" type="text" required>
  </label>
  <label>Phone
    <input name="phone" type="tel" required>
  </label>
  <label>Email
    <input name="email" type="email" required>
  </label>
  <label>Service address
    <input name="service_address" type="text" required>
  </label>
  <label>Trade type
    <select name="trade_type" required>
      <option value="">Pick one</option>
      <option>HVAC</option>
      <option>Electric</option>
      <option>Roofing</option>
      <option>Septic</option>
      <option>Asphalt</option>
      <option>Fence</option>
      <option>Concrete</option>
      <option>Other</option>
    </select>
  </label>
  <label>Job description
    <textarea name="job_description" rows="4" required></textarea>
  </label>
  <label>Preferred contact
    <label><input type="radio" name="preferred_contact" value="SMS" required> SMS</label>
    <label><input type="radio" name="preferred_contact" value="Call"> Call</label>
    <label><input type="radio" name="preferred_contact" value="Email"> Email</label>
  </label>
  <button type="submit" class="btn-trade">Get My Quote</button>
  <p class="form-status" aria-live="polite"></p>
</form>

<script>
  (function () {
    var form = document.getElementById('get-a-quote');
    var status = form.querySelector('.form-status');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      status.textContent = 'Sending…';

      // Pull UTM source if our snapshot script captured one
      var utm = localStorage.getItem('kwd_utm_source') || '';

      var payload = new FormData(form);
      payload.append('utm_source', utm);

      try {
        var res = await fetch('https://services.leadconnectorhq.com/forms/<FORM_ID>/submit', {
          method: 'POST',
          body: payload
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        status.textContent = 'Got it. We\'ll text you within 30 minutes.';
        form.reset();
      } catch (err) {
        status.textContent = 'Something went wrong. Try calling us instead.';
      }
    });
  })();
</script>
<script src="https://cdn.kalamazoowebsitedesign.com/snapshots/trades-base/script.js"></script>
```

Replace `<FORM_ID>` with the real form ID from **Integrate Form → API**. Confirm the field `name` attributes match exactly what the GHL form expects — names are case-sensitive in the API. Bracket-note: the public form-submit endpoint shape may shift between GHL releases. Verify against the current API tab before launch.

---

## Final checks before launch

- Submit each form once with real-looking data.
- Confirm contact created with the right tags (`source:website`, `trade:<x>`, `stage:new-lead`).
- Confirm opportunity created in `Jobs` → `New Lead`, with `Job Type` populated.
- Confirm Workflow 2 fired exactly once and `NEW-001` arrived within seconds. If `NEW-001 Variant C` is expected (because address and job type were captured), confirm that variant — not A.
- Confirm the thank-you message renders the actual `owner_name` value, not the literal `{{custom_values.owner_name}}`.
- Confirm `booking_link` resolves to a working calendar in the SMS the customer receives.
- Photo upload field: submit with one and five attachments; confirm URLs land in `Job Notes`.
- Spam check: hit the form with garbage text from a fresh IP. If you don't have reCAPTCHA on, expect form spam. Workflow 2's edge case note covers this — gate on minimum name length and valid phone format inside the workflow.
