# YTDS Edu Tech admin

React, TypeScript and Vite frontend for managing study materials. Developed with Node 24.

Run `npm ci` and then `npm run dev -- --host 127.0.0.1`. Use the URL printed by Vite. Run `npm run build` to type-check and build into dist.

## Local demo

Sign in with `admin@ytds.test` and `YTDSdemo123!`. The demo session survives a refresh in the same tab. Sign out from the sidebar to end it. The credentials are public and the check runs in the browser.

The first visit seeds six sample text files. Add a material, pick one of the Android app categories, attach a file and save it as a draft. Reopen it with Edit to mark it Published. Both states are local. Download retrieves the stored file.

IndexedDB storage is specific to the browser profile and origin, including the port. Clearing site data removes files. Use test content only and one tab at a time.

## Python integration

Replace load and save in src/library.ts and the file handling in src/main.tsx with authenticated API operations. Agree on category IDs, file limits, access controls and publication rules with the Android and backend teams before deployment.
