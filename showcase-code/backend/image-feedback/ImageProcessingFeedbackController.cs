using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using NpgsqlTypes;
using System.Text.Json;
using System.Threading;

namespace expwaste.Server.Controllers.CarBrochures.Ai
{
    [ApiController]
    [Route("api/[controller]")]
    public class ImageProcessingFeedbackController : ControllerBase
    {
        private const string CurrentImageProcessingVersion = "image-processing-v2";
        private static readonly SemaphoreSlim SchemaLock = new(1, 1);
        private static volatile bool _schemaEnsured;
        private readonly AppDbContext _context;

        public ImageProcessingFeedbackController(AppDbContext context)
        {
            _context = context;
        }

        [HttpPost("record")]
        public async Task<IActionResult> Record([FromBody] ImageProcessingFeedbackRequest? request)
        {
            return await RecordInternal(request, "human");
        }

        [HttpPost("record-jury")]
        public async Task<IActionResult> RecordJury([FromBody] ImageProcessingFeedbackRequest? request)
        {
            return await RecordInternal(request, "jury");
        }

        [HttpPost("record-jury-batch")]
        public async Task<IActionResult> RecordJuryBatch([FromBody] ImageProcessingFeedbackBatchRequest? request)
        {
            if (request?.Records == null || request.Records.Count == 0)
                return Ok(new { success = true, savedCount = 0 });

            var invalidRecord = request.Records.FirstOrDefault(record => string.IsNullOrWhiteSpace(record.Stage));
            if (invalidRecord != null)
                return BadRequest(new { success = false, message = "stage is required for every feedback record." });

            try
            {
                await EnsureImageProcessingFeedbackSchemaAsync();
                await InsertFeedbackRecordsAsync(request.Records, "jury", false);
                return Ok(new { success = true, savedCount = request.Records.Count });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ImageProcessingFeedback] Batch save failed (jury/{request.Records.Count}): {ex}");
                return Ok(new
                {
                    success = false,
                    message = "Image processing feedback could not be saved.",
                    details = TrimForClient(ex.Message)
                });
            }
        }

        private async Task<IActionResult> RecordInternal(ImageProcessingFeedbackRequest? request, string defaultRecordType)
        {
            if (request == null)
                return BadRequest(new { success = false, message = "Feedback request is required." });

            if (string.IsNullOrWhiteSpace(request.Stage))
                return BadRequest(new { success = false, message = "stage is required." });

            var recordType = string.IsNullOrWhiteSpace(request.RecordType)
                ? defaultRecordType
                : request.RecordType.Trim().ToLowerInvariant();
            if (recordType is not ("jury" or "human"))
                return BadRequest(new { success = false, message = "recordType must be jury or human." });

            var isHumanCorrection = recordType == "human";
            if (isHumanCorrection && !request.AllCandidatesIncorrect && string.IsNullOrWhiteSpace(request.SelectedCandidateId))
                return BadRequest(new { success = false, message = "selectedCandidateId is required unless allCandidatesIncorrect is true." });

            try
            {
                await EnsureImageProcessingFeedbackSchemaAsync();

                await InsertFeedbackRecordsAsync(new[] { request }, recordType, isHumanCorrection);

                return Ok(new { success = true });
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[ImageProcessingFeedback] Save failed ({recordType}/{request.Stage}): {ex}");
                return Ok(new
                {
                    success = false,
                    message = "Image processing feedback could not be saved.",
                    details = TrimForClient(ex.Message)
                });
            }
        }

        private async Task InsertFeedbackRecordsAsync(
            IEnumerable<ImageProcessingFeedbackRequest> requests,
            string recordType,
            bool isHumanCorrection)
        {
            var dbConnection = _context.Database.GetDbConnection();
            if (dbConnection is not NpgsqlConnection connection)
                throw new InvalidOperationException("Image processing feedback requires an Npgsql database connection.");

            var shouldClose = connection.State != System.Data.ConnectionState.Open;
            if (shouldClose)
                await connection.OpenAsync();

            try
            {
                await using var transaction = await connection.BeginTransactionAsync();
                try
                {
                    foreach (var request in requests)
                    {
                        var selectionRecordJson = request.SelectionRecord.ValueKind == JsonValueKind.Undefined
                            ? "{}"
                            : JsonSerializer.Serialize(request.SelectionRecord);
                        var imageContextJson = request.ImageContext.ValueKind == JsonValueKind.Undefined
                            ? "{}"
                            : JsonSerializer.Serialize(request.ImageContext);

                        await using var command = new NpgsqlCommand(@"
                            INSERT INTO ""car-brochures"".image_processing_feedback
                                (source_image_name,
                                 image_processing_version,
                                 image_hash,
                                 record_type,
                                 is_human_correction,
                                 stage,
                                 winner_candidate_id,
                                 selected_candidate_id,
                                 all_candidates_incorrect,
                                 selection_record,
                                 image_context,
                                 notes,
                                 created_at)
                            VALUES
                                (@source_image_name,
                                 @image_processing_version,
                                 @image_hash,
                                 @record_type,
                                 @is_human_correction,
                                 @stage,
                                 @winner_candidate_id,
                                 @selected_candidate_id,
                                 @all_candidates_incorrect,
                                 @selection_record,
                                 @image_context,
                                 @notes,
                                 CURRENT_TIMESTAMP)", connection, transaction);

                        AddParameter(command, "source_image_name", NpgsqlDbType.Text, DbValue(request.SourceImageName));
                        AddParameter(command, "image_processing_version", NpgsqlDbType.Text, DbValue(request.ImageProcessingVersion, CurrentImageProcessingVersion));
                        AddParameter(command, "image_hash", NpgsqlDbType.Varchar, DbValue(request.ImageHash));
                        AddParameter(command, "record_type", NpgsqlDbType.Varchar, recordType);
                        AddParameter(command, "is_human_correction", NpgsqlDbType.Boolean, isHumanCorrection);
                        AddParameter(command, "stage", NpgsqlDbType.Varchar, request.Stage.Trim());
                        AddParameter(command, "winner_candidate_id", NpgsqlDbType.Text, DbValue(request.WinnerCandidateId));
                        AddParameter(command, "selected_candidate_id", NpgsqlDbType.Text, DbValue(request.SelectedCandidateId));
                        AddParameter(command, "all_candidates_incorrect", NpgsqlDbType.Boolean, request.AllCandidatesIncorrect);
                        AddParameter(command, "selection_record", NpgsqlDbType.Jsonb, selectionRecordJson);
                        AddParameter(command, "image_context", NpgsqlDbType.Jsonb, imageContextJson);
                        AddParameter(command, "notes", NpgsqlDbType.Text, DbValue(request.Notes));

                        await command.ExecuteNonQueryAsync();
                    }

                    await transaction.CommitAsync();
                }
                catch
                {
                    await transaction.RollbackAsync();
                    throw;
                }
            }
            finally
            {
                if (shouldClose)
                    await connection.CloseAsync();
            }
        }

        private async Task EnsureImageProcessingFeedbackSchemaAsync()
        {
            if (_schemaEnsured)
                return;

            await SchemaLock.WaitAsync();
            try
            {
                if (_schemaEnsured)
                    return;

                await _context.Database.ExecuteSqlRawAsync(@"
                CREATE SCHEMA IF NOT EXISTS ""car-brochures"";

                CREATE TABLE IF NOT EXISTS ""car-brochures"".image_processing_feedback (
                    id bigserial PRIMARY KEY,
                    source_image_name text NULL,
                    image_processing_version text NOT NULL DEFAULT 'image-processing-v1',
                    image_hash character varying(96) NULL,
                    record_type character varying(20) NOT NULL DEFAULT 'human',
                    is_human_correction boolean NOT NULL DEFAULT TRUE,
                    stage character varying(40) NOT NULL,
                    winner_candidate_id text NULL,
                    selected_candidate_id text NULL,
                    all_candidates_incorrect boolean NOT NULL DEFAULT FALSE,
                    selection_record jsonb NOT NULL DEFAULT '{{}}'::jsonb,
                    image_context jsonb NOT NULL DEFAULT '{{}}'::jsonb,
                    notes text NULL,
                    created_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
                );

                ALTER TABLE ""car-brochures"".image_processing_feedback
                  ADD COLUMN IF NOT EXISTS source_image_name text NULL,
                  ADD COLUMN IF NOT EXISTS image_processing_version text NOT NULL DEFAULT 'image-processing-v1',
                  ADD COLUMN IF NOT EXISTS image_hash character varying(96) NULL,
                  ADD COLUMN IF NOT EXISTS record_type character varying(20) NOT NULL DEFAULT 'human',
                  ADD COLUMN IF NOT EXISTS is_human_correction boolean NOT NULL DEFAULT TRUE,
                  ADD COLUMN IF NOT EXISTS winner_candidate_id text NULL,
                  ADD COLUMN IF NOT EXISTS selected_candidate_id text NULL,
                  ADD COLUMN IF NOT EXISTS all_candidates_incorrect boolean NOT NULL DEFAULT FALSE,
                  ADD COLUMN IF NOT EXISTS selection_record jsonb NOT NULL DEFAULT '{{}}'::jsonb,
                  ADD COLUMN IF NOT EXISTS image_context jsonb NOT NULL DEFAULT '{{}}'::jsonb,
                  ADD COLUMN IF NOT EXISTS notes text NULL,
                  ADD COLUMN IF NOT EXISTS created_at timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP;

                UPDATE ""car-brochures"".image_processing_feedback
                SET image_processing_version = 'image-processing-v1'
                WHERE image_processing_version IS NULL
                   OR btrim(image_processing_version) = '';

                CREATE INDEX IF NOT EXISTS ix_image_processing_feedback_stage_created
                    ON ""car-brochures"".image_processing_feedback (stage, created_at DESC);

                CREATE INDEX IF NOT EXISTS ix_image_processing_feedback_record_stage_created
                    ON ""car-brochures"".image_processing_feedback (record_type, stage, created_at DESC);

                CREATE INDEX IF NOT EXISTS ix_image_processing_feedback_image_hash
                    ON ""car-brochures"".image_processing_feedback (image_hash);");

                _schemaEnsured = true;
            }
            finally
            {
                SchemaLock.Release();
            }
        }

        private static object DbValue(string? value) =>
            string.IsNullOrWhiteSpace(value) ? DBNull.Value : value.Trim();

        private static object DbValue(string? value, string fallback) =>
            string.IsNullOrWhiteSpace(value) ? fallback : value.Trim();

        private static void AddParameter(NpgsqlCommand command, string name, NpgsqlDbType type, object value)
        {
            var parameter = command.Parameters.Add(name, type);
            parameter.Value = value;
        }

        private static string TrimForClient(string? value, int maxLength = 400)
        {
            if (string.IsNullOrWhiteSpace(value))
                return string.Empty;
            var normalized = value.ReplaceLineEndings(" ").Trim();
            return normalized.Length <= maxLength ? normalized : normalized[..maxLength] + "...";
        }
    }

    public class ImageProcessingFeedbackRequest
    {
        public string? SourceImageName { get; set; }
        public string? ImageProcessingVersion { get; set; }
        public string? ImageHash { get; set; }
        public string? RecordType { get; set; }
        public string Stage { get; set; } = "";
        public string? WinnerCandidateId { get; set; }
        public string? SelectedCandidateId { get; set; }
        public bool AllCandidatesIncorrect { get; set; }
        public JsonElement SelectionRecord { get; set; }
        public JsonElement ImageContext { get; set; }
        public string? Notes { get; set; }
    }

    public class ImageProcessingFeedbackBatchRequest
    {
        public List<ImageProcessingFeedbackRequest> Records { get; set; } = new();
    }
}
