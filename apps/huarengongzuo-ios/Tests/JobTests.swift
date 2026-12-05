import XCTest
import SwiftUI
@testable import HuarenJobs

final class JobTests: XCTestCase {
    private func decode(_ fields: String = "") throws -> Job {
        let json = "{\"id\":\"00ad402e-ec37-4d18-9e7c-1938fadff69b\",\"title\":\"招聘阿姨\",\"status\":\"open\"\(fields)}"
        return try JSONDecoder().decode(Job.self, from: Data(json.utf8))
    }
    func testFeedAcceptsStringAndNumericSalaries() throws {
        let job = try decode(",\"salary_min\":\"20.50\",\"salary_max\":25,\"salary_period\":\"hour\"")
        XCTAssertEqual(job.salary_min, 20.5); XCTAssertEqual(job.salary_max, 25)
        XCTAssertTrue(job.salary.contains("小时"))
        XCTAssertEqual(try decode().salary, "薪资面议")
    }
    func testUnsafeApplicationLinksCannotBeOpened() {
        for value in ["javascript:alert(1)", "file:///tmp/a", "tel:1234", "https://user:pass@example.com"] {
            XCTAssertNil(Contact(type: "official_apply", value: value).actionURL)
        }
        XCTAssertNotNil(Contact(type: "official_apply", value: "https://example.com/apply").actionURL)
        XCTAssertNil(Contact(type: "phone", value: "invalid").actionURL)
        XCTAssertEqual(Contact(type: "phone", value: "(631) 517-0022").blockKey, Contact(type: "phone", value: "631-517-0022").blockKey)
    }
    func testPostalCodeDoesNotBecomeTextPlace() {
        var query = JobQuery(); query.place = "11354"; query.keyword = "美甲 & front desk"; query.employment = "part_time"; query.minimumSalary = "20"
        let parts = URLComponents(url: query.url(), resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertEqual(parts.first { $0.name == "zip" }?.value, "11354")
        XCTAssertNil(parts.first { $0.name == "place" })
        XCTAssertEqual(parts.first { $0.name == "employment" }?.value, "part_time")
        XCTAssertEqual(parts.first { $0.name == "salary" }?.value, "20")
        XCTAssertEqual(parts.first { $0.name == "q" }?.value, query.keyword)
        query.place = "Woodside, NY"
        XCTAssertTrue(query.url().absoluteString.contains("place="))
    }
    func testSalaryPeriodSurvivesPaginationAndIsOmittedWithoutAmount() {
        var query = JobQuery(); query.minimumSalary = "4000"; query.salaryPeriod = "month"
        let items = URLComponents(url: query.url(offset: 30), resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertEqual(items.first { $0.name == "salary_period" }?.value, "month")
        query.minimumSalary = ""
        XCTAssertFalse(query.url().absoluteString.contains("salary_period="))
    }
    func testClosedJobsCannotBeContacted() throws {
        let job = try decode(",\"contact\":{\"type\":\"phone\",\"value\":\"6315170022\"}")
        XCTAssertTrue(job.contactable)
        let data = try JSONEncoder().encode(job)
        let closed = String(data: data, encoding: .utf8)!.replacingOccurrences(of: "\"open\"", with: "\"closed\"")
        XCTAssertFalse(try JSONDecoder().decode(Job.self, from: Data(closed.utf8)).contactable)
    }
    @MainActor func testFavoritesAndPublisherBlocksPersistAndClear() throws {
        let suite = "huarenjobs.test." + UUID().uuidString
        let defaults = UserDefaults(suiteName: suite)!
        defer { defaults.removePersistentDomain(forName: suite) }
        let job = try decode(",\"contact\":{\"type\":\"phone\",\"value\":\"6315170022\"}")
        let store = JobStore(defaults: defaults); store.toggle(job)
        let restored = JobStore(defaults: defaults)
        XCTAssertTrue(restored.isSaved(job)); restored.block(job)
        XCTAssertTrue(JobStore(defaults: defaults).isBlocked(job))
        XCTAssertTrue(restored.visibleSaved.isEmpty)
        restored.clearBlocks(); XCTAssertEqual(restored.visibleSaved.count, 1)
        restored.clearLocalData()
        XCTAssertTrue(JobStore(defaults: defaults).saved.isEmpty)
    }
    func testNearbyPaginationRetainsRadiusAndZIP() throws {
        var query = JobQuery(); query.place = "11377"
        let url = query.url(offset: 30, nearbyMiles: 50)
        let items = URLComponents(url: url, resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertEqual(items.first { $0.name == "nearby" }?.value, "50")
        XCTAssertEqual(items.first { $0.name == "zip" }?.value, "11377")
        XCTAssertEqual(items.first { $0.name == "offset" }?.value, "30")
        XCTAssertFalse(query.url().absoluteString.contains("nearby="))
    }

    func testMessagingRequiresAWebsiteEmployerAndUsesTheFirstPartyContactPage() throws {
        XCTAssertFalse(try decode().can_message)
        let job = try decode(",\"can_message\":true")
        XCTAssertTrue(job.can_message)
        XCTAssertEqual(job.messageURL.host, "huarengongzuo.com")
        XCTAssertEqual(job.messageURL.path, "/jobs/contact.html")
        XCTAssertEqual(URLComponents(url: job.messageURL, resolvingAgainstBaseURL: false)!.queryItems?.first?.value, job.id)
    }

}

final class NativeIntegrationTests: XCTestCase {
    func testNearbyRegionRadiusSurvivesPagination() {
        var query = JobQuery(); query.place = "11354"; query.radius = 25
        let first = URLComponents(url: query.url(), resolvingAgainstBaseURL: false)!.queryItems!
        let next = URLComponents(url: query.url(offset: 30, nearbyMiles: 50), resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertEqual(first.first { $0.name == "nearby" }?.value, "25")
        XCTAssertEqual(next.first { $0.name == "nearby" }?.value, "50")
        XCTAssertEqual(next.first { $0.name == "zip" }?.value, "11354")
        XCTAssertFalse(next.contains { ["lat", "lng"].contains($0.name) })
    }
    @MainActor func testEmbeddedNavigationOnlyTrustsFirstPartyHTTPS() {
        for raw in ["http://huarengongzuo.com/jobs/", "https://huarengongzuo.com.evil.example/jobs/", "javascript:alert(1)", "https://user:pass@huarengongzuo.com/jobs/"] {
            XCTAssertFalse(ServiceSession.isInternal(URL(string: raw)!))
        }
        XCTAssertTrue(ServiceSession.isInternal(URL(string: "https://huarengongzuo.com/jobs/messages.html")!))
    }
    @MainActor func testFontPreferencesRespectSystemAccessibility() {
        let preferences = AppPreferences()
        let original = preferences.fontSize; defer { preferences.fontSize = original }
        preferences.fontSize = "standard"
        XCTAssertEqual(preferences.effectiveSize(.large), .medium)
        XCTAssertEqual(preferences.effectiveSize(.accessibility3), .accessibility3)
        preferences.fontSize = "extraLarge"
        XCTAssertEqual(preferences.effectiveSize(.large), .xxxLarge)
    }
    func testAllThreeNativeLocalizationsAreBundled() {
        for language in ["en", "zh-Hans", "zh-Hant"] {
            guard let path = Bundle.main.path(forResource: language, ofType: "lproj"), let bundle = Bundle(path: path) else { XCTFail("Missing language: \(language)"); continue }
            let value = bundle.localizedString(forKey: "找工作", value: nil, table: nil)
            XCTAssertEqual(value, language == "en" ? "Find jobs" : "找工作")
        }
    }
}

@MainActor
final class FeedPagingTests: XCTestCase {
    func testAutomaticPageRequestsDeduplicateAndKeepNearbyRadius() async throws {
        let page1 = try JSONDecoder().decode(Feed.self, from: Data(#"{"items":[{"id":"a","title":"Job A","status":"open","contact":{"type":"phone","value":"2125550101"}}],"nextOffset":30,"recommendation":{"radius_miles":50}}"#.utf8))
        let page2 = try JSONDecoder().decode(Feed.self, from: Data(#"{"items":[{"id":"a","title":"Job A","status":"open","contact":{"type":"phone","value":"2125550101"}},{"id":"b","title":"Job B","status":"open","contact":{"type":"phone","value":"2125550102"}}],"nextOffset":null}"#.utf8))
        var urls: [URL] = []
        let search = JobSearch { url in
            urls.append(url); await Task.yield()
            return urls.count == 1 ? page1 : page2
        }
        var query = JobQuery(); query.place = "11354"; query.radius = 25
        await search.search(query)
        let first = Task { await search.more() }; let duplicate = Task { await search.more() }
        await first.value; await duplicate.value
        XCTAssertEqual(urls.count, 2)
        XCTAssertEqual(search.jobs.map(\.id), ["a", "b"])
        XCTAssertNil(search.nextOffset)
        let params = URLComponents(url: urls[1], resolvingAgainstBaseURL: false)!.queryItems!
        XCTAssertEqual(params.first { $0.name == "nearby" }?.value, "50")
        XCTAssertEqual(params.first { $0.name == "zip" }?.value, "11354")
    }
}

final class JobDescriptionLayoutTests: XCTestCase {
    func testFeedLabelsSeparateWithoutChangingPayOrLocation() {
        let source = "Participant Care Associate Location: Glens Falls, NY Client: PACE Schedule: Monday-Friday | 8:00 AM - 4:30 PM Pay: $22.50/hour Employment Type: Full-Time What You'll Do Provide hands-on assistance."
        let parts = JobDescriptionLayout.paragraphs(source)
        XCTAssertGreaterThan(parts.count, 4)
        XCTAssertTrue(parts.contains { $0.hasPrefix("Pay: $22.50/hour") })
        XCTAssertTrue(parts.contains { $0.hasPrefix("Location: Glens Falls, NY") })
        XCTAssertEqual(parts.joined(separator: " "), source)
    }
    func testChineseAndEnglishLongTextPreserveWords() {
        let source = String(repeating: "核实岗位要求，保留招聘方原文。", count: 60)
        let parts = JobDescriptionLayout.paragraphs(source)
        XCTAssertGreaterThan(parts.count, 1)
        XCTAssertEqual(parts.joined().filter { !$0.isWhitespace }, source.filter { !$0.isWhitespace })
        XCTAssertEqual(JobDescriptionLayout.paragraphs("Pay: $22.50/hour\nCall 212-555-0100"), ["Pay: $22.50/hour", "Call 212-555-0100"])
    }
}
