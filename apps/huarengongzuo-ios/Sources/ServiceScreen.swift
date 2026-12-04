import SwiftUI
import WebKit

// All account pages share WebKit's persistent first-party storage, including
// Supabase localStorage. No access/refresh tokens cross a native JS bridge.
@MainActor
final class ServiceSession: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate {
    @Published var loading = false
    @Published var error = false
    @Published var canGoBack = false
    let webView: WKWebView
    private var initialized = false
    override init() {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        webView.navigationDelegate = self; webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true
    }
    private var displaySignature = ""
    func load(_ url: URL, language: String, fontSize: String) {
        updateDisplay(language: language, fontSize: fontSize)
        guard !initialized else { return }; initialized = true
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)!
        parts.queryItems = (parts.queryItems ?? []).filter { $0.name != "lang" } + [URLQueryItem(name: "lang", value: language)]
        webView.load(URLRequest(url: parts.url!))
    }
    func updateDisplay(language: String, fontSize: String) {
        let language = ["en", "zh-Hans", "zh-Hant"].contains(language) ? language : "zh-Hans"
        let signature = language + ":" + fontSize
        guard signature != displaySignature else { return }; displaySignature = signature
        let size = fontSize == "extraLarge" ? 21 : fontSize == "large" ? 18 : 16
        let script = """
        if (location.origin === 'https://huarengongzuo.com') {
          try { localStorage.setItem('huarengongzuo-language', '\(language)'); } catch (_) {}
          const applyDisplay = () => {
            let style = document.getElementById('huaren-native-display');
            if (!style) { style = document.createElement('style'); style.id = 'huaren-native-display'; document.head.appendChild(style); }
            style.textContent = 'body{font-size:\(size)px!important;-webkit-text-size-adjust:100%}h1{font-size:1.5em!important}.shell{padding-top:12px!important}.hg-language-row,.hg-language-control{display:none!important}';
            window.HuarenJobsI18n?.setLocale('\(language)', {explicit:true});
          };
          if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyDisplay, {once:true});
          else applyDisplay();
        }
        """
        let controller = webView.configuration.userContentController
        controller.removeAllUserScripts()
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // Update existing screens without a reload, preserving typed drafts.
        if let url = webView.url, Self.isInternal(url) { webView.evaluateJavaScript(script, completionHandler: nil) }
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { loading = true; error = false }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loading = false; canGoBack = webView.canGoBack }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError failure: Error) {
        guard (failure as NSError).code != NSURLErrorCancelled else { return }; loading = false; error = true
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError failure: Error) { loading = false; error = true }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { loading = false; error = true }
    static func isInternal(_ url: URL) -> Bool { url.scheme == "https" && url.host == "huarengongzuo.com" && url.user == nil && url.password == nil }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if Self.isInternal(url) || url.absoluteString == "about:blank" { decisionHandler(.allow); return }
        // Never move private account forms or redirected POST bodies off-site.
        if action.navigationType == .linkActivated && ["https", "http", "tel", "sms", "mailto"].contains(url.scheme ?? "") {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, Self.isInternal(url) { webView.load(action.request) }
        else if action.navigationType == .linkActivated, let url = action.request.url, ["https","http","mailto","tel","sms"].contains(url.scheme ?? "") { UIApplication.shared.open(url) }
        return nil
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() }); present(alert)
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) }); present(alert)
    }
    private func present(_ alert: UIAlertController) {
        guard var controller = webView.window?.rootViewController else { return }
        while let presented = controller.presentedViewController { controller = presented }
        controller.present(alert, animated: true)
    }
}

struct AccountWebView: UIViewRepresentable {
    @ObservedObject var session: ServiceSession
    func makeUIView(context: Context) -> WKWebView { session.webView }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}

struct ServiceScreen: View {
    let url: URL
    let title: String
    @EnvironmentObject private var preferences: AppPreferences
    @StateObject private var session = ServiceSession()
    var body: some View {
        VStack(spacing: 0) {
            if session.loading { ProgressView().frame(maxWidth: .infinity).accessibilityLabel("正在加载…") }
            if session.error {
                VStack { Text("页面加载失败，请检查网络后重试。"); Button("重新加载") { session.webView.reload() } }.padding()
            }
            AccountWebView(session: session).accessibilityIdentifier("account-web-content")
        }
        .navigationTitle(LocalizedStringKey(title)).navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .bottomBar) {
                Button { session.webView.goBack() } label: { Label("返回", systemImage: "chevron.backward") }.disabled(!session.canGoBack)
                Spacer()
                Button { session.webView.reload() } label: { Label("刷新", systemImage: "arrow.clockwise") }
            }
        }
        .task { session.load(url, language: preferences.language, fontSize: preferences.fontSize) }
        .onChange(of: preferences.language) { _, _ in session.updateDisplay(language: preferences.language, fontSize: preferences.fontSize) }
        .onChange(of: preferences.fontSize) { _, _ in session.updateDisplay(language: preferences.language, fontSize: preferences.fontSize) }
    }
}
