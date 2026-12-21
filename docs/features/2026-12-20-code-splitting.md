# Code splitting by screen
Status: Ready

## Goal
`npm run build` warns that a chunk is over 500 kB. The whole app ships as one 803 kB file (249 kB gzip), so a student who only signs in downloads the teacher screens, KaTeX and the rest. Load each screen when it is first visited, and make the warning go away without raising `chunkSizeWarningLimit`.

## Acceptance criteria
1. `npm run build` exits 0 and the app's own chunks no longer trigger the "larger than 500 kB" warning, with `chunkSizeWarningLimit` unchanged. (The formula editor's third-party chunk still does; see Rules.)
2. The login screen loads a much smaller entry chunk than today's (aimed under 300 kB and under 100 kB gzip); the numbers before and after are recorded below.
3. Student screens, teacher screens and each of them load on demand; nobody downloads the other role's code up front.
4. While a screen loads, the user sees "Cargando…" (a `role="status"`), and inside the teacher area the navigation stays in place. This needs `useTransitions={false}` on `BrowserRouter` (`src/main.tsx`): by default the router wraps navigation in `startTransition`, so React keeps the old screen and the fallback never shows (found in a UX review with a delayed download; an e2e covers it).
5. No behavior change: routes, redirects and screens are the same; `bash .agents/verify.sh` and the Playwright suite stay green.

## Rules and edge cases
- MathLive is already loaded on demand by `RichField` (its own 810 kB chunk, only for the formula editor). It is a single third-party module, stays as it is, and is now the only thing that still triggers the warning.
- Risk: a screen's chunk can now fail to download (offline, or a new deploy replaced the files). Before, everything arrived at once. A retry or an error boundary is out of scope.

## Out of scope
Manual vendor chunks, prefetching, a service worker, changing the formula editor, a bundle-size test in CI.

## Design
`React.lazy` for every page in `src/App.tsx` except the login and "not enrolled" screens and the tiny redirects; one `Suspense` around the routes and one around the `Outlet` in `TeacherShell`. No new dependency, no config change.

## Slices
- [x] 1 (AFK) Lazy routes and Suspense in `src/App.tsx` and `TeacherShell`; verify and Playwright green. No new test: it is a performance change with no new rule, and the existing 318 tests plus the 33 browser runs are the safety net.
- [x] 2 (AFK) Measured after; numbers below.

## Measurement
Before (`npm run build`, 2026-12-20, exit 0):

| File | Size | gzip |
| --- | --- | --- |
| `index-….js` (entry, everything) | 802.94 kB | 248.58 kB |
| `mathlive.min-….js` (formula editor, on demand) | 809.93 kB | 222.66 kB |
| `index-….css` | 96.73 kB | 20.80 kB |
| warning "larger than 500 kB" | yes (entry and MathLive) | |

After (same command, exit 0):

| File | Size | gzip |
| --- | --- | --- |
| `index-….js` (entry: React, router, login, API) | 328.61 kB | 107.79 kB |
| `MathText-….js` (KaTeX, shared by exam and teacher screens) | 261.29 kB | 77.58 kB |
| `OptionSelect-….js` (dropdown, shared) | 117.75 kB | 41.67 kB |
| one chunk per screen | 2 to 16 kB each | 1 to 6 kB |
| `mathlive.min-….js` (formula editor, on demand) | 809.93 kB | 222.66 kB |
| `index-….css` + `MathText-….css` | 66.93 + 29.80 kB | 12.46 + 7.97 kB |
| warning "larger than 500 kB" | yes, MathLive only | |

JavaScript the browser really downloads per screen, from the production build served with `vite preview` (bytes of the response bodies, uncompressed; before, every screen downloaded 802.9 kB):

| Screen | After | Files |
| --- | --- | --- |
| Login | 328.6 kB | 1 |
| Student home | 332.9 kB | 5 |
| Teacher home | 335.3 kB | 6 |
| Teacher standings | 467.8 kB | 9 |
| Student exam (confirm start, with KaTeX) | 606.3 kB | 9 |

## Result
- Login and both homes drop from 803 kB to about 330 kB (59 % less); the heaviest screens still save 25 % (exam) and 42 % (standings).
- Missed: the entry chunk is 329 kB, not under 300 kB, and 108 kB gzip, not under 100. The rest is React, the router, the session and the API with its seed data. Going lower would need splitting the API seed or vendor chunks, which was left out.
- The warning is not gone: MathLive's 810 kB chunk still triggers it. It only loads when a teacher opens the formula editor. Raising `chunkSizeWarningLimit` would hide it; not done.
- Not measured: load time on a real network or phone; the CSS split (97 kB to 67 + 30 kB) was only read from the build output. The script that measured the table lives outside the repo, so the numbers are not reproducible from it.

## Decisions and notes
- Requested by the human 2026-12-20 as its own slice, with measurements before and after.
- Decided by the human 2026-12-20: leave the MathLive warning as it is (no `chunkSizeWarningLimit`, no editor swap).
