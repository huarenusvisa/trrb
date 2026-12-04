# 华人工作：2026-12-04 TestFlight feedback revision

The tester requested six changes after build 4. This revision implements:

1. Feed pagination runs when the end marker appears, keeping the active ZIP, radius and filters; concurrent requests and duplicate jobs are guarded. Failed pages expose a retry while retaining loaded rows.
2. Recruiting pages use native navigation and embedded first-party WKWebView content, with persistent shared login storage. Publishing stays inside the app; existing platform data and permission checks remain authoritative.
3. The ambiguous “更多筛选” disclosure is replaced with a Filters sheet for job type and minimum pay, including Apply and Reset. Pay-period comparison guidance remains visible.
4. First entry requests foreground location permission. Apple reverse geocoding provides a U.S. ZIP or city, and the jobs API receives only that region. Default nearby radius is 25 miles; API expansion is labeled with the actual radius. Denied/unavailable location allows manual search, without background tracking.
5. Messaging opens within the app and shares the same account session as publishing. Language and font changes update already-open service pages without reloading or clearing drafts. The UI test checks actual secure login fields, not merely an empty web container.
6. English, Simplified Chinese and Traditional Chinese cover 162 native interface phrases. Standard/Large/Extra Large text choices persist; system accessibility sizes are preserved. Employer job titles and descriptions remain original.

Native source: `7ae3c96938fa686808dc5603de8f3180148b85f8`.
Native validation: `47440210946` succeeded: 12 unit tests, 1 interface test, and iPhone Release compilation passed.
Website search/messaging and SEO checks for that source passed.

A root display modifier environment-object startup issue was caught during the first simulator run and corrected by passing the preferences object explicitly. Superseded runs and binaries are not distribution evidence.

Real-device location permission, successful account publishing, and two-party messaging are acceptance checks for the tester. Passing compilation and UI smoke tests does not establish App Review approval or public availability.
