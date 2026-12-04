import XCTest
final class NavigationTests: XCTestCase {
    func testGuestNavigationAndPrivacy() {
        let app = XCUIApplication(); app.launchArguments += ["--ui-testing", "-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN", "-huarenJobs.language", "zh-Hans"]; app.launch()
        XCTAssertTrue(app.textFields["job-keyword"].waitForExistence(timeout: 15))
        XCTAssertTrue(app.buttons["search-jobs"].exists)
        XCTAssertEqual(app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "个已加载岗位")).count, 0)
        capture("01-search")
        app.tabBars.buttons["我的收藏"].tap()
        XCTAssertTrue(app.staticTexts["还没有收藏岗位"].waitForExistence(timeout: 5))
        capture("02-saved")
        app.tabBars.buttons["账户与招聘"].tap()
        XCTAssertTrue(app.buttons["service-manage"].waitForExistence(timeout: 5))
        XCTAssertTrue(app.buttons["service-messages"].exists)
        app.buttons["service-messages"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.secureTextFields.firstMatch.waitForExistence(timeout: 30))
        XCTAssertFalse(app.buttons["Done"].exists)
        capture("04-embedded-messages")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.buttons["service-publish"].tap()
        XCTAssertTrue(app.webViews.firstMatch.waitForExistence(timeout: 10))
        XCTAssertTrue(app.webViews.secureTextFields.firstMatch.waitForExistence(timeout: 30))
        capture("05-embedded-publishing")
        app.navigationBars.buttons.element(boundBy: 0).tap()
        capture("03-account-services")
        app.tabBars.buttons["设置与帮助"].tap()
        app.buttons["隐私政策"].tap()
        XCTAssertTrue(app.staticTexts["本机收藏与屏蔽"].waitForExistence(timeout: 5))
        capture("03-privacy")
    }
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name; attachment.lifetime = .keepAlways; add(attachment)
    }
}
