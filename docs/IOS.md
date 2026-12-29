# Dress Code for iPhone and iPad

The `DRESSCODE-iOS-Xcode` archive contains the Xcode project, built interface and models. You can open it without rebuilding the website. Use a Mac with Xcode, internet access for initial Swift package resolution and a developer account for device signing. The deployment target is iOS 15.

## Simulator

1. Extract the whole archive. Keep `ios` and `node_modules` next to each other. The latter contains local plugin sources and supporting files.
2. Open `ios/App/App.xcodeproj`. Wait for Swift Package Manager to resolve Capacitor, camera and filesystem packages.
3. Select the App scheme and an iPhone simulator. Choose Run. Check Today, build an outfit with two items and relaunch. Drag a garment photo into the simulator to test library access.

To check the build from the archive root, run these commands.

```sh
xcodebuild -resolvePackageDependencies -project ios/App/App.xcodeproj -scheme App
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath .build CODE_SIGNING_ALLOWED=NO build
```

## Physical device

Under the App target, open Signing & Capabilities and select your team. Replace `studio.dresscode.wardrobe` if unavailable. Connect the phone and choose Run. For distribution, prepare an archive, signature and privacy declarations for your organization.

Test camera denial, limited library access, capture, cropping, rotation, keyboard, safe areas, offline use and the system share sheet. Check memory during photo processing and transfer a private backup to another device. Enter a trusted HTTPS server in account settings to test sign-in. Guest wardrobes work without a server.

## Updating the interface

Work from the complete source project and follow `docs/OPERATION.md`. Run `npm run mobile:sync` after changes. This replaces generated files in `ios/App/App/public`. Use `python3 scripts/package-delivery.py ios` to create the separate Xcode archive.

The original Linux packaging checks covered resource structure, XML, local Swift packages and model consistency. Linux WebKit tests do not establish WKWebView or camera behavior on iOS. The package excludes signing credentials and a signed IPA.
