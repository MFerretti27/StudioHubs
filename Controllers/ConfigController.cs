using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.StudioHubs.Controllers;

public sealed class StudioHubsConfigUpdateDto
{
    public bool? EnablePlugin { get; set; }
    public bool? EnableStudioHubs { get; set; }
    public int? StudioHubsCardCount { get; set; }
    public bool? StudioHubsHoverVideo { get; set; }
    public bool? StudioHubsRandomOrder { get; set; }
    public bool? StudioHubsHideHomeSectionTitle { get; set; }
    public int? StudioHubsInitialHoverPreloadCount { get; set; }
    public string? StudioHubsHomePosition { get; set; }
    public string? StudioHubsPlaceAfter { get; set; }
    public string? StudioHubsPlaceBefore { get; set; }
    public List<StudioHubAliasEntry>? StudioHubAliases { get; set; }
}

[ApiController]
[Route("StudioHubs/config")]
[Route("Plugins/StudioHubs/config")]
public sealed class ConfigController : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public IActionResult Get()
    {
        var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
        var cfg = plugin.Configuration;

        NoCache();
        return Ok(new
        {
            ok = true,
            config = new
            {
                cfg.EnablePlugin,
                cfg.EnableStudioHubs,
                cfg.StudioHubsCardCount,
                cfg.StudioHubsHoverVideo,
                cfg.StudioHubsRandomOrder,
                cfg.StudioHubsHideHomeSectionTitle,
                cfg.StudioHubsInitialHoverPreloadCount,
                cfg.StudioHubsHomePosition,
                cfg.StudioHubsPlaceAfter,
                cfg.StudioHubsPlaceBefore,
                cfg.StudioHubsCustomStudios,
                cfg.StudioHubsEnabledStudios,
                cfg.StudioHubsStudioOrder,
                cfg.StudioHubCustomStudioImageEntries,
                StudioHubAliases = GetManagedAliases(cfg)
            }
        });
    }

    [HttpPost]
    [Authorize(Policy = "RequiresElevation")]
    public IActionResult Update([FromBody] StudioHubsConfigUpdateDto? incoming)
    {
        var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
        var cfg = plugin.Configuration;

        List<StudioHubAliasEntry>? normalizedAliases = null;
        if (incoming?.StudioHubAliases is not null)
        {
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var managedNames = new HashSet<string>(StudioHubsController.BuildAvailableManagedStudioNames(cfg), StringComparer.OrdinalIgnoreCase);
            foreach (var entry in incoming.StudioHubAliases)
            {
                if (entry is null || string.IsNullOrWhiteSpace(entry.Name) || entry.Name.Trim().Length > 100 ||
                    !names.Add(entry.Name.Trim()) || entry.Aliases is null || entry.Aliases.Count == 0 ||
                    entry.Aliases.Any(alias => string.IsNullOrWhiteSpace(alias) || alias.Trim().Length > 100))
                {
                    return BadRequest(new { ok = false, error = "Studio names must be unique and each studio must have at least one alias. Names and aliases must be 1 to 100 characters." });
                }

                if (!managedNames.Contains(entry.Name.Trim()))
                {
                    return BadRequest(new { ok = false, error = "Aliases can only be saved for managed studios. Reload the page and try again." });
                }

                if (entry.Aliases.Count > 20)
                {
                    return BadRequest(new { ok = false, error = "Each studio can have at most 20 aliases." });
                }
            }

            normalizedAliases = incoming.StudioHubAliases.Select(entry => new StudioHubAliasEntry
            {
                Name = entry.Name.Trim(),
                Aliases = entry.Aliases.Select(alias => alias.Trim()).Distinct(StringComparer.OrdinalIgnoreCase).ToList()
            }).ToList();
        }

        if (incoming?.StudioHubsHomePosition is not null)
        {
            var position = incoming.StudioHubsHomePosition.Trim().ToLowerInvariant();
            if (position is not ("top" or "bottom" or "after-my-media" or "after-continue-watching" or
                "after-latest-media" or "after-next-up" or "after-continue-listening" or
                "after-continue-reading" or "after-live-tv" or "after-active-recordings"))
            {
                return BadRequest(new { ok = false, error = "Invalid Home row position." });
            }

            cfg.StudioHubsHomePosition = position;
        }

        if (incoming?.EnablePlugin is bool enablePlugin)
        {
            cfg.EnablePlugin = enablePlugin;
        }

        if (incoming?.EnableStudioHubs is bool enableStudioHubs)
        {
            cfg.EnableStudioHubs = enableStudioHubs;
        }

        if (incoming?.StudioHubsCardCount is int cardCount)
        {
            cfg.StudioHubsCardCount = Math.Clamp(cardCount, 0, 500);
        }

        if (incoming?.StudioHubsHoverVideo is bool hover)
        {
            cfg.StudioHubsHoverVideo = hover;
        }

        if (incoming?.StudioHubsRandomOrder is bool randomOrder)
        {
            cfg.StudioHubsRandomOrder = randomOrder;
        }

        if (incoming?.StudioHubsHideHomeSectionTitle is bool hideHomeSectionTitle)
        {
            cfg.StudioHubsHideHomeSectionTitle = hideHomeSectionTitle;
        }

        if (incoming?.StudioHubsInitialHoverPreloadCount is int preloadCount)
        {
            cfg.StudioHubsInitialHoverPreloadCount = Math.Clamp(preloadCount, 0, 24);
        }

        if (incoming?.StudioHubsPlaceAfter is not null)
        {
            cfg.StudioHubsPlaceAfter = NormalizeKeywordCsv(incoming.StudioHubsPlaceAfter);
        }

        if (incoming?.StudioHubsPlaceBefore is not null)
        {
            cfg.StudioHubsPlaceBefore = NormalizeKeywordCsv(incoming.StudioHubsPlaceBefore);
        }

        if (normalizedAliases is not null)
        {
            cfg.StudioHubAliases = normalizedAliases;
            cfg.StudioHubAliasesConfigured = true;
        }

        plugin.UpdateConfiguration(cfg);

        NoCache();
        return Ok(new
        {
            ok = true,
            config = new
            {
                cfg.EnablePlugin,
                cfg.EnableStudioHubs,
                cfg.StudioHubsCardCount,
                cfg.StudioHubsHoverVideo,
                cfg.StudioHubsRandomOrder,
                cfg.StudioHubsHideHomeSectionTitle,
                cfg.StudioHubsInitialHoverPreloadCount,
                cfg.StudioHubsHomePosition,
                cfg.StudioHubsPlaceAfter,
                cfg.StudioHubsPlaceBefore,
                cfg.StudioHubsCustomStudios,
                cfg.StudioHubCustomStudioImageEntries,
                StudioHubAliases = GetManagedAliases(cfg)
            }
        });
    }

    private static List<StudioHubAliasEntry> GetManagedAliases(StudioHubsConfiguration cfg)
    {
        var stored = cfg.StudioHubAliasesConfigured ? cfg.StudioHubAliases : StudioHubsConfiguration.CreateDefaultAliases();
        return StudioHubsController.BuildAvailableManagedStudioNames(cfg).Select(name =>
        {
            var entry = stored?.FirstOrDefault(item => string.Equals(item?.Name, name, StringComparison.OrdinalIgnoreCase));
            return new StudioHubAliasEntry
            {
                Name = name,
                Aliases = entry?.Aliases is { Count: > 0 } aliases ? aliases.ToList() : new List<string> { name }
            };
        }).ToList();
    }

    private void NoCache()
    {
        Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
        Response.Headers["Pragma"] = "no-cache";
        Response.Headers["Expires"] = "0";
    }

    private static string NormalizeKeywordCsv(string value)
    {
        var parts = (value ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(part => !string.IsNullOrWhiteSpace(part))
            .Take(30)
            .ToArray();

        return string.Join(",", parts);
    }
}
