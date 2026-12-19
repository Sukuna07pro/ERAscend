# ERAscend

An interactive, local-first health and fitness tracker for the IAIB 2026 Health & Fitness problem statement.

## Run locally

```powershell
npm install
npm run dev
```

## Public deployment

The `.github/workflows/deploy-pages.yml` workflow builds the app and deploys it to GitHub Pages whenever changes are pushed to `main`. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source. The Vite build uses relative asset paths so it can run from a project Pages URL.

## Features

- Log walking, cycling, sports, running, yoga/stretching, home workouts, or a custom activity.
- Start timed live sessions for walking, running, cycling, badminton, yoga, or home workouts. Outdoor GPS sessions estimate distance, pace, and speed; badminton supports a manual rally counter.
- Review activity-specific session notes in the history. Cycling cadence and physiological leg endurance are not inferred without compatible external sensors.
- Validate dates, whole-number duration, and energy ratings before saving.
- Review, search, filter, edit, and undo activity history.
- Track a weekly movement goal, consecutive-day streak, activity mix, and interactive weekly chart.
- Unlock and save milestone badges for new habits and celebrate new achievements.
- On the first Muscle Guide visit, choose one of four training directions (balanced athletic, lean/defined, muscle building, or lower-body emphasis) and a female, male, or gender-neutral anatomy and coaching style. The selection is editable and saved on this device.
- Explore a front/back athletic anatomy map with individually selectable muscle regions, personalized focus suggestions, movement instructions, and embedded YouTube form tutorials.
- Use ERAscend Vision for browser-based pose landmarks, joint-angle estimates, rep phases, form-efficiency cues, and guided rest intervals.
- Finish a Vision session into the existing activity log, including rep and average-efficiency notes.
- Track a separate daily food diary with an international prepared-meal catalog, serving-size controls, energy and macro totals, and editable-by-removal local entries.
- Use an optional on-device MobileNet photo suggestion flow for meals; the suggestion never logs automatically and must be confirmed. Search packaged products explicitly with Open Food Facts.
- Switch between dark and light themes.
- Store activity history, weekly goal, theme, badges, training profile, confirmed food entries, and the selected nutrition diary date in this browser's local storage, including across browser restarts. The first visit is seeded with fictional sample activities.

## Camera and privacy

ERAscend Vision uses the browser WebRTC Camera API (`getUserMedia`) and MediaPipe Tasks Vision Pose Landmarker for on-device pose inference. The webcam stream is processed in the browser and is never uploaded or saved. The MediaPipe WASM runtime and pose model are downloaded from their public CDNs when Vision is opened; a camera requires a secure context (HTTPS, or localhost during development) and permission from the user. Camera tracks are stopped when the tracker closes, the page is hidden, or a session is logged.

Location is requested only after starting an outdoor GPS session. GPS points and routes stay in memory and are discarded when the session ends; only aggregate distance and speed/pace notes can be saved with the activity. GPS readings are estimates and depend on device signal quality.

Muscle Guide exercise videos are embedded from YouTube's privacy-enhanced `youtube-nocookie.com` player, with a YouTube search link if an embed is unavailable. YouTube may receive standard embed requests when an exercise card is opened.

Nutrition photos are classified in the browser with TensorFlow.js and MobileNet; photos are not sent to Open Food Facts, uploaded, or saved. The model's general-purpose image labels are suggestions only and can be wrong, especially for mixed dishes. Confirm the meal and serving yourself. Prepared-meal nutrition values are approximate estimates; recipes, portions, and cooking methods vary, and the diary is not medical advice. Packaged-food searches send the submitted text query to Open Food Facts. Product information may be incomplete or inaccurate, and entries are only saved after selection and confirmation. Open Food Facts data is provided under the Open Database License (ODbL); the app links to Open Food Facts for attribution.

## Technology

- React and Vite with Tailwind CSS
- Framer Motion, Recharts, Lucide React, and canvas-confetti
- `@mediapipe/tasks-vision` for client-side AI pose landmark inference
- TensorFlow.js and `@tensorflow-models/mobilenet` for on-device food-photo suggestions
- WebRTC Camera API for local camera access
- YouTube privacy-enhanced embeds for instructional exercise videos

There is no backend, login, or API key. Exercise history, nutrition entries, weekly goal, theme, badges, and training profile are stored in local storage. Camera frames remain on-device; model assets, Open Food Facts product search, and YouTube content require an internet connection.

Physique selections are training preferences, not somatotype labels or guaranteed outcomes. The app does not infer a goal or anatomy preference; any person can choose any goal and anatomy style, which only changes the illustration and recommendation framing.
