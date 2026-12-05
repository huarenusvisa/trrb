import Foundation

struct Contact: Codable, Hashable {
    let type: String
    let value: String

    var blockKey: String {
        type + ":" + (type == "phone" ? value.filter { $0.isNumber } : value.trimmingCharacters(in: .whitespacesAndNewlines).lowercased())
    }
    var actionURL: URL? {
        switch type {
        case "phone":
            let phone = value.filter { $0.isNumber || $0 == "+" }
            return phone.filter(\.isNumber).count >= 7 ? URL(string: "tel:" + phone) : nil
        case "email":
            guard value.contains("@"), !value.contains(where: { $0.isWhitespace }) else { return nil }
            var parts = URLComponents(); parts.scheme = "mailto"; parts.path = value
            return parts.url
        case "official_apply":
            guard let url = URL(string: value), ["https", "http"].contains(url.scheme?.lowercased() ?? ""), url.host != nil, url.user == nil, url.password == nil else { return nil }
            return url
        default: return nil
        }
    }
    var smsURL: URL? {
        guard type == "phone", actionURL != nil else { return nil }
        return URL(string: "sms:" + value.filter { $0.isNumber || $0 == "+" })
    }
    var label: String {
        switch type { case "phone": return "拨打电话"; case "email": return "发送邮件"; default: return "申请职位" }
    }
}

struct Job: Codable, Identifiable, Hashable {
    let id: String
    let title: String
    let description: String?
    let category_slug: String?
    let employment_type: String?
    let salary_min: Double?
    let salary_max: Double?
    let salary_period: String?
    let state_code: String?
    let city: String?
    let neighborhood: String?
    let status: String
    let published_at: String?
    let contact: Contact?
    let can_message: Bool

    enum CodingKeys: String, CodingKey {
        case id, title, description, category_slug, employment_type, salary_min, salary_max, salary_period, state_code, city, neighborhood, status, published_at, contact, can_message
    }
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        title = try c.decode(String.self, forKey: .title)
        description = try c.decodeIfPresent(String.self, forKey: .description)
        category_slug = try c.decodeIfPresent(String.self, forKey: .category_slug)
        employment_type = try c.decodeIfPresent(String.self, forKey: .employment_type)
        func number(_ key: CodingKeys) -> Double? {
            if let value = try? c.decode(Double.self, forKey: key) { return value }
            if let value = try? c.decode(String.self, forKey: key) { return Double(value) }
            return nil
        }
        salary_min = number(.salary_min); salary_max = number(.salary_max)
        salary_period = try c.decodeIfPresent(String.self, forKey: .salary_period)
        state_code = try c.decodeIfPresent(String.self, forKey: .state_code)
        city = try c.decodeIfPresent(String.self, forKey: .city)
        neighborhood = try c.decodeIfPresent(String.self, forKey: .neighborhood)
        status = try c.decode(String.self, forKey: .status)
        published_at = try c.decodeIfPresent(String.self, forKey: .published_at)
        contact = try c.decodeIfPresent(Contact.self, forKey: .contact)
        can_message = try c.decodeIfPresent(Bool.self, forKey: .can_message) ?? false
    }
    var location: String {
        let parts = [neighborhood, city, state_code].compactMap { $0 }.filter { !$0.isEmpty }
        return parts.isEmpty ? "美国 · 地点请联系确认" : parts.joined(separator: " · ")
    }
    var category: String { categories.first { $0.id == category_slug }?.name ?? "其他" }
    var employment: String {
        ["full_time":"全职", "part_time":"兼职", "contract":"合同工", "temporary":"临时工", "internship":"实习"][employment_type ?? ""] ?? "工时请联系确认"
    }
    var salary: String {
        func money(_ n: Double) -> String { n.formatted(.currency(code: "USD").precision(.fractionLength(0...2))) }
        let min = salary_min.flatMap { $0 > 0 ? $0 : nil }, max = salary_max.flatMap { $0 > 0 ? $0 : nil }
        guard min != nil || max != nil else { return localizedJobText("薪资面议") }
        let period = ["hour":"小时", "day":"天", "week":"周", "month":"月", "year":"年", "job":"次"][salary_period ?? ""].map { "/" + localizedJobText($0) } ?? ""
        if let min, let max { return "\(money(min))–\(money(max))\(period)" }
        if let min { return "\(money(min))+\(period)" }
        return "≤\(money(max!))\(period)"
    }
    var publicURL: URL {
        var c = URLComponents(string: "https://huarengongzuo.com/jobs/listing.html")!
        c.queryItems = [URLQueryItem(name: "id", value: id)]
        return c.url!
    }
    var contactable: Bool { status == "open" && contact?.actionURL != nil }
    var messageURL: URL {
        var c = URLComponents(string: "https://huarengongzuo.com/jobs/contact.html")!
        c.queryItems = [URLQueryItem(name: "id", value: id)]
        return c.url!
    }
}

struct JobCategory: Identifiable {
    let id: String
    let name: String
}
let categories = [JobCategory(id: "", name: "全部行业"), JobCategory(id: "restaurant", name: "餐饮"), JobCategory(id: "beauty-nail", name: "美甲/美容"), JobCategory(id: "home-care", name: "家政/护理"), JobCategory(id: "construction", name: "装修/建筑"), JobCategory(id: "logistics-warehouse", name: "物流/仓库"), JobCategory(id: "truck-driver", name: "卡车/司机"), JobCategory(id: "retail-grocery", name: "超市/零售"), JobCategory(id: "massage", name: "按摩"), JobCategory(id: "office-admin", name: "办公室/行政"), JobCategory(id: "sales", name: "销售"), JobCategory(id: "accounting-finance", name: "会计/金融"), JobCategory(id: "legal", name: "律师/法律"), JobCategory(id: "real-estate", name: "地产"), JobCategory(id: "education", name: "教育"), JobCategory(id: "it-tech", name: "IT/科技"), JobCategory(id: "other", name: "其他")]

struct Feed: Decodable {
    let items: [Job]
    let nextOffset: Int?
    let recommendation: Recommendation?
    struct Recommendation: Decodable { let radius_miles: Int? }
}
struct JobQuery: Equatable {
    var keyword = ""
    var place = ""
    var category = ""
    var employment = ""
    var minimumSalary = ""
    var salaryPeriod = "hour"
    var radius: Int?
    func url(offset: Int = 0, nearbyMiles: Int? = nil) -> URL {
        var c = URLComponents(string: "https://huarengongzuo.com/.netlify/functions/public-jobs")!
        let location = place.trimmingCharacters(in: .whitespacesAndNewlines)
        let zip = location.range(of: "^[0-9]{5}(-[0-9]{4})?$", options: .regularExpression) != nil
        c.queryItems = [URLQueryItem(name: "limit", value: "30"), URLQueryItem(name: "offset", value: String(offset)), URLQueryItem(name: "q", value: keyword), URLQueryItem(name: "category", value: category), URLQueryItem(name: "employment", value: employment), URLQueryItem(name: "salary", value: minimumSalary), URLQueryItem(name: zip ? "zip" : "place", value: location)]
        if !minimumSalary.isEmpty { c.queryItems?.append(URLQueryItem(name: "salary_period", value: salaryPeriod)) }
        if let nearbyMiles = nearbyMiles ?? radius, nearbyMiles > 0 { c.queryItems?.append(URLQueryItem(name: "nearby", value: String(nearbyMiles))) }
        return c.url!
    }
}

enum JobsAPI {
    static func feed(url: URL) async throws -> Feed {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, http.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(Feed.self, from: data)
    }
    static func job(id: String) async throws -> Job? {
        var c = URLComponents(string: "https://huarengongzuo.com/.netlify/functions/public-jobs")!
        c.queryItems = [URLQueryItem(name: "ids", value: id)]
        return try await feed(url: c.url!).items.first { $0.id == id && $0.contactable }
    }
}

// Localize computed metadata without changing original employer titles/descriptions.
func localizedJobText(_ key: String) -> String {
    let language = UserDefaults.standard.string(forKey: "huarenJobs.language") ?? "zh-Hans"
    guard let path = Bundle.main.path(forResource: language, ofType: "lproj"), let bundle = Bundle(path: path) else { return key }
    return bundle.localizedString(forKey: key, value: key, table: nil)
}
