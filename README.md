# Site Slash (Firefox Add-on)

A Firefox add-on that clears cookies, local storage, and history for the current site with one click, then reloads the page. Giving you a fresh start.
Perfect for developers, troubleshooting and testing or anyone who wants a clean slate without nuking the entire browser history.

**Files in this repo:**
- `manifest.json` — Extension manifest and permissions.
- `background.js` — Main logic for clearing data and reloading.
- `icons/` — Toolbar and extension icons.

**How it works:**  
When you click the toolbar button, the background script:
- Detects the current tab’s domain.
- Removes cookies, local/session storage, and recent history for that site.
- Reloads the tab.

All actions are handled by functions in `background.js` using

**Ready to install:**  
[Get it on Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/site-slash/)
