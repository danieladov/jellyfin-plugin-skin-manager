<h1 align="center">Jellyfin Skin Manager Plugin</h1>
<h3 align="center">Part of the <a href="https://jellyfin.org">Jellyfin Project</a></h3>

<p align="center">
Jellyfin Skin Manager lets you browse, customize, live-preview, import/export, and apply CSS skins directly from the Jellyfin dashboard.
</p>

## Features

- **Preset Browser**: Search skins by name, author, or tag, and filter by source or Jellyfin UI compatibility (`Modern UI`, `Legacy UI`, server version).
- **Live Customization & Preview**: Tune colors, fonts, sliders, checkboxes, selectors, and custom CSS while watching changes update live in an embedded preview (with fullscreen toggle via button or `F`).
- **Library (Import / Export & Custom Sources)**:
  - Export your current skin setup to shareable JSON and import community skins from files or pasted JSON.
  - Subscribe to third-party skin manifest URLs alongside the official catalog (with automatic remote → cache → bundled backup fallback).
- **History & Custom CSS Backup**: Automatically saves applied skin snapshots and backs up any pre-existing custom CSS before overwriting it, so you can restore either at any time.

## Install Process

### From Repository
1. In Jellyfin, go to **Dashboard -> Plugins -> Manage Repositories -> New Repository** and paste:
   ```
   https://raw.githubusercontent.com/danieladov/JellyfinPluginManifest/master/manifest.json
   ```
2. Go to **All** and search for **Skin Manager**.
3. Click **Install**.
4. Restart Jellyfin.

### From `.zip` file
1. Download the `.zip` file from the Releases page.
2. Extract it and place `Jellyfin.Plugin.SkinManager.dll` in `plugins/SkinManager` under your Jellyfin program data directory (or portable data directory).
3. Restart Jellyfin.

## User Guide
1. Open **Dashboard -> Plugins -> Skin Manager** (or **Skin Manager** from the sidebar).
2. Pick a skin in the **Presets** tab, then switch to **Customize** to adjust options and preview changes live.
3. Click **Apply Skin** to save the generated CSS to Jellyfin's branding configuration.
4. Use the **Library** tab to import/manage skins and manifest sources, and **History** to restore previous setups or custom CSS backups.

## Build Process
1. Clone this repository.
2. Ensure you have the **.NET 10.0 SDK** installed (targets Jellyfin 12).
3. Publish the plugin:
   ```sh
   dotnet publish Jellyfin.Plugin.SkinManager/Jellyfin.Plugin.SkinManager.csproj --configuration Release --output bin
   ```
4. Copy `bin/Jellyfin.Plugin.SkinManager.dll` into `plugins/SkinManager` under your Jellyfin data directory and restart Jellyfin.

## Using with a Reverse Proxy
When using an Nginx reverse proxy config with a strict `Content-Security-Policy` (from the [Jellyfin docs](https://jellyfin.org/docs/general/networking/nginx.html)), external theme stylesheets, preview images, or fonts may be blocked unless their domains (such as `cdn.jsdelivr.net`, `raw.githubusercontent.com`, or font CDNs) are allowed in your CSP directives.

## Manifest JSON Format

Third-party manifest sources and custom skins use the following JSON structure:

```json
{
  "name": "My Skin Catalog",
  "description": "Optional catalog description",
  "skins": [
    {
      "name": "Example Skin",
      "author": "Author Name",
      "description": "Short description of the skin.",
      "version": "1.0.0",
      "compatibility": {
        "minVersion": "10.11",
        "testedUpTo": "12",
        "layouts": ["modern", "legacy"],
        "status": "verified",
        "note": "Optional compatibility note"
      },
      "tags": ["dark", "minimal"],
      "sourceUrl": "https://github.com/example/skin",
      "css": "@import url('https://cdn.jsdelivr.net/gh/example/skin@main/theme.css');",
      "previews": [
        { "name": "Home", "url": "https://example.com/preview-home.png" }
      ],
      "categories": [
        {
          "name": "Theme Variables",
          "controls": [
            {
              "type": "color",
              "label": "Accent Color",
              "description": "Primary accent color.",
              "default": "#00a4dc",
              "css": ":root { --accent: %value%; }"
            }
          ]
        }
      ]
    }
  ]
}
```

### Supported Control Types
`%value%` in a control's `css` string is replaced by the selected value. All `@import` rules are automatically hoisted to the top of the generated CSS.

- `select`: dropdown with `options` (`[{ "label": "...", "value": "..." }]`) and `default`.
- `checkbox`: boolean toggle (`default: true | false`). Emits `css` when checked (or substitutes `%value%` with `true`/`false` if present).
- `color`: color picker (`default`: hex/rgba string).
- `slider`: range slider (`min`, `max`, optional `step`, `default`).
- `number`: numeric input (`min`, `max`, optional `step`, `default`).
- `fontPicker`: font selector (`default`, optional `previewText`).
- `textarea`: multi-line text/CSS input (`default`).
