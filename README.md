This app was created with Codex under the direction of Blakkguard.

# My Day

My Day is a free, offline-first daily checklist for iPhone and other modern browsers. It uses plain HTML, CSS and JavaScript, with no build step, backend, runtime dependencies, accounts or tracking.

Add tasks and tap their checkboxes to complete or reopen them. Use **Edit** to rename or delete a task from the daily list. Daily progress counts today’s completions and outstanding tasks. **Completed history** groups finished tasks by their completion date. Tap **Restore** beside any completed task to return it to today’s list.

Tap the star beside a task to mark it important. Use **Edit** to set or clear its due date. Tap the calendar icon at the top to browse months and select a day to see tasks due that day. Tap **+** beside the selected date to add a task due that day. The daily list can sort by importance, name, due date, or creation date. Tasks without a due date appear last in due-date order. The sort preference is saved on the device.

Unfinished tasks appear on the current day whenever you open the app, including after several days away. The app uses the device’s local calendar and checks it at startup, when you return, and at midnight while the app is open. Completion dates stay as recorded, including when you travel or change time zones.

## Develop locally

From the project root, start Python’s static server.

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [My Day on localhost](http://localhost:8000/) in a modern browser. Localhost supports service workers. Use the deployed HTTPS URL to test on an iPhone.

Run the tests with Node.js 22 or later. No package installation is needed.

```bash
node --test tests/*.test.mjs
```

The suite covers task changes, progress, backup validation, local midnight, skipped days, daylight-saving boundaries, and simulated offline requests under a GitHub Pages project path. After changing app shell files, bump the cache version in `sw.js`. Close all open copies of the app before reopening it to allow a waiting service worker update to activate.

## Deploy free with GitHub Pages

1. Create a **public** GitHub repository with a free GitHub account. Commit and push the project files to its `main` branch, including the icons and `.nojekyll`. Keep personal JSON backups out of the repository.
2. In the repository’s **Settings → Pages**, choose **Deploy from a branch**, select **main** and **/ (root)**, then save.
3. Once Pages finishes deploying, open the HTTPS URL shown in **Settings → Pages**. A project URL usually looks like `https://YOUR-USERNAME.github.io/my-day/`.

The manifest, service worker, and app assets use relative paths so the app works under a repository subdirectory. There is no paid hosting, developer program, or App Store submission required. [GitHub Pages publishing instructions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Install on iPhone

1. Open the deployed HTTPS URL in Safari while online.
2. Open the Share menu and tap **Add to Home Screen**. If the action is missing, scroll down to **Edit Actions** and add it.
3. Enable **Open as Web App** if it appears, then tap **Add**.
4. Launch **My Day** from the Home Screen while still online so it can cache its files. To verify offline use, enable Airplane Mode, turn off Wi-Fi if it remains enabled, reopen the app, and add a task. Close and reopen it to check that the task persists. [Apple’s iPhone installation instructions](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios)

## Customize the appearance

Open the **⋯** menu and choose **Appearance** to pick an accent color or choose a background photo from your device. The app still follows your system’s light and dark mode. Use **Remove photo** to return to the plain background. The app saves the accent and a resized copy of the photo on the device. Task backups contain tasks and history.

## Back up and restore

Tasks and history live in localStorage. Browser tabs, Home Screen installations, and different devices may have separate storage. Export a backup before clearing site data or switching devices.

Open **⋯ → Backup & restore → Export JSON** and save the file. In the destination copy of My Day, choose **Restore JSON**, select the file, and confirm. Restoring replaces that copy’s tasks and history. Pending tasks immediately appear on the destination device’s current day.
