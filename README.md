# Google Ads Quality Score Simulator

**File:** `expected-quality-score-simulator.js`

This script estimates the expected Quality Score for your active keywords by analyzing:

- **Expected CTR** – based on whether the keyword appears in ad headlines or descriptions.
- **Ad Relevance** – similar logic, checks keyword presence in ad copy.
- **Landing Page Experience** – fetches the landing page, parses `<title>` and `<h1>` to check keyword relevance.

It then assigns a total score (out of 9) and a predicted Quality Score grade: **Excellent**, **Good**, **Fair**, **Poor**, or **Incomplete** (if landing page is unreachable).

An HTML report with a color-coded table is sent to your email.

---

## Installation

1. Go to **Google Ads** → **Tools & Settings** → **Bulk actions** → **Scripts**
2. Click the **+** button to create a new script
3. Name it (e.g., "Quality Score Simulator")
4. Copy and paste the entire code from `expected-quality-score-simulator.js`
5. Update the recipient email in the script if needed:
   ```javascript
   var RECIPIENT = 'your-email@example.com';
Click Authorize to grant permissions

Run in Preview mode first, then schedule daily

What it does
Scans up to 150 active keywords (for safety)

For each keyword:

Finds all ads in the same ad group

Checks if the keyword appears in headlines or descriptions

Extracts the landing page URL from the first available ad

Fetches the landing page (if possible) and extracts <title> and first <h1>

Evaluates:

Expected CTR: High if keyword in headline, Medium if in description, otherwise Low

Ad Relevance: same logic

Landing Page Experience: High if keyword in <title>, Medium if in <h1>, otherwise Low

Calculates a total score (max 9) and assigns a grade:

Excellent (8–9)

Good (6–7)

Fair (4–5)

Poor (≤3)

Incomplete if landing page could not be fetched

Sends a color-coded HTML email report to the specified recipient

Example Report
You will receive an email with a table like this:

Keyword	Campaign	Ad Group	Exp. CTR	Ad Relevance	Landing Page Exp.	Total Score	Predicted QS
red shoes	Summer_Sale	Women_Footwear	High	High	High	9/9	Excellent
blue jeans	Winter_Sale	Men_Clothing	Medium	Medium	Low	5/9	Fair
cheap jacket	Sale_Campaign	Jackets	Low	Low	Error (network)	2/6	Incomplete
Configuration
Recipient email – change RECIPIENT to your own email address

Limit – the script processes up to 150 keywords by default; adjust withLimit(150) if needed

Requirements
Google Ads account with scripting enabled

Google account for receiving email reports

Permission to fetch external URLs – the script uses UrlFetchApp to check landing pages

Notes
This is a simulated Quality Score, not the official Google score. It provides a useful heuristic for identifying potential improvements.

Landing page fetching may fail due to network restrictions or page timeouts; these are logged as Incomplete.

The script is safe to run in Preview mode (no changes made to the account).

License
MIT — free to use and modify. Attribution appreciated.

Need a Custom Script?
If you need a tailored automation for your Google Ads account, contact me via Upwork.
