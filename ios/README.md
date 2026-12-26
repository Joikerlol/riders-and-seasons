# A Year to Reign on iPhone

A small native shell (`App/`) shows the web game, which is copied whole into the app by `prepare.py`. One player and two on two against the computer work offline. Matches with friends work between the app and the web game while both run the same rules.

GitHub's Mac runners do the building (`.github/workflows/ios.yml`):

| Push to | What happens |
|---|---|
| `ios-app` | Compiles it and plays it on a simulated iPhone. Screenshots land on the `ios-screens` branch. |
| `ios-release` | The same, then signs it and sends it to App Store Connect, where it appears in TestFlight. |

Nothing is submitted to App Review by itself. That stays a button in App Store Connect.

## Set up once

1. **App Store Connect > Users and Access > Integrations > App Store Connect API > Team Keys**: make a key with the **Admin** role. Apple requires Admin for signing without a Mac. The `.p8` file can be downloaded only once.
2. **developer.apple.com > Account > Membership details**: note the Team ID.
3. **developer.apple.com > Identifiers**: register the App ID `com.joikerlol.ayeartoreign`, or your own. It can never change once a build is uploaded. If you choose another, set it as the repository variable `IOS_BUNDLE_ID`.
4. **App Store Connect > Apps > + > New App**: iOS, the name, the language, that bundle ID, and any SKU.
5. **GitHub > repository Settings > Environments > New environment** named `app-store`. Limit its deployment branches to `ios-release`. Add these environment secrets:

| Secret | Value |
|---|---|
| `ASC_KEY_ID` | the key's ID |
| `ASC_ISSUER_ID` | the issuer ID shown above the list of keys |
| `ASC_PRIVATE_KEY` | everything in the `.p8` file, including the BEGIN and END lines |
| `APPLE_TEAM_ID` | the ten-character Team ID |

Never put these in a file, an issue or a chat. This repository is public.

## Before a public release

- **Relays.** Friend matches use free public MQTT brokers that their owners offer for testing, not for production, and anyone can read what passes through. Move to a relay of our own first.
- **Versions.** The app carries its own copy of the game. When the web game's `PROTO` changes, app and web players cannot meet until the app is updated too.
- **App Store Connect** also needs a privacy policy address, a support address, the privacy and age-rating answers, a description, and screenshots.
- Raise `MARKETING_VERSION` in `project.yml` for each release. Build numbers rise by themselves.

## Build it on a Mac

`python3 ios/prepare.py && cd ios && xcodegen && open Reign.xcodeproj`
