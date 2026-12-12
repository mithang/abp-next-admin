using System.IO.Compression;
using System.Text;
using LINGYUN.Abp.EnglishCenter.Learning;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

/// <summary>B16: luật duyệt nội dung + parse/validate import câu hỏi.</summary>
public class QuestionReviewImportRulesTests
{
    private const string Header =
        "chapterCode,type,skill,cefrLevel,promptVi,promptEn,optionA,optionB,optionC,optionD,correctOption,optionsJson,correctAnswer,explanationVi,explanationEn";

    // ---------- Chuyển trạng thái duyệt ----------

    [Theory]
    [InlineData("Draft", true)]
    [InlineData("Rejected", true)]
    [InlineData("PendingReview", false)]
    [InlineData("Approved", false)]
    public void ValidateSubmit_Only_Draft_Or_Rejected(string current, bool valid)
        => (QuestionReviewRules.ValidateSubmit(current) == null).ShouldBe(valid);

    [Theory]
    [InlineData("PendingReview", true)]
    [InlineData("Draft", true)]
    [InlineData("Approved", false)]
    [InlineData("Rejected", false)]
    public void ValidateApprove_Only_Pending_Or_Draft(string current, bool valid)
        => (QuestionReviewRules.ValidateApprove(current) == null).ShouldBe(valid);

    [Fact]
    public void ValidateReject_Requires_Note_And_Reviewable_State()
    {
        QuestionReviewRules.ValidateReject("PendingReview", null).ShouldNotBeNull();
        QuestionReviewRules.ValidateReject("PendingReview", "  ").ShouldNotBeNull();
        QuestionReviewRules.ValidateReject("PendingReview", "Sai đáp án").ShouldBeNull();
        QuestionReviewRules.ValidateReject("Draft", "Chưa đạt").ShouldBeNull();
        QuestionReviewRules.ValidateReject("Approved", "Gỡ").ShouldNotBeNull();
        QuestionReviewRules.ValidateReject("Rejected", "Lại").ShouldNotBeNull();
    }

    [Fact]
    public void StudentVisible_Only_Approved_And_Active()
    {
        QuestionReviewRules.IsStudentVisible("Approved", true).ShouldBeTrue();
        QuestionReviewRules.IsStudentVisible("Approved", false).ShouldBeFalse();
        QuestionReviewRules.IsStudentVisible("Draft", true).ShouldBeFalse();
        QuestionReviewRules.IsStudentVisible("PendingReview", true).ShouldBeFalse();
        QuestionReviewRules.IsStudentVisible("Rejected", true).ShouldBeFalse();
    }

    [Fact]
    public void Normalize_Status_Case_Insensitive()
    {
        QuestionReviewStatuses.Normalize("pendingreview").ShouldBe("PendingReview");
        QuestionReviewStatuses.Normalize(" APPROVED ").ShouldBe("Approved");
        QuestionReviewStatuses.Normalize("xyz").ShouldBeNull();
        QuestionReviewStatuses.Normalize(null).ShouldBeNull();
    }

    // ---------- Parse CSV ----------

    [Fact]
    public void ParseCsv_Bom_Quoted_Commas_And_Escaped_Quotes()
    {
        var csv = "﻿" + Header + "\r\n"
            + "beginner-unit-2-chapter-1,VocabularyChoice,vocabulary,A1,\"Từ nào, trong các từ sau, nghĩa là 'mẹ'?\",Which word means mother?,mother,father,sister,brother,a,,,\"mother = mẹ, father = bố\","
            + "\r\n";
        var rows = QuestionImportRules.ParseCsv(Encoding.UTF8.GetBytes(csv));
        rows.Count.ShouldBe(2);
        rows[1][4].ShouldBe("Từ nào, trong các từ sau, nghĩa là 'mẹ'?");
        rows[1][13].ShouldBe("mother = mẹ, father = bố");

        QuestionImportRules.TryMapHeaders(rows[0], out var columns, out var error).ShouldBeTrue();
        error.ShouldBeNull();
        QuestionImportRules.TryValidateRow(rows[1], columns,
            code => code == "beginner-unit-2-chapter-1",
            out var parsed, out error).ShouldBeTrue();
        parsed!.Type.ShouldBe("VocabularyChoice");
        parsed.CorrectAnswer.ShouldBe("{\"optionIds\":[\"a\"]}");
        parsed.OptionsJson.ShouldContain("\"id\":\"a\"");
        parsed.OptionsJson.ShouldContain("mother");
    }

    [Fact]
    public void TryMapHeaders_Missing_Required_Column_Errors()
    {
        QuestionImportRules.TryMapHeaders(["type", "promptVi"], out _, out var error)
            .ShouldBeFalse();
        error.ShouldContain("chapterCode");
    }

    // ---------- Validate dòng import ----------

    private static Dictionary<string, int> Columns()
    {
        QuestionImportRules.TryMapHeaders(Header.Split(','), out var columns, out _)
            .ShouldBeTrue();
        return columns;
    }

    private static string[] Row(params (int Index, string Value)[] cells)
    {
        var row = new string[15];
        Array.Fill(row, string.Empty);
        row[0] = "beginner-unit-2-chapter-1";
        row[1] = "VocabularyChoice";
        row[4] = "Câu hỏi mẫu?";
        foreach (var (index, value) in cells) row[index] = value;
        return row;
    }

    [Fact]
    public void ValidateRow_Option_Columns_Build_OptionIds_Answer()
    {
        var row = Row((6, "apple"), (7, "banana"), (10, "B"));
        QuestionImportRules.TryValidateRow(row, Columns(), _ => true,
            out var parsed, out _).ShouldBeTrue();
        parsed!.CorrectAnswer.ShouldBe("{\"optionIds\":[\"b\"]}");
        parsed.Skill.ShouldBe("general"); // skill trống -> general
        parsed.PromptEn.ShouldBe("Câu hỏi mẫu?"); // promptEn trống -> promptVi
    }

    [Fact]
    public void ValidateRow_Direct_OptionsJson_And_CorrectAnswer()
    {
        var row = Row(
            (11, "[{\"id\":\"l1\",\"textEn\":\"apple\"},{\"id\":\"r1\",\"textVi\":\"quả táo\"}]"),
            (12, "{\"pairs\":[[\"l1\",\"r1\"]]}"));
        row[1] = "WordMeaningMatch"; // alias -> VocabularyMeaningMatch
        QuestionImportRules.TryValidateRow(row, Columns(), _ => true,
            out var parsed, out _).ShouldBeTrue();
        parsed!.Type.ShouldBe("VocabularyMeaningMatch");
        parsed.CorrectAnswer.ShouldContain("pairs");
    }

    [Theory]
    [InlineData("unknown-chapter", "VocabularyChoice", "Câu hỏi?", "không tồn tại")]
    [InlineData("beginner-unit-2-chapter-1", "NotAType", "Câu hỏi?", "không hợp lệ")]
    [InlineData("beginner-unit-2-chapter-1", "VocabularyChoice", "", "promptVi")]
    public void ValidateRow_Bad_Chapter_Type_Or_Prompt_Errors(
        string chapter, string type, string prompt, string expected)
    {
        var row = Row((6, "a"), (7, "b"), (10, "a"));
        row[0] = chapter; row[1] = type; row[4] = prompt;
        QuestionImportRules.TryValidateRow(row, Columns(),
            code => code == "beginner-unit-2-chapter-1",
            out var parsed, out var error).ShouldBeFalse();
        parsed.ShouldBeNull();
        error.ShouldContain(expected);
    }

    [Fact]
    public void ValidateRow_Bad_Answers_Error()
    {
        // correctOption ngoài a-d
        QuestionImportRules.TryValidateRow(
            Row((6, "a"), (7, "b"), (10, "e")), Columns(), _ => true,
            out _, out var error).ShouldBeFalse();
        error.ShouldContain("correctOption");

        // correctOption trỏ lựa chọn trống
        QuestionImportRules.TryValidateRow(
            Row((6, "a"), (7, "b"), (10, "d")), Columns(), _ => true,
            out _, out error).ShouldBeFalse();
        error.ShouldContain("trống");

        // optionsJson không phải JSON
        QuestionImportRules.TryValidateRow(
            Row((11, "not json"), (12, "{\"optionIds\":[\"a\"]}")), Columns(), _ => true,
            out _, out error).ShouldBeFalse();
        error.ShouldContain("optionsJson");

        // correctAnswer tham chiếu id không có trong options
        QuestionImportRules.TryValidateRow(
            Row((11, "[{\"id\":\"a\",\"textEn\":\"x\"}]"),
                (12, "{\"optionIds\":[\"z\"]}")), Columns(), _ => true,
            out _, out error).ShouldBeFalse();
        error.ShouldContain("'z'");

        // không có đáp án nào
        QuestionImportRules.TryValidateRow(
            Row(), Columns(), _ => true, out _, out error).ShouldBeFalse();
        error.ShouldContain("Thiếu đáp án");
    }

    // ---------- Parse XLSX (tự dựng zip XML tối thiểu) ----------

    private static byte[] BuildXlsx()
    {
        var shared = new[]
        {
            "chapterCode", "type", "promptVi", "optionA", "optionB", "correctOption",
            "beginner-unit-2-chapter-1", "VocabularyChoice", "Từ nào nghĩa là 'mẹ'?",
            "mother", "father", "a"
        };
        var sharedXml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
            + "<sst xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
            + string.Concat(shared.Select(s => $"<si><t>{s}</t></si>")) + "</sst>";
        string RowXml(int row, int firstShared) =>
            $"<row r=\"{row}\">" + string.Concat(Enumerable.Range(0, 6).Select(i =>
                $"<c r=\"{(char)('A' + i)}{row}\" t=\"s\"><v>{firstShared + i}</v></c>")) + "</row>";
        var sheetXml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
            + "<worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">"
            + $"<sheetData>{RowXml(1, 0)}{RowXml(2, 6)}</sheetData></worksheet>";
        var workbookXml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
            + "<workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" "
            + "xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\">"
            + "<sheets><sheet name=\"Sheet1\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";
        var relsXml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>"
            + "<Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">"
            + "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet1.xml\"/>"
            + "</Relationships>";

        using var memory = new MemoryStream();
        using (var zip = new ZipArchive(memory, ZipArchiveMode.Create, leaveOpen: true))
        {
            void Add(string path, string content)
            {
                var entry = zip.CreateEntry(path);
                using var writer = new StreamWriter(entry.Open(), Encoding.UTF8);
                writer.Write(content);
            }
            Add("xl/workbook.xml", workbookXml);
            Add("xl/_rels/workbook.xml.rels", relsXml);
            Add("xl/sharedStrings.xml", sharedXml);
            Add("xl/worksheets/sheet1.xml", sheetXml);
        }
        return memory.ToArray();
    }

    [Fact]
    public void ParseXlsx_SharedStrings_And_First_Sheet()
    {
        var content = BuildXlsx();
        QuestionImportRules.TryParseFile(content, "questions.xlsx",
            out var rows, out var error).ShouldBeTrue();
        error.ShouldBeNull();
        rows.Count.ShouldBe(2);
        rows[0][0].ShouldBe("chapterCode");
        rows[1][2].ShouldBe("Từ nào nghĩa là 'mẹ'?");

        QuestionImportRules.TryMapHeaders(rows[0], out var columns, out _).ShouldBeTrue();
        QuestionImportRules.TryValidateRow(rows[1], columns, _ => true,
            out var parsed, out _).ShouldBeTrue();
        parsed!.CorrectAnswer.ShouldBe("{\"optionIds\":[\"a\"]}");
    }

    [Fact]
    public void TryParseFile_Rejects_Wrong_Extension_And_Oversize()
    {
        QuestionImportRules.TryParseFile([1, 2, 3], "questions.txt",
            out _, out var error).ShouldBeFalse();
        error.ShouldContain(".xlsx hoặc .csv");

        var big = new byte[QuestionImportRules.MaxFileBytes + 1];
        QuestionImportRules.TryParseFile(big, "questions.csv",
            out _, out error).ShouldBeFalse();
        error.ShouldContain("2MB");
    }
}
