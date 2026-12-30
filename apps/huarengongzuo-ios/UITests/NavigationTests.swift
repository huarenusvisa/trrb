import XCTest
final class NavigationTests: XCTestCase {
    private func launch() -> XCUIApplication {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments += ["--ui-testing", "-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN", "-huarenJobs.language", "zh-Hans"]
        app.launch()
        XCTAssertTrue(app.textFields["job-keyword"].waitForExistence(timeout: 15))
        return app
    }
    func testGuestSearchFiltersAndBookmarks() {
        let app = launch()
        XCTAssertTrue(app.buttons["search-jobs"].exists)
        XCTAssertFalse(app.staticTexts["在美国，找到适合你的工作"].exists)
        XCTAssertLessThan(app.textFields["job-keyword"].frame.maxY - app.navigationBars.firstMatch.frame.maxY, 160)
        XCTAssertEqual(app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "个已加载岗位")).count, 0)
        XCTAssertTrue(app.buttons["home-publish-job"].exists)
        app.buttons["job-filters"].tap()
        XCTAssertTrue(app.buttons["应用筛选"].waitForExistence(timeout: 5))
        app.buttons["应用筛选"].tap()
        capture("01-search")
        app.tabBars.buttons["我的收藏"].tap()
        XCTAssertTrue(app.staticTexts["还没有收藏岗位"].waitForExistence(timeout: 5))
        capture("02-saved")
    }
    func testGuestMessagesLoginInsideApp() {
        let app = launch()
        app.tabBars.buttons["账户与招聘"].tap()
        XCTAssertTrue(app.buttons["service-messages"].waitForExistence(timeout: 5))
        app.buttons["service-messages"].tap()
        assertGuestLogin(app, screenshot: "04-embedded-messages")
    }
    func testGuestPublishingLoginInsideApp() {
        let app = launch()
        app.buttons["home-publish-job"].tap()
        assertGuestLogin(app, screenshot: "05-embedded-publishing")
    }
    func testGuestAccountPublishingEntry() {
        let app = launch()
        app.tabBars.buttons["账户与招聘"].tap()
        XCTAssertTrue(app.buttons["service-manage"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["service-publish"].exists)
        app.buttons["service-publish"].tap()
        assertGuestLogin(app, screenshot: "03-account-services")
    }
    func testSettingsSignOutAndPrivacy() {
        let app = launch()
        app.tabBars.buttons["设置与帮助"].tap()
        XCTAssertTrue(app.buttons["退出登录"].exists)
        app.buttons["退出登录"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.staticTexts["退出登录"].firstMatch.waitForExistence(timeout: 40))
        capture("06-sign-out")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.buttons["隐私政策"].tap()
        XCTAssertTrue(app.staticTexts["本机收藏与屏蔽"].waitForExistence(timeout: 5))
        capture("03-privacy")
    }
    func testGuestAccountDeletionEntryInsideApp() {
        let app = launch()
        app.tabBars.buttons["设置与帮助"].tap()
        XCTAssertTrue(app.buttons["settings-delete-account"].waitForExistence(timeout: 5))
        app.buttons["settings-delete-account"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        let login = app.webViews.links["登录账户"].firstMatch
        let loaded = login.waitForExistence(timeout: 40)
        capture("10-account-deletion-guest")
        XCTAssertTrue(loaded, "Guests must sign in before deleting an account")
        XCTAssertFalse(app.webViews.buttons["永久删除账户"].exists)
    }
    func testWorkCircleFeedInsideApp() {
        let app = launch()
        app.tabBars.buttons["工作圈"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.links["我的主页"].firstMatch.waitForExistence(timeout: 40))
        let populated = app.webViews.links["评论 / 回复"].firstMatch
        let empty = app.webViews.staticTexts["暂无内容，欢迎分享第一条真实经历。"].firstMatch
        let ready = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in
            populated.exists || empty.exists
        }, object: nil)
        let result = XCTWaiter.wait(for: [ready], timeout: 60)
        capture("07-work-circle")
        XCTAssertEqual(result, .completed, "Work circle must render content or its completed empty state")
        XCTAssertFalse(app.webViews.textViews.firstMatch.exists, "The feed must not display the composer")
    }
    private func assertGuestLogin(_ app: XCUIApplication, screenshot: String) {
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        let loaded = app.webViews.secureTextFields.firstMatch.waitForExistence(timeout: 40)
        capture(screenshot)
        if !loaded { print("Guest account screen diagnostics: \(app.debugDescription)") }
        XCTAssertTrue(loaded, "The embedded account page must render its login form")
        XCTAssertFalse(app.buttons["Done"].exists)
    }
    func testLiveSearchDetailAndSavedJob() {
        let app = launch()
        XCTAssertTrue(app.textFields["job-place"].waitForExistence(timeout: 15))
        app.textFields["job-place"].tap()
        app.textFields["job-place"].typeText("11354")
        app.buttons["search-jobs"].tap()
        let row = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH %@", "job-row-")).firstMatch
        XCTAssertTrue(row.waitForExistence(timeout: 30), "Nearby search must return a usable job")
        row.tap()
        XCTAssertTrue(app.buttons["detail-save-job"].waitForExistence(timeout: 15))
        app.buttons["detail-save-job"].tap()
        XCTAssertEqual(app.buttons["detail-save-job"].label, "取消收藏")
        capture("08-job-detail-and-save")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.tabBars.buttons["我的收藏"].tap()
        XCTAssertFalse(app.staticTexts["还没有收藏岗位"].exists)
        capture("09-saved-live-job")
    }
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name; attachment.lifetime = .keepAlways; add(attachment)
    }
}
