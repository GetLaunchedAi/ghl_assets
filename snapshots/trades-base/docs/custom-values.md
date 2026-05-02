# Custom Values

Custom values are GHL's account-level variables. They're the seam that lets us deploy the same snapshot to 12 different clients without editing a single workflow or template — every business name, phone number, and review link is interpolated from these values at send time.

## Naming convention

- All `lowercase_snake_case`
- Never abbreviate where it costs clarity (`business_phone`, not `biz_ph`)
- Group by prefix where helpful (`business_*`, `office_*`, `social_*`)

## Reference syntax

In any template body or workflow, reference as `{{custom_values.business_name}}`.

## Required values (must be filled before going live)

| Name | Type | Example | Referenced by |
|------|------|---------|---------------|
| `business_name` | String | `Acme Heating & Cooling` | Every SMS, every email, COMP-001, REV-001, all signatures |
| `business_phone` | Phone | `(269) 555-0142` | NEW-001, MCT-001, after_hours_message, all email footers |
| `business_email` | Email | `info@acmehvac.com` | Email-from address, contact-us links |
| `business_address` | String | `1234 Industrial Dr, Kalamazoo MI 49001` | Email footer (CAN-SPAM requires it), invoice template |
| `service_area` | String | `Kalamazoo, Portage, Battle Creek, and surrounding areas` | NEW-001, REACT-001, "do you serve my area?" reply templates |
| `review_link` | URL | `https://g.page/r/Cabc123def/review` | REV-001, REV-002, email review request |
| `booking_link` | URL | `https://acmehvac.com/book` or GHL calendar URL | NEW-001 (when no quote needed), QF-001, REACT-001 |
| `office_hours` | String | `Mon–Fri 7 AM–6 PM, Sat 8 AM–noon` | NEW-002, after_hours_message, email footer |
| `after_hours_message` | String | `Thanks for reaching out. We're closed but will get back to you first thing in the morning.` | MCT-001 (after-hours variant), missed-call drop-in |
| `owner_name` | String | `Dave` | Personalized signoffs in NEW-001, REV-001, REACT-001 |

## Optional values (per-client preference)

| Name | Type | Example | Referenced by |
|------|------|---------|---------------|
| `emergency_phone` | Phone | `(269) 555-0911` | After-hours SMS for HVAC/electrical, optional MCT-001 variant |
| `dispatch_email` | Email | `dispatch@acmehvac.com` | Internal alert emails to staff (not customer-facing) |
| `owner_phone` | Phone | `(269) 555-0177` | Internal alerts (low review, stalled high-value lead) |
| `social_facebook` | URL | `https://facebook.com/acmehvac` | Email footer |
| `social_instagram` | URL | `https://instagram.com/acmehvac` | Email footer |
| `website_url` | URL | `https://acmehvac.com` | Email footer, NEW-001 |
| `financing_link` | URL | `https://acmehvac.com/financing` | QF-002 (when quote > threshold), email quote send |
| `financing_threshold` | Number | `2500` | Logic gate: only mention financing if quote ≥ this |
| `service_warranty_text` | String | `We back our work with a 2-year labor warranty.` | COMP-001, email after-job |
| `tech_dispatch_text_default` | String | `Mike will be at your place in about 15 minutes.` | APT-004 default body when staff doesn't customize |
| `seasonal_tuneup_offer` | String | `$89 fall furnace tuneup` | REACT-002 seasonal email/SMS |
| `min_review_for_auto_thanks` | Number | `5` | Branching gate in Review Reply Auto-Thanks workflow |
| `typical_lead_time` | String | `1–2 weeks` | EMAIL-QF-002 ("How fast can we start?" line) |
| `payment_link` | URL | `https://acmehvac.com/pay` | EMAIL-INV-001 invoice payment options |

## Brand / tone overrides (per-client voice)

These exist so a homespun-feeling client and a more polished client can use the same workflows with different vibes. All optional; sensible defaults are baked into the templates.

| Name | Type | Default | Notes |
|------|------|---------|-------|
| `tone_signoff_short` | String | `– {{owner_name}}` | What appears at the bottom of short SMS |
| `tone_signoff_long` | String | `Thanks,\n{{owner_name}}\n{{business_name}}` | What appears at the bottom of emails |
| `tone_greeting_first_msg` | String | `Hi {{contact.first_name}}, this is {{owner_name}} from {{business_name}}.` | First-message intro |
| `tone_greeting_repeat` | String | `Hi {{contact.first_name}}, {{owner_name}} here.` | Greeting for known/repeat customers |

## Compliance values

| Name | Type | Example | Notes |
|------|------|---------|-------|
| `compliance_sms_footer` | String | `Reply STOP to opt out. HELP for help.` | Appended to first-of-conversation SMS only |
| `compliance_first_message_check_enabled` | Boolean | `true` | Workflow plumbing exposed as a custom value for transparency. When true, workflows append `compliance_sms_footer` only on the first outbound SMS of a conversation. When false, the conditional is bypassed and the footer is never appended (rare — only set false if a client has a special A2P arrangement). Default true. |
| `compliance_email_unsub_html` | HTML | `<p style="font-size:11px;color:#666">You're getting this because you contacted {{business_name}}. <a href="{{unsubscribe_url}}">Unsubscribe</a>.</p>` | Appended to every email |
| `a2p_brand_id` | String | (filled at A2P registration) | Reference only |
| `a2p_campaign_id` | String | (filled at A2P registration) | Reference only |

## Where each value is referenced (cross-reference)

Use this when changing a value to know what's affected:

- `business_name` → ALL templates
- `business_phone` → MCT-001, NEW-001, every email footer
- `review_link` → REV-001, REV-002, review request email
- `booking_link` → NEW-001 (booking variant), QF-001, REACT-001
- `office_hours` → NEW-002, after-hours auto-replies
- `owner_name` → NEW-001, REV-001, REACT-001, all signatures
- `emergency_phone` → After-hours MCT-001 for HVAC/electric/septic
- `seasonal_tuneup_offer` → REACT-002

## Filling them in

The `deploy-checklist.md` covers the per-client process. The short version:

1. Open the snapshot's Custom Values section in GHL after import
2. Fill every **Required** value before any workflow is published
3. Fill optional values that apply
4. Run smoke test (see deploy checklist)
5. Publish workflows
