using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LINGYUN.Abp.MicroService.AllInOne.EntityFrameworkCore.PostgreSql.Migrations
{
    /// <inheritdoc />
    public partial class AddCourseCertificates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "EcCourseCertificates",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    StudentId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClassId = table.Column<Guid>(type: "uuid", nullable: true),
                    CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                    CertificateNo = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    VerificationCode = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    IssuedAt = table.Column<DateTime>(type: "timestamp without time zone", nullable: false),
                    IssuedByUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    FinalScore = table.Column<double>(type: "double precision", nullable: false),
                    Grade = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    CefrLevel = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    AttendancePercent = table.Column<double>(type: "double precision", nullable: false),
                    HomeworkPercent = table.Column<double>(type: "double precision", nullable: true),
                    ExamPercent = table.Column<double>(type: "double precision", nullable: true),
                    MasteryPercent = table.Column<double>(type: "double precision", nullable: true),
                    RevokeReason = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
                    Note = table.Column<string>(type: "character varying(4000)", maxLength: 4000, nullable: true),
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
                    table.PrimaryKey("PK_EcCourseCertificates", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_CertificateNo",
                table: "EcCourseCertificates",
                column: "CertificateNo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_ClassId",
                table: "EcCourseCertificates",
                column: "ClassId");

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_CourseId",
                table: "EcCourseCertificates",
                column: "CourseId");

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_Status",
                table: "EcCourseCertificates",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_StudentId",
                table: "EcCourseCertificates",
                column: "StudentId");

            migrationBuilder.CreateIndex(
                name: "IX_EcCourseCertificates_VerificationCode",
                table: "EcCourseCertificates",
                column: "VerificationCode",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EcCourseCertificates");
        }
    }
}
