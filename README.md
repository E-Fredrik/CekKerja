# CekKerja

**Read it before you sign it.** CekKerja is a bilingual (Bahasa Indonesia / English) web app that helps Indonesian students and fresh graduates check a job ad or their first work contract against Indonesian labour rules, and prepare for the interview.

Team 04, Cloud Computing. SDG 8 (Decent Work and Economic Growth) and SDG 10 (Reduced Inequalities).

> Results are possible violations for learning, not legal advice. For a real case, contact the local Disnaker or LBH.

## The problem

- An analysis of 8,969 online job ads in Central Java found that 66.3% set an age limit and 38.8% asked for a gender (Ningrum et al., *PLoS ONE*, 2020).
- In 2025, a Surabaya company was reported for holding employees' original diplomas, and dozens more reports followed. The Ministry of Manpower then banned the practice by circular.
- Job platforms match people to jobs, and legal sites sell lawyer time. We found no free tool that checks a worker's own job ad or contract against Indonesian law.

## Features

Status is updated with every feature pull request: Not started, In progress, Done.

| Feature | What it does | Status |
|---|---|---|
| Cek lowongan (job ad check) | Paste a job ad or link (public LinkedIn job ads included). Flags discriminatory or exploitative requirements (age, gender, appearance, unpaid internships) with the rule they may break, a question to ask, and an inclusive rewrite. | Done |
| Cek kontrak (contract check) | Upload a contract PDF or photo. Text PDFs come back as the original pages with red, yellow and green highlights and a note for each marked part, and every passage is checked for an answer; photos and scans get a clause list. Includes the legal basis and a polite message for HR. | Done |
| Janji lowongan vs kontrak (ad promise vs contract) | After a contract check, pick a job ad you checked before. The app compares the pay, job type, length and probation the ad promised with what the contract says, and marks every difference red, yellow or green. Code does the comparison. | Done |
| CV match | Every job ad you check is compared automatically with your CV and portfolio: why the job suits you, why it does not, which requirements you meet, what is missing, and suggestions for your application. | Done |
| Latihan interview (interview prep) | Reads the job ad, the company site and public interview question pages, then tailors questions to the candidate's profile and CV. | Done |
| Bilingual interface | Every page in Bahasa Indonesia and English, with a language toggle that also changes the browser tab title and the screen reader labels. | Done |
| Web mailer | Download any result as a PDF, or email it to yourself with the PDF attached (email is Premium). | Done |
| Accounts and history | Sign up, log in, and see past checks and interview practice with their full details. | Done |
| Profile | Edit your details, interests and target roles, manage your CV, change your password, or delete your account. | Done |
| Premium | Free plan with monthly limits; Premium through Midtrans. | Done |

## Progress so far

- Project set up: Next.js, TypeScript and Tailwind CSS, with the team's branch and pull request workflow.
- Design system defined: verdicts drawn as road signs, a traffic-light result summary, shared colour and type tokens for light and dark mode.
- AI client ready: Gemini answers are checked against fixed JSON schemas, and a busy or broken answer falls back to another model automatically.
- Safe page reader ready: links to job ads and company sites are read with robots.txt respected, private and local addresses blocked, and a time and size limit, then turned into clean text and a list of interview questions.
- Labour rules ready: a list of Indonesian labour rules, each with its legal source in both languages, and plain-code checks for the minimum wage and the length of internships and fixed-term contracts, so the AI never decides a number.
- Job ad check API ready: a pasted job ad or a link is checked against the labour rules; every flag quotes the ad's exact words, cites its legal source and suggests a question to ask, followed by an inclusive rewrite of the ad.
- App shell done: NavBar with logo, tool links and slanted active underline; ID/EN language toggle remembered in localStorage; "not legal advice" footer; dark mode via design tokens.
- Shared UI components ready: road-sign verdict marks and tags, traffic-light summary, wipe-in summary plate, finding rows with verbatim quotes, pill buttons, input and textarea fields, file drop zone, inline notices, and client check hook.

- Automatic checks and deployment: every pull request is built, type-checked, linted and tested on GitHub Actions, and every change merged into `main` is deployed to the server.
- Contract check API ready: an uploaded contract PDF or photo is split into clauses, each marked red, yellow or green against the labour rules with its legal source, and plain code decides every wage and duration limit. A polite message to HR is included.
- Contract check page ready: upload a contract, see a traffic-light summary and every clause with its quote, legal basis and a question to ask, ordered from most to least serious, then copy a ready-made message for HR.
- Web mailer ready: emails contract, job ad, and interview prep findings to the user's own address with clean HTML formatting, escaped inputs, and plain-text fallback.
- Email result button ready: a form that sends a contract or job ad result to the address you type (filled in for you when signed in), never to anyone else, with every field checked, a size limit, and a limit on how many emails can be sent in a few minutes.
- Shell and mailer integrated: interview practice results can now be emailed too, and the top bar links to your profile while you are signed in.
- Job ad check page ready: paste a job ad or a link, see a traffic-light summary and every flagged requirement with the ad's exact words, its legal basis and a question to ask, then copy an inclusive version of the ad.
- Landing page ready: a bilingual landing page with a 3D traffic light that turns and lights red, yellow and green as you scroll, a sample contract check with every verdict and its legal basis, how the check works, job ad statistics that count up with their source, and links to both tools. Across the site, the top bar hides while you scroll down and a bracket cursor marks what you are about to click.
- Interview question sources ready: the job ad, the company's own about and career pages, and public interview question pages are read safely, skipping sites that forbid automated reading (Glassdoor, Indeed, social media, and LinkedIn apart from public job ad pages), and every question keeps a link to where it was found.
- Interview prep API ready: give a role, company, job ad and a short profile, and get 12 to 15 tailored practice questions, each with why it fits, answer tips and the link it came from (or marked as generated), plus questions to ask the employer about the contract type, probation, salary and BPJS.
- Interview prep page ready: enter the role, company, job ad or its link, the company website and a short profile, then get practice questions with why each fits, answer tips and a link to where it was found, questions to ask the company about your contract, and a note on any page that could not be read.
- Landing page hero improved: the traffic light is now modelled with recessed lenses and hoods, and as each lamp lights up the hero explains what that sign means, next to a note that every flag cites its source and is not legal advice.
- Sign in and sign up pages ready: bilingual forms that check the name, email, password length and consent before sending, point to the first field that needs fixing, and are reachable from a Sign in button in the top bar. Accounts themselves come in a later step.
- Demo sign-in added (since replaced by real accounts): signing up (with a repeated password) or signing in keeps only your name and email in this browser, never the password, and the top bar shows the three checks and a Sign out button only while you are signed in. Real accounts replace this in a later step.
- AI mode choice: the contract check has a Cepat / Teliti (fast / thorough) switch; Teliti uses a stronger Gemini model and falls back to the fast model automatically when it is busy.
- Profile with CV ready: a signed-in user uploads a CV once; it is read into a profile (education, experience, skills, languages) that is now saved to their own account (at first it stayed only in the browser) and can be replaced or removed at any time.
- Step-by-step sign up and sign in: signing up now takes four short steps (email; password with a strength meter and a repeat; name and status as student, fresh graduate or job seeker; then a review with consent) and signing in two (email, then password), with a step bar, a Back button that keeps what you typed, each step checked before you move on, and sign up allowed only with a password of at least Fair strength.
- Landing hero redesigned: the 3D traffic light now stands on a deep blue road-sign stage and casts its shadow on it, and as each lamp lights up a sample contract clause with that verdict, its exact words and its legal basis appears below it. A flat traffic light shows while the 3D one loads, and a short hint tells you to scroll.
- Job ad check and interview prep errors translated: a missing role, a too-short ad or a link that cannot be read is now explained in the language you chose, with a hint such as pasting the ad text when a site blocks automated reading.
- CV match ready: after a job ad check, a signed-in user with a CV in their profile sees each skill, education and experience requirement marked met, partly met or not shown yet, with the words from their CV that show it and a tip, plus a match percentage counted by plain code rather than by the AI.
- Interview prep uses your CV and portfolio: a signed-in user's CV from their profile is used automatically (without their name), and an optional portfolio PDF, image or link lets the practice questions name their own projects; a portfolio link that cannot be read is listed and skipped.
- Scrapling page reader ready: job ad, company and portfolio links are read through Scrapling, so public LinkedIn job ad pages (`linkedin.com/jobs/view/...`) can be checked too. Only those LinkedIn pages are read, signed out and without cookies; profiles, people and search pages, Glassdoor, Indeed and social media are refused, and every other page still respects robots.txt, private-address blocking and time and size limits. When Python or Scrapling is not available, the built-in reader takes over.
- Real accounts with Supabase: signing up and signing in now create and open a real account instead of a demo kept in the browser, the job ad, contract and interview checks ask you to sign in first and bring you back to the page you wanted afterwards, and signing out ends the session everywhere on that browser.
- Two-step sign in by email: after your password, a 6-digit code is emailed to you and you are only signed in once you type it in; a code works for 10 minutes and 5 tries, a new one can be sent once a minute and 5 times an hour, and new accounts confirm their email the same way.
- Check history is ready: signed-in users can see dated summaries of their job ad checks, contract checks and interview practice in the History tab.
- Law corpus and citations: the labour rules now follow the new Labour Protection Law (UU 27/2026), which replaced UU 13/2003 on 28 October 2026, including its shorter limits (an internship lasts at most 6 months and one fixed-term contract at most 2 years). Every contract finding can open the exact text of the article it cites, with a link to the official PDF, and a clause that no rule covers is matched to the closest article of the law through a vector search in Supabase, shown only when the match is close and labelled as possibly related.
- Accessibility and mobile pass for the job ad check and interview prep: when a result appears or you start over, keyboard and screen-reader focus moves to it; the CV match score and "Copied" are announced; source links say they open a new tab; long links wrap at phone width; and an odd source link can no longer break the interview results.
- Job ad check and interview prep fixed for CV loading from your account: they wait for your saved CV before showing a CV note or starting interview prep, so the CV is no longer left out when you start quickly; a failed copy of the inclusive version now says so instead of doing nothing.
- Premium and Midtrans payment ready: free accounts get 5 checks per month in fast mode, and Premium (Rp15.000 for 30 days via Midtrans Snap) unlocks unlimited checks, thorough AI mode, and emailing results.
- Checks locked to accounts: the job ad, contract and interview checks can now only be run through the signed-in check path that applies the free plan limit and saves history; the older open addresses are removed, and the CV match also needs you to be signed in.
- Minimum wage data: the contract check now knows the 2026 provincial minimum wage (UMP) of 37 provinces from the Ministry of Manpower list. A wage below it is marked red; a wage at or above it stays yellow, because the city minimum (UMK) can be higher. A new "Number checks" box shows the wage and contract length against their limits, worked out by plain code.
- New look: every tool page now opens under a road-sign style header, a blue sign plate over lane markings, on a warm paper background with bigger titles and deeper panels; the contract page shows what each sign means next to the upload form.
- New comic look: every page now follows an original detective manga casefile style, with inked panels, halftone and speed lines, and fills the screen on large and small displays. The landing page lets you pick a sample clause and read its verdict in a speech bubble, replacing the 3D traffic light.
- Fuller profile: a signed-in user can edit their name, status, city, school, short story, interests, target roles and links, change their password (which signs out other devices), see their plan, and delete their account after typing their password. Interview prep offers the target roles and uses these notes.
- Job fit with CV and portfolio: after a job ad check, the CV, the portfolio links in the profile and an optional portfolio file are compared automatically, and the AI explains why the job suits you and why it does not.
- Payment records kept: deleting an account no longer deletes its payment orders, and a payment that settles afterwards is still recorded as paid.
- Second AI provider prepared: the app can be switched to NVIDIA hosted models (for class testing); the contract check has been tried with a real key on made-up samples.
- DeepSeek removed: Gemini stays the default and NVIDIA is the optional second provider.
- Result export: job ad checks, contract checks and interview practice can be downloaded as a PDF, and the email now carries that PDF as an attachment in a short message that matches the website, as does the sign in code email.
- Contract pages with highlights: a text PDF is shown as its own pages with coloured highlights and notes beside them; the app numbers every passage, asks again for any left unanswered and tells you if something could not be checked.
- Pages that differ from each other: each page has its own layout, the landing sample switches between a contract and a job ad, the three tools and history show in the top bar even when signed out, and the bar no longer scrolls sideways.
- Form fixes: choosing the fast or thorough mode no longer submits the form, the create account button waits for the consent box, and the upload box shows the chosen file with change and remove buttons.
- App icon: the browser tab now shows the magnifying glass and traffic lamps of the site logo.
- Sign up fixed: accounts are now created without Supabase sending its own email, an address that is already registered says so instead of failing to send the code, and someone who never entered their code can sign up again.
- Footer: the repeated page links are replaced by what each verdict sign means and where to get help with a real case.
- Sign in with your password fixed for new accounts: entering the emailed code now keeps the password you chose, and signing up again cannot change it while an earlier code can still be used. Accounts created before this fix need a new password.
- Contract highlights improved: every checked part of a text contract is now marked, with green where no problem was found, numbered subsections are read as separate parts, and green notes fold into one list per page that stays beside its page.
- Email check while signing up: the first step now says whether an address can be used or is already registered, with links to sign in or reset the password.
- Forgot password: a new page emails a 6-digit code to a registered address, sets a new password with it and signs out every device.
- Upload box: the bracket cursor no longer appears over it, so it does not cover the text.
- Critical fixes: the top bar and the page you came from now update right after signing in; Thorough mode can only be run by a Premium account; the job ad check compares advertised monthly pay with the provincial minimum wage in plain code; and an oversized or deeply nested web page is cut short so it cannot stall the server.
- Second round of fixes from testing: internship allowances are no longer judged against the minimum wage, the wage list covers all 38 provinces, a wage below every provincial minimum is red even when the province is unknown, passwords over 72 bytes are refused before a reset code is used up, reset codes have their own limit, two payments settling together add 60 days and a refund takes Premium back, checks still running count toward the free quota, a clause over a page break is checked once even under page headers and footers, free accounts see Thorough mode and result emails marked as Premium and switched off, a stated probation, weekly hours or annual leave that breaks the legal limit is flagged by plain code, a failed refund can be retried, a blank or damaged PDF is explained instead of looking safe, the legal basis in a PDF report comes from the rule list, and the page reader cannot be turned to a local server through DNS. The app also keeps working when the browser blocks storage, error messages follow the language toggle, counts read "1 page" instead of "1 pages", contract note numbers run in order, focus moves to the contract result, PDF file names use the date in Jakarta, the phone top bar folds its links into a menu with 44px buttons, every page has its own title, there is a robots.txt, a sitemap and a styled 404 page in both languages, and the site sends security headers (Content Security Policy, HSTS) without naming its framework.
- Third round of fixes: scanned pages inside a text contract are now read and listed with their quotes; a result can only be exported or emailed exactly as the server produced it; password reset codes no longer use up or cancel sign in codes; Sign out ends only this device; the Scrapling reader connects only to the address it checked; and reading errors and missing paragraph numbers were corrected in several law articles after comparing them with the official PDF.
- Feedback round: a CV can be uploaded in a popup from the job ad check and interview pages; history entries open to show the full saved result; job ads can be checked from an uploaded screenshot or PDF; LinkedIn links are retried when LinkedIn limits reading and blocked sites say so clearly; the sign up email turns green when free; and a crash on unusual page answers is fixed.
- Law article search follows the chosen AI provider: with NVIDIA selected it uses NVIDIA embeddings kept in their own column, and with Gemini selected it works as before.
- Sign in and contract polish: the sign up review step edits email, name or status in a popup instead of walking back through every step; every password box has a show and hide button; sign in and forgot password say when an email has no account; the contract page says when Thorough mode may take a few minutes and shows which article is a clause's own basis and which is only related; interview prep can also read your public LinkedIn profile when you paste its link.
- One page sign in: email and password are entered together, and the emailed code comes on the next page.
- Language finished: the browser tab title and the top bar screen reader label now follow the language toggle, and a malformed request shows a message in the chosen language instead of English, with a test that fails when text for readers is written outside the language file.
- Law text corrected against the official pages: about 90 reading errors from the scanned law were fixed, such as a wrong fine amount in Pasal 160, cross-references to the wrong article, broken paragraph numbers and misspelled words, and a test now fails when such errors come back.
- Which links can be read: the job ad check and interview pages now show a notice of which job sites our reader can open (such as Glints, Kalibrr, Dealls and LinkedIn job ads), which refuse it (such as JobStreet job pages, TopKarir and UrbanHire), which it never reads by our own rules, and that files and images must be uploaded, with the date it was tested.
- Privacy and remember me: a short cookie notice and a privacy page explain what is stored and who reads it, and signing in has a Remember me box. Without it you are signed out when the browser closes; with it the login lasts as before.
- Clearer history: past checks are now grouped under a heading for each day with a count, and every entry is one card with a blue title bar showing its type and time. Its details open inside the same card, in a tinted area labelled with the check they belong to.
- Waiting message for the job ad check and interview prep: while the AI works, both pages show a message saying what is happening and scroll to it, so it is seen even when the check was started from the top of the form.
- Contract results scrolling: the page no longer gets stuck when the mouse is over the notes beside a contract page.
- Code tidy-up: the job ad and interview logic now sits with the rest of the app logic instead of beside the API routes. Nothing changes for users.
- AI provider code tidy-up: one router now chooses between Gemini and NVIDIA, and the Gemini file only talks to Gemini. Nothing changes for users.
- NVIDIA answers made safer: when a model leaves a text field empty or null, the app now fills it in instead of failing the whole check, so job ads without a company name work again. A security update to the `ws` package is included.
- Clearer wording: the trust note and the how-it-works text no longer claim that every flag has a source article or that numbers are 'not AI'. They now say that the AI reads and matches clauses and that code checks the number limits.
- Promise vs contract: the job ad check now also saves the pay, job type, length and probation an ad promises, and the contract result has a new box where you pick a saved job ad to see what the contract changed. Job ads checked before this update cannot be compared until they are checked again.

## Contributors

| Contributor | What they built |
|---|---|
| **Elifele Fredrik Imanuel Jelifta** ([@E-Fredrik](https://github.com/E-Fredrik)), maintainer | Project setup and team workflow; the design system (road-sign verdicts, traffic-light summary, colour and type tokens), now a detective manga casefile look across every page and a rebuilt landing page with a clickable sample case; the Gemini client with JSON schemas and model fallback; the labour rule list with plain-code wage and duration checks; the contract check API and page, with the fast and thorough AI modes and the email form; the profile page where a CV is uploaded once and read into a profile; CI/CD with GitHub Actions and deployment to the server; the bracket cursor and auto-hiding top bar; the law corpus of the new Labour Protection Law with the exact article text under each contract finding and a search for the article most related to a clause no rule covers; closing the open check addresses so every check needs an account and counts toward the free plan; the 2026 provincial minimum wages used by the contract wage check, with a box that shows the wage and contract length against their limits; the fuller profile page with editable details, password change and account deletion that keeps payment records; the job fit comparison that reads your CV and portfolio automatically and explains both sides; the optional NVIDIA provider, with law article search that follows the chosen provider; PDF download of every result and the email that attaches it, with a new email design; the contract result shown as the original PDF pages with highlights and a check that every passage was answered, with every checked part marked and the green notes grouped per page; a separate layout for each page, the switchable landing sample, the signed-out top bar and the fixes to the mode buttons, consent button and upload box; the new browser tab icon; the sign up fix that sends only the app's own code email and reports a registered address; the new footer with the sign meanings and where to get help; the fix that keeps your password when the sign up code confirms a new account; the live email check on sign up and the forgot password page with an emailed code; the upload box without the bracket cursor; the fixes that update the page right after signing in, keep Thorough mode to Premium, flag advertised pay below the minimum wage and stop oversized web pages from stalling the server; the fixes from the second testing round, covering wage, probation, working hour and leave checks, password and code limits, payments, PDFs, quotas, the phone top bar, security headers, page titles and the 404 page; reading scanned contract pages, exports limited to unchanged results, separate reset codes, sign out on one device, the pinned page reader and the corrected law text; code review and integration fixes across the project; CV upload in a popup from the job ad check and interview pages; history entries that open to show the full saved result; a green confirmation when a sign up email is free and a new checkbox style; job ad links retried when LinkedIn limits reading, a clear message when a site blocks it, and a fix for a crash on unusual page answers; job ad checks from an uploaded screenshot or PDF for sites that block links; the correction of reading errors in the stored law text; the sign up review popup, show and hide password buttons, the email checks on sign in and forgot password, the Thorough mode waiting notice and the clearer article labels on contract results, and reading a public LinkedIn profile link in interview prep. Signing in with email and password on one page, with the emailed code on the next. A notice that tells which job sites the page reader can and cannot open. A cookie notice, a privacy page, and a Remember me choice on sign in. A history page that groups checks by day and keeps each entry and its details in one card. Fixing the contract notes column so the page keeps scrolling. Clear reasons for every page the app could not read. Making the NVIDIA provider tolerate empty answers. Making the trust and how-it-works wording accurate. Comparing a saved job ad with a contract, so differences in pay, job type, length and probation are flagged. |
| **Dave Tristian Nurcahyo** ([@Dave03062006](https://github.com/Dave03062006)) | The safe page fetcher (robots.txt, blocked private addresses, time and size limits) and text extraction; the job ad check API and page; the interview question sources; the interview prep API and page that turn them into tailored practice questions; error messages for both in Indonesian and English; the CV match that compares a checked job ad with the CV in your profile; interview prep that uses the CV from your profile and an optional portfolio file or link to ask about your own projects; the Scrapling page reader that also reads public LinkedIn job ads, with the built-in reader as fallback; keyboard, screen-reader and phone-width fixes on the job ad check and interview prep pages, which now also wait for the CV saved in your account and show a waiting message while the AI works. |
| **Kenneth Jonathan Halim** ([@Kiyono-kouji](https://github.com/Kiyono-kouji)) | The app shell, top bar and language toggle; the shared form and result components (verdict signs, traffic light, summary plate, findings); the web mailer with Nodemailer and its email templates; the landing page with the verdict legend; the sign in and sign up pages; the email result button, which can also send interview practice results; the Profile link in the top bar; step-by-step sign up and sign in with a password strength meter; real accounts with Supabase, so only signed-in users can open the three checks; two-step sign in with a 6-digit code sent to your email; a private history of job ad checks, contract checks and interview practice. |

## Tech stack

- **Framework:** Next.js 16 (App Router, TypeScript), Tailwind CSS v4
- **AI:** Gemini API (`@google/genai`) by default, NVIDIA as an optional provider, with zod-validated JSON output; law article search uses embeddings from the same provider
- **Scraping:** cheerio, with robots.txt and safe-URL checks
- **Email:** Nodemailer over SMTP
- **Database and auth:** Supabase (`@supabase/ssr`, sessions in cookies refreshed by the Next.js proxy)
- **Payments:** Midtrans Snap (sandbox)

## Getting started

```bash
git clone https://github.com/E-Fredrik/CekKerja.git
cd CekKerja
npm install
cp .env.example .env.local   # fill in your own keys, never commit this file
npm run dev                  # http://localhost:3000
```

| Task | Command |
|---|---|
| Development server | `npm run dev` |
| Production build | `npm run build` |
| Type check | `npm run typecheck` |
| Lint | `npm run lint` |
| Tests | `npm test` |

## How we work

- Every feature has its own branch, named after the feature (for example `contract-check-api`).
- Work reaches `main` only through pull requests, and a teammate reviews each one before it is merged.
- Every feature pull request updates the feature status and the progress list above.
- Commit messages are plain sentences, for example `Add the contract check API`.
