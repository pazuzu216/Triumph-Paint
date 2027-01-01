# Deploy Triumph Paint 1.0 RC2

## GitHub Pages

[Use the hosted app](https://pazuzu216.github.io/Triumph-Paint/) without installing a server. Projects saved in another browser profile or on a different website do not transfer automatically. Export a project file first.

Maintainers can run **Actions > Publish Triumph Paint > Run workflow** from main. The manual workflow uses the release ZIP and verifies its pinned SHA-256 before deploying. To publish another build, review and update the release tag, ZIP name and digest together. Ordinary pushes do not deploy.

## Shared hosting, FTP or SFTP

1. Open the [RC2 release](https://github.com/pazuzu216/Triumph-Paint/releases/tag/v1.0.0-rc.2). Download **Triumph-Paint-1.0-RC2-server.zip** and **SHA256SUMS.txt**. GitHub's automatic source archives are for developers.
2. Check the ZIP locally. From the download directory run `sha256sum -c SHA256SUMS.txt` on Linux with both release files present, or `Get-FileHash .\Triumph-Paint-1.0-RC2-server.zip -Algorithm SHA256` in PowerShell and compare the ZIP digest with the published line.
3. Extract locally. Create `dpaint` under the HTTPS site's document root, for example `public_html/dpaint/`. Upload the **contents** using SFTP or binary FTP. Keep the folders, filename case, licenses and file bytes intact. You should have `dpaint/index.html`, `dpaint/manifest.json`, `dpaint/sw.js`, `dpaint/_font/`, `dpaint/_img/` and `dpaint/_data/` alongside the hashed files. There is no nested dist folder.
4. Use HTTPS with a valid certificate. Redirect `/dpaint` to `/dpaint/`. Serve index.html by default. Disable automatic minification, line ending conversion and HTML injection. The service worker verifies the downloaded bytes of every cached resource. Return 404 for missing assets. Exclude this directory from any CMS catch-all route.
5. Visit `https://yourdomain.com/dpaint/`. Open **Picture → About** and check the build ID against the release notes. Wait for **Ready offline**. Install via the browser menu or **Extras → Install** where available.

The production package is static. There is no server-side npm install, database or PHP step. Opening a local file directly will not start the app.

## Apache 2.4

On a host with mod_dir, mod_mime and mod_headers enabled and FileInfo, Indexes and Options overrides permitted, place the following in `dpaint/.htaccess`. Apache's standard DirectorySlash setting must be on. If overrides are disabled, ask your host to put these directives in the directory configuration instead.

```apache
DirectoryIndex index.html
Options -Indexes
AddType text/javascript .js
AddType application/json .json
AddType text/css .css
AddType font/otf .otf
AddType image/svg+xml .svg
AddType image/png .png
Header set Cache-Control "no-cache"
```

## Nginx

Inside your existing HTTPS server block, set the server-level root to the directory containing dpaint, for example `root /var/www/html;`. Add these locations, validate with `nginx -t` and reload your configuration. Preserve any site-wide security headers when adding location-specific headers.

```nginx
location = /dpaint { return 301 /dpaint/; }
location ^~ /dpaint/ {
    index index.html;
    try_files $uri $uri/ =404;
    types {
        text/html html;
        text/javascript js;
        text/css css;
        application/json json;
        image/png png;
        image/svg+xml svg;
        font/otf otf;
        text/plain txt;
    }
    add_header Cache-Control "no-cache" always;
}
```

Both examples use revalidation for simplicity. You can cache content-hashed assets for longer. Keep revalidation for stable names, especially index.html, manifest.json and sw.js.

## Updates and rollback

- Save drawings to project files before upgrading. The offline cache holds program files. Browser storage is local to your device, browser profile and origin. Keep the same HTTPS origin and install path.
- Keep the previous verified ZIP. Stage and switch the directory atomically where possible. For a file-by-file update, upload new assets first, then manifest.json and index.html, and sw.js last. Keep older hashed resources available during the transition.
- Close all app windows and tabs after saving, then reopen online. Check the build ID and offline status. Close the app, disconnect and reopen it. Draw a line, open a dialog and export a PNG.
- To roll back, restore the previous complete package in the same order. Close all windows and launch again online. Keep backups of projects edited with newer versions.

## Troubleshooting

A blank page usually means a wrong directory, a missing script or a server returning HTML for JavaScript. Check the Network panel for 404s and MIME types. Request a nonexistent URL such as `/dpaint/missing-test.js` and confirm it returns 404. If offline installation fails, check HTTPS, resource integrity, cache headers and proxy rewrites. Click the status and choose **Retry** after correcting the server. Avoid clearing site data until you have exported your work.

## Build your own package

From a clean checkout with Node.js 22.20+ in the 22.x series, run `npm ci`, `npm run build`, then `npm run preview`. Test at http://127.0.0.1:4398/dpaint/. Zip only the contents of dist. For example, in PowerShell run `Compress-Archive -Path .\dist\* -DestinationPath ..\Triumph-Paint-1.0-RC2-server.zip`. A locally rebuilt package can have a different digest and build ID.
