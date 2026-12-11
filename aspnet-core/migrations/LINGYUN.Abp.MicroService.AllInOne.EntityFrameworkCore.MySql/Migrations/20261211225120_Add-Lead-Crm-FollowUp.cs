using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.MySql.Migrations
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
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<DateTime>(
                name: "FirstContactedAt",
                table: "EcLeads",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FollowUpNote",
                table: "EcLeads",
                type: "varchar(2000)",
                maxLength: 2000,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AddColumn<DateTime>(
                name: "LastContactedAt",
                table: "EcLeads",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "NextFollowUpAt",
                table: "EcLeads",
                type: "datetime(6)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NormalizedPhone",
                table: "EcLeads",
                type: "varchar(64)",
                maxLength: 64,
                nullable: true)
                .Annotation("MySql:CharSet", "utf8mb4");

            migrationBuilder.AlterColumn<Guid>(
                name: "EntityId",
                table: "Demo_BooksAuths",
                type: "char(64)",
                maxLength: 64,
                nullable: false,
                collation: "ascii_general_ci",
                oldClrType: typeof(string),
                oldType: "char(64)",
                oldMaxLength: 64)
                .OldAnnotation("MySql:CharSet", "utf8mb4");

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

            migrationBuilder.AlterColumn<string>(
                name: "EntityId",
                table: "Demo_BooksAuths",
                type: "char(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(Guid),
                oldType: "char(64)",
                oldMaxLength: 64)
                .Annotation("MySql:CharSet", "utf8mb4")
                .OldAnnotation("Relational:Collation", "ascii_general_ci");
        }
    }
}
