import SwiftUI

@MainActor
final class AppPreferences: ObservableObject {
    @Published var language: String { didSet { UserDefaults.standard.set(language, forKey: "huarenJobs.language") } }
    @Published var fontSize: String { didSet { UserDefaults.standard.set(fontSize, forKey: "huarenJobs.fontSize") } }
    init() {
        let saved = UserDefaults.standard.string(forKey: "huarenJobs.language")
        let preferred = Locale.preferredLanguages.first ?? "zh-Hans"
        language = saved ?? (preferred.hasPrefix("en") ? "en" : preferred.contains("Hant") || preferred.contains("TW") || preferred.contains("HK") ? "zh-Hant" : "zh-Hans")
        fontSize = UserDefaults.standard.string(forKey: "huarenJobs.fontSize") ?? "standard"
    }
    // Preserve accessibility sizes while offering a more compact everyday layout.
    func effectiveSize(_ system: DynamicTypeSize) -> DynamicTypeSize {
        if system.isAccessibilitySize { return system }
        switch fontSize { case "large": return .xLarge; case "extraLarge": return .xxxLarge; default: return .medium }
    }
}

struct AppDisplay: ViewModifier {
    @EnvironmentObject private var preferences: AppPreferences
    @Environment(\.dynamicTypeSize) private var systemSize
    func body(content: Content) -> some View { content.dynamicTypeSize(preferences.effectiveSize(systemSize)) }
}
