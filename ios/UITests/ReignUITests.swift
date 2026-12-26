import XCTest

final class ReignUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = false }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    private func button(_ label: String, wait: TimeInterval = 30) -> XCUIElement {
        let b = app.webViews.buttons[label]; XCTAssertTrue(b.waitForExistence(timeout: wait), "no button: \(label)"); return b
    }

    func test1PlayAndResume() {
        app.launch()
        let start = button("Begin the year", wait: 90)
        sleep(2); shot("1-title")
        start.tap()
        let king = button("King")
        sleep(8); shot("2-spring")
        king.tap()
        _ = button("Go inside"); sleep(1); shot("3-king")
        sleep(6)                                             // the match saves itself every five seconds
        app.terminate(); app.launch()
        button("Continue your match", wait: 90).tap()         // storage survived a full restart
        _ = button("King"); sleep(2); shot("4-resumed")
    }

    func test2HostOnline() {
        app.launch()
        button("Play friends", wait: 90).tap()
        button("Host one on one").tap()
        let send = button("Send the link", wait: 60)          // appears only once a relay has answered
        sleep(1); shot("5-hosting")
        send.tap()
        XCTAssertTrue(app.otherElements["ActivityListView"].waitForExistence(timeout: 20), "no share sheet")
        sleep(2); shot("6-share")
    }
}
