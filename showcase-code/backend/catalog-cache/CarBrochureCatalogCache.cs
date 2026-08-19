using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Primitives;

namespace expwaste.Server.Services.CarBrochures
{
    public sealed class CarBrochureCatalogCache
    {
        public static readonly TimeSpan CatalogSummaryDuration = TimeSpan.FromMinutes(30);
        public static readonly TimeSpan CatalogSearchDuration = TimeSpan.FromMinutes(10);
        public static readonly TimeSpan DictionaryDuration = TimeSpan.FromHours(1);

        private readonly IMemoryCache _cache;
        private readonly object _invalidationLock = new();
        private CancellationTokenSource _catalogInvalidation = new();
        private long _generation;

        public CarBrochureCatalogCache(IMemoryCache cache)
        {
            _cache = cache;
        }

        public long Generation => Interlocked.Read(ref _generation);

        public bool TryGet(string key, out CachedCatalogResponse? response)
        {
            return _cache.TryGetValue(BuildKey(key), out response);
        }

        public void Set(string key, CachedCatalogResponse response, TimeSpan duration)
        {
            CancellationToken token;
            lock (_invalidationLock)
            {
                token = _catalogInvalidation.Token;
            }

            var options = new MemoryCacheEntryOptions()
                .SetAbsoluteExpiration(duration)
                .AddExpirationToken(new CancellationChangeToken(token));

            _cache.Set(BuildKey(key), response, options);
        }

        public void Remove(string key)
        {
            _cache.Remove(BuildKey(key));
        }

        public long InvalidateAll()
        {
            CancellationTokenSource previous;
            lock (_invalidationLock)
            {
                previous = _catalogInvalidation;
                _catalogInvalidation = new CancellationTokenSource();
                _generation++;
            }

            previous.Cancel();
            previous.Dispose();
            return Generation;
        }

        private static string BuildKey(string key) => $"car-brochure-catalog:{key}";
    }

    public sealed record CachedCatalogResponse(
        int StatusCode,
        string? ContentType,
        byte[] Body,
        DateTimeOffset CreatedAt,
        TimeSpan Duration);
}
