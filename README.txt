LIFE MESSAGE V1.0
=================

Release status: V1.0.3 adaptive-height candidate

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
- Adaptive 1080 x 720 / 900 / 1080 / 1350 PNG output.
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


V1.0.2 minimal share patch
--------------------------
- Native Share now passes only the generated PNG file.
- Removed the share title so WhatsApp does not append "Life Message" text after the image.
- No UI, editor, Canvas renderer, Save, persistence, safe-area, or image-output changes.
- Service-worker cache bumped to life-message-v1.0.2 to deliver the patched app.js reliably.


V1.0.3 adaptive-height patch
----------------------------
- Built directly from V1.0.2 Share Image Only.
- Keeps export width fixed at 1080 px to preserve wrapping and formatting.
- Selects the smallest safe height from 720, 900, 1080, or 1350 px using measured Canvas layout.
- Adds a 28 px safety reserve and validates fit again after height selection.
- Keeps 1350 px as the hard maximum; oversized content is blocked rather than cropped or shrunk.
- Anchors Life Message branding to the selected Canvas bottom edge.
- Preserves image-only native Share, Save, formatting, draft persistence, UI, safe areas, and native Canvas export.
- Service-worker cache bumped to life-message-v1.0.3.
