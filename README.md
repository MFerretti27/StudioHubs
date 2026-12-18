<p align="center">
  <img src="Resources/studiohubs/StudioHubs.png" alt="Studio Hubs logo" width="100%">
</p>

<h1 align="center">Studio Hubs</h1>

<p align="center">Browse your Jellyfin library by studio with customizable Home screen cards.</p>

<p align="center">
  <img src="https://img.shields.io/badge/Jellyfin-12.4-AA5CC3?logo=jellyfin&amp;logoColor=white&amp;labelColor=black" alt="Targets Jellyfin 12.4">
  <img src="https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&amp;logoColor=white&amp;labelColor=black" alt="Built for .NET 10">
  <a href="https://github.com/MFerretti27/StudioHubs/releases"><img src="https://img.shields.io/github/downloads/MFerretti27/StudioHubs/total?label=downloads&amp;logo=github&amp;labelColor=black&amp;color=00B3A4" alt="Total GitHub release downloads"></a>
  <a href="https://github.com/MFerretti27/StudioHubs/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/MFerretti27/StudioHubs/build.yml?branch=main&amp;label=checks&amp;logo=github&amp;labelColor=black" alt="Checks on main"></a>
  <a href="https://github.com/MFerretti27/StudioHubs/commits/main/"><img src="https://img.shields.io/github/last-commit/MFerretti27/StudioHubs/main?label=updated&amp;labelColor=black&amp;color=00A4DC" alt="Last commit on main"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/MFerretti27/StudioHubs?label=license&amp;labelColor=black" alt="MIT license"></a>
  <a href="https://github.com/MFerretti27/StudioHubs/issues"><img src="https://img.shields.io/github/issues/MFerretti27/StudioHubs?label=issues&amp;logo=github&amp;labelColor=black" alt="Open GitHub issues"></a>
  <a href="https://github.com/MFerretti27/StudioHubs/stargazers"><img src="https://img.shields.io/github/stars/MFerretti27/StudioHubs?label=stars&amp;logo=github&amp;labelColor=black" alt="GitHub stars"></a>
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#highlights">Highlights</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#settings">Settings</a> ·
  <a href="#development">Development</a>
</p>

Studio Hubs is a Jellyfin plugin that adds a configurable row of studio cards to the Home screen. Select a studio to browse the movies and shows associated with it in your library.

Administrators can manage which studios appear and their order. Custom studios can have their own card image and hover video; if no image is uploaded, the studio name is centered on the card.

This plugin was extracted from the Studio Hubs functionality in [G-grbz/Jellyfin-MonWUI-Plugin](https://github.com/G-grbz/Jellyfin-MonWUI-Plugin) and focuses on Studio Hubs behavior.

- Targets .NET 10 and Jellyfin 12.4 (plugin ABI 12.4.0.0).

## Highlights

- Studio cards on the Jellyfin Home screen, populated from each item's **Studios** metadata.
- Admin-managed studio visibility and drag-and-drop ordering.
- Custom studio cards with optional PNG artwork and hover videos.
- Configurable Home row placement and optional randomized studio order.

## Install

1. Open **Dashboard > Plugins > Repositories** in Jellyfin.
2. Add a repository with this URL:

   ```text
   https://raw.githubusercontent.com/MFerretti27/JellyfinPluginManifest/main/manifest.json
   ```

3. Open **Catalog**, find **Studio Hubs**, and install it.
4. Restart Jellyfin, refresh Jellyfin Web, and open Home.
5. Open **Dashboard > Plugins > Studio Hubs** to configure it.

## Screenshots

https://github.com/user-attachments/assets/2c126286-2a56-4e2f-aa46-17cf4cd3f631

![Studio Hubs Home screen showing the studio cards](https://github.com/user-attachments/assets/638306ae-96ad-40dd-8384-2f5206aa796a)

## Settings

Open **Dashboard → Plugins → Studio Hubs**. The settings include:

- Enable or disable hover videos.
- Randomize studio order on each Home visit.
- Choose where the Studio Hubs row appears for all users.

### Studio management

Studio management is global and administrator-only. You can:

- Add custom studio cards using the studio name found in your media item's **Studios** metadata.
- Enable or disable studios and reorder them by dragging them in the list.
- Upload or replace an MP4, WebM, M4V, or MOV hover video (up to 500 MB) for a custom studio.
- Upload or remove a PNG card image (up to 10 MB) for a custom studio.
- Remove a custom studio and its associated uploaded assets.
- Edit studio aliases in **Studio Aliases** to group alternate metadata names under a card, including custom cards. Each studio supports 1 to 20 aliases.

If a custom studio has no uploaded image, its name is centered on the card. When no explicit enabled-studio list has been saved, all studios are enabled by default.

Select a studio to expand its alias editor, enter one alias per line, and save. For example, `Pixar Animation Studios` can be an alias for `Pixar`. Matching is case-insensitive, each studio needs at least one alias, and the card name always matches itself. Add studios in **Studio Management**; new custom studios start with their name as an alias. Refresh Home after saving.

### Home row placement

Choose **At top of Home** or **At bottom of Home**, or place Studio Hubs after **My Media**, **Continue Watching**, **Latest Media**, **Next Up**, **Continue Listening**, **Continue Reading**, **Live TV**, or **Active Recordings**. Section matching uses Jellyfin's translated titles when available.

The default placement is after **My Media**. If the selected section is missing from a user's Home, Studio Hubs appears at the top of Home.

This replaces the old free-text placement setting. Existing installations default to **After My Media**; select a new position in settings to override it. Legacy placement fields are retained for compatibility but no longer control the row.

## Studio metadata

Studio Hubs groups your library by the **Studios** field on each item's metadata. To add or correct a studio:

1. Open the item in Jellyfin and select the pencil (**Edit Metadata**) icon.
2. Find the **Studios** field.
3. Add the studio card's name or a configured alias (for example, `Pixar` or `Pixar Animation Studios`). Matching is case-insensitive; aliases can be edited in Studio Aliases.
4. Save the metadata. Refresh Home to see the change.

## Development

Build and package locally without creating a release:

```sh
bash scripts/build-local.sh
```

The script publishes the plugin, checks required files, creates a ZIP, and verifies its contents. By default, it writes the installable package to `dist/local/StudioHubs-v<version>.zip`.

For API endpoints, package contents, and release workflow details, see [Developer Notes](docs/DEVELOPER.md).

## Recommended plugins

- [DailySpotlight](https://github.com/MFerretti27/DailySpotlight)
- [HomeFusion](https://github.com/MFerretti27/HomeFusion)
- [Jellyfin Enhanced Search](https://github.com/MFerretti27/JellyfinEnhancedSearch)
- [Jellyfin Enhanced](https://github.com/n00bcodr/Jellyfin-Enhanced)
- [Discord Notifier](https://github.com/cedev-1/jellyfin-plugin-DiscordNotifier)
- Browse more community projects in [Awesome Jellyfin](https://github.com/awesome-jellyfin/awesome-jellyfin)

## Acknowledgments

- **Jellyfin Team** — for the media server platform.
- **MONWUI** — for the original Studio Hubs implementation and inspiration. (Deprecated Repo)

## Support

- **Issues:** [GitHub Issues](../../issues)
- **Community:** [Jellyfin Forums](https://forum.jellyfin.org/)

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
