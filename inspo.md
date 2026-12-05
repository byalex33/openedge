# openedge widget inspiration

Ideas taken from the most popular and top-category plugins on the [Elgato Stream Deck plugin marketplace](https://marketplace.elgato.com/stream-deck/plugins), scanned on 2026-12-05. Descriptions are my own summaries. Each idea says what the plugin does and how it could become an openedge widget on the 2560x720 Xeneon Edge touch screen.

Ideas marked **(planned)** are already on the openedge roadmap.

---

## Audio

- **[Volume Controller](https://marketplace.elgato.com/product/volume-controller-34d9aa59-a41a-4a4c-a853-202ca91409e1)** (the #1 most downloaded plugin)
  - Does: changes the volume of single apps and output devices.
  - Widget: a per-app mixer panel with one tall touch fader per running app (icon + name + level meter), mute on tap. The wide screen fits 8–10 channels in a row.
- **[Audio Switcher](https://marketplace.elgato.com/product/audio-switcher-cf41cd3d-ef80-4122-bef2-7f4fb82fcaac)**
  - Does: picks the active output and input device.
  - Widget: a row of large device tiles ("Headset", "Speakers", "Mic A") with the active one lit; one tap switches the default device.
- **[Audio Mute](https://marketplace.elgato.com/product/audio-mute-705c5433-1e05-4d8a-844f-b5914b7f642f)**
  - Does: toggles mute on a mic or speaker.
  - Widget: a big red/green mic button with a live input level bar, so you can see that the mic picks up sound before you speak.
- **[Voicemod](https://marketplace.elgato.com/product/voicemod-ec172e17-7e9a-43a5-841f-2d91a87589d5)**
  - Does: switches voice-changer presets and plays soundboard clips.
  - Widget: a generic soundboard grid: drop audio files in, get a grid of touch pads with names and colours. Voice-changer control can come later.
- **[Wave Link](https://marketplace.elgato.com/product/wave-link-aa41150f-9645-4275-b064-7642ba6a17ae)**
  - Does: controls a software audio mixer with separate monitor and stream mixes.
  - Widget: the same mixer as Volume Controller, but with two fader rows ("what I hear" and "what the stream hears").
- **[TeamSpeak 6](https://marketplace.elgato.com/product/teamspeak-5-871cb93b-a819-48e5-bb06-1aef5e75687f)**
  - Does: mute, deafen and channel actions for TeamSpeak.
  - Widget: a sibling to the Discord voice panel: who is talking (lit avatars), plus mute and deafen buttons.
- **[Discord](https://marketplace.elgato.com/product/discord-e3559f36-d31d-4529-ab1f-739955e2ac7a)** **(planned)**
  - Does: mute, deafen, push-to-talk and voice channel actions.
  - Widget: the planned Discord voice panel: member list with speaking rings, per-user volume sliders, mute and deafen buttons.

## Music and media

- **[Spotify](https://marketplace.elgato.com/product/spotify-17f49e8b-09a0-4209-95ed-6dee2469f97b)** **(planned, as media)**
  - Does: playback, queue, library and "save song" control for Spotify.
  - Widget: the planned media panel, extended with a scrollable queue strip and a heart button. Album art fills the left side of the panel.
- **[Current Media (Now Playing)](https://marketplace.elgato.com/product/current-media-now-playing-a7ff3537-f6df-43f1-b3d0-35bd9f24078c)** **(planned, as media)**
  - Does: shows the track that plays in any app.
  - Widget: confirms that the media widget should read the OS media session, so that it works with any player and not only Spotify.
- **[YouTube Music Desktop Connector](https://marketplace.elgato.com/product/youtube-music-desktop-connector-4dc3acfb-f1ae-496d-8c17-26975316af2d)** / **[CiderDeck](https://marketplace.elgato.com/product/ciderdeck-92cfae6f-d54a-45af-9e31-7a4944986ca7)**
  - Does: controls YouTube Music and Apple Music desktop clients.
  - Widget: extra sources for the media widget, which can show lyrics where the client gives them.
- **[MIDI](https://marketplace.elgato.com/product/midi-b068a591-1a69-48fe-9206-b2d24762228b)** / **[OSC Remote](https://marketplace.elgato.com/product/osc-remote-9ccf7913-4532-4d68-8b1d-6c512923cda6)**
  - Does: sends MIDI and OSC messages from keys.
  - Widget: a user-built control surface: pads, faders and XY pads that send MIDI or OSC. This turns the Edge into a DAW or lighting controller.
- **[Ableton (lite)](https://marketplace.elgato.com/product/ableton-lite-ef747dce-ed4f-49aa-a068-35893fcc1e2b)** / **[Cubase](https://marketplace.elgato.com/product/cubase-c2bd3644-f057-483a-90c1-ce3709f2b35c)**
  - Does: transport and track control for music apps.
  - Widget: a transport bar (play, record, loop, tempo, bar counter) that runs the full width of the screen.

## Streaming and creator

- **[OBS Studio](https://marketplace.elgato.com/product/obs-studio-35615969-830f-45c9-ba0a-1a295bba7fec)**
  - Does: starts the stream or recording and switches scenes and sources.
  - Widget: a scene switcher with live thumbnails of each scene, a large "LIVE" / "REC" state, uptime, bitrate and dropped frames.
- **[Twitch](https://marketplace.elgato.com/product/twitch-54e38b3b-89ab-4400-b55f-645378785709)** / **[YouTube](https://marketplace.elgato.com/product/youtube-1aff8623-89a4-456e-88a8-76724ae7cb4b)**
  - Does: stream markers, ads, chat modes and broadcast control.
  - Widget: a stream health panel: viewer count, chat rate, follower goal bar, plus buttons for "add marker" and "run ad".
- **[Twitchat](https://marketplace.elgato.com/product/twitchat-820f1bb5-465d-408b-aabf-2d46a05a10d9)**
  - Does: scrolls, reads and moderates chat messages.
  - Widget: a live chat feed in a wide panel, with touch actions to highlight, delete or time out a message.
- **[Streamer.bot](https://marketplace.elgato.com/product/streamerbot-5c942a07-4bf6-4207-a2f2-f8599c398f2a)**
  - Does: runs Streamer.bot actions.
  - Widget: a grid of action buttons that call a local WebSocket API. The same widget can be a general "macro pad" for any app with a WebSocket interface.
- **[Twitch Prediction Buttons](https://marketplace.elgato.com/product/prediction-buttons-62dcccc1-86dc-4253-9442-f0976aa9595e)**
  - Does: starts saved Twitch predictions.
  - Widget: shows the active poll or prediction with live vote bars, and gives buttons to lock or resolve it.
- **[Twitch Follower View](https://marketplace.elgato.com/product/twitch-follower-view-1dc51aab-91b5-42b3-927b-b7b3dafa186b)** / **[YouTube Stats Tracker](https://marketplace.elgato.com/product/youtube-stats-tracker-75de1e59-8740-4b6a-ad69-b87e08880af5)**
  - Does: shows follower, subscriber and view counts.
  - Widget: a creator stats panel with big numbers and a 30-day sparkline for each channel.
- **[Twitch Streams Monitor](https://marketplace.elgato.com/product/twitch-streams-monitor-def7555d-d807-45d8-b6a0-1050566223bd)**
  - Does: shows which followed streamers are live.
  - Widget: a row of avatars that light up when a streamer goes live, with game and viewer count. A tap opens the stream.

## Gaming

- **[Steam Connect](https://marketplace.elgato.com/product/steam-connect-340e63d7-5a33-4137-bf0a-7433f74e26bf)**
  - Does: launches Steam games and shows Steam info.
  - Widget: a game launcher shelf with cover art for recent games. A tap starts the game. It can also show friends who are online.
- **[Steam Price Tracker](https://marketplace.elgato.com/product/steam-price-tracker-8fada3a4-33c9-47df-a156-9aa79158ea82)**
  - Does: watches the price of Steam games.
  - Widget: a wishlist strip that shows the price and discount percentage, with sales highlighted.
- **[DIM Stream Deck](https://marketplace.elgato.com/product/dim-stream-deck-11883ba5-c8db-4e3a-915f-612c5ba1b2e4)** / **[Escape from Tarkov Tools](https://marketplace.elgato.com/product/escape-from-tarkov-tools-1d1edbc2-16dc-480f-a4d5-8c62712d5851)** / **[Tarkov Time](https://marketplace.elgato.com/product/tarkov-time-3a0364d3-dd7b-472b-b76d-142d93f33328)**
  - Does: game-specific helpers (loadouts, in-game clock, item info).
  - Widget: a "game companion" slot. One example is a Tarkov panel with the in-game time and a map callout list. Keep it plug-in based, so the community can add games.
- **[JustPush! SimRacing](https://marketplace.elgato.com/product/justpush-a5096b0b-4d56-40bf-acbc-8cd4c33c545a)** / **[Trucky](https://marketplace.elgato.com/product/trucky-e055ad7e-22fa-4591-83c1-ca8c1aa4c8ee)**
  - Does: sim racing and truck sim controls and telemetry.
  - Widget: a sim telemetry dash (speed, gear, RPM bar, lap delta, fuel) across the full 2560 px. The Edge is a natural screen for a sim rig.
- **[CORSAIR Ctrl](https://marketplace.elgato.com/product/corsair-ctrl-2756b3e7-3403-42a1-8cfb-92f2dcee3da8)** / **[GHub Battery](https://marketplace.elgato.com/product/ghub-battery-47ffcbdb-b5d5-4791-a5a4-5715796b4fd5)** / **[Batterius](https://marketplace.elgato.com/product/batterius-502bab3d-08ff-44f1-829d-8abc0e20a525)**
  - Does: shows battery levels of wireless mice, headsets and Bluetooth devices.
  - Widget: a battery panel with one bar per device and a warning colour below 20%.
- **[Dice](https://marketplace.elgato.com/product/dice-45474a5c-6884-41cb-a896-411da79e0804)** / **[dddice](https://marketplace.elgato.com/product/dddice-5ad0839b-a96a-4b4e-8c2d-8a52f73a2c26)**
  - Does: rolls dice.
  - Widget: a tabletop RPG helper with animated dice for d4–d20, a roll log and an initiative tracker.

## Smart home and lighting

- **[Home Assistant](https://marketplace.elgato.com/product/home-assistant-884c8c3e-8477-4ecb-99e0-f3101bbfa0aa)**
  - Does: controls Home Assistant entities and shows their live state.
  - Widget: a room-by-room smart home panel with toggles for lights, sliders for brightness, thermostat dials and sensor readouts. This is one widget that covers hundreds of devices.
- **[Philips Hue](https://marketplace.elgato.com/product/philips-hue-27f49792-2de3-455f-8892-fd382716f548)** / **[Govee Controller](https://marketplace.elgato.com/product/govee-controller-ecbbfd1e-6a47-43b3-8056-3aa69d35e8e1)** / **[Nanoleaf Controller](https://marketplace.elgato.com/product/nanoleaf-controller-657b3d18-a53f-45ac-a787-12b7e1adbee7)** / **[LIFX Control](https://marketplace.elgato.com/product/lifx-control-989c7318-d832-4fa2-97f4-5677f25d4212)**
  - Does: controls smart lights directly.
  - Widget: a lighting panel with scene buttons, a large colour wheel and a brightness slider, for users who do not run Home Assistant.
- **[Control Center](https://marketplace.elgato.com/product/control-center-39a4fa43-1afe-457a-8a19-b5d386e77d53)** / **[NEEWER Control](https://marketplace.elgato.com/product/neewer-control-953dc64a-234b-49a4-9702-bdbdbadd7f49)**
  - Does: controls desk key lights (brightness and colour temperature).
  - Widget: two big sliders (brightness, warm/cool) for each light, plus a power toggle. This is good for webcam users.
- **[iCUE Windows](https://marketplace.elgato.com/product/icue-windows-6a918af2-73bf-49f2-8356-4d97bf769110)**
  - Does: changes iCUE profiles and lighting.
  - Widget: an RGB panel that sets a lighting preset for all devices. A future openedge version could talk to OpenRGB, so it does not need iCUE.
- **[Remote for Roku](https://marketplace.elgato.com/product/roku-remote-c9d44853-fedb-40b6-b518-1a8c11ddc9d8)**
  - Does: TV remote control.
  - Widget: a TV remote panel with a D-pad, volume and app shortcuts.
- **[Pi-hole](https://marketplace.elgato.com/product/pihole-b57d354a-ce7f-4135-864a-79ab958458a6)**
  - Does: shows Pi-hole stats and turns blocking on or off.
  - Widget: a home network panel with queries, % blocked, a top-domains list and a "pause 5 min" button.

## Productivity

- **[Window Mover](https://marketplace.elgato.com/product/window-mover-f204b85a-2ca8-4139-9752-2074e15d5780)**
  - Does: moves and snaps windows to set positions.
  - Widget: a mini map of your monitors. Drag a window icon onto a zone to snap it there.
- **[Tomato Timer](https://marketplace.elgato.com/product/tomato-timer-c81ceed8-448d-4649-925e-d84b58296f1e)** / **[Stopwatch Timekeeper](https://marketplace.elgato.com/product/stopwatch-timekeeper-36f571ce-8d79-4256-90fa-66910fb17048)** / **[Task Timer](https://marketplace.elgato.com/product/task-timer-5316b393-1dbc-43a4-b9b4-ad3ba9f58ff3)**
  - Does: Pomodoro timers and stopwatches.
  - Widget: a focus timer with a large ring countdown, presets (25/5, 50/10) and a session count for the day. It can dim other widgets while you focus.
- **[Toggl](https://marketplace.elgato.com/product/toggl-b040b224-5e61-4722-957f-91a662792441)**
  - Does: starts and stops time tracking entries.
  - Widget: one tile per project. Tap a tile to start tracking. The panel shows today's total hours for each project as a bar.
- **[Preflight Checklist](https://marketplace.elgato.com/product/preflight-checklist-cf7c77f0-e2ff-4d1b-9c0e-bab37756448e)**
  - Does: a list of tasks you tick off.
  - Widget: a to-do or checklist panel with large tick boxes. It can sync with Todoist or Microsoft To Do later.
- **[Water Reminder](https://marketplace.elgato.com/product/water-reminder-8415dc88-4ed9-4104-aafd-9549938b9a4b)** / **[Reminder](https://marketplace.elgato.com/product/reminder-2c5c63dd-af9b-4dde-9b15-1d674e772674)**
  - Does: reminds you at intervals (drink water, stretch).
  - Widget: a wellbeing strip with a glass that fills as you tap "drank", a stand-up reminder and a posture nudge.
- **[Slack](https://marketplace.elgato.com/product/slack-01a11cf1-c0b5-46f0-9def-1dbb8d39d3e2)** / **[Slack Status](https://marketplace.elgato.com/product/slack-status-db5bea83-4071-4a46-8496-a5f9dc780e16)**
  - Does: jumps to channels and sets your status.
  - Widget: unread counts for each channel, plus status buttons ("Focus", "Lunch", "In a call").
- **[MuteDeck](https://marketplace.elgato.com/product/mutedeck-5d494067-d9fa-4798-b40e-aca3b09f50a2)** / **[Zoom](https://marketplace.elgato.com/product/zoom-e91a9e9f-d6f8-42b5-afa8-cdbd4dc46ef2)** / **[MuteDeck for Teams](https://marketplace.elgato.com/product/mutedeck-for-teams-a81ce5f4-b932-492b-b6d4-4fd22e30b5c8)**
  - Does: mute, camera, share and leave controls for any meeting app.
  - Widget: a meeting panel that appears when a call starts. It has big mute, camera and leave buttons, a call timer, and the next meeting from the calendar.
- **[iCal](https://marketplace.elgato.com/product/ical-c48330ca-7915-4aa6-96d1-005cd3284bb4)** **(planned, as calendar)**
  - Does: counts down to calendar events.
  - Widget: add a "next meeting in 12 min" countdown bar to the planned calendar widget.
- **[World Time](https://marketplace.elgato.com/product/world-time-ccf461d7-ee4d-4421-a043-0e75174582ac)** / **[On Air Clock](https://marketplace.elgato.com/product/on-air-clock-9bfc5a15-c5b3-4865-9bec-1375cc65c25d)** / **[Clocks](https://marketplace.elgato.com/product/clocks-a150a62e-0e32-4d9c-9443-60b8b398e83a)** / **[Nova Clock](https://marketplace.elgato.com/product/nova-clock-091d66e6-50c7-4ca5-a273-7206d91a24d9)** **(planned, as clock)**
  - Does: world clocks, broadcast-style studio clocks and styled clock faces.
  - Widget: options for the planned clock: a multi-city world clock row, a broadcast "on air" face with a seconds ring, and flip-clock style.
- **[PowerPoint](https://marketplace.elgato.com/product/powerpoint-45739cd3-f34e-4612-a565-2372e0a688ef)**
  - Does: controls slide shows.
  - Widget: a presenter view with the current and next slide thumbnails, speaker notes, a timer and large back/next buttons.
- **[Obsideck](https://marketplace.elgato.com/product/obsideck-53fb4b45-65f6-496e-923f-8e58388e3c17)**
  - Does: runs Obsidian commands.
  - Widget: a quick-capture panel. Type or dictate a note and send it to the daily note.
- **[Shortcuts](https://marketplace.elgato.com/product/shortcuts-a26342e4-07ac-4222-8735-b44989170aaa)** / **[Keyboard Maestro](https://marketplace.elgato.com/product/keyboard-maestro-35c7590b-b7fb-4be0-9e5d-9fd4b4c0f013)** / **[ScriptDeck](https://marketplace.elgato.com/product/scriptdeck-927e59aa-b42d-4da7-84cc-8c78f4dd7e18)**
  - Does: runs automations and scripts.
  - Widget: a "launcher" grid. Each tile runs a shell command, script, app or URL. This is the basic Stream Deck idea as one openedge widget.
- **[App Switcher](https://marketplace.elgato.com/product/app-switcher-77f73a30-0336-4f4e-80b6-42e22a1a127e)**
  - Does: switches between open apps.
  - Widget: a taskbar-like strip of open app icons. A tap brings the app to the front.

## Developer

- **[Claude & Codex Usage](https://marketplace.elgato.com/product/claude-codex-usage-f337bf84-516c-4e06-8312-304f00b58236)** / **[AI Limits](https://marketplace.elgato.com/product/ai-limits-d8deeb4f-10bd-46bf-8dc6-156395825fa7)** / **[StreamDeck-Claude](https://marketplace.elgato.com/product/streamdeck-claude-c0b9bf5f-9f66-4be4-bf98-59c31bd2eb86)** **(planned)**
  - Does: shows AI coding assistant usage and rate limits.
  - Widget: the planned AI agent usage panel. These plugins show demand, and that users also want Gemini and Grok. A reset countdown for each window is a good detail.
- **[ChatGPT & Codex](https://marketplace.elgato.com/product/chatgpt-codex-fb6a7052-2b1a-4500-ba2a-13996edf0b47)** / **[AI DeckAssistant](https://marketplace.elgato.com/product/ai-deckassistant-ebf28ec1-8dcb-4b6d-87a6-2a4cc2740417)**
  - Does: sends selected text or prompts to an AI model.
  - Widget: a prompt pad with saved prompts ("summarise clipboard", "fix grammar"). A tap runs the prompt on the clipboard and shows the result in the panel.
- **[DevOps for StreamDeck](https://marketplace.elgato.com/product/devops-for-streamdeck-514c9e41-77a4-4f7a-9e5d-a063187c81f8)** **(planned, as GitHub)**
  - Does: shows CI status for GitHub Actions, GitLab, Netlify and Vercel.
  - Widget: extend the planned GitHub widget into a CI/deploy board with one row per repo and a green/red/yellow status for each pipeline.
- **[Visual Studio Code](https://marketplace.elgato.com/product/visual-studio-code-mac-5377d183-f8ca-4bea-a9ca-f5b05a252441)** / **[JetBrains IDE](https://marketplace.elgato.com/product/jetbrains-ide-f20a34c4-8965-4e21-8c6a-2454786d748b)**
  - Does: runs IDE commands (build, debug, run tests).
  - Widget: a debug control bar (continue, step over, step in, stop) and a test result count, shown when the IDE is in front.
- **[Web Requests](https://marketplace.elgato.com/product/web-requests-d7d46868-f9c8-4fa5-b775-ab3b9a7c8add)** / **[API Request](https://marketplace.elgato.com/product/api-request-dc7f3a02-e32c-4daf-b5a9-48c618deb6d1)** / **[Universal JSON Display](https://marketplace.elgato.com/product/universal-json-display-12908ff3-4bf4-4e2a-8ad0-f8e1affe7c05)**
  - Does: calls any HTTP endpoint and shows a value from the JSON reply.
  - Widget: a "custom data" widget. The user gives a URL, a JSON path, an interval and a format (number, gauge or sparkline). This one widget covers many niche needs.
- **[WakaTime](https://marketplace.elgato.com/product/wakatime-84617dad-df43-4c60-b79a-d23dd2b2775f)**
  - Does: shows coding time for today.
  - Widget: coding hours today and this week, with a language breakdown bar.
- **[My IP](https://marketplace.elgato.com/product/my-ip-17b61a81-5c8c-4810-ba8d-4d2e78a5cde4)** **(planned, as network)**
  - Does: shows your public IP address.
  - Widget: add the public IP, local IP and VPN state to the planned network widget.
- **[Jira](https://marketplace.elgato.com/product/jira-09a931d3-74f7-4ebd-9454-1a84c55eda9c)**
  - Does: opens Jira issues and alerts.
  - Widget: a "my open tickets" list with status chips. Linear and GitHub Issues can use the same layout.

## System and monitoring

- **[GPU Metrics](https://marketplace.elgato.com/product/gpu-utilization-d7164662-bf3f-41aa-9e16-cfc29c2212d4)** / **[Native Hardware Monitor](https://marketplace.elgato.com/product/native-hardware-monitor-18bf02e3-2efe-4fb3-9563-849a302ee68a)** / **[Sho Metrics](https://marketplace.elgato.com/product/sho-metrics-69957750-4b71-489f-a329-358d27ae67e6)** / **[RAM](https://marketplace.elgato.com/product/ram-d1e420bd-5437-421d-a7e1-378877908f76)** **(planned, as PC stats)**
  - Does: CPU, GPU, RAM, VRAM, temperatures and power draw.
  - Widget: the planned PC stats panel. These are the top Monitoring plugins, which confirms that this is a core widget.
- **[RunCat CPU](https://marketplace.elgato.com/product/runcat-cpu-195c7251-0a4a-4fb8-8483-d86ae95b9532)**
  - Does: an animated character runs faster when the CPU load goes up.
  - Widget: a fun skin for PC stats. A pixel cat runs across the full 2560 px width at a speed that follows the CPU load.
- **[Pulsoid - Heart Rate](https://marketplace.elgato.com/product/pulsoid-heart-rate-tracking-332570f3-2411-459a-a4a4-7b8d92025922)**
  - Does: shows live heart rate from a wearable.
  - Widget: a BPM number with a moving ECG-style line. This is popular with streamers and fitness users.
- **[Bluetooth Switcher](https://marketplace.elgato.com/product/bluetooth-switcher-fd8887eb-47c5-4d6b-98df-d0b282f0bc20)**
  - Does: shows Bluetooth state and toggles it.
  - Widget: a quick settings panel with Bluetooth, Wi-Fi, Do Not Disturb, night light and dark mode toggles, like a phone control centre.
- **[FileExplorer](https://marketplace.elgato.com/product/fileexplorer-fcf4f735-1737-440c-a829-4e51578f58eb)**
  - Does: browses folders from the keys.
  - Widget: a "recent files and downloads" strip. A tap opens a file, and you can drag files out to the desktop.

## Finance

- **[Stocks](https://marketplace.elgato.com/product/stocks-48907651-231b-4981-917e-db58885a64f8)** / **[Crypto Ticker PRO](https://marketplace.elgato.com/product/crypto-ticker-pro-4350dbca-7e3c-4933-8a94-f8f8a960079e)** / **[Tickertap](https://marketplace.elgato.com/product/tickertap-edbea047-025e-4b44-bc49-5e77d75a270f)**
  - Does: shows live stock and crypto prices.
  - Widget: a horizontal scrolling ticker tape (the 2560x720 shape suits it well), or a watchlist with a sparkline for each symbol. A tap shows a larger chart.

## Fun

- **[Cookie Clicker](https://marketplace.elgato.com/product/cookieclicker-8f99f006-9d71-4889-8790-ff7edaf49eea)** / **[Whack-A-Mole](https://marketplace.elgato.com/product/whack-a-mole-c322a2db-bcdb-4531-ac6c-28ec05a3372d)** / **[Slotius](https://marketplace.elgato.com/product/slotius-5961ebab-e5c2-43c1-b107-3090c8d80f27)** / **[BubbleDeck](https://marketplace.elgato.com/product/bubbledeck-2dfecd5a-2886-449a-8a32-40f52b521d84)**
  - Does: small idle and tap games.
  - Widget: "break time" mini games made for touch, for example original whack-a-mole style or bubble-pop games. They are made for a touch screen and use the wide layout well.
- **[Cosmetic Key](https://marketplace.elgato.com/product/cosmetic-key-077407b5-299b-479c-a921-6a3ffec677da)**
  - Does: shows a picture, GIF or text with no action.
  - Widget: a photo or GIF frame panel, a slideshow from a folder, or a sticky note with custom text. This is a good filler next to ambient mode.

## Other planned items (no direct marketplace match needed)

- **[Weather](https://marketplace.elgato.com/product/weather-info-5c3b5556-febc-4a3d-939d-469c15057407)** / **[Weather Deck](https://marketplace.elgato.com/product/weather-deck-90668bff-7898-4cdb-b464-817536a6bc2e)** **(planned)**: the Elgato plugin also shows air quality and forecast charts, so add AQI and an hourly chart to the planned weather widget.
- Planes radar, weather radar, network ping/speed and ambient mode **(planned)**: no popular plugin matches these closely, so openedge has an advantage here.

---

## Top 10 picks

Ranked by how good each idea is on a wide touch dashboard (rich live data, large touch targets, use of the 2560x720 shape). Planned widgets are not in this list.

1. **Per-app volume mixer** (Volume Controller / Wave Link): the most downloaded plugin. Tall faders are the best use of touch.
2. **Home Assistant panel**: one widget controls a whole house, with live states and sliders.
3. **OBS / stream control** (OBS Studio, Twitch, Twitchat): scene thumbnails, live state and chat on one wide panel.
4. **Custom JSON / HTTP data widget** (Universal JSON Display, Web Requests): small to build, and it covers many niche use cases.
5. **Launcher / macro grid** (Shortcuts, Keyboard Maestro, Streamer.bot): the basic Stream Deck idea. Users will expect it.
6. **Meeting controls** (MuteDeck, Zoom): appears when a call starts, with big mute and camera buttons.
7. **Focus timer** (Tomato Timer, Toggl): a large ring countdown, which looks good and is useful every day.
8. **Stock and crypto ticker tape** (Tickertap, Crypto Ticker PRO): the scrolling strip suits the 2560x720 shape well.
9. **Sim racing telemetry dash** (JustPush!, Trucky): a strong reason for gamers to buy an Edge.
10. **Device battery panel** (CORSAIR Ctrl, GHub Battery, Batterius): simple, always useful, and it suits a Corsair screen.
