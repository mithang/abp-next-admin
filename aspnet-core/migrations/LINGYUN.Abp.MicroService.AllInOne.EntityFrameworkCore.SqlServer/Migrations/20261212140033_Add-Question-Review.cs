using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.SqlServer.Migrations
{
    /// <inheritdoc />
    public partial class AddQuestionReview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ReviewNote",
                table: "EcQuestions",
                type: "nvarchar(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReviewStatus",
                table: "EcQuestions",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "Approved");

            migrationBuilder.AddColumn<DateTime>(
                name: "ReviewedAt",
                table: "EcQuestions",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReviewedByUserId",
                table: "EcQuestions",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcQuestions_ReviewStatus",
                table: "EcQuestions",
                column: "ReviewStatus");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_EcQuestions_ReviewStatus",
                table: "EcQuestions");

            migrationBuilder.DropColumn(
                name: "ReviewNote",
                table: "EcQuestions");

            migrationBuilder.DropColumn(
                name: "ReviewStatus",
                table: "EcQuestions");

            migrationBuilder.DropColumn(
                name: "ReviewedAt",
                table: "EcQuestions");

            migrationBuilder.DropColumn(
                name: "ReviewedByUserId",
                table: "EcQuestions");
        }
    }
}
