using System.Security.Claims;
using System.Text.Json;

namespace expwaste.Server.Services.CarBrochures
{
    public sealed class CarBrochureCatalogCacheMiddleware
    {
        private const string RefreshPath = "/api/listings/cache/refresh";
        private readonly RequestDelegate _next;

        public CarBrochureCatalogCacheMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context, CarBrochureCatalogCache cache)
        {
            if (IsRefreshRequest(context.Request))
            {
                await RefreshCatalogCacheAsync(context, cache);
                return;
            }

            if (IsCacheableCatalogGet(context.Request))
            {
                await ServeOrCaptureCatalogGetAsync(context, cache);
                return;
            }

            if (IsCatalogMutation(context.Request))
            {
                context.Response.OnStarting(() =>
                {
                    if (context.Response.StatusCode is >= 200 and < 300)
                    {
                        var generation = cache.InvalidateAll();
                        context.Response.Headers["X-Car-Brochure-Catalog-Cache"] = $"invalidated; generation={generation}";
                    }

                    return Task.CompletedTask;
                });
            }

            await _next(context);
        }

        private async Task ServeOrCaptureCatalogGetAsync(HttpContext context, CarBrochureCatalogCache cache)
        {
            var cacheKey = BuildCacheKey(context.Request);
            var forceRefresh = ShouldForceRefresh(context.Request);

            if (forceRefresh)
            {
                cache.Remove(cacheKey);
            }
            else if (cache.TryGet(cacheKey, out var cached) && cached is not null)
            {
                context.Response.StatusCode = cached.StatusCode;
                context.Response.ContentType = cached.ContentType ?? "application/json; charset=utf-8";
                context.Response.Headers["X-Car-Brochure-Catalog-Cache"] = "hit";
                context.Response.Headers["X-Car-Brochure-Catalog-Cached-At"] = cached.CreatedAt.ToString("O");
                await context.Response.Body.WriteAsync(cached.Body);
                return;
            }

            var originalBody = context.Response.Body;
            await using var capture = new MemoryStream();
            context.Response.Body = capture;

            try
            {
                await _next(context);

                capture.Position = 0;
                var body = capture.ToArray();
                if (ShouldStoreResponse(context.Request, context.Response, body))
                {
                    var duration = ResolveDuration(context.Request);
                    cache.Set(cacheKey, new CachedCatalogResponse(
                        context.Response.StatusCode,
                        context.Response.ContentType,
                        body,
                        DateTimeOffset.UtcNow,
                        duration), duration);

                    context.Response.Headers["X-Car-Brochure-Catalog-Cache"] = forceRefresh ? "refresh" : "miss";
                }

                capture.Position = 0;
                context.Response.Body = originalBody;
                await capture.CopyToAsync(originalBody);
            }
            finally
            {
                context.Response.Body = originalBody;
            }
        }

        private static bool IsRefreshRequest(HttpRequest request)
        {
            return HttpMethods.IsPost(request.Method)
                && request.Path.Equals(RefreshPath, StringComparison.OrdinalIgnoreCase);
        }

        private static async Task RefreshCatalogCacheAsync(HttpContext context, CarBrochureCatalogCache cache)
        {
            if (!IsGlobalAdmin(context.User))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                await context.Response.WriteAsJsonAsync(new
                {
                    success = false,
                    message = "Global administrator access is required to clear the catalog cache."
                });
                return;
            }

            var generation = cache.InvalidateAll();
            context.Response.Headers["X-Car-Brochure-Catalog-Cache"] = $"invalidated; generation={generation}";
            await context.Response.WriteAsJsonAsync(new
            {
                success = true,
                message = "Car brochure catalog cache cleared.",
                generation
            });
        }

        private static bool IsCacheableCatalogGet(HttpRequest request)
        {
            if (!HttpMethods.IsGet(request.Method))
                return false;

            var path = request.Path.Value ?? string.Empty;
            if (path.EndsWith("/image", StringComparison.OrdinalIgnoreCase))
                return false;

            return path.Equals("/api/listings/archive-stats", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/listings/browse/search", StringComparison.OrdinalIgnoreCase)
                || path.StartsWith("/api/listings/make/", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/CarMakesModels", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsCatalogMutation(HttpRequest request)
        {
            if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method))
                return false;

            var path = request.Path.Value ?? string.Empty;
            return path.StartsWith("/api/listings/make/", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/listings/model-images/backfill", StringComparison.OrdinalIgnoreCase)
                || path.StartsWith("/api/CarMakesModels", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/ebay/sync-listings", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/ebay/sync-listing-details", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/ebay/sync-listing-variables", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/ebay/create-listing", StringComparison.OrdinalIgnoreCase)
                || path.Equals("/api/EbayListingMappings", StringComparison.OrdinalIgnoreCase);
        }

        private static bool ShouldForceRefresh(HttpRequest request)
        {
            var refreshValue = request.Query["refresh"].ToString();
            var cacheValue = request.Query["cache"].ToString();
            var cacheControl = request.Headers.CacheControl.ToString();
            var pragma = request.Headers.Pragma.ToString();
            var refreshHeader = request.Headers["X-Car-Brochure-Cache-Refresh"].ToString();

            return IsTruthy(refreshValue)
                || cacheValue.Equals("refresh", StringComparison.OrdinalIgnoreCase)
                || cacheValue.Equals("no-cache", StringComparison.OrdinalIgnoreCase)
                || cacheControl.Contains("no-cache", StringComparison.OrdinalIgnoreCase)
                || pragma.Contains("no-cache", StringComparison.OrdinalIgnoreCase)
                || IsTruthy(refreshHeader);
        }

        private static bool ShouldStoreResponse(HttpRequest request, HttpResponse response, byte[] body)
        {
            if (response.StatusCode != StatusCodes.Status200OK || body.Length == 0)
                return false;

            var contentType = response.ContentType ?? string.Empty;
            return contentType.Contains("application/json", StringComparison.OrdinalIgnoreCase)
                && !CatalogResponseHasMissingModelImages(request, body);
        }

        private static bool CatalogResponseHasMissingModelImages(HttpRequest request, byte[] body)
        {
            var path = request.Path.Value ?? string.Empty;
            if (!path.StartsWith("/api/listings/make/", StringComparison.OrdinalIgnoreCase))
                return false;

            try
            {
                using var document = JsonDocument.Parse(body);
                return JsonContainsIncompleteModelImage(document.RootElement);
            }
            catch (JsonException)
            {
                return true;
            }
        }

        private static bool JsonContainsIncompleteModelImage(JsonElement element)
        {
            switch (element.ValueKind)
            {
                case JsonValueKind.Object:
                {
                    var hasModelImageShape = false;
                    var missingModelImageValue = false;

                    foreach (var property in element.EnumerateObject())
                    {
                        if (IsModelImageProperty(property.Name))
                        {
                            hasModelImageShape = true;
                            if (IsMissingJsonValue(property.Value))
                                missingModelImageValue = true;
                        }

                        if (JsonContainsIncompleteModelImage(property.Value))
                            return true;
                    }

                    return hasModelImageShape && missingModelImageValue;
                }
                case JsonValueKind.Array:
                    foreach (var item in element.EnumerateArray())
                    {
                        if (JsonContainsIncompleteModelImage(item))
                            return true;
                    }
                    break;
            }

            return false;
        }

        private static bool IsModelImageProperty(string propertyName)
        {
            return propertyName.Equals("imageThumb160Url", StringComparison.OrdinalIgnoreCase)
                || propertyName.Equals("imagePreviewUrl", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsMissingJsonValue(JsonElement value)
        {
            return value.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined
                || (value.ValueKind == JsonValueKind.String && string.IsNullOrWhiteSpace(value.GetString()));
        }

        private static TimeSpan ResolveDuration(HttpRequest request)
        {
            var path = request.Path.Value ?? string.Empty;
            if (path.Equals("/api/listings/browse/search", StringComparison.OrdinalIgnoreCase))
                return CarBrochureCatalogCache.CatalogSearchDuration;
            if (path.Equals("/api/CarMakesModels", StringComparison.OrdinalIgnoreCase))
                return CarBrochureCatalogCache.DictionaryDuration;

            return CarBrochureCatalogCache.CatalogSummaryDuration;
        }

        private static string BuildCacheKey(HttpRequest request)
        {
            var query = request.Query
                .Where(pair => !IsCacheControlQueryKey(pair.Key))
                .OrderBy(pair => pair.Key, StringComparer.OrdinalIgnoreCase)
                .SelectMany(pair => pair.Value
                    .OrderBy(value => value, StringComparer.OrdinalIgnoreCase)
                    .Select(value => $"{Uri.EscapeDataString(pair.Key)}={Uri.EscapeDataString(value ?? string.Empty)}"));

            var queryString = string.Join("&", query);
            var host = request.Host.Host ?? string.Empty;
            var hostKey = host.StartsWith("api.", StringComparison.OrdinalIgnoreCase)
                ? host.ToLowerInvariant()
                : "relative";
            var path = request.Path.Value?.ToLowerInvariant() ?? string.Empty;

            return string.IsNullOrWhiteSpace(queryString)
                ? $"{hostKey}:{path}"
                : $"{hostKey}:{path}?{queryString}";
        }

        private static bool IsCacheControlQueryKey(string key)
        {
            return key.Equals("refresh", StringComparison.OrdinalIgnoreCase)
                || key.Equals("cache", StringComparison.OrdinalIgnoreCase)
                || key.Equals("_", StringComparison.OrdinalIgnoreCase)
                || key.Equals("bust", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsTruthy(string value)
        {
            return value.Equals("1", StringComparison.OrdinalIgnoreCase)
                || value.Equals("true", StringComparison.OrdinalIgnoreCase)
                || value.Equals("yes", StringComparison.OrdinalIgnoreCase)
                || value.Equals("refresh", StringComparison.OrdinalIgnoreCase);
        }

        private static bool IsGlobalAdmin(ClaimsPrincipal user)
        {
            var roleValue = user.FindFirstValue(ClaimTypes.Role)
                ?? user.FindFirstValue("role");

            return long.TryParse(roleValue, out var role) && role == 1;
        }
    }
}
