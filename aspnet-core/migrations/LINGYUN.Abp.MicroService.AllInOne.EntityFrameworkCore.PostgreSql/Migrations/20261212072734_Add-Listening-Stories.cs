using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class AddListeningStories : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "EcListeningStories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TitleVi = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    TitleEn = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    Stage = table.Column<int>(type: "integer", nullable: false),
                    Level = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    SummaryVi = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    SummaryEn = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    CoverIcon = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    EstimatedMinutes = table.Column<int>(type: "integer", nullable: false),
                    XpReward = table.Column<int>(type: "integer", nullable: false),
                    SpiritStoneReward = table.Column<int>(type: "integer", nullable: false),
                    ScriptJson = table.Column<string>(type: "text", nullable: false),
                    VocabularyJson = table.Column<string>(type: "text", nullable: false),
                    QuestionsJson = table.Column<string>(type: "text", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    IsPublished = table.Column<bool>(type: "boolean", nullable: false),
                    ExtraProperties = table.Column<string>(type: "text", nullable: false),
                    ConcurrencyStamp = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    CreationTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    CreatorId = table.Column<Guid>(type: "uuid", nullable: true),
                    LastModificationTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    LastModifierId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    DeleterId = table.Column<Guid>(type: "uuid", nullable: true),
                    DeletionTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EcListeningStories", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EcStoryCompletions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    StoryId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    BestScore = table.Column<int>(type: "integer", nullable: false),
                    BestCorrectCount = table.Column<int>(type: "integer", nullable: false),
                    TotalQuestions = table.Column<int>(type: "integer", nullable: false),
                    AttemptCount = table.Column<int>(type: "integer", nullable: false),
                    XpAwarded = table.Column<int>(type: "integer", nullable: false),
                    SpiritStoneAwarded = table.Column<int>(type: "integer", nullable: false),
                    FirstCompletedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    LastCompletedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    ExtraProperties = table.Column<string>(type: "text", nullable: false),
                    ConcurrencyStamp = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    CreationTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    CreatorId = table.Column<Guid>(type: "uuid", nullable: true),
                    LastModificationTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    LastModifierId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsDeleted = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    DeleterId = table.Column<Guid>(type: "uuid", nullable: true),
                    DeletionTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    TenantId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EcStoryCompletions", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EcListeningStories_IsPublished",
                table: "EcListeningStories",
                column: "IsPublished");

            migrationBuilder.CreateIndex(
                name: "IX_EcListeningStories_SortOrder",
                table: "EcListeningStories",
                column: "SortOrder");

            migrationBuilder.CreateIndex(
                name: "IX_EcListeningStories_Stage",
                table: "EcListeningStories",
                column: "Stage");

            migrationBuilder.CreateIndex(
                name: "IX_EcListeningStories_TitleEn",
                table: "EcListeningStories",
                column: "TitleEn");

            migrationBuilder.CreateIndex(
                name: "IX_EcStoryCompletions_StoryId",
                table: "EcStoryCompletions",
                column: "StoryId");

            migrationBuilder.CreateIndex(
                name: "IX_EcStoryCompletions_StoryId_UserId",
                table: "EcStoryCompletions",
                columns: new[] { "StoryId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcStoryCompletions_UserId",
                table: "EcStoryCompletions",
                column: "UserId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EcListeningStories");

            migrationBuilder.DropTable(
                name: "EcStoryCompletions");
        }
    }
}
