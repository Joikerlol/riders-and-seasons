import UIKit
import WebKit

/// Shows the game, which is bundled in the app, and lends it the iOS share sheet.
final class GameViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandler {
    private static let start = URL(string: "\(GameFiles.scheme)://game/index.html")!
    private var web: WKWebView!

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    override func viewDidLoad() {
        super.viewDidLoad()
        let ink = UIColor(named: "Ink") ?? .black
        view.backgroundColor = ink

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(GameFiles(), forURLScheme: GameFiles.scheme)
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(WeakHandler(self), name: "share")

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.isOpaque = false
        web.backgroundColor = ink
        web.scrollView.backgroundColor = ink
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never     // the page keeps clear of the notch itself
        web.allowsLinkPreview = false
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        web.load(URLRequest(url: Self.start))
    }

    #if DEBUG
    // Test builds only: run a script inside the page and leave its answer where the build job can read it.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let script = ProcessInfo.processInfo.environment["REIGN_TEST"], !script.isEmpty else { return }
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
            let text: String
            switch result {
            case .success(let value): text = "\(value)"
            case .failure(let error): text = "ERROR \(error)"
            }
            self.report(text, tries: self.shares > 0 ? 60 : 0)
        }
    }
    private var shares = 0
    private func report(_ text: String, tries: Int) {
        let sheet = presentedViewController is UIActivityViewController
        if !sheet && tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.report(text, tries: tries - 1) }; return }
        let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("result.txt")
        try? "\(text) shares=\(shares) shareSheet=\(sheet) waited=\(shares > 0 ? 60 - tries : 0)".write(to: file, atomically: true, encoding: .utf8)
    }
    #endif

    // iOS may close the page's process to free memory. The match is saved, so load it again.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.load(URLRequest(url: Self.start)) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, url.scheme != GameFiles.scheme else { return decisionHandler(.allow) }
        if url.scheme == "https", action.navigationType == .linkActivated { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        #if DEBUG
        shares += 1
        #endif
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], presentedViewController == nil else { return }
        var items: [Any] = []
        if let text = body["text"] as? String, !text.isEmpty { items.append(text) }
        if let link = body["url"] as? String, let url = URL(string: link), url.scheme == "https" { items.append(url) }
        guard !items.isEmpty else { return }
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        present(sheet, animated: true)
    }
}

/// WebKit keeps its message handlers alive for good; this stops it from keeping the screen alive too.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(controller, didReceive: message)
    }
}
