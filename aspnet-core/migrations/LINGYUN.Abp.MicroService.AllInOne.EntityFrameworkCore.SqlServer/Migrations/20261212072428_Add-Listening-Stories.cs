using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.SqlServer.Migrations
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
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TitleVi = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: false),
                    TitleEn = table.Column<string>(type: "nvarchar(512)", maxLength: 512, nullable: false),
                    Stage = table.Column<int>(type: "int", nullable: false),
                    Level = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    SummaryVi = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    SummaryEn = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                    CoverIcon = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    EstimatedMinutes = table.Column<int>(type: "int", nullable: false),
                    XpReward = table.Column<int>(type: "int", nullable: false),
                    SpiritStoneReward = table.Column<int>(type: "int", nullable: false),
                    ScriptJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    VocabularyJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    QuestionsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    IsPublished = table.Column<bool>(type: "bit", nullable: false),
                    ExtraProperties = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ConcurrencyStamp = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    CreationTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatorId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    LastModificationTime = table.Column<DateTime>(type: "datetime2", nullable: true),
                    LastModifierId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    DeleterId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    DeletionTime = table.Column<DateTime>(type: "datetime2", nullable: true),
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EcListeningStories", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EcStoryCompletions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    StoryId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    BestScore = table.Column<int>(type: "int", nullable: false),
                    BestCorrectCount = table.Column<int>(type: "int", nullable: false),
                    TotalQuestions = table.Column<int>(type: "int", nullable: false),
                    AttemptCount = table.Column<int>(type: "int", nullable: false),
                    XpAwarded = table.Column<int>(type: "int", nullable: false),
                    SpiritStoneAwarded = table.Column<int>(type: "int", nullable: false),
                    FirstCompletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    LastCompletedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    ExtraProperties = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ConcurrencyStamp = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    CreationTime = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatorId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    LastModificationTime = table.Column<DateTime>(type: "datetime2", nullable: true),
                    LastModifierId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false, defaultValue: false),
                    DeleterId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    DeletionTime = table.Column<DateTime>(type: "datetime2", nullable: true),
                    TenantId = table.Column<Guid>(type: "uniqueidentifier", nullable: true)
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
