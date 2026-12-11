using LINGYUN.Abp.EnglishCenter.Reconciliation;
using Shouldly;
using Xunit;

namespace LINGYUN.Abp.EnglishCenter.Tests;

public class ReconciliationRulesTests
{
    [Theory]
    [InlineData("Thanh toán học phí INV-DEMO-003", "THANHTOANHOCPHIINVDEMO003")]
    [InlineData("Đóng tiền đợt 2", "DONGTIENDOT2")]
    [InlineData("  inv-20261211-abc123  ", "INV20261211ABC123")]
    [InlineData("CK: INV/DEMO.003 (tháng 12)", "CKINVDEMO003THANG12")]
    [InlineData("", "")]
    [InlineData(null, "")]
    public void Normalize_Should_Strip_Vietnamese_Diacritics_And_Special_Chars(string? input, string expected)
        => ReconciliationRules.Normalize(input).ShouldBe(expected);

    [Fact]
    public void FindInvoiceCode_Should_Find_Code_Despite_Diacritics_Spaces_And_Dashes()
    {
        var codes = new[] { "INV-DEMO-001", "INV-DEMO-003", "INV-20261211-ABC123" };
        ReconciliationRules.FindInvoiceCode("Thanh toán INV DEMO 003 hoc phi", codes).ShouldBe("INV-DEMO-003");
        ReconciliationRules.FindInvoiceCode("CK invdemo001", codes).ShouldBe("INV-DEMO-001");
        ReconciliationRules.FindInvoiceCode("phu huynh chuyen tien", codes).ShouldBeNull();
        ReconciliationRules.FindInvoiceCode(null, codes).ShouldBeNull();
    }

    [Fact]
    public void FindInvoiceCode_Should_Prefer_Longest_Code_And_Ignore_Too_Short_Codes()
    {
        var codes = new[] { "INV-DEMO-00", "INV-DEMO-003", "AB1" };
        // Cả hai mã đều là chuỗi con của nội dung; mã dài/cụ thể hơn thắng.
        ReconciliationRules.FindInvoiceCode("THANH TOAN INV-DEMO-003", codes).ShouldBe("INV-DEMO-003");
        ReconciliationRules.FindInvoiceCode("AB1 hoc phi", codes).ShouldBeNull();
    }

    [Theory]
    [InlineData("Thanh toan INV-DEMO-999", "INVDEMO999")]
    [InlineData("PHU HUYNH CHUYEN TIEN HOC PHI", null)]
    [InlineData(null, null)]
    public void ExtractCandidateCode_Should_Guess_Unknown_Invoice_Code(string? content, string? expected)
        => ReconciliationRules.ExtractCandidateCode(content).ShouldBe(expected);

    [Theory]
    [InlineData(1500000, 1500000, "matched")]
    [InlineData(1000000, 1500000, "partial")]
    [InlineData(2000000, 1500000, "overpaid")]
    public void ClassifyAmount_Should_Classify_Matched_Partial_Overpaid(
        decimal amount, decimal remaining, string expected)
        => ReconciliationRules.ClassifyAmount(amount, remaining).ShouldBe(expected);

    [Theory]
    [InlineData("Unpaid", 1500000, 0, 0, true)]
    [InlineData("Partial", 1500000, 0, 1000000, true)]
    [InlineData("Overdue", 1500000, 100000, 1400000, false)]
    [InlineData("Paid", 1500000, 0, 1500000, false)]
    [InlineData("Cancelled", 1500000, 0, 0, false)]
    public void IsOpenInvoice_Should_Only_Be_True_When_Debt_Remains(
        string status, decimal amount, decimal discount, decimal paid, bool expected)
        => ReconciliationRules.IsOpenInvoice(status, amount, discount, paid).ShouldBe(expected);

    [Fact]
    public void IsDuplicateRef_Should_Be_Case_And_Whitespace_Insensitive()
    {
        var existing = new string?[] { "FT261211001", " DEMO-RECON-001 ", null };
        ReconciliationRules.IsDuplicateRef("ft261211001", existing).ShouldBeTrue();
        ReconciliationRules.IsDuplicateRef("DEMO-RECON-001", existing).ShouldBeTrue();
        ReconciliationRules.IsDuplicateRef("FT999", existing).ShouldBeFalse();
        ReconciliationRules.IsDuplicateRef("", existing).ShouldBeFalse();
        ReconciliationRules.IsDuplicateRef(null, existing).ShouldBeFalse();
    }

    [Fact]
    public void Note_Should_RoundTrip_Through_Payment_Note()
    {
        var note = new ReconciliationNote
        {
            TransferContent = "Thanh toán INV-DEMO-003",
            SenderName = "TRAN THI LAN",
            SenderAccount = "0123456789",
            SourceName = "sao-ke-thang-12.csv",
            TransactionDate = new DateTime(2026, 12, 11, 9, 30, 0),
            Status = ReconciliationRules.StatusPartial,
            MatchReason = ReconciliationRules.PartialReason("INV-DEMO-003", 500000)
        };
        var parsed = ReconciliationRules.ParseNote(ReconciliationRules.SerializeNote(note));
        parsed.ShouldNotBeNull();
        parsed!.TransferContent.ShouldBe(note.TransferContent);
        parsed.SenderName.ShouldBe(note.SenderName);
        parsed.Status.ShouldBe("partial");
        parsed.MatchReason.ShouldContain("INV-DEMO-003");
        parsed.MatchReason.ShouldContain("500.000");
        ReconciliationRules.ParseNote("ghi chú thường").ShouldBeNull();
        ReconciliationRules.ParseNote(null).ShouldBeNull();
    }

    [Fact]
    public void Reasons_Should_Be_Clear_Vietnamese()
    {
        ReconciliationRules.NoCodeReason().ShouldContain("không chứa mã hóa đơn");
        ReconciliationRules.UnknownCodeReason("INVDEMO999").ShouldContain("không tìm thấy hóa đơn");
        ReconciliationRules.AlreadyPaidReason("INV-DEMO-001").ShouldContain("đã thanh toán đủ");
        ReconciliationRules.OverpaidReason("INV-DEMO-003", 500000).ShouldContain("thừa 500.000 đ");
        ReconciliationRules.IgnoredReason(null).ShouldContain("bỏ qua");
        ReconciliationRules.IgnoredReason("tiền thuê nhà").ShouldContain("tiền thuê nhà");
    }
}
