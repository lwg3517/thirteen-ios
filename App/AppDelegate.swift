import UIKit
import AVFoundation
import WebKit
import UniformTypeIdentifiers

// MARK: - App 生命周期（UIScene，iOS 27 起无 Scene 的 App 会被系统拒绝启动）

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // 游戏音频：与其他 App 的声音混合（不打断用户自己放的歌），静音开关打开时也遵守系统静音
        try? AVAudioSession.sharedInstance().setCategory(.ambient, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        return true
    }

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let cfg = UISceneConfiguration(name: "Default", sessionRole: connectingSceneSession.role)
        cfg.delegateClass = SceneDelegate.self
        return cfg
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private var game: GameViewController?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let ws = scene as? UIWindowScene else { return }
        let vc = GameViewController()
        game = vc
        let w = UIWindow(windowScene: ws)
        w.rootViewController = vc
        w.makeKeyAndVisible()
        window = w
        // 冷启动时通过邀请链接打开
        if let url = options.urlContexts.first?.url { vc.handleInvite(url) }
    }

    // 热启动时通过邀请链接打开
    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        if let url = URLContexts.first?.url { game?.handleInvite(url) }
    }
}

// MARK: - 把 bundle 里的 web/ 以 app://game/ 提供给 WKWebView

final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL? = Bundle.main.resourceURL?.appendingPathComponent("web", isDirectory: true)

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        guard let root = root else { return fail(task, url, 500) }
        var rel = url.path
        if rel.isEmpty || rel == "/" { rel = "/index.html" }
        let file = root.appendingPathComponent(String(rel.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path),
              let data = try? Data(contentsOf: file) else { return fail(task, url, 404) }
        let mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let resp = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                   headerFields: ["Content-Type": mime,
                                                  "Content-Length": "\(data.count)",
                                                  "Access-Control-Allow-Origin": "*"])
        if let resp = resp { task.didReceive(resp) }
        task.didReceive(data)
        task.didFinish()
    }

    private func fail(_ task: WKURLSchemeTask, _ url: URL, _ code: Int) {
        if let resp = HTTPURLResponse(url: url, statusCode: code, httpVersion: "HTTP/1.1", headerFields: nil) {
            task.didReceive(resp)
        }
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// MARK: - 游戏页

final class GameViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private var webView: WKWebView!
    private let uidKey = "thirteen_uid"
    private var pendingRoom: String?
    private var pageReady = false

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .portrait }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0x1E / 255.0, green: 0x26 / 255.0, blue: 0x2E / 255.0, alpha: 1)

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: "app")
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []

        let server = (Bundle.main.object(forInfoDictionaryKey: "ThirteenServer") as? String) ?? "https://lqa888.cc.cd"
        if UserDefaults.standard.string(forKey: uidKey) == nil {
            let raw = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
            UserDefaults.standard.set("ios_" + raw.prefix(16), forKey: uidKey)
        }
        let uid = UserDefaults.standard.string(forKey: uidKey) ?? ""
        let boot = """
        window.THIRTEEN_SERVER = \(jsString(server));
        window.THIRTEEN_PATH = '/thirteen/socket.io';
        try { localStorage.setItem('thirteen_uid', \(jsString(uid))); } catch (e) {}
        """
        let ucc = cfg.userContentController
        ucc.addUserScript(WKUserScript(source: boot, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        ucc.add(WeakHandler(self), name: "share")

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        view.addSubview(webView)

        if let url = URL(string: "app://game/index.html") {
            webView.load(URLRequest(url: url))
        }
    }

    /// thirteen://room/123456  或  https://lqa888.cc.cd/thirteen/#room=123456
    func handleInvite(_ url: URL) {
        let s = url.absoluteString
        guard let r = s.range(of: #"\d{6}"#, options: .regularExpression) else { return }
        let code = String(s[r])
        if pageReady {
            webView.evaluateJavaScript("window.T13Join && window.T13Join('\(code)')")
        } else {
            pendingRoom = code
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageReady = true
        if let code = pendingRoom {
            pendingRoom = nil
            webView.evaluateJavaScript("window.T13PendingRoom = '\(code)'; window.T13Join && window.T13Join('\(code)')")
        }
    }

    // 网页里点"邀请好友" → 系统分享面板（微信/QQ/短信等）
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "share", let text = message.body as? String else { return }
        let av = UIActivityViewController(activityItems: [text], applicationActivities: nil)
        if let pop = av.popoverPresentationController {
            pop.sourceView = view
            pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        }
        present(av, animated: true)
    }

    private func jsString(_ s: String) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: [s]),
              let arr = String(data: data, encoding: .utf8) else { return "\"\"" }
        return String(arr.dropFirst().dropLast())
    }

    // WebContent 进程被系统回收（切后台久了）时自动重载，避免白屏
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        pageReady = false
        webView.reload()
    }
}

/// WKUserContentController 会强引用 handler，用弱引用包一层避免循环引用
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}
