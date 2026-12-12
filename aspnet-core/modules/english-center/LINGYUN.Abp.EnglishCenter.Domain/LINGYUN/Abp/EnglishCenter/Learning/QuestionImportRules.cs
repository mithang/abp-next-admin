using System.IO.Compression;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;

namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>Một dòng import câu hỏi đã validate + dựng sẵn OptionsJson/CorrectAnswer.</summary>
public class ParsedImportQuestion
{
    public string ChapterCode { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Skill { get; set; } = "general";
    public string? CefrLevel { get; set; }
    public string PromptVi { get; set; } = string.Empty;
    public string PromptEn { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = "[]";
    public string CorrectAnswer { get; set; } = string.Empty;
    public string? ExplanationVi { get; set; }
    public string? ExplanationEn { get; set; }
}

/// <summary>
/// Parse + validate file import ngân hàng câu hỏi (B16), thuần để unit test.
/// Không thêm NuGet Excel: .xlsx tự parse bằng System.IO.Compression + XML
/// (sharedStrings + sheet đầu tiên, hỗ trợ inlineStr/str/số).
/// Cột header (không phân biệt hoa thường): chapterCode,type,skill,cefrLevel,
/// promptVi,promptEn,optionA,optionB,optionC,optionD,correctOption,
/// optionsJson,correctAnswer,explanationVi,explanationEn.
/// Ưu tiên optionsJson+correctAnswer nếu có; không thì dựng từ
/// optionA-D + correctOption (a-d) theo format chấm optionIds.
/// </summary>
public static class QuestionImportRules
{
    public const int MaxFileBytes = 2 * 1024 * 1024;
    public const int MaxDataRows = 1000;

    public static readonly string[] KnownHeaders =
    [
        "chapterCode", "type", "skill", "cefrLevel", "promptVi", "promptEn",
        "optionA", "optionB", "optionC", "optionD", "correctOption",
        "optionsJson", "correctAnswer", "explanationVi", "explanationEn"
    ];

    private static readonly string[] RequiredHeaders = ["chapterCode", "type", "promptVi"];

    /// <summary>Alias loại câu -> tên chuẩn EnglishCenterConsts.QuestionTypes.</summary>
    private static readonly Dictionary<string, string> TypeAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        ["WordMeaningMatch"] = "VocabularyMeaningMatch",
        ["SentenceBuilder"] = "SentenceBuilding"
    };

    public static string? CanonicalType(string? type)
    {
        if (string.IsNullOrWhiteSpace(type)) return null;
        var trimmed = type.Trim();
        var known = EnglishCenterConsts.QuestionTypes.FirstOrDefault(x =>
            string.Equals(x, trimmed, StringComparison.OrdinalIgnoreCase));
        if (known != null) return known;
        return TypeAliases.TryGetValue(trimmed, out var alias) ? alias : null;
    }

    // ---------- Parse file thành bảng string[][] (dòng đầu = header) ----------

    public static bool TryParseFile(byte[] content, string? fileName,
        out List<string[]> rows, out string? error)
    {
        rows = [];
        error = null;
        if (content.Length == 0)
        {
            error = "File import trống.";
            return false;
        }
        if (content.Length > MaxFileBytes)
        {
            error = $"File import vượt quá {MaxFileBytes / (1024 * 1024)}MB.";
            return false;
        }
        var extension = Path.GetExtension(fileName ?? string.Empty).ToLowerInvariant();
        try
        {
            rows = extension switch
            {
                ".csv" => ParseCsv(content),
                ".xlsx" => ParseXlsx(content),
                _ => throw new InvalidOperationException(
                    "Chỉ hỗ trợ file .xlsx hoặc .csv.")
            };
        }
        catch (Exception ex) when (ex is InvalidOperationException or InvalidDataException
                                       or System.Xml.XmlException or IOException)
        {
            error = extension == ".xlsx"
                ? "Không đọc được file .xlsx (file hỏng hoặc không đúng định dạng Excel)."
                : ex.Message;
            rows = [];
            return false;
        }
        if (rows.Count == 0)
        {
            error = "File import không có dòng nào.";
            return false;
        }
        return true;
    }

    /// <summary>CSV UTF-8 (BOM tuỳ chọn), dấu phẩy, hỗ trợ ngoặc kép chứa dấu phẩy/xuống dòng và "" thoát.</summary>
    public static List<string[]> ParseCsv(byte[] content)
    {
        var text = Encoding.UTF8.GetString(content).TrimStart('﻿');
        var rows = new List<string[]>();
        var row = new List<string>();
        var field = new StringBuilder();
        var inQuotes = false;
        for (var i = 0; i < text.Length; i++)
        {
            var c = text[i];
            if (inQuotes)
            {
                if (c == '"')
                {
                    if (i + 1 < text.Length && text[i + 1] == '"') { field.Append('"'); i++; }
                    else inQuotes = false;
                }
                else field.Append(c);
            }
            else if (c == '"' && field.Length == 0)
            {
                inQuotes = true;
            }
            else if (c == ',')
            {
                row.Add(field.ToString());
                field.Clear();
            }
            else if (c is '\r' or '\n')
            {
                if (c == '\r' && i + 1 < text.Length && text[i + 1] == '\n') i++;
                row.Add(field.ToString());
                field.Clear();
                rows.Add(row.ToArray());
                row = [];
            }
            else field.Append(c);
        }
        if (field.Length > 0 || row.Count > 0)
        {
            row.Add(field.ToString());
            rows.Add(row.ToArray());
        }
        return rows;
    }

    /// <summary>.xlsx = zip XML: đọc sheet đầu tiên + sharedStrings, không cần thư viện Excel.</summary>
    public static List<string[]> ParseXlsx(byte[] content)
    {
        using var stream = new MemoryStream(content);
        using var zip = new ZipArchive(stream, ZipArchiveMode.Read);

        var sharedStrings = new List<string>();
        var sharedEntry = zip.GetEntry("xl/sharedStrings.xml");
        if (sharedEntry != null)
        {
            var doc = LoadXml(sharedEntry);
            foreach (var si in doc.Root!.Elements().Where(e => e.Name.LocalName == "si"))
            {
                // Chuỗi thường: <si><t>..</t></si>; rich text: nhiều <r><t>..</t></r>
                sharedStrings.Add(string.Concat(si.Descendants()
                    .Where(e => e.Name.LocalName == "t").Select(e => e.Value)));
            }
        }

        var sheetEntry = FindFirstSheet(zip)
            ?? throw new InvalidDataException("Không tìm thấy sheet trong file .xlsx.");
        var sheet = LoadXml(sheetEntry);
        var rows = new List<string[]>();
        foreach (var rowElement in sheet.Descendants().Where(e => e.Name.LocalName == "row"))
        {
            var cells = new SortedDictionary<int, string>();
            var nextColumn = 0;
            foreach (var cell in rowElement.Elements().Where(e => e.Name.LocalName == "c"))
            {
                var reference = cell.Attribute("r")?.Value;
                var column = reference != null ? ColumnIndex(reference) : nextColumn;
                if (column < 0) column = nextColumn;
                nextColumn = column + 1;
                cells[column] = CellValue(cell, sharedStrings);
            }
            if (cells.Count == 0) { rows.Add([]); continue; }
            var width = cells.Keys.Max() + 1;
            var values = new string[width];
            for (var i = 0; i < width; i++) values[i] = cells.GetValueOrDefault(i, string.Empty);
            rows.Add(values);
        }
        return rows;
    }

    private static XDocument LoadXml(ZipArchiveEntry entry)
    {
        using var entryStream = entry.Open();
        return XDocument.Load(entryStream);
    }

    private static ZipArchiveEntry? FindFirstSheet(ZipArchive zip)
    {
        // workbook.xml -> sheet đầu tiên -> r:id -> workbook.xml.rels -> target
        try
        {
            var workbookEntry = zip.GetEntry("xl/workbook.xml");
            var relsEntry = zip.GetEntry("xl/_rels/workbook.xml.rels");
            if (workbookEntry != null && relsEntry != null)
            {
                var workbook = LoadXml(workbookEntry);
                var firstSheet = workbook.Descendants()
                    .FirstOrDefault(e => e.Name.LocalName == "sheet");
                var relId = firstSheet?.Attributes()
                    .FirstOrDefault(a => a.Name.LocalName == "id")?.Value;
                if (relId != null)
                {
                    var rels = LoadXml(relsEntry);
                    var target = rels.Descendants()
                        .Where(e => e.Name.LocalName == "Relationship")
                        .FirstOrDefault(e => e.Attribute("Id")?.Value == relId)
                        ?.Attribute("Target")?.Value;
                    if (!string.IsNullOrWhiteSpace(target))
                    {
                        var path = target.StartsWith('/')
                            ? target.TrimStart('/')
                            : "xl/" + target.TrimStart('.', '/');
                        var entry = zip.GetEntry(path);
                        if (entry != null) return entry;
                    }
                }
            }
        }
        catch { /* fallback sheet1.xml bên dưới */ }
        return zip.GetEntry("xl/worksheets/sheet1.xml")
               ?? zip.Entries.FirstOrDefault(e =>
                   e.FullName.StartsWith("xl/worksheets/", StringComparison.OrdinalIgnoreCase)
                   && e.FullName.EndsWith(".xml", StringComparison.OrdinalIgnoreCase));
    }

    private static string CellValue(XElement cell, List<string> sharedStrings)
    {
        var type = cell.Attribute("t")?.Value;
        if (type == "inlineStr")
        {
            return string.Concat(cell.Descendants()
                .Where(e => e.Name.LocalName == "t").Select(e => e.Value));
        }
        var value = cell.Elements().FirstOrDefault(e => e.Name.LocalName == "v")?.Value
                    ?? string.Empty;
        if (type == "s" && int.TryParse(value, out var index)
            && index >= 0 && index < sharedStrings.Count)
        {
            return sharedStrings[index];
        }
        return value;
    }

    /// <summary>"B12" -> 1 (0-based). -1 nếu không parse được.</summary>
    private static int ColumnIndex(string cellReference)
    {
        var index = 0;
        var seen = false;
        foreach (var c in cellReference)
        {
            if (!char.IsLetter(c)) break;
            seen = true;
            index = index * 26 + (char.ToUpperInvariant(c) - 'A' + 1);
        }
        return seen ? index - 1 : -1;
    }

    // ---------- Header + validate từng dòng ----------

    /// <summary>Map tên cột chuẩn -> chỉ số cột. Lỗi nếu thiếu cột bắt buộc.</summary>
    public static bool TryMapHeaders(string[] headerRow,
        out Dictionary<string, int> columns, out string? error)
    {
        columns = new Dictionary<string, int>();
        error = null;
        for (var i = 0; i < headerRow.Length; i++)
        {
            var header = (headerRow[i] ?? string.Empty).Trim().TrimStart('﻿');
            var known = KnownHeaders.FirstOrDefault(x =>
                string.Equals(x, header, StringComparison.OrdinalIgnoreCase));
            if (known != null && !columns.ContainsKey(known)) columns[known] = i;
        }
        var mapped = columns;
        var missing = RequiredHeaders.Where(h => !mapped.ContainsKey(h)).ToList();
        if (missing.Count > 0)
        {
            error = $"File thiếu cột bắt buộc: {string.Join(", ", missing)}. " +
                    $"Header hợp lệ: {string.Join(",", KnownHeaders)}.";
            return false;
        }
        return true;
    }

    public static bool IsEmptyRow(string[] row)
        => row.All(c => string.IsNullOrWhiteSpace(c));

    private static string Cell(string[] row, Dictionary<string, int> columns, string header)
        => columns.TryGetValue(header, out var index) && index < row.Length
            ? (row[index] ?? string.Empty).Trim()
            : string.Empty;

    /// <summary>
    /// Validate 1 dòng dữ liệu. chapterExists kiểm tra chapterCode có thật.
    /// Trả ParsedImportQuestion hoặc error tiếng Việt cho dòng đó.
    /// </summary>
    public static bool TryValidateRow(string[] row, Dictionary<string, int> columns,
        Func<string, bool> chapterExists,
        out ParsedImportQuestion? parsed, out string? error)
    {
        parsed = null;
        error = null;

        var chapterCode = Cell(row, columns, "chapterCode");
        if (string.IsNullOrWhiteSpace(chapterCode))
        {
            error = "Thiếu chapterCode.";
            return false;
        }
        if (!chapterExists(chapterCode))
        {
            error = $"chapterCode '{chapterCode}' không tồn tại.";
            return false;
        }

        var typeRaw = Cell(row, columns, "type");
        var type = CanonicalType(typeRaw);
        if (type == null)
        {
            error = $"Loại câu hỏi (type) '{typeRaw}' không hợp lệ. " +
                    $"Hợp lệ: {string.Join(", ", EnglishCenterConsts.QuestionTypes)}.";
            return false;
        }

        var promptVi = Cell(row, columns, "promptVi");
        if (string.IsNullOrWhiteSpace(promptVi))
        {
            error = "Thiếu promptVi (nội dung câu hỏi tiếng Việt).";
            return false;
        }
        if (promptVi.Length > 4000)
        {
            error = "promptVi vượt quá 4000 ký tự.";
            return false;
        }

        var cefrRaw = Cell(row, columns, "cefrLevel");
        string? cefr = null;
        if (!string.IsNullOrWhiteSpace(cefrRaw))
        {
            cefr = EnglishCenterConsts.CefrLevels.FirstOrDefault(x =>
                string.Equals(x, cefrRaw, StringComparison.OrdinalIgnoreCase));
            if (cefr == null)
            {
                error = $"cefrLevel '{cefrRaw}' không hợp lệ (A1/A2/B1/B2/C1/C2).";
                return false;
            }
        }

        var optionsJson = Cell(row, columns, "optionsJson");
        var correctAnswer = Cell(row, columns, "correctAnswer");
        string finalOptionsJson;
        string finalCorrectAnswer;
        if (!string.IsNullOrWhiteSpace(optionsJson) || !string.IsNullOrWhiteSpace(correctAnswer))
        {
            if (string.IsNullOrWhiteSpace(optionsJson) || string.IsNullOrWhiteSpace(correctAnswer))
            {
                error = "optionsJson và correctAnswer phải đi cùng nhau.";
                return false;
            }
            if (!TryValidateDirectAnswer(optionsJson, correctAnswer, out error))
                return false;
            finalOptionsJson = optionsJson;
            finalCorrectAnswer = correctAnswer;
        }
        else
        {
            var optionTexts = new[]
            {
                Cell(row, columns, "optionA"), Cell(row, columns, "optionB"),
                Cell(row, columns, "optionC"), Cell(row, columns, "optionD")
            };
            var correctOption = Cell(row, columns, "correctOption").ToLowerInvariant();
            if (optionTexts.Count(t => !string.IsNullOrWhiteSpace(t)) < 2)
            {
                error = "Thiếu đáp án: cần ít nhất 2 lựa chọn optionA-optionD " +
                        "kèm correctOption, hoặc optionsJson + correctAnswer.";
                return false;
            }
            if (correctOption.Length != 1 || correctOption[0] is < 'a' or > 'd')
            {
                error = $"correctOption '{correctOption}' không hợp lệ (chỉ nhận a, b, c hoặc d).";
                return false;
            }
            if (string.IsNullOrWhiteSpace(optionTexts[correctOption[0] - 'a']))
            {
                error = $"correctOption '{correctOption}' trỏ tới lựa chọn đang trống.";
                return false;
            }
            var options = optionTexts
                .Select((text, i) => (Id: ((char)('a' + i)).ToString(), Text: text))
                .Where(o => !string.IsNullOrWhiteSpace(o.Text))
                .Select(o => new { id = o.Id, textVi = o.Text, textEn = o.Text })
                .ToList();
            finalOptionsJson = JsonSerializer.Serialize(options);
            finalCorrectAnswer = JsonSerializer.Serialize(
                new { optionIds = new[] { correctOption } });
        }

        if (finalOptionsJson.Length > 4000)
        {
            error = "optionsJson vượt quá 4000 ký tự.";
            return false;
        }
        if (finalCorrectAnswer.Length > 512)
        {
            error = "correctAnswer vượt quá 512 ký tự.";
            return false;
        }

        var promptEn = Cell(row, columns, "promptEn");
        var skill = Cell(row, columns, "skill");
        parsed = new ParsedImportQuestion
        {
            ChapterCode = chapterCode,
            Type = type,
            Skill = string.IsNullOrWhiteSpace(skill) ? "general" : skill,
            CefrLevel = cefr,
            PromptVi = promptVi,
            PromptEn = string.IsNullOrWhiteSpace(promptEn) ? promptVi : promptEn,
            OptionsJson = finalOptionsJson,
            CorrectAnswer = finalCorrectAnswer,
            ExplanationVi = NullIfEmpty(Cell(row, columns, "explanationVi")),
            ExplanationEn = NullIfEmpty(Cell(row, columns, "explanationEn"))
        };
        return true;
    }

    private static string? NullIfEmpty(string value)
        => string.IsNullOrWhiteSpace(value) ? null : value;

    /// <summary>
    /// optionsJson phải là mảng JSON không rỗng; correctAnswer dạng
    /// {"optionIds":[...]} / {"pairs":[[..]]} / {"sequence":[...]} / {"text":".."}
    /// và id tham chiếu phải tồn tại trong options (nếu options có id).
    /// correctAnswer text thuần (kiểu seed demo) được chấp nhận như cũ.
    /// </summary>
    private static bool TryValidateDirectAnswer(string optionsJson, string correctAnswer,
        out string? error)
    {
        error = null;
        var optionIds = new HashSet<string>();
        try
        {
            using var optionsDoc = JsonDocument.Parse(optionsJson);
            if (optionsDoc.RootElement.ValueKind != JsonValueKind.Array
                || optionsDoc.RootElement.GetArrayLength() == 0)
            {
                error = "optionsJson phải là mảng JSON không rỗng.";
                return false;
            }
            foreach (var option in optionsDoc.RootElement.EnumerateArray())
            {
                if (option.ValueKind == JsonValueKind.Object
                    && option.TryGetProperty("id", out var id)
                    && id.ValueKind == JsonValueKind.String)
                {
                    optionIds.Add(id.GetString()!);
                }
            }
        }
        catch (JsonException)
        {
            error = "optionsJson không phải JSON hợp lệ.";
            return false;
        }

        var trimmed = correctAnswer.Trim();
        if (!trimmed.StartsWith('{'))
        {
            // Đáp án text thuần: GradeAnswer so khớp với text/option học viên chọn.
            return true;
        }
        try
        {
            using var answerDoc = JsonDocument.Parse(trimmed);
            var root = answerDoc.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                error = "correctAnswer phải là object JSON hoặc text đáp án.";
                return false;
            }
            var referenced = new List<string>();
            if (root.TryGetProperty("optionIds", out var optionIdsElement))
            {
                if (optionIdsElement.ValueKind != JsonValueKind.Array
                    || optionIdsElement.GetArrayLength() == 0)
                {
                    error = "correctAnswer.optionIds phải là mảng không rỗng.";
                    return false;
                }
                referenced.AddRange(optionIdsElement.EnumerateArray()
                    .Select(x => x.ValueKind == JsonValueKind.String ? x.GetString()! : string.Empty));
            }
            else if (root.TryGetProperty("sequence", out var sequenceElement))
            {
                if (sequenceElement.ValueKind != JsonValueKind.Array
                    || sequenceElement.GetArrayLength() == 0)
                {
                    error = "correctAnswer.sequence phải là mảng không rỗng.";
                    return false;
                }
                referenced.AddRange(sequenceElement.EnumerateArray()
                    .Select(x => x.ValueKind == JsonValueKind.String ? x.GetString()! : string.Empty));
            }
            else if (root.TryGetProperty("pairs", out var pairsElement))
            {
                if (pairsElement.ValueKind != JsonValueKind.Array
                    || pairsElement.GetArrayLength() == 0)
                {
                    error = "correctAnswer.pairs phải là mảng không rỗng.";
                    return false;
                }
                foreach (var pair in pairsElement.EnumerateArray())
                {
                    if (pair.ValueKind != JsonValueKind.Array || pair.GetArrayLength() != 2)
                    {
                        error = "Mỗi phần tử correctAnswer.pairs phải là [idTrái, idPhải].";
                        return false;
                    }
                    referenced.AddRange(pair.EnumerateArray()
                        .Select(x => x.ValueKind == JsonValueKind.String ? x.GetString()! : string.Empty));
                }
            }
            else if (root.TryGetProperty("text", out var textElement))
            {
                if (textElement.ValueKind != JsonValueKind.String
                    || string.IsNullOrWhiteSpace(textElement.GetString()))
                {
                    error = "correctAnswer.text không được trống.";
                    return false;
                }
                return true;
            }
            else
            {
                error = "correctAnswer phải chứa một trong: optionIds, pairs, sequence, text.";
                return false;
            }

            if (referenced.Any(string.IsNullOrWhiteSpace))
            {
                error = "correctAnswer chứa id đáp án trống/không phải chuỗi.";
                return false;
            }
            if (optionIds.Count > 0)
            {
                var unknown = referenced.FirstOrDefault(id => !optionIds.Contains(id));
                if (unknown != null)
                {
                    error = $"correctAnswer tham chiếu id '{unknown}' không có trong optionsJson.";
                    return false;
                }
            }
            return true;
        }
        catch (JsonException)
        {
            error = "correctAnswer không phải JSON hợp lệ.";
            return false;
        }
    }
}
