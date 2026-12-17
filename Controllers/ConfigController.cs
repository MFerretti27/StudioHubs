using System;
using System.Linq;
using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Controller.Library;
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
}

[ApiController]
[Route("StudioHubs/config")]
[Route("Plugins/StudioHubs/config")]
public sealed class ConfigController : ControllerBase
{
    private readonly IUserManager _users;

    public ConfigController(IUserManager users)
    {
        _users = users;
    }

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
                cfg.StudioHubCustomStudioImageEntries
            }
        });
    }

    [HttpPost]
    public IActionResult Update([FromBody] StudioHubsConfigUpdateDto? incoming)
    {
        var user = TryGetRequestUser();
        if (user.Result is not null)
        {
            return user.Result;
        }

        if (!IsAdminUser(user.User))
        {
            return StatusCode(403, new { ok = false, error = "Admin required." });
        }

        var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
        var cfg = plugin.Configuration;

        if (incoming?.StudioHubsHomePosition is not null)
        {
            var position = incoming.StudioHubsHomePosition.Trim().ToLowerInvariant();
            if (position is not ("top" or "after-my-media" or "after-continue-watching" or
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
                cfg.StudioHubCustomStudioImageEntries
            }
        });
    }

    private (User? User, IActionResult? Result) TryGetRequestUser()
    {
        if (!TryGetRequestUserId(out var userId))
        {
            return (null, Unauthorized(new { ok = false, error = "X-Emby-UserId required." }));
        }

        var user = _users.GetUserById(userId);
        if (user is null)
        {
            return (null, Unauthorized(new { ok = false, error = "User not found." }));
        }

        return (user, null);
    }

    private bool TryGetRequestUserId(out Guid userId)
    {
        var userIdHeader =
            Request.Headers["X-Emby-UserId"].FirstOrDefault() ??
            Request.Headers["X-MediaBrowser-UserId"].FirstOrDefault();

        return Guid.TryParse(userIdHeader, out userId) && userId != Guid.Empty;
    }

    private static bool IsAdminUser(User? user)
    {
        if (user is null)
        {
            return false;
        }

        return user.Permissions.Any(permission =>
            permission.Kind == PermissionKind.IsAdministrator && permission.Value);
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
