using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Jellyfin.Plugin.StudioHubs;
using Jellyfin.Database.Implementations.Entities;
using Jellyfin.Database.Implementations.Enums;
using MediaBrowser.Controller.Library;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using IOFile = System.IO.File;

namespace Jellyfin.Plugin.StudioHubs.Controllers
{
    [ApiController]
    [Route("StudioHubs/studio-hubs")]
    [Route("Plugins/StudioHubs/studio-hubs")]
    public class StudioHubsController : ControllerBase
    {
        private static readonly string[] AllowedVideoExtensions = { ".mp4", ".webm", ".m4v", ".mov" };
        private static readonly string[] AllowedLogoExtensions = { ".png", ".webp", ".svg", ".jpg", ".jpeg" };
        private static readonly byte[] PngSignature = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        private static readonly object StudioAssetLock = new();
        private const long MaxStudioHubVideoBytes = 500 * 1024 * 1024;
        private const long MultipartRequestOverheadBytes = 64 * 1024;
        private const long MaxCustomStudioImageBytes = 10 * 1024 * 1024;
        private static readonly string[] DefaultStudioHubNames =
        {
            "Marvel Studios",
            "Pixar",
            "Walt Disney Pictures",
            "Disney+",
            "Apple TV+",
            "DC",
            "Fox",
            "Warner Bros. Pictures",
            "Lucasfilm Ltd.",
            "Columbia Pictures",
            "Paramount Pictures",
            "Netflix",
            "DreamWorks Animation"
        };
        private static readonly string[] BuiltInManagedStudioNames =
        {
            "Netflix",
            "Disney+",
            "Apple TV+",
            "DC",
            "Marvel Studios",
            "Pixar",
            "Walt Disney Pictures",
            "Warner Bros. Pictures",
            "Lucasfilm Ltd.",
            "Columbia Pictures",
            "Paramount Pictures",
            "MGM Studios",
            "Sony Pictures",
            "DreamWorks Animation",
            "Lionsgate",
            "Amazon Prime",
            "Fox",
            "Universal",
            "A24",
            "Blumhouse Productions",
            "Blue Sky Studios",
            "Studio Ghibli",
            "Hulu",
            "New Line Cinema",
            "Happy Madison Productions",
            "Legendary Pictures"
        };
        private readonly IUserManager _users;

        public StudioHubsController(IUserManager users)
        {
            _users = users;
        }

        public sealed class ManualCollectionRequest
        {
            public string? StudioId { get; set; }
            public string? Name { get; set; }
        }

        public sealed class VisibilityRequest
        {
            public string? Profile { get; set; }
            public List<string>? HiddenNames { get; set; }
            public List<string>? OrderNames { get; set; }
        }

        [HttpGet("visibility")]
        public IActionResult GetVisibility([FromQuery] string? profile = null)
        {
            var userCheck = TryGetRequestUser();
            if (userCheck.Result is not null)
            {
                var anonymousProfile = NormalizeProfile(profile);
                NoCache();
                return Ok(new
                {
                    ok = true,
                    profile = anonymousProfile,
                    userId = string.Empty,
                    hiddenNames = Array.Empty<string>(),
                    orderNames = Array.Empty<string>(),
                    updatedAtUtc = 0L,
                    anonymous = true
                });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            cfg.StudioHubVisibilityEntries ??= new();
            if (SanitizeStudioHubVisibilityEntries(cfg))
            {
                plugin.UpdateConfiguration(cfg);
            }

            var prof = NormalizeProfile(profile);
            var userId = userCheck.UserId.ToString("D");
            var entry = cfg.StudioHubVisibilityEntries.FirstOrDefault(item =>
                string.Equals(item?.UserId, userId, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(NormalizeProfile(item?.Profile), prof, StringComparison.OrdinalIgnoreCase));

            var hiddenNames = NormalizeHiddenNames(entry?.HiddenNames);
            var orderNames = NormalizeHiddenNames(entry?.OrderNames);

            NoCache();
            return Ok(new
            {
                ok = true,
                profile = prof,
                userId,
                hiddenNames,
                orderNames,
                updatedAtUtc = entry?.UpdatedAtUtc ?? 0L
            });
        }

        [HttpPost("visibility")]
        public IActionResult SaveVisibility([FromBody] VisibilityRequest? request, [FromQuery] string? profile = null)
        {
            var userCheck = TryGetRequestUser();
            if (userCheck.Result is not null)
            {
                return userCheck.Result;
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            cfg.StudioHubVisibilityEntries ??= new();
            var visibilitySanitized = SanitizeStudioHubVisibilityEntries(cfg);
            var allowedNames = BuildAllowedStudioHubNameSet(cfg);

            var prof = NormalizeProfile(request?.Profile ?? profile);
            var userId = userCheck.UserId.ToString("D");
            var existing = cfg.StudioHubVisibilityEntries.FirstOrDefault(item =>
                string.Equals(item?.UserId, userId, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(NormalizeProfile(item?.Profile), prof, StringComparison.OrdinalIgnoreCase));

            var hiddenNames = request?.HiddenNames is null
                ? SanitizeVisibilityNames(existing?.HiddenNames, allowedNames)
                : SanitizeVisibilityNames(request.HiddenNames, allowedNames);
            var orderNames = request?.OrderNames is null
                ? SanitizeVisibilityNames(existing?.OrderNames, allowedNames)
                : SanitizeVisibilityNames(request.OrderNames, allowedNames);
            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();

            cfg.StudioHubVisibilityEntries = cfg.StudioHubVisibilityEntries
                .Where(item =>
                    !(string.Equals(item?.UserId, userId, StringComparison.OrdinalIgnoreCase) &&
                      string.Equals(NormalizeProfile(item?.Profile), prof, StringComparison.OrdinalIgnoreCase)))
                .ToList();

            if (hiddenNames.Count > 0 || orderNames.Count > 0)
            {
                cfg.StudioHubVisibilityEntries.Add(new StudioHubVisibilityEntry
                {
                    UserId = userId,
                    UserName = userCheck.User?.Username,
                    Profile = prof,
                    HiddenNames = hiddenNames,
                    OrderNames = orderNames,
                    UpdatedAtUtc = now
                });
            }

            cfg.StudioHubVisibilityEntries = cfg.StudioHubVisibilityEntries
                .Where(item => !string.IsNullOrWhiteSpace(item?.UserId))
                .GroupBy(
                    item => $"{item!.UserId}|{NormalizeProfile(item.Profile)}",
                    StringComparer.OrdinalIgnoreCase)
                .Select(group => group.OrderByDescending(item => item?.UpdatedAtUtc ?? 0L).First())
                .OrderBy(item => item?.UserId, StringComparer.OrdinalIgnoreCase)
                .ThenBy(item => NormalizeProfile(item?.Profile), StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (visibilitySanitized || hiddenNames.Count > 0 || orderNames.Count > 0 || existing is not null)
            {
                plugin.UpdateConfiguration(cfg);
            }

            NoCache();
            return Ok(new
            {
                ok = true,
                profile = prof,
                userId,
                hiddenNames,
                orderNames,
                updatedAtUtc = now
            });
        }

        [HttpPost("collection")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult AddCollection([FromBody] ManualCollectionRequest? request)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }
            var adminUser = adminCheck.User ?? throw new InvalidOperationException("Admin user not available.");

            var studioId = NormalizeId(request?.StudioId);
            var cleanName = NormalizeCollectionName(request?.Name);
            if (string.IsNullOrWhiteSpace(studioId) || string.IsNullOrWhiteSpace(cleanName))
            {
                return BadRequest(new { ok = false, error = "StudioId ve başlık gerekli." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            cfg.StudioHubManualEntries ??= new();

            var existingById = cfg.StudioHubManualEntries.FirstOrDefault(entry => IdEquals(entry?.StudioId, studioId));
            if (existingById is not null)
            {
              existingById.Name = cleanName;
              existingById.UpdatedAtUtc = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
              plugin.UpdateConfiguration(cfg);
              NoCache();
              return Ok(new { ok = true, entry = existingById, entries = cfg.StudioHubManualEntries });
            }

            var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            var entry = new StudioHubManualEntry
            {
                StudioId = studioId,
                Name = cleanName,
                AddedAtUtc = now,
                UpdatedAtUtc = now,
                AddedBy = adminUser.Username,
                AddedByUserId = adminCheck.UserId.ToString("D")
            };

            cfg.StudioHubManualEntries.Add(entry);
            cfg.StudioHubManualEntries = cfg.StudioHubManualEntries
                .OrderBy(x => NormalizeCollectionName(x?.Name), StringComparer.OrdinalIgnoreCase)
                .ToList();
            plugin.UpdateConfiguration(cfg);

            NoCache();
            return Ok(new { ok = true, entry, entries = cfg.StudioHubManualEntries });
        }

        [HttpGet("collection")]
        public IActionResult GetCollections()
        {
            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            SanitizeAndSaveStudioHubAssets(plugin, cfg);

            NoCache();
            return Ok(new
            {
                ok = true,
                entries = cfg.StudioHubManualEntries
            });
        }

        [HttpDelete("collection")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult DeleteCollection([FromQuery] string? studioId)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var cleanStudioId = NormalizeId(studioId);
            if (string.IsNullOrWhiteSpace(cleanStudioId))
            {
                return BadRequest(new { ok = false, error = "StudioId gerekli." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                cfg.StudioHubManualEntries ??= new();
                cfg.StudioHubVideoEntries ??= new();

                var existing = cfg.StudioHubManualEntries.FirstOrDefault(entry => IdEquals(entry?.StudioId, cleanStudioId));
                if (existing is null)
                {
                    return NotFound(new { ok = false, error = "Manuel koleksiyon bulunamadı." });
                }

                var logosDir = plugin.GetStorageDirectory("studio-hub-logos");
                DeleteLooseFile(logosDir, existing.LogoFileName);

                var videoEntry = cfg.StudioHubVideoEntries.FirstOrDefault(entry => NameEquals(entry?.Name, existing.Name));
                if (videoEntry is not null)
                {
                    DeleteLooseFile(plugin.GetStorageDirectory("studio-hub-videos"), videoEntry.FileName);
                    cfg.StudioHubVideoEntries.Remove(videoEntry);
                }

                RemoveCollectionNameFromVisibilityEntries(cfg, existing.Name);
                cfg.StudioHubManualEntries.Remove(existing);
                plugin.UpdateConfiguration(cfg);

                NoCache();
                return Ok(new
                {
                    ok = true,
                    manualEntries = cfg.StudioHubManualEntries,
                    videoEntries = cfg.StudioHubVideoEntries
                });
            }
        }

        [HttpPost("logo")]
        public async Task<IActionResult> UploadLogo([FromForm] string? studioId, [FromForm] IFormFile? file, CancellationToken ct)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var cleanStudioId = NormalizeId(studioId);
            if (string.IsNullOrWhiteSpace(cleanStudioId))
            {
                return BadRequest(new { ok = false, error = "StudioId gerekli." });
            }

            if (file is null || file.Length <= 0)
            {
                return BadRequest(new { ok = false, error = "Yüklenecek logo gerekli." });
            }

            var ext = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(ext) || !AllowedLogoExtensions.Contains(ext, StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest(new { ok = false, error = "Sadece png, webp, svg, jpg veya jpeg logo kabul edilir." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            cfg.StudioHubManualEntries ??= new();

            var entry = cfg.StudioHubManualEntries.FirstOrDefault(item => IdEquals(item?.StudioId, cleanStudioId));
            if (entry is null)
            {
                return NotFound(new { ok = false, error = "Önce manuel koleksiyonu ekleyin." });
            }

            var logosDir = plugin.GetStorageDirectory("studio-hub-logos");
            var fileName = $"{SanitizeFileStem(entry.Name)}-{Guid.NewGuid():N}{ext}";
            var targetPath = Path.Combine(logosDir, fileName);

            await using (var stream = new FileStream(targetPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            {
                await file.CopyToAsync(stream, ct).ConfigureAwait(false);
            }

            DeleteLooseFile(logosDir, entry.LogoFileName);
            entry.LogoFileName = fileName;
            entry.UpdatedAtUtc = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            plugin.UpdateConfiguration(cfg);

            NoCache();
            return Ok(new { ok = true, entry, entries = cfg.StudioHubManualEntries });
        }

        [HttpDelete("logo")]
        public IActionResult DeleteLogo([FromQuery] string? studioId)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var cleanStudioId = NormalizeId(studioId);
            if (string.IsNullOrWhiteSpace(cleanStudioId))
            {
                return BadRequest(new { ok = false, error = "StudioId gerekli." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            cfg.StudioHubManualEntries ??= new();

            var entry = cfg.StudioHubManualEntries.FirstOrDefault(item => IdEquals(item?.StudioId, cleanStudioId));
            if (entry is null)
            {
                return NotFound(new { ok = false, error = "Manuel koleksiyon bulunamadı." });
            }

            DeleteLooseFile(plugin.GetStorageDirectory("studio-hub-logos"), entry.LogoFileName);
            entry.LogoFileName = null;
            entry.UpdatedAtUtc = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            plugin.UpdateConfiguration(cfg);

            NoCache();
            return Ok(new { ok = true, entry, entries = cfg.StudioHubManualEntries });
        }

        [HttpGet("logo/{fileName}")]
        [HttpHead("logo/{fileName}")]
        public IActionResult GetLogo(string fileName)
        {
            var cleanFileName = Path.GetFileName(fileName ?? string.Empty);
            if (string.IsNullOrWhiteSpace(cleanFileName) || !string.Equals(cleanFileName, fileName, StringComparison.Ordinal))
            {
                return BadRequest("Invalid file name.");
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var logosDir = plugin.GetStorageDirectory("studio-hub-logos");
            var fullPath = Path.Combine(logosDir, cleanFileName);
            if (!IOFile.Exists(fullPath))
            {
                return NotFound();
            }

            NoCache();
            return PhysicalFile(fullPath, GetImageMimeType(cleanFileName));
        }

        [HttpPost("custom-studio-image")]
        [Authorize(Policy = "RequiresElevation")]
        [RequestSizeLimit(MaxCustomStudioImageBytes + (64 * 1024))]
        public async Task<IActionResult> UploadCustomStudioImage(
            [FromForm] string? name,
            [FromForm] IFormFile? file,
            CancellationToken ct)
        {
            var cleanName = NormalizeCollectionName(name);
            if (string.IsNullOrWhiteSpace(cleanName) || cleanName.Length > 100)
            {
                return BadRequest(new { ok = false, error = "A studio name of 1 to 100 characters is required." });
            }

            if (file is null || file.Length <= 0 || file.Length > MaxCustomStudioImageBytes)
            {
                return BadRequest(new { ok = false, error = "Choose a PNG image no larger than 10 MB." });
            }

            if (!string.Equals(Path.GetExtension(file.FileName ?? string.Empty), ".png", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new { ok = false, error = "Only PNG images are supported for custom studio cards." });
            }

            await using var source = file.OpenReadStream();
            var signature = new byte[PngSignature.Length];
            try
            {
                await source.ReadExactlyAsync(signature, ct).ConfigureAwait(false);
            }
            catch (EndOfStreamException)
            {
                return BadRequest(new { ok = false, error = "The selected file is not a valid PNG image." });
            }

            if (!signature.SequenceEqual(PngSignature))
            {
                return BadRequest(new { ok = false, error = "The selected file is not a valid PNG image." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var fileName = $"{Guid.NewGuid():N}.png";
            var imagesDir = plugin.GetStorageDirectory("custom-studio-images");
            var targetPath = Path.Combine(imagesDir, fileName);

            var created = false;
            try
            {
                await using var destination = new FileStream(targetPath, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                created = true;
                await destination.WriteAsync(signature, ct).ConfigureAwait(false);
                await source.CopyToAsync(destination, ct).ConfigureAwait(false);
            }
            catch
            {
                if (created)
                {
                    DeleteLooseFile(imagesDir, fileName);
                }
                throw;
            }

            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                if (!(cfg.StudioHubsCustomStudios ?? new()).Any(studio => NameEquals(studio, cleanName)))
                {
                    DeleteLooseFile(imagesDir, fileName);
                    return BadRequest(new { ok = false, error = "Save the custom studio before uploading its image." });
                }

                var imageEntries = cfg.StudioHubCustomStudioImageEntries ??= new();
                foreach (var existing in imageEntries.Where(entry => NameEquals(entry?.Name, cleanName)).ToList())
                {
                    DeleteLooseFile(imagesDir, existing.FileName);
                    imageEntries.Remove(existing);
                }

                var entry = new StudioHubCustomStudioImageEntry
                {
                    Name = cleanName,
                    FileName = fileName,
                    UpdatedAtUtc = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
                };
                imageEntries.Add(entry);
                plugin.UpdateConfiguration(cfg);

                NoCache();
                return Ok(new { ok = true, entry, entries = imageEntries.ToList() });
            }
        }

        [HttpDelete("custom-studio-image")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult DeleteCustomStudioImage([FromQuery] string? name)
        {
            var cleanName = NormalizeCollectionName(name);
            if (string.IsNullOrWhiteSpace(cleanName))
            {
                return BadRequest(new { ok = false, error = "A studio name is required." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                var imageEntries = cfg.StudioHubCustomStudioImageEntries ??= new();
                var existing = imageEntries.Where(entry => NameEquals(entry?.Name, cleanName)).ToList();
                if (existing.Count == 0)
                {
                    return NotFound(new { ok = false, error = "No custom studio card image is uploaded for this studio." });
                }

                foreach (var entry in existing)
                {
                    DeleteLooseFile(plugin.GetStorageDirectory("custom-studio-images"), entry.FileName);
                    imageEntries.Remove(entry);
                }
                plugin.UpdateConfiguration(cfg);

                NoCache();
                return Ok(new { ok = true, entries = imageEntries.ToList() });
            }
        }

        [HttpGet("custom-studio-image/{fileName}")]
        [HttpHead("custom-studio-image/{fileName}")]
        public IActionResult GetCustomStudioImage(string fileName)
        {
            var cleanFileName = Path.GetFileName(fileName ?? string.Empty);
            if (string.IsNullOrWhiteSpace(cleanFileName) ||
                !string.Equals(cleanFileName, fileName, StringComparison.Ordinal) ||
                !string.Equals(Path.GetExtension(cleanFileName), ".png", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest("Invalid image file name.");
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var fullPath = Path.Combine(plugin.GetStorageDirectory("custom-studio-images"), cleanFileName);
            if (!IOFile.Exists(fullPath))
            {
                return NotFound();
            }

            NoCache();
            return PhysicalFile(fullPath, "image/png");
        }

        [HttpPost("video")]
        [Authorize(Policy = "RequiresElevation")]
        [RequestSizeLimit(MaxStudioHubVideoBytes + MultipartRequestOverheadBytes)]
        [RequestFormLimits(MultipartBodyLengthLimit = MaxStudioHubVideoBytes + MultipartRequestOverheadBytes)]
        public async Task<IActionResult> UploadVideo([FromForm] string? name, [FromForm] IFormFile? file, CancellationToken ct)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }
            var adminUser = adminCheck.User ?? throw new InvalidOperationException("Admin user not available.");

            var cleanName = NormalizeCollectionName(name);
            if (string.IsNullOrWhiteSpace(cleanName))
            {
                return BadRequest(new { ok = false, error = "Koleksiyon adı gerekli." });
            }

            if (file is null || file.Length <= 0 || file.Length > MaxStudioHubVideoBytes)
            {
                return BadRequest(new { ok = false, error = "Choose a video no larger than 500 MB." });
            }

            var ext = Path.GetExtension(file.FileName ?? string.Empty).ToLowerInvariant();
            if (string.IsNullOrWhiteSpace(ext) || !AllowedVideoExtensions.Contains(ext, StringComparer.OrdinalIgnoreCase))
            {
                return BadRequest(new { ok = false, error = "Unsupported video format. Choose an MP4, WebM, M4V, or MOV file." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            bool isCustomStudio;
            lock (StudioAssetLock)
            {
                isCustomStudio = (plugin.Configuration.StudioHubsCustomStudios ?? new())
                    .Any(studio => NameEquals(studio, cleanName));
            }
            var videosDir = plugin.GetStorageDirectory("studio-hub-videos");
            var fileName = $"{Guid.NewGuid():N}{ext}";
            var targetPath = Path.Combine(videosDir, fileName);

            var created = false;
            try
            {
                await using var stream = new FileStream(targetPath, FileMode.CreateNew, FileAccess.Write, FileShare.None);
                created = true;
                await file.CopyToAsync(stream, ct).ConfigureAwait(false);
            }
            catch
            {
                if (created)
                {
                    DeleteLooseFile(videosDir, fileName);
                }
                throw;
            }

            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                if (isCustomStudio && !(cfg.StudioHubsCustomStudios ?? new()).Any(studio => NameEquals(studio, cleanName)))
                {
                    DeleteLooseFile(videosDir, fileName);
                    return BadRequest(new { ok = false, error = "Save the custom studio before uploading its video." });
                }

                cfg.StudioHubVideoEntries ??= new();
                var existing = cfg.StudioHubVideoEntries.FirstOrDefault(entry => NameEquals(entry?.Name, cleanName));
                if (existing is not null)
                {
                    DeleteLooseFile(videosDir, existing.FileName);
                    cfg.StudioHubVideoEntries.Remove(existing);
                }

                var now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                var entry = new StudioHubVideoEntry
                {
                    Name = cleanName,
                    FileName = fileName,
                    UpdatedAtUtc = now,
                    UpdatedBy = adminUser.Username,
                    UpdatedByUserId = adminCheck.UserId.ToString("D")
                };

                cfg.StudioHubVideoEntries.Add(entry);
                cfg.StudioHubVideoEntries = cfg.StudioHubVideoEntries
                    .OrderBy(x => NormalizeCollectionName(x?.Name), StringComparer.OrdinalIgnoreCase)
                    .ToList();

                plugin.UpdateConfiguration(cfg);
                NoCache();
                return Ok(new { ok = true, entry, entries = cfg.StudioHubVideoEntries });
            }
        }

        [HttpDelete("video")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult DeleteVideo([FromQuery] string? name)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var cleanName = NormalizeCollectionName(name);
            if (string.IsNullOrWhiteSpace(cleanName))
            {
                return BadRequest(new { ok = false, error = "Koleksiyon adı gerekli." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                cfg.StudioHubVideoEntries ??= new();

                var existing = cfg.StudioHubVideoEntries.FirstOrDefault(entry => NameEquals(entry?.Name, cleanName));
                if (existing is null)
                {
                    return NotFound(new { ok = false, error = "Bu koleksiyon için kayıtlı hover video bulunamadı." });
                }

                var videosDir = plugin.GetStorageDirectory("studio-hub-videos");
                DeleteLooseFile(videosDir, existing.FileName);
                cfg.StudioHubVideoEntries.Remove(existing);
                plugin.UpdateConfiguration(cfg);

                NoCache();
                return Ok(new { ok = true, entries = cfg.StudioHubVideoEntries });
            }
        }

        [HttpGet("video")]
        public IActionResult GetVideos()
        {
            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            SanitizeAndSaveStudioHubAssets(plugin, cfg);

            NoCache();
            return Ok(new
            {
                ok = true,
                entries = cfg.StudioHubVideoEntries
            });
        }

        [HttpGet("video/{fileName}")]
        [HttpHead("video/{fileName}")]
        public IActionResult GetVideo(string fileName)
        {
            var cleanFileName = Path.GetFileName(fileName ?? string.Empty);
            if (string.IsNullOrWhiteSpace(cleanFileName) || !string.Equals(cleanFileName, fileName, StringComparison.Ordinal))
            {
                return BadRequest("Invalid file name.");
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var videosDir = plugin.GetStorageDirectory("studio-hub-videos");
            var fullPath = Path.Combine(videosDir, cleanFileName);
            if (!IOFile.Exists(fullPath))
            {
                return NotFound();
            }

            NoCache();
            return PhysicalFile(fullPath, GetMimeType(cleanFileName), enableRangeProcessing: true);
        }

        private (User? User, Guid UserId, IActionResult? Result) TryGetAdminUser()
        {
            var userCheck = TryGetRequestUser();
            if (userCheck.Result is not null)
            {
                return userCheck;
            }

            if (!IsAdminUser(userCheck.User))
            {
                return (null, Guid.Empty, StatusCode(403, new { ok = false, error = "Bu işlem sadece admin kullanıcılar içindir." }));
            }

            return userCheck;
        }

        private (User? User, Guid UserId, IActionResult? Result) TryGetRequestUser()
        {
            if (!TryGetRequestUserId(out var userId))
            {
                return (null, Guid.Empty, Unauthorized(new { ok = false, error = "X-Emby-UserId gerekli." }));
            }

            var user = _users.GetUserById(userId);
            if (user is null)
            {
                return (null, Guid.Empty, Unauthorized(new { ok = false, error = "Kullanıcı bulunamadı." }));
            }

            return (user, userId, null);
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

        [HttpGet("studios-manage")]
        public IActionResult GetStudiosManage()
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            var cfg = plugin.Configuration;
            SanitizeAndSaveStudioHubAssets(plugin, cfg);

            cfg.StudioHubsCustomStudios ??= new();
            var availableStudios = BuildAvailableManagedStudioNames(cfg);

            NoCache();
            return Ok(new
            {
                ok = true,
                availableStudios,
                customStudios = cfg.StudioHubsCustomStudios,
                customStudioImageEntries = cfg.StudioHubCustomStudioImageEntries,
                enabledStudios = cfg.StudioHubsEnabledStudios ?? new(),
                studioOrder = cfg.StudioHubsStudioOrder ?? new(),
                videoEntries = cfg.StudioHubVideoEntries ?? new()
            });
        }

        public sealed class StudiosManageRequest
        {
            [JsonPropertyName("customStudios")]
            public List<string>? CustomStudios { get; set; }

            [JsonPropertyName("enabledStudios")]
            public List<string>? EnabledStudios { get; set; }

            [JsonPropertyName("studioOrder")]
            public List<string>? StudioOrder { get; set; }
        }

        public sealed class CustomStudioRequest
        {
            public string? Name { get; set; }
        }

        [HttpPost("custom-studio")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult AddCustomStudio([FromBody] CustomStudioRequest? request)
        {
            var cleanName = NormalizeCollectionName(request?.Name);
            if (string.IsNullOrWhiteSpace(cleanName) || cleanName.Length > 100)
            {
                return BadRequest(new { ok = false, error = "A studio name of 1 to 100 characters is required." });
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;
                var customStudios = cfg.StudioHubsCustomStudios ??= new();
                if (BuildAvailableManagedStudioNames(cfg).Contains(cleanName, StringComparer.OrdinalIgnoreCase))
                {
                    return Conflict(new { ok = false, error = "That studio is already in the list." });
                }

                if (customStudios.Count >= 100)
                {
                    return BadRequest(new { ok = false, error = "A maximum of 100 custom studios is allowed." });
                }

                customStudios.Add(cleanName);
                if (cfg.StudioHubsEnabledStudios is { Count: > 0 } enabledStudios &&
                    !enabledStudios.Contains(cleanName, StringComparer.OrdinalIgnoreCase))
                {
                    enabledStudios.Add(cleanName);
                }

                if (cfg.StudioHubsStudioOrder is { Count: > 0 } studioOrder &&
                    !studioOrder.Contains(cleanName, StringComparer.OrdinalIgnoreCase))
                {
                    studioOrder.Add(cleanName);
                }

                plugin.UpdateConfiguration(cfg);
                NoCache();
                return Ok(new { ok = true, name = cleanName });
            }
        }

        [HttpPost("studios-manage")]
        [Authorize(Policy = "RequiresElevation")]
        public IActionResult SaveStudiosManage([FromBody] StudiosManageRequest? request)
        {
            var adminCheck = TryGetAdminUser();
            if (adminCheck.Result is not null)
            {
                return adminCheck.Result;
            }

            var plugin = StudioHubsPlugin.Instance ?? throw new InvalidOperationException("Plugin not available.");
            lock (StudioAssetLock)
            {
                var cfg = plugin.Configuration;

                var requestedCustomStudios = request?.CustomStudios ?? cfg.StudioHubsCustomStudios ?? new();
                var customStudios = NormalizeManagedStudioNames(requestedCustomStudios);
                if (requestedCustomStudios.Count > 100 ||
                    customStudios.Count != requestedCustomStudios.Count ||
                    requestedCustomStudios.Any(name => string.IsNullOrWhiteSpace(name) || name.Length > 100) ||
                    customStudios.Any(name => BuiltInManagedStudioNames.Contains(name, StringComparer.OrdinalIgnoreCase)))
                {
                    return BadRequest(new { ok = false, error = "Custom studio names must be unique, non-empty, not match a built-in studio, and at most 100 characters (maximum 100 studios)." });
                }

                cfg.StudioHubsCustomStudios ??= new();
                var videoEntries = cfg.StudioHubVideoEntries ??= new();
                var imageEntries = cfg.StudioHubCustomStudioImageEntries ??= new();
                var removedCustomStudios = (cfg.StudioHubsCustomStudios ?? new())
                    .Except(customStudios, StringComparer.OrdinalIgnoreCase)
                    .ToArray();
                cfg.StudioHubsCustomStudios = customStudios;

                var availableNames = new HashSet<string>(
                    BuildAvailableManagedStudioNames(cfg),
                    StringComparer.OrdinalIgnoreCase);
                var requestedOrder = NormalizeManagedStudioNames(request?.StudioOrder ?? new());
                cfg.StudioHubsEnabledStudios = NormalizeManagedStudioNames(request?.EnabledStudios ?? new())
                    .Where(availableNames.Contains)
                    .ToList();
                cfg.StudioHubsStudioOrder = requestedOrder
                    .Where(availableNames.Contains)
                    .Concat(BuildAvailableManagedStudioNames(cfg)
                        .Where(name => !requestedOrder.Contains(name, StringComparer.OrdinalIgnoreCase)))
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                foreach (var removedName in removedCustomStudios)
                {
                    cfg.StudioHubAliases?.RemoveAll(entry => NameEquals(entry?.Name, removedName));
                    var videoEntry = videoEntries
                        .FirstOrDefault(entry => NameEquals(entry?.Name, removedName));
                    if (videoEntry is not null)
                    {
                        DeleteLooseFile(plugin.GetStorageDirectory("studio-hub-videos"), videoEntry.FileName);
                        videoEntries.Remove(videoEntry);
                    }

                    foreach (var imageEntry in imageEntries.Where(entry => NameEquals(entry?.Name, removedName)).ToList())
                    {
                        DeleteLooseFile(plugin.GetStorageDirectory("custom-studio-images"), imageEntry.FileName);
                        imageEntries.Remove(imageEntry);
                    }

                    RemoveCollectionNameFromVisibilityEntries(cfg, removedName);
                }

                plugin.UpdateConfiguration(cfg);

                NoCache();
                return Ok(new
                {
                    ok = true,
                    customStudios = cfg.StudioHubsCustomStudios,
                    customStudioImageEntries = cfg.StudioHubCustomStudioImageEntries,
                    enabledStudios = cfg.StudioHubsEnabledStudios,
                    studioOrder = cfg.StudioHubsStudioOrder
                });
            }
        }

        internal static List<string> BuildAvailableManagedStudioNames(StudioHubsConfiguration cfg)
        {
            var names = new List<string>(BuiltInManagedStudioNames);
            names.AddRange(cfg.StudioHubsCustomStudios ?? new());
            names.AddRange((cfg.StudioHubManualEntries ?? new List<StudioHubManualEntry>())
                .Select(entry => entry?.Name ?? string.Empty));
            return NormalizeManagedStudioNames(names);
        }

        private static List<string> NormalizeManagedStudioNames(IEnumerable<string>? values)
        {
            var names = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var value in values ?? Array.Empty<string>())
            {
                var name = NormalizeCollectionName(value);
                if (name.Length > 0 && seen.Add(name))
                {
                    names.Add(name);
                }
            }

            return names;
        }

        private static string NormalizeCollectionName(string? value)
        {
            return string.Join(" ", (value ?? string.Empty).Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries));
        }

        private static string NormalizeProfile(string? value)
        {
            var profile = (value ?? string.Empty).Trim().ToLowerInvariant();
            return profile == "mobile" || profile == "m" ? "mobile" : "desktop";
        }

        private static List<string> NormalizeHiddenNames(IEnumerable<string>? values)
        {
            var result = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var value in values ?? Array.Empty<string>())
            {
                var clean = NormalizeCollectionName(value);
                if (string.IsNullOrWhiteSpace(clean)) continue;
                if (!seen.Add(clean)) continue;
                result.Add(clean);
            }

            return result;
        }

        private static void RemoveCollectionNameFromVisibilityEntries(StudioHubsConfiguration cfg, string? collectionName)
        {
            cfg.StudioHubVisibilityEntries ??= new();

            var cleanCollectionName = NormalizeCollectionName(collectionName);
            if (string.IsNullOrWhiteSpace(cleanCollectionName))
            {
                return;
            }

            foreach (var entry in cfg.StudioHubVisibilityEntries)
            {
                if (entry is null)
                {
                    continue;
                }

                entry.HiddenNames = NormalizeHiddenNames(entry.HiddenNames)
                    .Where(name => !NameEquals(name, cleanCollectionName))
                    .ToList();

                entry.OrderNames = NormalizeHiddenNames(entry.OrderNames)
                    .Where(name => !NameEquals(name, cleanCollectionName))
                    .ToList();
            }

            cfg.StudioHubVisibilityEntries = cfg.StudioHubVisibilityEntries
                .Where(item =>
                    !string.IsNullOrWhiteSpace(item?.UserId) &&
                    (NormalizeHiddenNames(item?.HiddenNames).Count > 0 || NormalizeHiddenNames(item?.OrderNames).Count > 0))
                .GroupBy(
                    item => $"{item!.UserId}|{NormalizeProfile(item.Profile)}",
                    StringComparer.OrdinalIgnoreCase)
                .Select(group => group.OrderByDescending(item => item?.UpdatedAtUtc ?? 0L).First())
                .OrderBy(item => item?.UserId, StringComparer.OrdinalIgnoreCase)
                .ThenBy(item => NormalizeProfile(item?.Profile), StringComparer.OrdinalIgnoreCase)
                .ToList();
        }

        private static HashSet<string> BuildAllowedStudioHubNameSet(StudioHubsConfiguration cfg)
        {
            var allowed = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var name in DefaultStudioHubNames)
            {
                var clean = NormalizeCollectionName(name);
                if (!string.IsNullOrWhiteSpace(clean))
                {
                    allowed.Add(clean);
                }
            }

            foreach (var name in cfg.StudioHubsCustomStudios ?? new List<string>())
            {
                var clean = NormalizeCollectionName(name);
                if (!string.IsNullOrWhiteSpace(clean))
                {
                    allowed.Add(clean);
                }
            }

            foreach (var entry in cfg.StudioHubManualEntries ?? new List<StudioHubManualEntry>())
            {
                var clean = NormalizeCollectionName(entry?.Name);
                if (!string.IsNullOrWhiteSpace(clean))
                {
                    allowed.Add(clean);
                }
            }

            return allowed;
        }

        private static List<string> SanitizeVisibilityNames(IEnumerable<string>? values, HashSet<string> allowedNames)
        {
            return NormalizeHiddenNames(values)
                .Where(name => allowedNames.Contains(name))
                .ToList();
        }

        private static bool SanitizeStudioHubVisibilityEntries(StudioHubsConfiguration cfg)
        {
            cfg.StudioHubManualEntries ??= new();
            cfg.StudioHubVisibilityEntries ??= new();

            var changed = false;
            var allowedNames = BuildAllowedStudioHubNameSet(cfg);

            foreach (var entry in cfg.StudioHubVisibilityEntries)
            {
                if (entry is null)
                {
                    continue;
                }

                var nextHidden = SanitizeVisibilityNames(entry.HiddenNames, allowedNames);
                var nextOrder = SanitizeVisibilityNames(entry.OrderNames, allowedNames);

                if (!Enumerable.SequenceEqual(nextHidden, entry.HiddenNames ?? new List<string>(), StringComparer.OrdinalIgnoreCase))
                {
                    entry.HiddenNames = nextHidden;
                    changed = true;
                }

                if (!Enumerable.SequenceEqual(nextOrder, entry.OrderNames ?? new List<string>(), StringComparer.OrdinalIgnoreCase))
                {
                    entry.OrderNames = nextOrder;
                    changed = true;
                }
            }

            var nextEntries = cfg.StudioHubVisibilityEntries
                .Where(item =>
                    !string.IsNullOrWhiteSpace(item?.UserId) &&
                    (NormalizeHiddenNames(item?.HiddenNames).Count > 0 || NormalizeHiddenNames(item?.OrderNames).Count > 0))
                .GroupBy(
                    item => $"{item!.UserId}|{NormalizeProfile(item.Profile)}",
                    StringComparer.OrdinalIgnoreCase)
                .Select(group => group.OrderByDescending(item => item?.UpdatedAtUtc ?? 0L).First())
                .OrderBy(item => item?.UserId, StringComparer.OrdinalIgnoreCase)
                .ThenBy(item => NormalizeProfile(item?.Profile), StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (nextEntries.Count != cfg.StudioHubVisibilityEntries.Count)
            {
                changed = true;
            }
            else
            {
                for (var i = 0; i < nextEntries.Count; i++)
                {
                    if (!ReferenceEquals(nextEntries[i], cfg.StudioHubVisibilityEntries[i]))
                    {
                        changed = true;
                        break;
                    }
                }
            }

            cfg.StudioHubVisibilityEntries = nextEntries;
            return changed;
        }

        private static string NormalizeId(string? value)
        {
            return string.Join(string.Empty, (value ?? string.Empty).Trim().Split(' ', StringSplitOptions.RemoveEmptyEntries));
        }

        private static bool NameEquals(string? left, string? right)
        {
            return string.Equals(
                NormalizeCollectionName(left),
                NormalizeCollectionName(right),
                StringComparison.OrdinalIgnoreCase);
        }

        private static bool IdEquals(string? left, string? right)
        {
            return string.Equals(
                NormalizeId(left),
                NormalizeId(right),
                StringComparison.OrdinalIgnoreCase);
        }

        private static string SanitizeFileStem(string value)
        {
            var invalid = Path.GetInvalidFileNameChars();
            var chars = NormalizeCollectionName(value)
                .Select(ch => invalid.Contains(ch) ? '-' : ch)
                .ToArray();

            var sanitized = new string(chars)
                .Replace(' ', '-')
                .Replace("--", "-")
                .Trim('-', '.');

            return string.IsNullOrWhiteSpace(sanitized) ? "studio-hub" : sanitized.ToLowerInvariant();
        }

        private static void DeleteLooseFile(string rootDir, string? fileName)
        {
            try
            {
                var cleanFileName = Path.GetFileName(fileName ?? string.Empty);
                if (string.IsNullOrWhiteSpace(cleanFileName))
                {
                    return;
                }

                var fullPath = Path.Combine(rootDir, cleanFileName);
                if (IOFile.Exists(fullPath))
                {
                    IOFile.Delete(fullPath);
                }
            }
            catch
            {
            }
        }

        private static void SanitizeAndSaveStudioHubAssets(StudioHubsPlugin plugin, StudioHubsConfiguration cfg)
        {
            lock (StudioAssetLock)
            {
                if (SanitizeStudioHubAssets(plugin, cfg))
                {
                    plugin.UpdateConfiguration(cfg);
                }
            }
        }

        private static bool SanitizeStudioHubAssets(StudioHubsPlugin plugin, StudioHubsConfiguration cfg)
        {
            cfg.StudioHubManualEntries ??= new();
            cfg.StudioHubVideoEntries ??= new();
            cfg.StudioHubCustomStudioImageEntries ??= new();
            cfg.StudioHubVisibilityEntries ??= new();
            cfg.StudioHubsCustomStudios ??= new();
            cfg.StudioHubsEnabledStudios ??= new();
            cfg.StudioHubsStudioOrder ??= new();
            cfg.StudioHubAliases ??= new();

            var changed = false;

            // Built-in studios replace manually-created custom cards with the same name.
            // Preserve their enabled/order state and uploaded media, then remove the duplicate custom entry.
            var builtInNames = new HashSet<string>(BuiltInManagedStudioNames, StringComparer.OrdinalIgnoreCase);
            var duplicateCustomNames = cfg.StudioHubsCustomStudios
                .Where(name => builtInNames.Contains(NormalizeCollectionName(name)))
                .Select(NormalizeCollectionName)
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .ToList();

            if (duplicateCustomNames.Count > 0)
            {
                foreach (var customName in duplicateCustomNames)
                {
                    var canonicalName = BuiltInManagedStudioNames
                        .FirstOrDefault(name => NameEquals(name, customName));
                    if (string.IsNullOrWhiteSpace(canonicalName)) continue;

                    var customAliasEntry = cfg.StudioHubAliases
                        .FirstOrDefault(entry => NameEquals(entry?.Name, customName));
                    if (customAliasEntry?.Aliases is { Count: > 0 })
                    {
                        var canonicalAliasEntry = cfg.StudioHubAliases
                            .FirstOrDefault(entry => NameEquals(entry?.Name, canonicalName));
                        if (canonicalAliasEntry is null)
                        {
                            canonicalAliasEntry = new StudioHubAliasEntry { Name = canonicalName };
                            cfg.StudioHubAliases.Add(canonicalAliasEntry);
                        }

                        foreach (var alias in customAliasEntry.Aliases
                            .Concat(canonicalAliasEntry.Aliases)
                            .Where(alias => !string.IsNullOrWhiteSpace(alias)))
                        {
                            var cleanAlias = NormalizeCollectionName(alias);
                            if (!canonicalAliasEntry.Aliases.Any(existing =>
                                string.Equals(NormalizeCollectionName(existing), cleanAlias, StringComparison.OrdinalIgnoreCase)))
                            {
                                canonicalAliasEntry.Aliases.Add(cleanAlias);
                            }
                        }

                        canonicalAliasEntry.Aliases = canonicalAliasEntry.Aliases
                            .Where(alias => !string.IsNullOrWhiteSpace(alias))
                            .Select(NormalizeCollectionName)
                            .Distinct(StringComparer.OrdinalIgnoreCase)
                            .ToList();
                        cfg.StudioHubAliases.Remove(customAliasEntry);
                    }

                    // Plugin-provided bundled media takes precedence over manually uploaded files.
                    // Remove duplicate custom image/video entries and keep the user's aliases only.
                    foreach (var videoEntry in cfg.StudioHubVideoEntries
                        .Where(entry => NameEquals(entry?.Name, customName)).ToList())
                    {
                        cfg.StudioHubVideoEntries.Remove(videoEntry);
                    }

                    foreach (var imageEntry in cfg.StudioHubCustomStudioImageEntries
                        .Where(entry => NameEquals(entry?.Name, customName)).ToList())
                    {
                        cfg.StudioHubCustomStudioImageEntries.Remove(imageEntry);
                    }

                    foreach (var visibilityEntry in cfg.StudioHubVisibilityEntries)
                    {
                        visibilityEntry.HiddenNames = RenameVisibilityNameList(visibilityEntry.HiddenNames, customName, canonicalName);
                        visibilityEntry.OrderNames = RenameVisibilityNameList(visibilityEntry.OrderNames, customName, canonicalName);
                    }

                    RenameManagedStudioName(cfg.StudioHubsEnabledStudios, customName, canonicalName);
                    RenameManagedStudioName(cfg.StudioHubsStudioOrder, customName, canonicalName);
                }

                var remainingCustomNames = cfg.StudioHubsCustomStudios
                    .Where(name => !duplicateCustomNames.Any(duplicate =>
                        NameEquals(duplicate, name)))
                    .ToList();
                if (remainingCustomNames.Count != cfg.StudioHubsCustomStudios.Count)
                {
                    cfg.StudioHubsCustomStudios = remainingCustomNames;
                    changed = true;
                }

                changed = true;
            }

            var logosDir = plugin.GetStorageDirectory("studio-hub-logos");
            var videosDir = plugin.GetStorageDirectory("studio-hub-videos");
            var customImagesDir = plugin.GetStorageDirectory("custom-studio-images");

            foreach (var entry in cfg.StudioHubManualEntries)
            {
                var cleanLogoName = Path.GetFileName(entry?.LogoFileName ?? string.Empty);
                if (string.IsNullOrWhiteSpace(cleanLogoName))
                {
                    if (!string.IsNullOrWhiteSpace(entry?.LogoFileName))
                    {
                        entry!.LogoFileName = null;
                        changed = true;
                    }
                    continue;
                }

                var fullLogoPath = Path.Combine(logosDir, cleanLogoName);
                if (!IOFile.Exists(fullLogoPath))
                {
                    entry!.LogoFileName = null;
                    changed = true;
                }
                else if (!string.Equals(cleanLogoName, entry!.LogoFileName, StringComparison.Ordinal))
                {
                    entry.LogoFileName = cleanLogoName;
                    changed = true;
                }
            }

            var sanitizedVideos = new List<StudioHubVideoEntry>();
            foreach (var entry in cfg.StudioHubVideoEntries)
            {
                var cleanName = NormalizeCollectionName(entry?.Name);
                var cleanFileName = Path.GetFileName(entry?.FileName ?? string.Empty);
                if (string.IsNullOrWhiteSpace(cleanName) || string.IsNullOrWhiteSpace(cleanFileName))
                {
                    changed = true;
                    continue;
                }

                var fullVideoPath = Path.Combine(videosDir, cleanFileName);
                if (!IOFile.Exists(fullVideoPath))
                {
                    changed = true;
                    continue;
                }

                if (!string.Equals(cleanName, entry!.Name, StringComparison.Ordinal))
                {
                    entry.Name = cleanName;
                    changed = true;
                }

                if (!string.Equals(cleanFileName, entry.FileName, StringComparison.Ordinal))
                {
                    entry.FileName = cleanFileName;
                    changed = true;
                }

                sanitizedVideos.Add(entry);
            }

            if (sanitizedVideos.Count != cfg.StudioHubVideoEntries.Count)
            {
                cfg.StudioHubVideoEntries = sanitizedVideos
                    .OrderBy(x => NormalizeCollectionName(x?.Name), StringComparer.OrdinalIgnoreCase)
                    .ToList();
                changed = true;
            }

            var sanitizedCustomImages = new List<StudioHubCustomStudioImageEntry>();
            foreach (var entry in cfg.StudioHubCustomStudioImageEntries)
            {
                var cleanName = NormalizeCollectionName(entry?.Name);
                var cleanFileName = Path.GetFileName(entry?.FileName ?? string.Empty);
                if (string.IsNullOrWhiteSpace(cleanName) ||
                    string.IsNullOrWhiteSpace(cleanFileName) ||
                    !string.Equals(Path.GetExtension(cleanFileName), ".png", StringComparison.OrdinalIgnoreCase) ||
                    !IOFile.Exists(Path.Combine(customImagesDir, cleanFileName)))
                {
                    changed = true;
                    continue;
                }

                if (!string.Equals(entry!.Name, cleanName, StringComparison.Ordinal) ||
                    !string.Equals(entry.FileName, cleanFileName, StringComparison.Ordinal))
                {
                    entry.Name = cleanName;
                    entry.FileName = cleanFileName;
                    changed = true;
                }
                sanitizedCustomImages.Add(entry);
            }

            var deduplicatedImages = sanitizedCustomImages
                .GroupBy(entry => NormalizeCollectionName(entry.Name), StringComparer.OrdinalIgnoreCase)
                .Select(group => group.OrderByDescending(entry => entry.UpdatedAtUtc).First())
                .ToList();
            if (deduplicatedImages.Count != cfg.StudioHubCustomStudioImageEntries.Count)
            {
                cfg.StudioHubCustomStudioImageEntries = deduplicatedImages;
                changed = true;
            }

            return changed;
        }

        private static void RenameManagedStudioName(List<string> names, string oldName, string newName)
        {
            if (names is null) return;

            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var renamed = new List<string>();
            foreach (var name in names)
            {
                var cleanName = NormalizeCollectionName(name);
                if (NameEquals(cleanName, oldName)) cleanName = newName;
                if (!string.IsNullOrWhiteSpace(cleanName) && seen.Add(cleanName))
                {
                    renamed.Add(cleanName);
                }
            }

            names.Clear();
            names.AddRange(renamed);
        }

        private static List<string> RenameVisibilityNameList(List<string>? names, string oldName, string newName)
        {
            var renamed = new List<string>();
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var name in names ?? new List<string>())
            {
                var cleanName = NormalizeCollectionName(name);
                if (NameEquals(cleanName, oldName)) cleanName = newName;
                if (!string.IsNullOrWhiteSpace(cleanName) && seen.Add(cleanName))
                {
                    renamed.Add(cleanName);
                }
            }
            return renamed;
        }

        private static string GetImageMimeType(string fileName)
        {
            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            return ext switch
            {
                ".svg" => "image/svg+xml",
                ".webp" => "image/webp",
                ".jpg" => "image/jpeg",
                ".jpeg" => "image/jpeg",
                _ => "image/png"
            };
        }

        private static string GetMimeType(string fileName)
        {
            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            return ext switch
            {
                ".webm" => "video/webm",
                ".m4v" => "video/mp4",
                ".mov" => "video/quicktime",
                _ => "video/mp4"
            };
        }

        private void NoCache()
        {
            Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0";
            Response.Headers["Pragma"] = "no-cache";
            Response.Headers["Expires"] = "0";
        }
    }
}
