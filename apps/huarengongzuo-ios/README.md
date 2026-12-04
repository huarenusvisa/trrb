# 华人工作 iOS

Independent SwiftUI application for huarengongzuo.com. Uses the existing public jobs API; no backend/schema changes. Scope is isolated from `apps/mobile` (Tang Daily).

- Registered bundle ID: `com.huarengongzuo.ios` (verified in Apple Developer, 2026-12-04).
- Team: `ZJ2LNXPXH3`, reused at the user's direction. Independent App Store Connect app ID: `6843123249`; SKU: `huarengongzuo-ios`; primary language: Simplified Chinese; platform: iOS; status: Prepare for Submission (verified 2026-12-04).
- iOS 17+, iPhone and iPad, native SwiftUI, no third-party SDK dependencies.
- Keyword/city/ZIP/industry search, server pagination and nearby recommendation labels.
- Local bookmarks, live job status verification before contact, native phone/SMS/email/application links, sharing and region maps.
- Local block by contact, email report composer with explicit send step, clear local data and in-app privacy policy.
- Existing platform operator contact: `tangrenribao@gmail.com` (the website's published support/privacy address). Confirm it will handle Huaren Jobs complaints before store submission.

## Build and test on macOS

Install Xcode and XcodeGen, then from the repository root:

```sh
xcodegen generate --spec apps/huarengongzuo-ios/project.yml
xcodebuild -project apps/huarengongzuo-ios/HuarenJobs.xcodeproj -scheme HuarenJobs -destination 'platform=iOS Simulator,name=iPhone 16' CODE_SIGNING_ALLOWED=NO test
```

Use an available simulator name from `xcrun simctl list devices available`. CI discovers one automatically, runs unit/UI tests, builds an unsigned physical-device release, and saves logs and actual interface screenshots. CI does not upload or submit an app.

## Remaining App Store release gates

1. Developer-account access, the independent bundle ID and App Store Connect record have been verified/created. The new app has no uploaded binary yet; never use Tang Daily's app ID or build 37.
2. Validate current production data/content moderation and the end-to-end report inbox/response process; local contact blocking is device-local, not service-wide account blocking. Complete any additional moderation needed for Apple guideline 1.2.
3. Publish dedicated Huaren Jobs support/privacy pages. The native policy explains network queries/IP logs, local storage, reporting and external employer services. Public URLs are deliberately unset in store metadata until verified; they are required for submission.
4. Verify App Privacy answers against server logs, retention and complaint handling rather than assuming “no data collected” from the absence of analytics SDKs. Review `PrivacyInfo.xcprivacy` accordingly.
5. Complete TestFlight real-device checks: calls/SMS, email report (send/cancel/failure), employer links, stale/closed jobs, offline behavior, iPad, dark mode and larger text. UI-test screenshots are evidence, not a complete final screenshot set.
6. Create signing assets in the confirmed account, archive a signed release, upload to the new app, complete age rating, screenshots, review contact, pricing and territories; submit for review after validation. Apple decides review approval and release availability.

Public job browsing remains available without login. Optional account, job publishing, seeker profile and messages use the existing first-party website inside embedded WKWebView pages with shared persistent first-party login storage. Native bookmarks are device-local; there is no claim that they synchronize with a website account. No payments or push-notification implementation is added.

## Existing-app standards

The existing Tang Daily and AsylumJudge apps use Expo/EAS pipelines; this first Huaren Jobs implementation uses SwiftUI/Xcode. The shared requirements are data/business consistency, separate app identity, real native regression, signed builds, TestFlight acceptance and independently verified Apple review/distribution states. It is not yet an Expo/EAS project and must not be described as one.

Keep jobs as the primary screen; publishing is a secondary account-service entry. Reuse the live public jobs API and existing website account/business pages. Content changes load from the service; native app changes require a new signed build. Do not add a separate backend, account system, or ingestion/SEO scheduler. Verify PC, mobile web and iOS behavior. Do not equate an uploaded or processed build with App Review approval or store release.

Before releasing account-service access, verify account deletion within those pages, account privacy/data-retention disclosures, moderation and reports, and working reviewer login. Website pages can expose messaging/attachments and job publishing; do not mark those features absent in Apple questionnaires without auditing their accessible scope.

## Native interaction revision (December 4, 2026)
- Continuous feed pagination, retry on failure, de-duplicated jobs, and radius retained between pages.
- Filters sheet for job type and pay, with Apply and Reset controls.
- First-entry foreground location permission, coarse accuracy and on-device reverse geocoding; only a U.S. ZIP/city reaches the jobs API. Denied/unavailable location keeps manual search usable.
- Account, publishing, seeker profiles, and messages stay in native navigation; existing first-party pages share persistent WebKit storage. This is embedded service UI, not a separately reimplemented native messaging backend.
- English, Simplified Chinese, Traditional Chinese; compact standard text and two larger sizes, with system accessibility sizes preserved. Employer job text is kept as supplied.
- Apple device-side location prompts, real account publishing, and two-party messages still need real-device acceptance. No App Review submission is implied by successful CI or upload.
