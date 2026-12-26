import WebKit

/// Serves the bundled web folder at reign://game/ so the page has a steady address, and its saved match survives a restart.
final class GameFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "reign"
    private let root = Bundle.main.bundleURL.appendingPathComponent("web", isDirectory: true).standardizedFileURL
    private let types = ["html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
                         "ttf": "font/ttf", "png": "image/png", "json": "application/json", "txt": "text/plain; charset=utf-8"]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return task.didFailWithError(URLError(.badURL)) }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
                "Content-Length": String(data.count), "Cache-Control": "no-store"]) else {
            return task.didFailWithError(URLError(.fileDoesNotExist))
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
