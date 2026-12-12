using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class AddReferral : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "EcReferralCodes",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ReferrerName = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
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
                    table.PrimaryKey("PK_EcReferralCodes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "EcReferrals",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReferralCodeId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReferrerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ReferredName = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    ReferredPhone = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    NormalizedPhone = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    RewardSpiritStones = table.Column<int>(type: "integer", nullable: false),
                    LeadId = table.Column<Guid>(type: "uuid", nullable: true),
                    Note = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    ConvertedTime = table.Column<DateTime>(type: "timestamp without time zone", nullable: true),
                    ConvertedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    RejectReason = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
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
                    table.PrimaryKey("PK_EcReferrals", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EcReferralCodes_Code",
                table: "EcReferralCodes",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcReferralCodes_UserId",
                table: "EcReferralCodes",
                column: "UserId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_Code",
                table: "EcReferrals",
                column: "Code");

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_LeadId",
                table: "EcReferrals",
                column: "LeadId");

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_NormalizedPhone",
                table: "EcReferrals",
                column: "NormalizedPhone");

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_ReferralCodeId",
                table: "EcReferrals",
                column: "ReferralCodeId");

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_ReferrerUserId",
                table: "EcReferrals",
                column: "ReferrerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_ReferrerUserId_Status_ConvertedTime",
                table: "EcReferrals",
                columns: new[] { "ReferrerUserId", "Status", "ConvertedTime" });

            migrationBuilder.CreateIndex(
                name: "IX_EcReferrals_Status",
                table: "EcReferrals",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EcReferralCodes");

            migrationBuilder.DropTable(
                name: "EcReferrals");
        }
    }
}
