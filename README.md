# Item Serial Tracker

A simple app for recording **items, their serial numbers and where they are kept**. It works on phones and computers, works **offline**, and can be installed like a normal app.

🔗 **Open the app:** https://vivekhegde2000.github.io/serial-tracker/
📖 **Wiki:** https://github.com/vivekhegde2000/serial-tracker/wiki

---

## Contents

- [Features](#features)
- [Getting started](#getting-started)
- [Using the app](#using-the-app)
- [Google sign-in and sync (optional)](#google-sign-in-and-sync-optional)
- [Exporting your data](#exporting-your-data)
- [Privacy and security](#privacy-and-security)
- [FAQ](#faq)
- [For developers](#for-developers)

---

## Features

| Feature | What it does |
|---|---|
| 📦 Items by location | Items are grouped by location (e.g. *Warehouse A, Rack 3*). The location you added to most recently is shown first. |
| 🔢 Serial numbers | Type a serial number or scan its barcode / QR code with the camera. |
| ⚠️ Duplicate check | Warns you if a serial number already exists, and shows which item and location already have it. |
| 🔍 Search | Find items by name, serial number or location. |
| 📴 Works offline | Everything is saved on your device. No internet needed. |
| 📱 Installable | Add it to your home screen and it opens like an app. |
| ☁️ Google Drive sync *(optional)* | Back up your items and keep them the same across devices. |
| 📊 Export | Download a CSV file, or create a Google Sheet. |

---

## Getting started

1. Open **https://vivekhegde2000.github.io/serial-tracker/**
2. *(Optional)* Install it:
   - **Android (Chrome):** menu **⋮** → **Add to Home screen** / **Install app**
   - **iPhone (Safari):** **Share** → **Add to Home Screen**
   - **Computer (Chrome / Edge):** click the install icon in the address bar
3. Start adding items. No account is needed.

---

## Using the app

### Add items
1. Tap **Add items** (at the bottom of the screen on phones).
2. Enter the **Location**, e.g. `Warehouse A, Rack 3`.
3. For each item, enter the **Item name** and **Serial number**.
   - Tap **Scan** to read the serial number with your camera. Point it at the barcode and tap **Capture**.
   - If more than one code is in view, tap the one you want.
4. Tap **Add another item** to add more items to the same location.
5. Tap **Save**.

> **Duplicate serial numbers:** if a serial number already exists, the app tells you which item and location have it. Tap **Save anyway** if you really want a second entry. Two rows in the same form can't have the same serial number.

### View, edit and delete
- Tap a **location** to see all its items.
- Tap **Edit** to change the location name, change items, add items or remove items.
- Tap **Delete** to remove the location and all its items.

### Search
Type in the search box to filter by **item name, serial number or location**.

### Tips for phones
- The main buttons (**Export**, **Add items**, **Sync**) are at the bottom, within reach of your thumb.
- Windows slide up from the bottom. Close them by swiping down, tapping **Cancel / Close**, or using your phone's **back** button.

---

## Google sign-in and sync (optional)

Signing in with Google lets you **back up** your items to your own Google Drive and **use the same items on several devices**.

### How sync works
- Sync runs when you tap **Sync** / **Sync now**. It does not run automatically.
- Your items are saved in a **hidden app folder in your own Google Drive**. You won't see it among your normal Drive files, and the app can't see your other files.
- When you sync, changes from this device and from Drive are combined. If the same item was changed in both places, the newest change wins.
- **Deletes sync too:** if you delete an item and then sync, it is also removed from Drive and from your other devices when they sync.
- A dot on the Sync button means there are changes that haven't been synced yet.

### Using several devices
1. Sign in with the **same Google account** on each device.
2. Tap **Sync** on the device that has the items.
3. Tap **Sync** on the other device. The items appear.

### Switching Google accounts
If you sign in with a different account on the same device, the app asks what to do:
- **Merge:** keep this device's items and add them to the new account.
- **Replace:** remove this device's items and load the new account's items. This option is only available when this device has no unsynced changes, so nothing is lost.

### Signing out
When you sign out, your items **stay on this device** unless you tick the option to remove them. You can only remove them when everything has been synced.

> Google may briefly open a small window when you sync. This happens because the app renews its Google access about every hour and after the app reloads. For security, it never saves that access.

---

## Exporting your data

Tap **Export** to choose:

| Option | Result |
|---|---|
| **CSV file** | Downloads a file to your device that opens in Excel, Numbers or Google Sheets. Columns: Item name, Serial number, Location, Created at. |
| **Google Sheet** *(signed-in users)* | Creates a new spreadsheet in your Google Drive and gives you a link to open it. |

- If you have searched, you can export **only the matching items** or **all items**.
- A Google Sheet export is a **snapshot**. Later changes in the app are not added to it, so export again to get the latest data.

---

## Privacy and security

- Your items are stored **only on your device** in the browser's storage. There is no separate server.
- If you use sync, your items go **only to your own Google Drive**.
- The app only asks Google for access to **files it creates itself**: the hidden sync file and the sheets you export.
- Your Google access is **never saved**. Only your name, email and profile picture are kept so the app can show who is signed in.
- The site uses **HTTPS** and a strict **Content Security Policy**.

Full policy: https://vivekhegde2000.github.io/serial-tracker/privacy.html (source: [public/privacy.html](public/privacy.html))

---

## FAQ

**Do I need an account?**
No. Everything works without signing in. Google sign-in only adds backup, sync across devices and Google Sheet export.

**Does it work without internet?**
Yes. Adding, editing, searching, scanning and CSV export all work offline. Sync and Google Sheet export need internet.

**If I delete an item here, is it deleted from Google Drive?**
Yes, after you tap **Sync**. Until you sync, Drive still has the old copy.

**I cleared my browser data / got a new phone. Are my items gone?**
If you used sync, sign in with the same Google account and tap **Sync** to get them back. If you never synced, they can't be recovered, so export a CSV file regularly as a backup.

**The camera doesn't open for scanning.**
Allow camera permission for the site in your browser settings. Scanning needs HTTPS, which the live site uses.

**How do I remove the app's access to my Google account?**
Go to https://myaccount.google.com/permissions and remove **Item Serial Tracker**.

---

## For developers

### Tech stack
- **React 19 + TypeScript + Vite**
- **Dexie** (IndexedDB) for local storage
- **vite-plugin-pwa** for offline use and installing the app
- **ZXing** and the browser's built-in BarcodeDetector for barcode / QR scanning
- **Google Identity Services**, **Drive API** (hidden app folder) and **Sheets API**
- **Vitest** for tests and **oxlint** for linting

### Run locally
```bash
npm install
cp .env.example .env.local   # optional: add VITE_GOOGLE_CLIENT_ID for Google features
npm run dev
```
The app runs without a Google client ID. Google sign-in, sync and Sheet export are then hidden.

### Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests |
| `npm run lint` | Lint with oxlint |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally (includes the security policy) |
| `npm run deploy` | Build and publish to GitHub Pages (`gh-pages` branch) |

### Google Cloud setup (for Google features)
1. Create an **OAuth client ID** (type *Web application*) in Google Cloud Console.
2. Add your site under **Authorized JavaScript origins**, for example `http://localhost:5173` and `https://vivekhegde2000.github.io`.
3. Enable the **Google Drive API** and the **Google Sheets API**.
4. Put the client ID in `.env.local` as `VITE_GOOGLE_CLIENT_ID`. It is public by design; never put a client *secret* in the app.

See [.env.example](.env.example) for details.

### Project structure
```
src/
  auth/        Google sign-in (Identity Services, profile)
  components/  UI: dialogs/bottom sheets, forms, scanner, export, account menu
  db/          Dexie database
  hooks/       Item data and responsive helpers
  sync/        Drive sync engine, merge rules, Sheets export
  utils/       Dates, text, timestamps, grouping
public/        Icons, favicon, privacy policy
scripts/       App icon generator (generate-icons.cjs)
docs/          Planning notes
```
