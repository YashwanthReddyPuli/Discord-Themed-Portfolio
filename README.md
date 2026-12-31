# Personal portfolio • Yashwanth Reddy

Extract everything. Install Node.js 22.9 or newer and double-click Start.bat on Windows. Alternatively run node setup.js followed by node start.js from this directory. Open http://127.0.0.1:8123/ and keep the terminal open. No package installation is required. Restart after changing .env.

## Discord and live presence

For the reference site's Discord path, read https://github.com/Phineas/lanyard and join https://discord.gg/lanyard if you accept that your presence will be publicly queryable. Copy your numeric Discord user ID using Discord Developer Mode. Enter it at startup. Enable activity sharing and connect Spotify in Discord, including its display setting. The site can only show what Discord actually shares. No Discord password or bot token is needed.

When only Discord is set up, browser updates use the Lanyard WebSocket and server polling. Direct connections below use combined polling every 12–15 seconds. The activity panel, timer and background appear when supported live activity is available. External images depend on their providers. Game artwork search matches a normalized Steam title and can miss games or select a different edition.

## Optional direct integrations

- Steam requires STEAM_ID (17 digit SteamID64) and STEAM_KEY from https://steamcommunity.com/dev/apikey in .env. Set your game details visibility appropriately. The server looks up current activity and games with last-played timestamps. Steam session timing starts when detected if Discord has no start timestamp.
- Spotify requires a Web API app from https://developer.spotify.com/dashboard with the exact redirect URI http://127.0.0.1:8123/callback. Set SPOTIFY_CLIENT_ID in .env and restart. Visit http://127.0.0.1:8123/connect and approve read access. Restart after the local callback saves the refresh token. Repeat if authorization expires. Direct playback takes priority over Discord music.
- GitHub uses the public profile and repositories API. If unavailable it falls back to the included public GitHub snapshot. Never share .env or your history file.

## Data and scope

History is collected on this machine while the server runs. Direct providers may supply prior plays. Discord cannot recover past sessions. Stop the server and remove history.json to clear local observations. Direct providers may repopulate them. This is a local server. It has not been published or connected to a production domain.

The frontend uses the reference site's public compiled browser assets from https://portfolio-six-sable-91.vercel.app/ with personalized pages and a new local backend. Original component source, private services and the original account's history are not included. Confirm rights to reuse third-party assets before publishing. Review the draft TiroKors journal entry, project graphics, contact links, apps and HP Victus specs before publication. The video-platform icon points to your portfolio until a channel is supplied. No Discord account is linked until configured.
