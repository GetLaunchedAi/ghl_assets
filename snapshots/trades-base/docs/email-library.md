# Email Library

Email templates used by Trades-Base workflows. Same conventions as the SMS library: plain, conversational, no corporate fluff.

## Conventions

- **Subject:** Under 50 characters. Lowercase or sentence case — never ALL CAPS, never `[BRAND]` prefix.
- **Preheader:** Under 90 characters. Should add to the subject, not repeat it.
- **Body:** HTML-friendly markdown. Plain paragraphs, occasional list, never table-heavy. Avoid stock photography and stock testimonial blocks.
- **Footer:** Every email gets `{{custom_values.compliance_email_unsub_html}}` plus business address (CAN-SPAM requires both).
- **From name:** `{{owner_name}} at {{custom_values.business_name}}` — owner name first, more personal.
- **Reply-to:** `{{custom_values.business_email}}` so replies go to the actual inbox, not GHL.

---

## EMAIL-QUOTE-001 — Quote PDF Send

**Trigger:** Manual send by staff when a quote PDF is ready, OR auto-send when quote is generated via GHL document. Fires on entry to Quoted stage.
**Subject:** `Your quote from {{custom_values.business_name}}`
**Preheader:** `Attached and ready when you are. Any questions, just reply.`

**Body:**
```markdown
Hi {{contact.first_name}},

Thanks for the chance to quote your {{opportunity.job_type}}. Quote is attached as a PDF.

Quick summary:
- Scope: {{opportunity.job_type}}
- Address: {{contact.service_address}}
- Total: ${{opportunity.quote_amount}}

This price is good for 30 days. If you want to move ahead, just reply or give me a call at {{custom_values.business_phone}} and we'll get you on the schedule.

If anything in there doesn't make sense, ask. I'd rather over-explain than have you guess.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
{{custom_values.business_phone}}
```

---

## EMAIL-QF-001 — Quote Followup Day 1

**Trigger:** Workflow `Quote Follow-up Drip`, day 1, no reply. Sent in parallel with SMS QF-001 if `Preferred Contact Method` includes email.
**Subject:** `Did the quote land OK?`
**Preheader:** `Just making sure it didn't end up in spam.`

**Body:**
```markdown
Hi {{contact.first_name}},

Just checking in — wanted to make sure the quote I sent for {{opportunity.job_type}} actually landed in your inbox. Sometimes they get filtered, especially with the PDF attached.

If you've got it, no need to reply — just letting you know I'm here if anything didn't make sense.

If you didn't get it, hit reply and I'll re-send.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-QF-002 — Quote Followup Day 3

**Trigger:** Workflow `Quote Follow-up Drip`, day 3, no reply.
**Subject:** `Quick check on your quote`
**Preheader:** `No rush — just want to make sure I'm here if you have questions.`

**Body:**
```markdown
Hi {{contact.first_name}},

Just circling back on the quote I sent for {{opportunity.job_type}}. No rush on a decision — wanted to make sure it landed and that I'm here if anything wasn't clear.

A few common questions I get at this point:

- **Can the price move?** Sometimes, depending on what we find or what materials you pick. Happy to walk through options.
- **How fast can we start?** Usually within {{custom_values.typical_lead_time}} once you green-light it.
- **Financing?** {{financing_blurb_if_applicable}}

Whenever you're ready, just hit reply.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-QF-003 — Quote Followup Day 7

**Trigger:** Workflow `Quote Follow-up Drip`, day 7, no reply. Last touch before auto-marking Lost on day 14.
**Subject:** `Last note on your quote`
**Preheader:** `No pressure — just want to clean up my list.`

**Body:**
```markdown Hi {{contact.first_name}},

Last note from me on the {{opportunity.job_type}} quote.

If you went a different direction, totally fine — just reply with a quick "no thanks" so I can take you off my follow-up list.

If you're still thinking about it, take your time. Quote is good for another few weeks.

Thanks either way,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-APT-001 — Appointment Confirmation

**Trigger:** Workflow `Appointment Confirmation + Reminders`, fires alongside SMS APT-001 on entry to Scheduled.
**Subject:** `Confirmed for {{opportunity.scheduled_date}}`
**Preheader:** `Details below — reply if anything needs to change.`

**Body:**
```markdown
Hi {{contact.first_name}},

You're confirmed.

- **Date:** {{opportunity.scheduled_date}}
- **Time window:** {{opportunity.scheduled_time_window}}
- **Address:** {{contact.service_address}}
- **What we're doing:** {{opportunity.job_type}}

A couple of things that help us out:

- Make sure we have access (gate code, parking, dogs put up, etc.)
- If you have specific questions for the tech, reply here and I'll pass them along
- Heads up: we'll send a text about 2 hours before, and another when the tech is 15 minutes out

If anything changes, just reply or call {{custom_values.business_phone}}.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-INV-001 — Invoice Send

**Trigger:** Manual or auto-send when invoice is generated (typically same day as job complete).
**Subject:** `Invoice for {{opportunity.job_type}}`
**Preheader:** `Payment options inside. Thanks for your business.`

**Body:**
```markdown
Hi {{contact.first_name}},

Invoice attached for the {{opportunity.job_type}} we wrapped up on {{opportunity.completion_date}}.

**Total: ${{opportunity.job_cost_final}}**

Payment options:
- Online: {{custom_values.payment_link}}
- Check made out to {{custom_values.business_name}}, mail to {{custom_values.business_address}}
- Card over the phone: {{custom_values.business_phone}}

{{custom_values.service_warranty_text}}

Any questions on the invoice, just reply.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-REV-001 — Review Request (long-form)

**Trigger:** Workflow `Job Complete -> Review Request`, sent in parallel with SMS REV-001 (2h after job complete) — but only to contacts whose `Preferred Contact Method` is Email, OR as a follow-up to non-responders.
**Subject:** `Quick favor?`
**Preheader:** `If today went well, a Google review really helps a small shop.`

**Body:**
```markdown
Hi {{contact.first_name}},

Hope everything looks and works the way you wanted on the {{opportunity.job_type}}.

If you've got a minute, would you mind leaving us a quick Google review? It's the single biggest thing that helps a small shop like ours — way more than ads.

**[Leave a review]({{custom_values.review_link}})**

Doesn't need to be long. A sentence or two about how it went is plenty.

If anything wasn't right, please tell me first — reply to this email or call {{custom_values.business_phone}} and I'll make it right before you do anything else.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## EMAIL-REACT-002 — Annual Checkup Reminder

**Trigger:** Workflow `90-Day Reactivation`, seasonal branch. Fires alongside SMS REACT-002 for contacts with `Preferred Contact Method = Email` or who didn't respond to SMS.
**Subject (HVAC fall):** `Time for a fall tuneup?`
**Subject (HVAC spring):** `Before the heat hits`
**Subject (Roofing):** `Annual roof check?`
**Subject (Septic):** `Septic pumping window`
**Preheader:** `Quick reminder, nothing fancy.`

**Body (HVAC fall variant):**
```markdown
Hi {{contact.first_name}},

It's about that time — heating season is coming and a tuneup now beats a no-heat call in January.

We're offering {{custom_values.seasonal_tuneup_offer}} for past customers. Takes about an hour. We check the burner, change the filter, look for anything that's wearing out so it doesn't surprise you mid-winter.

Want me to get you on the schedule?

[Pick a time]({{custom_values.booking_link}}) or just reply with a couple of times that work.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

**Body (HVAC spring variant):**
```markdown
Hi {{contact.first_name}},

Before the heat hits — figured I'd check if you want me to swing by and look at the AC.

We're running {{custom_values.seasonal_tuneup_offer}} for past customers. Takes about an hour. We check refrigerant levels, clean the coils, change the filter, make sure the system's ready for the long stretch of cooling weather.

Easier to catch a weak capacitor in April than the first 90-degree day in July.

[Pick a time]({{custom_values.booking_link}}) or reply with a couple of times that work.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

**Body (Roofing annual):**
```markdown
Hi {{contact.first_name}},

It's been about a year since we did your {{opportunity.job_type}}. If you're up for it, I can swing by for a quick check — make sure nothing's loose, gutters are clear, no surprises before winter.

No charge for past customers. Takes 15–20 minutes.

[Pick a time]({{custom_values.booking_link}}) or reply with a day that works.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

**Body (Septic):**
```markdown
Hi {{contact.first_name}},

If we're tracking right, you're due for a septic pump within the next few months (typical 3-year cycle for most households).

Want me to put you on the schedule? Easier to plan it now than wait until something backs up.

[Pick a time]({{custom_values.booking_link}}) or reply with a couple of dates that work.

Thanks,
{{owner_name}}
{{custom_values.business_name}}
```

---

## Trade-specific subject line callout

**Callout — subject lines vary by trade:**

| Trade | Seasonal subject ideas |
|-------|------------------------|
| HVAC | `Time for a fall tuneup?` / `Before the heat hits` |
| Roofing | `Annual roof check?` / `Quick check after the storms?` |
| Septic | `Septic pumping window` |
| Asphalt | (REACT-002 not typically used; one-and-done) |
| Concrete | (REACT-002 not typically used) |
| Fence | (REACT-002 not typically used) |
| Electric | `Annual panel check?` |

## Anti-patterns to avoid

- Don't use marketing language ("limited time offer," "act now," "exclusive deal"). Read like a person.
- Don't use stock photography that doesn't match the trade.
- Don't include a logo bigger than the body text.
- Don't add testimonial blocks to transactional emails — they read as desperate.
- Don't include 5 CTAs. One per email, max two.
- Don't use HTML tables for layout. Plain paragraphs render best on mobile and in dark mode.

## Footer (auto-appended to every email)

```
{{owner_name}}
{{custom_values.business_name}}
{{custom_values.business_phone}}
{{custom_values.business_address}}

{{custom_values.compliance_email_unsub_html}}
```
