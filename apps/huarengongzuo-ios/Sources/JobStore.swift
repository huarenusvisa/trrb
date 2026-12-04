import SwiftUI

@MainActor
final class JobStore: ObservableObject {
    @Published private(set) var saved: [Job] = []
    @Published private(set) var blocked: Set<String> = []
    @Published private(set) var storageError: String?
    private let defaults: UserDefaults
    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        if let data = defaults.data(forKey: "huarenJobs.saved.v1") {
            do { saved = try JSONDecoder().decode([Job].self, from: data) }
            catch { storageError = "收藏读取失败，请勿清除数据，稍后重试。" }
        }
        blocked = Set(defaults.stringArray(forKey: "huarenJobs.blocked.v1") ?? [])
    }
    func isSaved(_ job: Job) -> Bool { saved.contains { $0.id == job.id } }
    func isBlocked(_ job: Job) -> Bool { blocked.contains(job.contact?.blockKey ?? "job:" + job.id) }
    var visibleSaved: [Job] { saved.filter { !isBlocked($0) } }
    func toggle(_ job: Job) {
        if isSaved(job) { saved.removeAll { $0.id == job.id } } else { saved.insert(job, at: 0) }
        do { defaults.set(try JSONEncoder().encode(saved), forKey: "huarenJobs.saved.v1"); storageError = nil }
        catch { storageError = "收藏保存失败，请稍后重试。" }
    }
    func block(_ job: Job) {
        blocked.insert(job.contact?.blockKey ?? "job:" + job.id)
        defaults.set(Array(blocked), forKey: "huarenJobs.blocked.v1")
    }
    func clearBlocks() {
        blocked.removeAll(); defaults.removeObject(forKey: "huarenJobs.blocked.v1")
    }
    func clearLocalData() {
        saved.removeAll(); blocked.removeAll(); storageError = nil
        defaults.removeObject(forKey: "huarenJobs.saved.v1")
        defaults.removeObject(forKey: "huarenJobs.blocked.v1")
    }
}

@MainActor
final class JobSearch: ObservableObject {
    @Published private(set) var jobs: [Job] = []
    @Published private(set) var loading = false
    @Published private(set) var error: String?
    @Published private(set) var nearbyMiles: Int?
    @Published private(set) var nextOffset: Int?
    private var generation = UUID()
    private var activeQuery = JobQuery()
    private let loadFeed: (URL) async throws -> Feed
    init(loadFeed: @escaping (URL) async throws -> Feed = JobsAPI.feed) { self.loadFeed = loadFeed }

    func search(_ query: JobQuery) async {
        let token = UUID(); generation = token; activeQuery = query
        loading = true; error = nil; jobs = []; nextOffset = nil; nearbyMiles = nil
        do {
            let feed = try await loadFeed(query.url())
            guard generation == token, !Task.isCancelled else { return }
            jobs = unique(feed.items.filter(\.contactable)); nextOffset = feed.nextOffset
            nearbyMiles = feed.recommendation?.radius_miles
        } catch {
            guard generation == token else { return }
            if !Task.isCancelled { self.error = "岗位暂时加载失败，请检查网络后重试。" }
        }
        if generation == token { loading = false }
    }
    func more() async {
        guard !loading, let offset = nextOffset else { return }
        let token = generation; let query = activeQuery
        loading = true; error = nil
        do {
            let feed = try await loadFeed(query.url(offset: offset, nearbyMiles: nearbyMiles))
            guard generation == token, !Task.isCancelled else { return }
            jobs = unique(jobs + feed.items.filter(\.contactable)); nextOffset = feed.nextOffset
        } catch {
            guard generation == token else { return }
            if !Task.isCancelled { self.error = "更多岗位加载失败，已加载的岗位仍可查看。" }
        }
        if generation == token { loading = false }
    }
    private func unique(_ rows: [Job]) -> [Job] {
        var seen = Set<String>(); return rows.filter { seen.insert($0.id).inserted }
    }
}
