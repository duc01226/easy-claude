---
id: app-launch-legal-baseline
title: Launching a consumer app — legal and compliance baseline
description: Use when planning, building, launching or reviewing a consumer web or mobile app — privacy notice, consent, GDPR/CCPA, data security, account deletion, terms, subscriptions, reviews, IP licences, AI disclosure or entity setup
kind: regulation
review: unreviewed
reviewed: 2026-12-04
sources:
  - kind: web-address
    ref: "GDPR, Regulation (EU) 2016/679 — https://eur-lex.europa.eu/eli/reg/2016/679/oj"
  - kind: web-address
    ref: "CCPA and CPRA — https://oag.ca.gov/privacy/ccpa and https://cppa.ca.gov/regulations/"
  - kind: web-address
    ref: "ePrivacy Directive 2002/58/EC Art 5(3) — https://eur-lex.europa.eu/eli/dir/2002/58/oj"
  - kind: web-address
    ref: "Consumer Rights Directive 2011/83/EU — https://eur-lex.europa.eu/eli/dir/2011/83/oj"
  - kind: web-address
    ref: "EU AI Act, Regulation (EU) 2024/1689 — https://eur-lex.europa.eu/eli/reg/2024/1689/oj"
  - kind: web-address
    ref: "Empowering Consumers Directive (EU) 2024/825 — https://eur-lex.europa.eu/eli/dir/2024/825/oj"
  - kind: web-address
    ref: "European Accessibility Act, Directive (EU) 2019/882 — https://eur-lex.europa.eu/eli/dir/2019/882/oj"
  - kind: web-address
    ref: "FTC Rule on Consumer Reviews and Testimonials, 16 CFR Part 465 — https://www.ftc.gov/legal-library/browse/rules/rule-use-consumer-reviews-testimonials"
  - kind: web-address
    ref: "Apple App Review Guideline 5.1.1 — https://developer.apple.com/app-store/review/guidelines/"
  - kind: web-address
    ref: "California AB 2863 (Automatic Renewal Law amendments, 2025) — https://leginfo.legislature.ca.gov/faces/billTextClient.xhtml?bill_id=202320240AB2863"
  - kind: web-address
    ref: "Vietnam National Legal Database: Law 91/2025/QH15 and Decree 356/2025/ND-CP — https://vbpl.vn/"
  - kind: model-knowledge
    ref: "Author synthesis of the user-supplied 21-point launch checklist (2026-12-04) with the cited statutes, regulator guidance and platform policies"
triggers:
  prompt: [privacy policy, terms of service, cookie banner, cookie consent, GDPR, CCPA, account deletion, refund policy, subscription cancellation, fake review, trademark, AI disclosure, open source license, legal compliance, data breach]
  skills: [plan, spec, security-audit, ui-design]
  agents: [backend-developer, frontend-developer, fullstack-developer, security-auditor, ui-ux-designer]
---

## Digest

- No public launch without four working artifacts: a privacy policy URL matching the real data flows, terms of service, in-app account deletion, and cancellation as easy as sign-up. Store review blocks an app with no policy or no deletion flow.
- Law follows users, not servers: GDPR and UK GDPR for EU/UK data subjects, CCPA/CPRA for California above its thresholds, other US state laws with different thresholds, Vietnam's PDPL from 1 Jan 2026, plus the law of the registered entity.
- Consent is required for non-essential trackers and marketing, not for data the service cannot run without; reject is as easy as accept, and consent evidence is kept.
- Minimise data, set retention, encrypt in transit and at rest, sign a DPA with every processor, and notify a personal-data breach within 72 hours where GDPR applies.
- Subscriptions need express consent, renewal reminders and same-medium cancellation; the EU 14-day withdrawal right survives unless the digital-content exception is properly documented.
- Fake, bought, incentivised or suppressed reviews are prohibited (FTC 16 CFR 465), and every objective claim needs substantiation before publication.
- AI interaction and deepfakes need disclosure from 2 Aug 2026 (EU AI Act Art 50).
- Clear the trademark, and license every font, image, icon and open-source component for app distribution, before shipping.
- A limited company shields some liability, not personal guarantees, torts or commingled funds. Reference material, not legal advice.

## KB-LEGAL-1 Scope — which law applies

- Scope follows the user's location and the targeted market, not the server or the founder's residence. GDPR Art 3(2) reaches any controller offering goods or services to EU/EEA data subjects or monitoring their behaviour; UK GDPR applies separately to the UK.
- California: the CCPA as amended by the CPRA applies to for-profit businesses doing business in California that meet one threshold — gross revenue above the inflation-adjusted $25M (about $26.6M for 2025–26), the personal information of 100,000+ consumers or households bought, sold or shared, or 50%+ of revenue from selling or sharing personal information.
- Roughly 20 US states have comprehensive privacy laws with different thresholds; several apply at 100,000 residents or when sensitive data is processed, so California's revenue test is not a safe harbour elsewhere.
- Other regimes to map per market: Brazil LGPD, Canada PIPEDA and Quebec Law 25, Australia Privacy Act, Japan APPI, India DPDP Act, Vietnam PDPL (Law 91/2025/QH15 with Decree 356/2025/ND-CP, in force 1 Jan 2026 and replacing Decree 13/2023).
- Platform contracts bind independently of statute: Apple Developer Program License Agreement and App Review Guidelines, Google Play Developer Distribution Agreement and User Data policy, payment-provider and ad-network terms.
- Exposure includes GDPR fines up to €20M or 4% of worldwide annual turnover, whichever is higher (Art 83); CCPA administrative fines plus a private right of action for breaches of unencrypted or unredacted personal information caused by unreasonable security ($100–$750 per consumer per incident or actual damages, Cal. Civ. Code 1798.150); and store removal.
- Counsel review is warranted before first paying users, entry into the EU/UK/US, handling of health, financial, biometric or children's data, enterprise contracts, fundraising, and any regulator or claimant contact.

## KB-LEGAL-2 Privacy notice

- A public privacy policy is required before collecting personal data: one URL, linked in the app and in both store listings. Apple Guideline 5.1.1 requires a privacy policy URL; Google Play requires one plus an accurate Data safety form.
- Contents must match actual data flows: controller identity and contact; categories collected and their sources; purposes and legal basis; recipients and processors; international transfers and safeguard; retention periods; rights and how to exercise them; DPO contact where required; right to complain to a supervisory authority; version and effective date.
- GDPR Arts 13–14 set the information duties; the CCPA requires a notice at collection stating categories, purposes, sale/share status and retention.
- Legal basis is not always consent: contract necessity for account, payment and core service data; documented legitimate interests for security and fraud prevention; consent for marketing where required (EU/UK; US email is opt-out under CAN-SPAM) and for non-essential tracking. Treating all collection as consent makes every permission withdrawable and can break the service.
- Keep the notice layered: a short in-product summary plus the full policy, both agreeing with the code, SDKs and vendor list.
- The policy is a transparency notice, not a contract; terms of service are separate (KB-LEGAL-6).
- Re-review the notice whenever a feature, SDK, vendor, retention period or market changes; record the version served to each user cohort.

## KB-LEGAL-3 Cookies, SDKs and tracking consent

- ePrivacy Directive Art 5(3) requires prior consent before storing or reading information on a user's device unless strictly necessary for the service the user requested: cookies, local storage, pixels, SDK identifiers and device fingerprints all count.
- Consent must be freely given, specific, informed and unambiguous: no pre-ticked boxes, no consent inferred from continued browsing, no bundling with the terms, and reject as prominent and as easy as accept.
- Choices are purpose-granular; withdrawal is as easy as consent; a new consent is needed when purposes, vendors or the banner change.
- Advertising cookies and cross-site trackers cannot rest on legitimate interest. Narrowly scoped audience measurement may qualify for a regulatory exemption in some markets, but product analytics generally does not.
- Cookie walls that condition access on consent are generally invalid; a paid, genuinely equivalent alternative may support valid consent in some jurisdictions.
- California: honour Global Privacy Control as a valid opt-out of sale/sharing, and provide a "Do Not Sell or Share My Personal Information" link where the thresholds apply.
- iOS App Tracking Transparency permission is required before cross-app tracking; Android advertising-ID and Play Data safety disclosures must match the SDKs actually shipped.
- Keep consent evidence: timestamp, policy and banner version, purposes accepted, vendor list and the UI shown. A record without the UI version is weak proof.

## KB-LEGAL-4 Data minimisation, retention and security

- Every collected field needs a stated purpose, a lawful basis and a retention period; drop fields no shipped feature reads (GDPR Art 5(1)(c),(e)).
- Retain only for the stated period, then delete or irreversibly anonymise. Carve-outs for tax, accounting, fraud, disputes and legal holds must be documented.
- Security duties (GDPR Art 32): TLS in transit, encryption at rest, passwords hashed with a slow memory-hard function (Argon2id, scrypt or bcrypt — never reversible encryption), least-privilege access, audit logs, key rotation, dependency patching, and secrets outside client bundles and repositories.
- A written data-processing agreement is required with every processor (Art 28), including a sub-processor list and a transfer mechanism (adequacy decision or SCCs) for data leaving the EEA/UK.
- Maintain records of processing (Art 30; the small-organisation exemption is narrow) and run a DPIA (Art 35) for high-risk processing: large-scale special-category data, systematic monitoring, profiling with legal effects, or children's data.
- Breach response: detect, contain and assess risk; notify the supervisory authority within 72 hours of awareness where GDPR applies (Art 33), and affected individuals without undue delay where risk is high (Art 34). US state laws, sector rules and contracts add their own clocks, content and thresholds.
- Logs and analytics are personal data too; redact tokens, passwords, health details and full request bodies.

## KB-LEGAL-5 User rights and account deletion

- Provide the rights each market requires: access, rectification, erasure, restriction, portability, objection and withdrawal of consent under GDPR; know, delete, correct, opt out of sale/sharing, limit sensitive PI and non-discrimination under the CCPA/CPRA.
- GDPR responses are due within one month, extendable by two with notice (Art 12(3)); CCPA responses within 45 days, extendable by another 45 (Cal. Civ. Code 1798.130). Verify identity proportionately and do not collect extra data to verify.
- Apps that support account creation must offer deletion inside the app: Apple Guideline 5.1.1(v) and Google Play's account-deletion policy. Deactivation, freezing or an email-to-support flow does not satisfy this for most apps.
- Google Play also requires a public web page where a user can request account and data deletion without reinstalling the app; the URL goes in the Data safety form.
- Deletion must cover the account record, user-generated content, backups within the stated rotation window, analytics, caches and processors, except data kept for a documented legal or security reason and disclosed to the user.
- Revoke social-login tokens and third-party authorisations as part of deletion.
- Publish the process, the completion timeline and the exceptions; test one real request end-to-end before launch.

## KB-LEGAL-6 Terms of service

- Assent must be real and recorded: clickwrap with an affirmative action, plus a stored version and timestamp of acceptance. Browsewrap — terms merely linked in a footer — is weak evidence in most courts.
- Terms cannot override mandatory consumer law. Unfair terms are void under EU Directive 93/13 and equivalent national rules, and many US states limit unconscionable terms.
- Cover at minimum: service description and change rights; account and acceptable-use rules; IP ownership and a licence for user content; payments and taxes; suspension and termination; disclaimers; liability limits where permitted; indemnity for business users; governing law and forum; dispute resolution; notices; severability.
- Liability caps, class-action waivers and arbitration clauses are enforceable in some markets and not others; treat them as risk allocation, never as the only control.
- App Store distribution makes Apple's standard EULA apply unless a custom EULA is supplied; custom terms must not conflict with it. Google Play's DDA governs the distribution relationship.
- State eligibility, age and jurisdictional limits; link the privacy policy as a separate document.
- Version the terms and notify users of material changes; continued use counts as acceptance only where local law allows it.

## KB-LEGAL-7 Subscriptions, refunds and cancellation

- Before payment, disclose price, billing frequency, renewal date, trial length and conversion price, cancellation method and refund policy. Obtain express affirmative consent to the recurring charge — no pre-ticked box, no consent buried in general terms — and send a retainable confirmation.
- EU: a 14-day withdrawal right applies to distance consumer contracts. Digital content loses it only with prior express consent, an explicit acknowledgement that the right is lost, and trader confirmation on a durable medium (Directive 2011/83/EU Art 16(m), Arts 7(2)/8(7)). SaaS subscriptions are services, so that digital-content exception does not apply; the withdrawal right normally survives the first 14 days.
- Mandatory withdrawal and refund rights cannot be waived by contract; a "no refunds" clause is void where consumer law grants a remedy.
- US federal: the FTC "click-to-cancel" rule was vacated on 8 Jul 2025 (8th Cir.); ROSCA and FTC Act §5 still require clear disclosure, express informed consent and a simple cancellation method.
- California's Automatic Renewal Law, as amended by AB 2863, applies to contracts entered into, amended or extended from 1 Jul 2025: express affirmative consent, click-to-cancel at least as easy as sign-up, an annual reminder, fee-change notice, and consent records kept for 3 years or 1 year after termination, whichever is longer.
- Around 30 US states have auto-renewal laws; check each state whose residents can subscribe.
- Cancellation must stop the next charge, show the effective date, and place any retention offer beside a persistently visible cancel control. Hidden, obstructed or multi-step cancellation is the main enforcement trigger.
- Store billing: Apple and Google process refunds under their own policies; the app's stated policy cannot promise less than the mandatory consumer rights in the user's market.

## KB-LEGAL-8 Reviews, testimonials and advertising claims

- FTC Rule on Consumer Reviews and Testimonials, 16 CFR Part 465 (effective 21 Oct 2024; civil penalties up to about $53,088 per violation in 2026) prohibits: fake or AI-generated reviews; buying positive or negative reviews; undisclosed insider reviews; incentives conditioned on sentiment, even if disclosed; review suppression and fake company-controlled review sites; and fake social-media indicators.
- Incentives may reward leaving a review, never a positive one; disclose material connections and paid endorsements.
- Every objective claim needs a reasonable basis before publication (FTC Act §5): tests, surveys, benchmarks and typicality evidence supporting the exact wording, kept on file.
- The EU Unfair Commercial Practices Directive bans misleading claims, fake reviews, false urgency and fake price comparisons. Directive (EU) 2024/825, applicable from 27 Sep 2026, bans generic environmental claims such as "eco-friendly" or "green" without recognised excellent performance, offset-only "climate neutral" claims, and uncertified sustainability labels.
- Testimonials: real users, typical results, or a clear disclosure when results are not typical; fine print does not cure a misleading headline.
- Comparative advertising must be truthful, like-for-like, verifiable and not denigratory.

## KB-LEGAL-9 AI features and AI-generated content

- EU AI Act (Regulation (EU) 2024/1689): prohibited practices have applied since 2 Feb 2025 (Art 5), including manipulative techniques, social scoring, untargeted facial-image scraping, emotion inference in workplaces and schools, and most biometric categorisation.
- Article 50 transparency applies from 2 Aug 2026: tell people they are interacting with an AI system unless it is obvious; mark AI-generated or manipulated image, audio and video output in a machine-readable format; visibly label deepfakes; and inform people exposed to emotion recognition or biometric categorisation.
- Visible deepfake labelling is relaxed for evidently artistic, satirical, creative or fictional works, provided disclosure is still made appropriately without spoiling the work; law enforcement has its own exemption.
- Breach of Art 50 falls in the middle penalty tier: up to €15M or 3% of worldwide annual turnover, whichever is higher (Art 99(4)).
- If the app is itself an AI system, classify it under the Act: high-risk Annex III duties apply from 2 Aug 2026, with later dates for product-embedded systems; general-purpose model duties run separately.
- Other markets have no single equivalent rule: US state synthetic-media and election laws, platform AI-content policies and advertising rules apply; disclose AI use where it could mislead about a person, event or endorsement.
- AI processing of user data needs a lawful basis, notice and, for special-category data, an Art 9 condition; connecting user content to a third-party model requires a DPA and clear notice.

## KB-LEGAL-10 Names, content and licences

- Clear the name before committing: search trademark registers in every launch market (USPTO, EUIPO, UKIPO, WIPO Global Brand Database, national offices), plus app stores, domains and social handles. Register in the classes used (Nice 9 for software, 42 for SaaS, 35/41 where relevant).
- An app-store name is not a trademark; store name disputes follow the store's own process and can force a rename after launch.
- Copyright covers code, copy, UI, images, audio and databases (in the EU, the sui generis database right applies too). Copying a competitor's design, copy or assets is infringement even when retyped or restyled; "look and feel" protection varies by market.
- Fonts: licences are scoped by use — desktop, web, app embedding, server-side rendering. OFL fonts permit embedding under their conditions; many commercial licences exclude app embedding. Check the EULA, not the download page.
- Images and icons: the licence must cover commercial use, modification and the distribution medium; "editorial use only" assets cannot be used in marketing; model and property releases are needed for endorsements.
- Open source: keep an SBOM and licence inventory. Permissive licences (MIT, BSD, Apache-2.0) require notice retention, and Apache-2.0 adds a patent grant and NOTICE file; copyleft (GPL, AGPL) can require source disclosure for distributed or network-served modified code (AGPL §13). Check compatibility before combining.
- AI-generated assets: the provider's terms govern commercial use and indemnity; copyright in purely AI-generated output is absent or uncertain in several markets, and training-data claims are unsettled.
- Secure domains, handles, store names and ASO keywords before launch; using a competitor's mark in metadata to mislead is actionable.

## KB-LEGAL-11 Minors, sensitive data and accessibility

- US COPPA applies to data from children under 13: verifiable parental consent, no behavioural advertising without that consent, limited collection and a retention policy.
- GDPR Art 8 sets the digital-consent age at 16 unless a member state lowered it (not below 13); the UK uses 13. National ages differ, so age-gate by market.
- Use a neutral age gate and do not steer minors toward a false birth date; complete store age-rating questionnaires accurately and keep content consistent with the rating.
- Special-category data (health, biometrics, ethnicity, religion, sex life, trade-union membership) needs an Art 9 condition; financial and precise-location data carry extra duties and often a DPIA.
- US biometric law adds private rights of action: Illinois BIPA allows $1,000 (negligent) or $5,000 (intentional or reckless) per violation, or actual damages if greater, with written notice and consent plus a retention policy.
- European Accessibility Act (Directive (EU) 2019/882) has applied since 28 Jun 2025 to consumer services including e-commerce apps and websites. Service microenterprises (fewer than 10 staff and turnover or balance sheet at most €2M) are exempt; national implementations differ.
- Build to WCAG 2.2 AA for web and mobile, covering keyboard and screen-reader journeys through signup, payment and cancellation; the EAA harmonised standard EN 301 549 currently builds on WCAG 2.1 AA.

## KB-LEGAL-12 Entity, tax and local law

- A limited company or LLC separates personal assets from contract debts and judgments against the company. It does not shield personal guarantees, personal torts or fraud, unpaid payroll and sales taxes, or commingled funds that support piercing the veil.
- Register where the business operates and where local law requires a local entity or representative. A foreign-owned US LLC generally files Form 5472 with a pro forma Form 1120 and faces a $25,000 penalty for failure; a registered agent and state tax registrations are usually required.
- Digital taxes depend on user location, not company location: EU OSS for B2C digital services, UK VAT, Vietnam VAT, Australia GST, and US state sales-tax nexus. App stores collect and remit in some jurisdictions, not all.
- Map obligations market by market: entity and licensing law, privacy, consumer and subscription law, advertising, accessibility, AI, sector rules (health, finance, gambling, education, alcohol) and sanctions or export controls.
- Local law changes fast. Vietnam replaced Decree 13/2023 with the PDPL (Law 91/2025/QH15) and Decree 356/2025/ND-CP from 1 Jan 2026; older guides still describe the decree.
- Engage local counsel before entering a new market, before a funding round, and on any breach, regulator contact or claim; keep the review memo and the decisions it produced.

## KB-LEGAL-13 Launch gate

| Area           | Minimum before public launch                                  | Evidence                         |
| -------------- | ------------------------------------------------------------- | -------------------------------- |
| Privacy        | Policy URL matching the data map and vendor list              | In-app and store links; data map |
| Tracking       | Consent banner or CMP with reject parity and GPC              | Screenshots; consent log         |
| Accounts       | In-app deletion and a public web deletion page                | Tested request end-to-end        |
| Security       | TLS, encryption at rest, hashed passwords, secrets scan, DPAs | Config review; signed DPAs       |
| Billing        | Recurring terms, express consent, cancel flow, refund policy  | Test purchase and cancel         |
| Claims         | Substantiation file per claim; review policy                  | Claim register; evidence         |
| IP             | Trademark clearance, asset licences, SBOM                     | Clearance memo; licence list     |
| AI             | AI disclosure copy and deepfake labels                        | UI copy; output marking          |
| Minors         | Age gate; parental consent where under-13                     | Flow test; rating                |
| Accessibility  | WCAG 2.2 AA audit of core journeys                            | Audit report                     |
| Entity and tax | Registration, tax IDs, local counsel sign-off                 | Filings; memo                    |
