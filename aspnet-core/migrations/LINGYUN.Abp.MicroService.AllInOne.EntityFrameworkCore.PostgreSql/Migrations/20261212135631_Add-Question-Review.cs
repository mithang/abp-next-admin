using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.PostgreSql.Migrations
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
                type: "character varying(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ReviewStatus",
                table: "EcQuestions",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                defaultValue: "Approved"); // B16: dữ liệu cũ mặc định đã duyệt

            migrationBuilder.AddColumn<DateTime>(
                name: "ReviewedAt",
                table: "EcQuestions",
                type: "timestamp without time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReviewedByUserId",
                table: "EcQuestions",
                type: "uuid",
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
