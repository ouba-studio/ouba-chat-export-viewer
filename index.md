# Ouba Chat Export Viewer — Offline Character.AI, PolyBuzz & Tavern V2 Reader

Zero-upload, 100% client-side viewer and exporter for **Character.AI** (`.zip` / `.json`), **Tavern V2 / SillyTavern** (`.png` / `.json`), **Chai**, and **PolyBuzz** transcripts.

- **Live Web App (GitHub Pages)**: https://ouba-studio.github.io/ouba-chat-export-viewer/
- **Hosted Web Utility**: https://www.ouba.art/tools/chat-export-viewer
- **Microsoft Edge Add-on**: https://microsoftedge.microsoft.com/addons/detail/nehieicfacpajeebahaonhoapadijoho
- **Chrome Web Store**: https://chromewebstore.google.com/detail/ouba-chat-export-viewer/hfdhflpakmpaofadnfakbkgkebhojfje
- **2027 App Store AI Companion Compliance Audit**: https://www.ouba.art/ai-companion-laws

## Features

- Parses Character.AI export archives and `message.json` bundles locally in browser memory (`parser.js`) — zero server uploads.
- Inspects embedded Tavern V2 / Character Card V2 PNG `tEXt` chunks alongside full conversation logs.
- Search by keyword or speaker, export clean Markdown (`.md`) or plain text (`.txt`), and generate continuation prompts to pick up long-running chats on [Ouba](https://www.ouba.art/).

## Related Open Utilities (MIT)

- [ouba-card-lint](https://github.com/ouba-studio/ouba-card-lint) — PNG/JSON character card validator & metadata debloater
- [ouba-lorebook-trace](https://github.com/ouba-studio/ouba-lorebook-trace) — Recursive SillyTavern / NovelAI lorebook debugger
- [appstore-ai-status-mcp](https://github.com/ouba-studio/appstore-ai-status-mcp) — US iOS/Play availability tracker for 80+ AI companion apps
- [branching-story-kit](https://github.com/ouba-studio/branching-story-kit) — Zero-dependency branching narrative ESM engine
