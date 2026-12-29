# Finance Manager

A personal money app for phone and PC. One link: it shows the phone layout on a phone and the PC layout on a computer. It has entries, accounts, budget jars, bills, savings goals, DPS and FDR, loans and reports. It opens in the browser, can be added to the home screen, and works without internet.

## Put it online

1. Upload everything inside this folder to a **private** GitHub repository.
2. In Cloudflare, choose **Workers & Pages > Create application > Pages > Connect to Git** and pick the repository.
3. Framework preset: **None**. Build command: `node build.js`. Leave the build output directory as it is. Then **Save and Deploy**.

## Change or add pictures

Upload a PNG or SVG to the `icons` folder (`icons/sketch` and `icons/solid` for category pictures), using the same name as the old one. `build.js` finds it by itself. If a name has both, the SVG is used.

## Install it on a phone

- **Android (Chrome):** open the link, then menu > **Add to Home screen** > **Install**.
- **iPhone (Safari):** open the link, then **Share** > **Add to Home Screen**. Always open it from that icon.

## Your data

- Without an account, entries are stored only in the browser you use, on that device. They are never sent to GitHub.
- With an account (once Supabase is connected in `cloud.js`), entries sync between your devices. They are locked with your sync password before they are uploaded. Nobody can reset that password.
- Without an account, devices do not sync. To copy data, use **Settings > Security & backup**: save a backup on one and restore it on the other. Restoring replaces everything on that device.
- Clearing the browser's site data deletes the entries, so save a backup often.
- **Never upload a backup file to this repository.**

## Credits

Icons: Uicons by [Flaticon](https://www.flaticon.com/uicons), see `ICONS-LICENSE.txt`. Fonts: Inter and Hind Siliguri, see the licences in `fonts`. Bank and company logos belong to their owners. This app is not connected with or approved by them.
