# Publishing to the Chrome Web Store automatically

After the first version is approved by hand, every new version can go out by pushing a tag.

## Release a new version
1. Change the code. Raise `version` in `manifest.json` and add a line to `CHANGELOG.md`.
2. Commit and push.
3. Tag and push the tag (the tag must match the manifest, with a `v` in front):
   `git tag v0.2.2 && git push origin v0.2.2`
4. The "Publish to Chrome Web Store" workflow builds the zip, uploads it and submits it for review. Watch it in the repo's Actions tab.

Google still reviews every update. The workflow only saves you the clicking.

## One-time setup
1. **Google Cloud project.** Go to https://console.cloud.google.com, create a project, and turn on the **Chrome Web Store API** (APIs & Services > Library).
2. **OAuth consent screen.** APIs & Services > OAuth consent screen. User type: External. Add yourself as a test user. (Publishing status "Testing" is fine, but a test-mode refresh token expires after 7 days; click "Publish app" to make it last.)
3. **OAuth client.** APIs & Services > Credentials > Create credentials > OAuth client ID > type **Desktop app**. Copy the client ID and client secret.
4. **Refresh token.** On your computer, in this repo:
   `CLIENT_ID=... CLIENT_SECRET=... node scripts/get-refresh-token.mjs`
   Open the printed address, approve with the Google account that owns the store item, and copy the token it prints.
5. **GitHub secrets.** Repo > Settings > Secrets and variables > Actions > New repository secret. Add:
   - `CWS_EXTENSION_ID` (the item ID from the developer dashboard)
   - `CWS_CLIENT_ID`
   - `CWS_CLIENT_SECRET`
   - `CWS_REFRESH_TOKEN`

Never put these values in a file, a commit, an issue or a chat. They can control your store listing.

## Check the zip locally
`./scripts/package.sh` builds `redline.zip` with only the files the store needs.
