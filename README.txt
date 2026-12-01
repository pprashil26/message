LIFE MESSAGE V1.0
=================

Release status: V1.0.1 iOS export fix candidate

Files
-----
index.html
styles.css
app.js
manifest.webmanifest
service-worker.js
icon-192.png
icon-512.png
apple-touch-icon.png

Deployment
----------
Upload every file in this folder to the same GitHub Pages repository directory.
Do not rename or omit the icon, manifest, JavaScript, CSS, or service-worker files.
After deployment, open the site once online so the PWA shell can be cached.

Core workflow
-------------
1. Type a short message in the card.
2. Select text and apply Bold, Italic, Underline, Size, Highlight, Colour, or Alignment.
3. Choose NORMAL or IMPORTANT.
4. Tap SHARE to use the device share sheet, or SAVE to download the PNG.

Implementation notes
--------------------
- Local-only draft persistence using lifeMessage.v1.draft.
- 500-character limit with card-overflow protection.
- 1080 x 1350 PNG output.
- Native Web Share file sharing where available.
- Download fallback where file sharing is unavailable.
- Safe-area-aware 100dvh mobile shell.
- PWA cache name: life-message-v1.0.
- No account, server, analytics, WhatsApp API, contacts, templates, history, cloud sync, or remote image generation.

Recommended acceptance checks
-----------------------------
- Test selection-based formatting on iOS Safari/PWA and Android Chrome/PWA.
- Verify Save produces a 1080 x 1350 PNG.
- Verify WhatsApp appears in the native share sheet on a supported phone.
- Refresh and confirm text, formatting, alignment, and mode are restored.
- Test offline reopening after the first successful online load.
- Test New Message cancellation and confirmation.

V1.0.1 iOS export correction
----------------------------
- Replaced SVG foreignObject-to-canvas conversion with a native Canvas 2D renderer.
- Preserves mixed size, colour, highlight, bold, italic, underline, paragraph alignment and line wrapping.
- Added Canvas toBlob plus dataURL fallback.
- Bumped the service-worker cache to life-message-v1.0.1 so iOS installs receive the corrected JavaScript.
