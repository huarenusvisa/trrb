import SwiftUI
import MapKit
import MessageUI
import WebKit

@main
struct HuarenJobsApp: App {
    @StateObject private var store = JobStore()
    @StateObject private var preferences = AppPreferences()
    var body: some Scene {
        WindowGroup {
            TabView {
                SearchView().tabItem { Label("找工作", systemImage: "briefcase.fill") }
                NavigationStack {
                    ServiceScreen(url: URL(string: "https://huarengongzuo.com/jobs/work-circle.html")!, title: "工作圈")
                }.tabItem { Label("工作圈", systemImage: "bubble.left.and.bubble.right.fill") }
                SavedView().tabItem { Label("我的收藏", systemImage: "bookmark.fill") }
                ServicesView().tabItem { Label("账户与招聘", systemImage: "person.crop.rectangle") }
                SettingsView().tabItem { Label("设置与帮助", systemImage: "person.crop.circle") }
            }
            .tint(.blue).environmentObject(store).environmentObject(preferences)
            .environment(\.locale, Locale(identifier: preferences.language))
            .modifier(AppDisplay(preferences: preferences))
        }
    }
}

struct SearchView: View {
    @EnvironmentObject private var store: JobStore
    @StateObject private var search = JobSearch()
    @StateObject private var location = NearbyLocation()
    @State private var didStart = false
    @State private var manualSearch = false
    @State private var filtersPresented = false
    @State private var publishingPresented = false
    @State private var draft = JobQuery()
    @State private var submitted = JobQuery()
    @State private var revision = 0
    @FocusState private var focused: Bool
    private var rows: [Job] { search.jobs.filter { !store.isBlocked($0) } }
    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(spacing: 8) {
                            TextField("城市、地区或邮政编码", text: $draft.place)
                                .textFieldStyle(.roundedBorder).frame(maxWidth: 140)
                                .focused($focused).submitLabel(.search).onSubmit(submit)
                                .accessibilityIdentifier("job-place")
                            TextField("搜索职位或关键词", text: $draft.keyword)
                                .textFieldStyle(.roundedBorder).focused($focused)
                                .submitLabel(.search).onSubmit(submit)
                                .accessibilityIdentifier("job-keyword")
                            Button(action: submit) { Label("搜索岗位", systemImage: "magnifyingglass").labelStyle(.iconOnly).frame(minWidth: 28, minHeight: 32) }
                                .buttonStyle(.borderedProminent).accessibilityIdentifier("search-jobs")
                        }
                        HStack(spacing: 8) {
                            Picker("行业", selection: $draft.category) {
                                ForEach(categories) { category in Text(LocalizedStringKey(category.name)).tag(category.id) }
                            }.pickerStyle(.menu).labelsHidden()
                            Spacer(minLength: 0)
                            Button { filtersPresented = true } label: {
                                Label("工作类型与薪资", systemImage: "slider.horizontal.3").labelStyle(.iconOnly).frame(minWidth: 28, minHeight: 32)
                            }.buttonStyle(.bordered).accessibilityIdentifier("job-filters")
                            Button { manualSearch = false; location.request() } label: {
                                Label("附近工作", systemImage: "location").font(.subheadline).frame(minHeight: 32)
                            }.buttonStyle(.bordered).disabled(location.loading).accessibilityIdentifier("nearby-jobs")
                        }
                        if let message = location.message { Text(LocalizedStringKey(message)).font(.footnote).foregroundStyle(.secondary) }
                        if location.loading { ProgressView("正在定位附近地区…") }
                    }.buttonStyle(.borderless).padding(.vertical, 4)
                    .listRowInsets(EdgeInsets(top: 8, leading: 12, bottom: 8, trailing: 12))
                    .listRowBackground(Color.clear)
                }
                Section {
                    if let miles = search.nearbyMiles {
                        Label("以下为所选地区周边约 \(miles) 英里内的推荐岗位", systemImage: "location.circle").font(.subheadline)
                    }
                    if let error = search.error {
                        VStack(alignment: .leading, spacing: 8) {
                            Text(LocalizedStringKey(error)).foregroundStyle(.secondary)
                            Button("重新加载") {
                                if search.jobs.isEmpty { revision += 1 } else { Task { await search.more() } }
                            }
                        }
                    }
                    ForEach(rows) { job in
                        NavigationLink { JobDetailView(snapshot: job) } label: { JobRow(job: job) }
                            .accessibilityIdentifier("job-row-\(job.id)")
                    }
                    if search.loading {
                        HStack { Spacer(); ProgressView("正在加载岗位…"); Spacer() }
                    } else if rows.isEmpty && search.error == nil {
                        ContentUnavailableView("暂无匹配岗位", systemImage: "magnifyingglass", description: Text("试试其他城市、邮政编码或行业。"))
                    }
                    if let offset = search.nextOffset, search.error == nil {
                        Color.clear.frame(height: 1).id(offset)
                            .onAppear { Task { await search.more() } }
                            .accessibilityIdentifier("jobs-next-page")
                    } else if !rows.isEmpty && !search.loading && search.error == nil {
                        Text("已显示全部匹配岗位").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                Section {
                    Label("求职请先核实招聘方身份，不要提供银行密码或验证码。", systemImage: "checkmark.shield").font(.footnote).foregroundStyle(.secondary)
                }
            }
            .listSectionSpacing(8)
            .contentMargins(.top, 0, for: .scrollContent)
            .navigationTitle("华人工作").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { publishingPresented = true } label: { Label("发布招聘", systemImage: "plus.circle").labelStyle(.iconOnly) }
                        .accessibilityIdentifier("home-publish-job")
                }
            }
            .onAppear {
                guard !didStart else { return }; didStart = true
                if !ProcessInfo.processInfo.arguments.contains("--ui-testing") && ProcessInfo.processInfo.environment["XCTestConfigurationFilePath"] == nil { location.request() }
            }
            .onChange(of: location.updateID) { _, _ in
                guard !manualSearch, let region = location.region else { return }
                draft.place = region; submitted = draft; submitted.radius = 25; revision += 1
            }
            .navigationDestination(isPresented: $publishingPresented) {
                ServiceScreen(url: URL(string: "https://huarengongzuo.com/jobs/publish.html")!, title: "发布招聘")
            }
            .sheet(isPresented: $filtersPresented) {
                NavigationStack {
                        Form {
                            Section("城市、地区或邮政编码") {
                                ForEach(["纽约", "洛杉矶", "旧金山", "芝加哥", "波士顿"], id: \.self) { city in
                                    Button(LocalizedStringKey(city)) { draft.place = city; filtersPresented = false; submit() }
                                }
                            }
                            Picker("工作类型", selection: $draft.employment) {
                                Text("全部类型").tag("")
                                Text("全职").tag("full_time")
                                Text("兼职").tag("part_time")
                                Text("合同工").tag("contract")
                                Text("临时工").tag("temporary")
                                Text("实习").tag("internship")
                            }
                            Picker("计薪周期", selection: $draft.salaryPeriod) {
                                Text("时薪").tag("hour")
                                Text("日薪").tag("day")
                                Text("周薪").tag("week")
                                Text("月薪").tag("month")
                                Text("年薪").tag("year")
                            }
                            TextField("最低薪资（美元）", text: $draft.minimumSalary)
                                .keyboardType(.decimalPad).textFieldStyle(.roundedBorder)
                            Text("填写金额后，只显示同一计薪周期且达到最低薪资的岗位；薪资面议或未标明周期的岗位不参与比较。")
                                .font(.footnote).foregroundStyle(.secondary)
                        }

                    .navigationTitle("工作类型与薪资")
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) { Button("应用筛选") { filtersPresented = false; submit() } }
                        ToolbarItem(placement: .cancellationAction) { Button("重置") { draft.employment = ""; draft.minimumSalary = ""; draft.salaryPeriod = "hour" } }
                    }
                }.presentationDetents([.medium, .large])
            }
            .task(id: revision) { await search.search(submitted) }
            .refreshable { await search.search(submitted) }
            .scrollDismissesKeyboard(.interactively)
        }
    }
    private func submit() { manualSearch = true; focused = false; submitted = draft; submitted.radius = nil; revision += 1 }
}

struct JobRow: View {
    let job: Job
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(job.title).font(.headline).foregroundStyle(.primary).fixedSize(horizontal: false, vertical: true)
            Text(LocalizedStringKey(job.salary)).font(.subheadline.bold()).foregroundStyle(.blue)
            Label(job.location, systemImage: "mappin.and.ellipse").font(.subheadline).foregroundStyle(.secondary)
            HStack { Text(LocalizedStringKey(job.category)); Text("·"); Text(LocalizedStringKey(job.employment)) }.font(.footnote).foregroundStyle(.secondary)
        }.padding(.vertical, 8)
    }
}

struct SavedView: View {
    @EnvironmentObject private var store: JobStore
    var body: some View {
        NavigationStack {
            List {
                if let error = store.storageError { Text(error).foregroundStyle(.red) }
                if store.visibleSaved.isEmpty {
                    ContentUnavailableView("还没有收藏岗位", systemImage: "bookmark", description: Text("打开岗位详情，点击收藏，方便下次继续查看。"))
                }
                ForEach(store.visibleSaved) { job in
                    NavigationLink { JobDetailView(snapshot: job) } label: { JobRow(job: job) }
                        .swipeActions { Button("取消收藏", role: .destructive) { store.toggle(job) } }
                }
                Text("收藏保存在这台设备上。打开详情后会核实岗位的最新状态。").font(.footnote).foregroundStyle(.secondary)
            }.navigationTitle("我的收藏")
        }
    }
}

struct JobDetailView: View {
    let snapshot: Job
    @EnvironmentObject private var store: JobStore
    @Environment(\.openURL) private var openURL
    @Environment(\.dismiss) private var dismiss
    @State private var current: Job?
    @State private var checking = true
    @State private var notice: String?
    @State private var showReport = false
    @State private var showMessages = false
    @State private var showBlock = false
    @State private var openError = false
    private var job: Job { current ?? snapshot }
    var body: some View {
        List {
            Section {
                JobRow(job: job)
                if let date = job.published_at { Text("发布时间：\(String(date.prefix(10)))").font(.footnote).foregroundStyle(.secondary) }
            }
            Section("岗位详情") {
                let paragraphs = JobDescriptionLayout.paragraphs(job.description ?? localizedJobText("招聘方未提供进一步描述，请联系确认岗位要求。"))
                VStack(alignment: .leading, spacing: 16) {
                    ForEach(Array(paragraphs.enumerated()), id: \.offset) { _, paragraph in
                        Text(paragraph).lineSpacing(5).frame(maxWidth: .infinity, alignment: .leading)
                    }
                }.textSelection(.enabled)
            }
            Section("招聘评价与讨论") {
                NavigationLink("查看评分、写评语") {
                    ServiceScreen(url: URL(string: "https://huarengongzuo.com/jobs/work-circle.html?id=\(job.id)")!, title: "招聘评价与讨论")
                }
            }
            Section("联系招聘方") {
                if checking { ProgressView("正在核实招聘状态…") }
                if let notice {
                    Text(LocalizedStringKey(notice)).foregroundStyle(.secondary)
                    Button("重新核实") { Task { await verify() } }
                }
                if !checking, let current, !store.isBlocked(current), let contact = current.contact, let url = contact.actionURL {
                    Button(LocalizedStringKey(contact.label)) { open(url) }.buttonStyle(.borderedProminent)
                    if let sms = contact.smsURL { Button("发送短信") { open(sms) }.buttonStyle(.bordered) }
                    if current.can_message {
                        Button("发送站内信") { showMessages = true }.buttonStyle(.bordered)
                        Text("使用现有网站账户，在 App 内联系发布岗位的招聘方。").font(.footnote).foregroundStyle(.secondary)
                    }
                    Text(contact.type == "official_apply" ? localizedJobText("将在浏览器打开招聘方的申请页面。") : contact.value).font(.footnote).foregroundStyle(.secondary).textSelection(.enabled)
                }
            }
            Section {
                Button { store.toggle(job) } label: { Label(LocalizedStringKey(store.isSaved(job) ? "取消收藏" : "收藏岗位"), systemImage: store.isSaved(job) ? "bookmark.fill" : "bookmark") }
                ShareLink(item: job.publicURL) { Label("分享岗位", systemImage: "square.and.arrow.up") }
                Button { openMap() } label: { Label("在地图查看地区", systemImage: "map") }
                Text("地图按岗位标注的地区搜索，具体工作地址请与招聘方确认。").font(.footnote).foregroundStyle(.secondary)
            }
            Section("求职安全") {
                Text("先确认雇主、地点、薪资和工作要求。对方要求预付费用、银行卡密码或验证码时，请停止操作并举报。")
                Button("举报岗位") { showReport = true }
                Button("屏蔽此联系方式的岗位", role: .destructive) { showBlock = true }
            }
        }
        .navigationTitle("岗位详情").navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button { store.toggle(job) } label: {
                    Label(LocalizedStringKey(store.isSaved(job) ? "取消收藏" : "收藏岗位"), systemImage: store.isSaved(job) ? "bookmark.fill" : "bookmark")
                }.accessibilityIdentifier("detail-save-job")
            }
        }
        .task { await verify() }
        .sheet(isPresented: $showReport) { ReportView(job: job) }
        .sheet(isPresented: $showMessages) { NavigationStack { ServiceScreen(url: job.messageURL, title: "站内信") } }
        .confirmationDialog("屏蔽后，本设备将隐藏使用相同联系方式的岗位。", isPresented: $showBlock, titleVisibility: .visible) {
            Button("确认屏蔽", role: .destructive) { store.block(job); dismiss() }
        }
        .alert("无法打开", isPresented: $openError) { Button("知道了", role: .cancel) {} } message: { Text("这台设备可能未设置电话、短信或邮件应用。你可以复制页面中的联系方式。") }
    }
    private func verify() async {
        checking = true; notice = nil; current = nil
        do {
            current = try await JobsAPI.job(id: snapshot.id)
            if current == nil { notice = "此岗位已关闭或目前不可联系。以下仅保留你查看过的内容。" }
        } catch { notice = "暂时无法确认岗位状态，请联网后重试。" }
        checking = false
    }
    private func open(_ url: URL) { openURL(url) { accepted in if !accepted { openError = true } } }
    private func openMap() {
        var c = URLComponents(string: "https://maps.apple.com/")!
        c.queryItems = [URLQueryItem(name: "q", value: [job.neighborhood, job.city, job.state_code, "USA"].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", "))]
        if let url = c.url { open(url) }
    }
}

struct ReportView: View {
    let job: Job
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var reason = "虚假招聘或诈骗"
    @State private var details = ""
    @State private var composing = false
    @State private var message: String?
    private var reportBody: String { "华人工作岗位举报\n岗位：\(job.title)\n编号：\(job.id)\n链接：\(job.publicURL.absoluteString)\n原因：\(reason)\n补充说明：\(details)" }
    var body: some View {
        NavigationStack {
            Form {
                Section("举报岗位") {
                    Text(job.title)
                    Picker("原因", selection: $reason) {
                        ForEach(["虚假招聘或诈骗", "违法或不当内容", "联系方式无效", "岗位已结束", "其他问题"], id: \.self) { Text(LocalizedStringKey($0)).tag($0) }
                    }
                    TextField("补充说明（可选）", text: $details, axis: .vertical).lineLimit(3...8)
                }
                Section {
                    Button("通过邮件提交举报") {
                        if MFMailComposeViewController.canSendMail() { composing = true }
                        else {
                            var c = URLComponents(); c.scheme = "mailto"; c.path = "tangrenribao@gmail.com"
                            c.queryItems = [URLQueryItem(name: "subject", value: "华人工作岗位举报"), URLQueryItem(name: "body", value: reportBody)]
                            if let url = c.url { openURL(url) { ok in if !ok { message = "请复制举报内容，发送到下方平台联系邮箱。" } } }
                        }
                    }
                    Text("将打开邮件编辑页，需要你确认发送。平台联系邮箱：tangrenribao@gmail.com").font(.footnote).foregroundStyle(.secondary).textSelection(.enabled)
                    ShareLink(item: reportBody) { Label("复制或分享举报内容", systemImage: "square.and.arrow.up") }
                    if let message { Text(LocalizedStringKey(message)).foregroundStyle(.secondary) }
                }
            }
            .navigationTitle("举报岗位").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("关闭") { dismiss() } } }
            .sheet(isPresented: $composing) {
                MailComposer(subject: "华人工作岗位举报", bodyText: reportBody) { result in
                    composing = false
                    switch result { case .sent: message = "邮件已发送。"; case .saved: message = "邮件已保存为草稿，尚未发送。"; default: message = "邮件尚未发送。" }
                }
            }
        }
    }
}

struct MailComposer: UIViewControllerRepresentable {
    let subject: String
    let bodyText: String
    let finished: (MFMailComposeResult) -> Void
    func makeCoordinator() -> Coordinator { Coordinator(finished: finished) }
    func makeUIViewController(context: Context) -> MFMailComposeViewController {
        let c = MFMailComposeViewController(); c.mailComposeDelegate = context.coordinator
        c.setToRecipients(["tangrenribao@gmail.com"]); c.setSubject(subject); c.setMessageBody(bodyText, isHTML: false)
        return c
    }
    func updateUIViewController(_ uiViewController: MFMailComposeViewController, context: Context) {}
    final class Coordinator: NSObject, MFMailComposeViewControllerDelegate {
        let finished: (MFMailComposeResult) -> Void
        init(finished: @escaping (MFMailComposeResult) -> Void) { self.finished = finished }
        func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) { finished(error == nil ? result : .failed) }
    }
}

struct SettingsView: View {
    @EnvironmentObject private var store: JobStore
    @EnvironmentObject private var preferences: AppPreferences
    @State private var confirmClear = false
    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Label("华人工作", systemImage: "briefcase.fill").font(.title2.bold())
                    Text(localizedJobText("美国华人招聘求职 · 1.0.0").replacingOccurrences(of: "1.0.0", with: Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0.1")).foregroundStyle(.secondary)
                    Link("访问华人工作网", destination: URL(string: "https://huarengongzuo.com")!)
                }
                Section("账户") {
                    NavigationLink("退出登录") {
                        ServiceScreen(url: URL(string: "https://huarengongzuo.com/jobs/logout.html")!, title: "退出登录")
                    }
                    NavigationLink("删除账户") {
                        ServiceScreen(url: URL(string: "https://huarengongzuo.com/jobs/delete-account.html?source=ios")!, title: "删除账户")
                    }.accessibilityIdentifier("settings-delete-account")
                }
                Section("显示与语言") {
                    Picker("语言", selection: $preferences.language) {
                        Text("简体中文").tag("zh-Hans")
                        Text("繁體中文").tag("zh-Hant")
                        Text("English").tag("en")
                    }.accessibilityIdentifier("app-language")
                    Picker("字体大小", selection: $preferences.fontSize) {
                        Text("标准").tag("standard"); Text("较大").tag("large"); Text("超大").tag("extraLarge")
                    }.accessibilityIdentifier("app-font-size")
                    Text("默认采用更紧凑的标准字号；系统辅助功能大字仍然生效。").font(.footnote).foregroundStyle(.secondary)
                }
                Section("隐私与本地数据") {
                    NavigationLink("隐私政策") { PolicyView() }
                    Button("恢复已屏蔽的联系方式（\(store.blocked.count)）") { store.clearBlocks() }.disabled(store.blocked.isEmpty)
                    Button("清除本机收藏与屏蔽记录", role: .destructive) { confirmClear = true }
                    Text("无需注册即可找工作。收藏和屏蔽仅保存在当前设备。").font(.footnote).foregroundStyle(.secondary)
                }
                Section("帮助与反馈") {
                    Text("如遇虚假招聘、无效联系方式或应用问题，请提供岗位链接和问题说明。").font(.subheadline)
                    Link("联系平台支持", destination: URL(string: "mailto:tangrenribao@gmail.com?subject=HuarenJobs%20Support")!)
                    Text("tangrenribao@gmail.com").textSelection(.enabled)
                }
            }
            .navigationTitle("设置与帮助")
            .confirmationDialog("清除所有本机收藏和屏蔽记录？此操作无法撤销。", isPresented: $confirmClear, titleVisibility: .visible) {
                Button("清除本机数据", role: .destructive) { store.clearLocalData() }
            }
        }
    }
}

struct PolicyView: View {
    var body: some View {
        List {
            Section("华人工作 iOS 隐私政策") { Text("本应用由 Tang Daily LLC 提供，帮助用户浏览美国公开招聘信息。公开岗位无需注册或登录；账户与招聘服务使用现有网站登录。") }
            Section("搜索与网络") { Text("你输入的岗位关键词、城市、地区、邮政编码及筛选条件会通过 HTTPS 发送至 huarengongzuo.com 的岗位接口，用于返回搜索结果。提供网络服务时，服务器及托管服务商可能处理 IP 地址和基本请求日志。你允许定位后，应用仅请求使用期间的位置，在设备上转换为邮政编码或城市，再向岗位接口查询附近工作；不上传原始经纬度，不进行后台定位。你可以拒绝定位并手动输入地区。本应用不读取通讯录或广告标识符，也不包含广告或分析 SDK。") }
            Section("本机收藏与屏蔽") { Text("收藏的岗位和屏蔽的联系方式保存在本设备的应用存储内，不上传至平台账户。你可以在“设置与帮助”清除这些记录；删除应用也会删除应用本地数据，设备系统备份按你的系统设置处理。") }
            Section("网站账户服务") { Text("如你使用账户与招聘功能，登录、求职资料、招聘内容、站内信及附件等由现有网站服务处理，适用页面内公布的隐私政策及账户管理规则。应用内浏览页面可能使用 Cookie 或网站存储维持会话。本机收藏清理按钮不会删除网站账户、消息或浏览会话；账户及网站数据的删除请通过网站账户设置或联系平台申请。") }
            Section("联系招聘方与举报") { Text("只有点击电话、短信、邮件或申请按钮后，才会打开相应应用或招聘方网站。发送邮件举报时，你提供的说明及邮件地址将发送给平台支持人员，用于处理投诉。外部网站及邮件、电话服务适用其各自的隐私政策。") }
            Section("联系") { Text("隐私、数据删除和投诉问题请联系 tangrenribao@gmail.com。") }
        }.navigationTitle("隐私政策").navigationBarTitleDisplayMode(.inline)
    }
}


struct ServicePage: Identifiable {
    let id: String
    let title: String
    let symbol: String
    var url: URL { URL(string: "https://huarengongzuo.com/jobs/" + id + ".html")! }
    static let pages = [
        ServicePage(id: "manage", title: "我的招聘与账户登录", symbol: "person.crop.circle"),
        ServicePage(id: "seeker", title: "我的求职资料", symbol: "person.text.rectangle"),
        ServicePage(id: "messages", title: "站内信", symbol: "message"),
        ServicePage(id: "publish", title: "发布招聘", symbol: "square.and.pencil")
    ]
}

struct ServicesView: View {
    var body: some View {
        NavigationStack {
            List {
                Section("账户与招聘服务") {
                    ForEach(ServicePage.pages) { page in
                        NavigationLink { ServiceScreen(url: page.url, title: page.title) } label: {
                            Label(LocalizedStringKey(page.title), systemImage: page.symbol)
                        }.accessibilityIdentifier("service-" + page.id)
                    }
                }
                Section {
                    Text("登录一次，即可在 App 内管理招聘、发布岗位、填写求职资料和收发站内信。账户和数据与网站同步。")
                        .font(.subheadline).foregroundStyle(.secondary)
                }
            }.navigationTitle("账户与招聘").navigationBarTitleDisplayMode(.inline)
        }
    }
}
