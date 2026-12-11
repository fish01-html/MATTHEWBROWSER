# Orbit

A hosted browser interface with a same-server Wisp relay, Scramjet service worker and libcurl transport.

The existing deployment URL is unchanged. Orbit keeps existing device bookmarks and sessions.

## Features

- Simple Home, Movies & TV, Games, Explore and Saved navigation
- Compact shortcuts and a centered search field, using local assets only
- Settings → Launch cloak opens about:blank, with visible popup-blocked feedback
- Proxy engine starts only when a page needs it; the portal does not preload its heavy engine files
- Short website error pages are reported instead of showing Ready
- Retry clears cached responses without deleting cookies or logins
- Up to 12 real tabs; inactive restored tabs load when selected
- Local session restore, bookmarks and recent history
- DuckDuckGo, Bing and Google search choices
- Dark and light themes; responsive layout
- Loading indicators for link clicks and typed addresses, stop controls and fresh-tab retry
- Request deadlines and a single retry for transient failures on safe reads
- Page-level HTTP and network error messages
- Correct browser navigation headers for GET and HEAD documents
- Same-server relay, with no dependency on shared public relays for the main app
- Source link in the footer

## Run

Requires Node.js 20 or newer.

```sh
npm ci
npm start
```

Open http://localhost:8080. `PORT` overrides the default port. Production needs HTTPS, service workers and WebSocket upgrades at `/wisp/`. `/health` checks that the application server is running; it does not verify remote website availability. The server binds to `0.0.0.0`.

`public/MatthewBrowser.html` redirects to the main hosted app at `/`.

## Use

Enter a website or search in either address field. Use + for a tab, × to close it and ☆ to bookmark the current page. Right-click a bookmark to remove it. History has a clear button; Settings chooses the theme and search engine.

When focus is in the browser interface: Alt+T opens a tab, Alt+W closes it, and Alt+Shift+T reopens the last closed tab. Inside a proxied site its keyboard handling applies.

## Limitations

This is an experimental web proxy. Some websites, authentication flows and media services may not work. It does not guarantee anonymity or bypass every network restriction. Sessions, bookmarks and recent history persist in this browser's local storage. The relay and websites can observe network activity. Free hosting can sleep between visits.

The relay retains Wisp's default blocks on loopback and private-network destinations. No accounts or paid services were added in this update.

## Components

Dependencies are locked in `package-lock.json`. Scramjet, its controller and utilities, and libcurl transport are Mercury Workshop projects licensed under AGPL-3.0; consult each package's bundled license. Their upstream source is https://github.com/MercuryWorkshop/scramjet and https://github.com/MercuryWorkshop/libcurl-transport.

## Blank tab and streaming

Blank tab opens the same application in an iframe inside an about:blank window. It does not provide anonymity or bypass network or service restrictions. Streaming destinations are official services; playback and account compatibility are not guaranteed. Open original (↗) opens a service directly in a normal tab.

## Reliability improvements (2.1)

Restored inactive tabs start the engine when selected. Stopping a load discards its frame so late requests cannot restart the spinner. Retry checks that the target navigation has not changed while clearing cache. Address bar drafts remain intact during background UI updates.
