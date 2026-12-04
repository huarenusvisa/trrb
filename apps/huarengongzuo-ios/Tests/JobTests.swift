import XCTest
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
