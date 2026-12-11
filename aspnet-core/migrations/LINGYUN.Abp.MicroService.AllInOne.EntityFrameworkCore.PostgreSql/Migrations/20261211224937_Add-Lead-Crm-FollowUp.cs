using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class AddLeadCrmFollowUp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ContactAttempts",
                table: "EcLeads",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "FirstContactedAt",
                table: "EcLeads",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FollowUpNote",
                table: "EcLeads",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastContactedAt",
                table: "EcLeads",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "NextFollowUpAt",
                table: "EcLeads",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NormalizedPhone",
                table: "EcLeads",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcLeads_AssignedToUserId",
                table: "EcLeads",
                column: "AssignedToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_EcLeads_NextFollowUpAt",
                table: "EcLeads",
                column: "NextFollowUpAt");

            migrationBuilder.CreateIndex(
                name: "IX_EcLeads_NormalizedPhone",
                table: "EcLeads",
                column: "NormalizedPhone");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_EcLeads_AssignedToUserId",
                table: "EcLeads");

            migrationBuilder.DropIndex(
                name: "IX_EcLeads_NextFollowUpAt",
                table: "EcLeads");

            migrationBuilder.DropIndex(
                name: "IX_EcLeads_NormalizedPhone",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "ContactAttempts",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "FirstContactedAt",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "FollowUpNote",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "LastContactedAt",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "NextFollowUpAt",
                table: "EcLeads");

            migrationBuilder.DropColumn(
                name: "NormalizedPhone",
                table: "EcLeads");
        }
    }
}
