using System.Collections.Generic;
using System.Text.Json.Serialization;
using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.StudioHubs;

public class StudioHubsConfiguration : BasePluginConfiguration
{
    [JsonPropertyName("enablePlugin")]
    public bool EnablePlugin { get; set; } = true;

    [JsonPropertyName("enableStudioHubs")]
    public bool EnableStudioHubs { get; set; } = true;

    [JsonPropertyName("studioHubsCardCount")]
    public int StudioHubsCardCount { get; set; } = 0;

    [JsonPropertyName("studioHubsHoverVideo")]
    public bool StudioHubsHoverVideo { get; set; } = true;

    [JsonPropertyName("studioHubsRandomOrder")]
    public bool StudioHubsRandomOrder { get; set; } = false;

    [JsonPropertyName("studioHubsHideHomeSectionTitle")]
    public bool StudioHubsHideHomeSectionTitle { get; set; } = false;

    [JsonPropertyName("studioHubsInitialHoverPreloadCount")]
    public int StudioHubsInitialHoverPreloadCount { get; set; } = 5;

    [JsonPropertyName("studioHubsPlaceAfter")]
    public string StudioHubsPlaceAfter { get; set; } = "continue watching";

    [JsonPropertyName("studioHubsHomePosition")]
    public string StudioHubsHomePosition { get; set; } = "after-my-media";

    [JsonPropertyName("studioHubsPlaceBefore")]
    public string StudioHubsPlaceBefore { get; set; } = "recently added,latest,recent";

    [JsonPropertyName("studioHubVideoEntries")]
    public List<StudioHubVideoEntry> StudioHubVideoEntries { get; set; } = new();

    [JsonPropertyName("studioHubManualEntries")]
    public List<StudioHubManualEntry> StudioHubManualEntries { get; set; } = new();

    [JsonPropertyName("studioHubVisibilityEntries")]
    public List<StudioHubVisibilityEntry> StudioHubVisibilityEntries { get; set; } = new();

    [JsonPropertyName("studioHubsEnabledStudios")]
    public List<string> StudioHubsEnabledStudios { get; set; } = new();

    [JsonPropertyName("studioHubsStudioOrder")]
    public List<string> StudioHubsStudioOrder { get; set; } = new();

    [JsonPropertyName("studioHubsCustomStudios")]
    public List<string> StudioHubsCustomStudios { get; set; } = new();

    [JsonPropertyName("studioHubCustomStudioImageEntries")]
    public List<StudioHubCustomStudioImageEntry> StudioHubCustomStudioImageEntries { get; set; } = new();

    [JsonPropertyName("studioHubAliases")]
    public List<StudioHubAliasEntry> StudioHubAliases { get; set; } = new();

    [JsonPropertyName("studioHubAliasesConfigured")]
    public bool StudioHubAliasesConfigured { get; set; }

    public static List<StudioHubAliasEntry> CreateDefaultAliases() => new()
    {
        new() { Name = "Marvel Studios", Aliases = new() { "marvel", "marvel entertainment", "marvel studios llc" } },
        new() { Name = "Pixar", Aliases = new() { "pixar animation studios", "disney pixar" } },
        new() { Name = "Walt Disney Pictures", Aliases = new() { "walt disney pictures", "walt disney animation studios", "walt disney studios motion pictures" } },
        new() { Name = "Disney+", Aliases = new() { "disney plus", "disney+ originals", "disney plus originals" } },
        new() { Name = "Apple TV+", Aliases = new() { "apple tv", "apple tv plus", "apple original", "apple originals", "apple tv+ originals", "apple studios" } },
        new() { Name = "DC", Aliases = new() { "dc entertainment", "dc studios" } },
        new() { Name = "Fox", Aliases = new() { "20th century fox", "20th century studios", "twentieth century fox", "twentieth century studios", "fox searchlight pictures", "searchlight pictures" } },
        new() { Name = "Warner Bros. Pictures", Aliases = new() { "warner bros", "warner bros.", "warner brothers" } },
        new() { Name = "Lucasfilm Ltd.", Aliases = new() { "lucasfilm", "lucasfilm ltd" } },
        new() { Name = "Columbia Pictures", Aliases = new() { "columbia", "columbia pictures industries" } },
        new() { Name = "Paramount Pictures", Aliases = new() { "paramount", "paramount pictures corporation" } },
        new() { Name = "MGM Studios", Aliases = new() { "mgm", "metro goldwyn mayer", "metro-goldwyn-mayer", "metro-goldwyn-mayer studios", "amazon mgm studios" } },
        new() { Name = "Sony Pictures", Aliases = new() { "sony", "sony pictures entertainment", "sony pictures classics", "sony pictures animation", "sony pictures television" } },
        new() { Name = "DreamWorks Animation", Aliases = new() { "dreamworks", "dreamworks pictures" } },
        new() { Name = "Amazon Prime", Aliases = new() { "amazon studios", "prime video", "amazon prime video", "amazon mgm studios" } },
        new() { Name = "Lionsgate", Aliases = new() { "lions gate", "lions gate entertainment", "lions gate entertainment corp", "lions gate films" } },
        new() { Name = "A24", Aliases = new() { "a24 films", "a24 film" } },
        new() { Name = "Blumhouse Productions", Aliases = new() { "blumhouse", "blumhouse production" } },
        new() { Name = "Blue Sky Studios", Aliases = new() { "blue sky", "blue sky animation", "blue sky films" } },
        new() { Name = "Studio Ghibli", Aliases = new() { "ghibli" } },
        new() { Name = "Hulu", Aliases = new() { "hulu originals" } },
        new() { Name = "New Line Cinema", Aliases = new() { "new line", "new line productions", "newline cinema" } },
        new() { Name = "Happy Madison Productions", Aliases = new() { "happy madison", "happy madison productions llc", "happy madison inc" } },
        new() { Name = "Legendary Pictures", Aliases = new() { "legendary", "legendary entertainment", "legendary television" } }
    };
}

public class StudioHubAliasEntry
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("aliases")]
    public List<string> Aliases { get; set; } = new();
}

public class StudioHubVideoEntry
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("fileName")]
    public string FileName { get; set; } = string.Empty;

    [JsonPropertyName("updatedAtUtc")]
    public long UpdatedAtUtc { get; set; }

    [JsonPropertyName("updatedBy")]
    public string? UpdatedBy { get; set; }

    [JsonPropertyName("updatedByUserId")]
    public string? UpdatedByUserId { get; set; }
}

public class StudioHubCustomStudioImageEntry
{
    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("fileName")]
    public string FileName { get; set; } = string.Empty;

    [JsonPropertyName("updatedAtUtc")]
    public long UpdatedAtUtc { get; set; }
}

public class StudioHubManualEntry
{
    [JsonPropertyName("studioId")]
    public string StudioId { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("logoFileName")]
    public string? LogoFileName { get; set; }

    [JsonPropertyName("addedAtUtc")]
    public long AddedAtUtc { get; set; }

    [JsonPropertyName("updatedAtUtc")]
    public long UpdatedAtUtc { get; set; }

    [JsonPropertyName("addedBy")]
    public string? AddedBy { get; set; }

    [JsonPropertyName("addedByUserId")]
    public string? AddedByUserId { get; set; }
}

public class StudioHubVisibilityEntry
{
    [JsonPropertyName("userId")]
    public string UserId { get; set; } = string.Empty;

    [JsonPropertyName("userName")]
    public string? UserName { get; set; }

    [JsonPropertyName("profile")]
    public string Profile { get; set; } = "desktop";

    [JsonPropertyName("hiddenNames")]
    public List<string> HiddenNames { get; set; } = new();

    [JsonPropertyName("orderNames")]
    public List<string> OrderNames { get; set; } = new();

    [JsonPropertyName("updatedAtUtc")]
    public long UpdatedAtUtc { get; set; }
}
