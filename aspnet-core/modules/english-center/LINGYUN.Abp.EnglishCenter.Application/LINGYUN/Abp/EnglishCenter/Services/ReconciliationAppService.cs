using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Permissions;
using LINGYUN.Abp.EnglishCenter.Reconciliation;
using Volo.Abp;
using Volo.Abp.Domain.Entities;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// Đối soát VietQR bằng import sao kê (B3): không cần key ngân hàng, không
/// bảng mới. Mỗi dòng sao kê là một Payment (Method="VietQR",
/// Provider="BankStatementImport", TransactionRef=mã giao dịch ngân hàng,
/// metadata đối soát trong Note). Khớp tự động theo mã hóa đơn trong nội
/// dung chuyển khoản (chuẩn hoá bỏ dấu/khoảng trắng); khi khớp (đủ/một
/// phần/thừa) gạch nợ bằng đúng ConfirmPaymentCoreAsync hiện có (cập nhật
/// Invoice.PaidAmount/Status, tạo Receipt + CashbookEntry, cộng buổi/kích
/// hoạt hội viên) nên không gạch nợ hai lần. Import idempotent theo
/// TransactionRef.
/// </summary>
public class ReconciliationAppService : EcAppServiceBase, IReconciliationAppService
{
    public ReconciliationAppService()
    {
        LocalizationResource = typeof(Localization.EnglishCenterResource);
    }

    public async Task<ReconciliationTransactionsResultDto> GetTransactionsAsync(string? status = null, string? keyword = null)
    {
        await CheckAsync(EnglishCenterPermissions.Reconciliation.Default);
        var payments = await GetReconPaymentsAsync();
        var items = await MapItemsAsync(payments);
        var summary = Summarize(items);

        if (!string.IsNullOrWhiteSpace(status))
        {
            var wanted = status.Trim().ToLowerInvariant();
            items = items.Where(x => x.Status == wanted).ToList();
        }
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var needle = ReconciliationRules.Normalize(keyword);
            items = items.Where(x => needle.Length == 0
                || ReconciliationRules.Normalize(x.TransferContent).Contains(needle)
                || ReconciliationRules.Normalize(x.TransactionRef).Contains(needle)
                || ReconciliationRules.Normalize(x.SenderName).Contains(needle)
                || ReconciliationRules.Normalize(x.InvoiceCode).Contains(needle)
                || ReconciliationRules.Normalize(x.StudentName).Contains(needle)).ToList();
        }
        return new ReconciliationTransactionsResultDto { Items = items, Summary = summary };
    }

    public async Task<ImportBankStatementResultDto> ImportAsync(ImportBankStatementDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Reconciliation.Create);
        var rows = input?.Rows ?? [];
        var result = new ImportBankStatementResultDto { Total = rows.Count };

        var existing = await GetReconPaymentsAsync();
        var existingByRef = existing
            .GroupBy(x => ReconciliationRules.NormalizeTransactionRef(x.TransactionRef))
            .Where(g => g.Key.Length > 0)
            .ToDictionary(g => g.Key, g => g.First());
        var invoices = await Repo<Invoice>().GetListAsync();
        var invoiceByCode = invoices
            .GroupBy(x => x.Code)
            .ToDictionary(g => g.Key, g => g.First());
        var touched = new List<Payment>();

        foreach (var row in rows)
        {
            var transactionRef = ReconciliationRules.Truncate(row.TransactionRef, 512);
            // Dòng không hợp lệ (thiếu mã giao dịch hoặc số tiền ≤ 0) bị bỏ
            // qua, không import; Total - Imported - Duplicates là số dòng lỗi.
            if (string.IsNullOrWhiteSpace(transactionRef) || row.Amount <= 0) continue;

            if (existingByRef.TryGetValue(ReconciliationRules.NormalizeTransactionRef(transactionRef), out var duplicate))
            {
                result.Duplicates++;
                touched.Add(duplicate);
                continue;
            }

            var transferContent = ReconciliationRules.Truncate(row.TransferContent, 1000);
            var (status, reason, invoice) = ClassifyRow(row.Amount, transferContent, invoices, invoiceByCode);

            var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
            {
                Code = NewCode("PAY"),
                Amount = row.Amount,
                Method = ReconciliationRules.Method,
                Provider = ReconciliationRules.Provider,
                Status = "Pending",
                TransactionRef = transactionRef,
                PaidAt = row.TransactionDate ?? Clock.Now,
                Note = ReconciliationRules.SerializeNote(new ReconciliationNote
                {
                    TransferContent = transferContent,
                    SenderName = ReconciliationRules.Truncate(row.SenderName, 256),
                    SenderAccount = ReconciliationRules.Truncate(row.SenderAccount, 128),
                    SourceName = ReconciliationRules.Truncate(input?.SourceName, 256),
                    TransactionDate = row.TransactionDate,
                    Status = status,
                    MatchReason = reason
                })
            };
            if (invoice != null)
            {
                payment.InvoiceId = invoice.Id;
                payment.StudentId = invoice.StudentId;
                payment.MembershipId = invoice.MembershipId;
            }
            await Repo<Payment>().InsertAsync(payment, autoSave: true);
            existingByRef[ReconciliationRules.NormalizeTransactionRef(transactionRef)] = payment;
            result.Imported++;
            touched.Add(payment);

            if (invoice != null)
            {
                await ConfirmMatchedAsync(payment, transferContent, reason);
                // Đồng bộ số còn nợ trong bộ nhớ cho các dòng sau cùng file.
                var refreshed = await Repo<Invoice>().FindAsync(invoice.Id);
                if (refreshed != null)
                {
                    var index = invoices.FindIndex(x => x.Id == invoice.Id);
                    if (index >= 0) invoices[index] = refreshed;
                    invoiceByCode[refreshed.Code] = refreshed;
                }
            }

            switch (status)
            {
                case ReconciliationRules.StatusMatched: result.Matched++; break;
                case ReconciliationRules.StatusPartial: result.Partial++; break;
                default: result.Unmatched++; break;
            }
        }

        result.Items = await MapItemsAsync(touched);
        return result;
    }

    public async Task<OpenInvoicesResultDto> GetOpenInvoicesAsync(string? keyword = null)
    {
        await CheckAsync(EnglishCenterPermissions.Reconciliation.Default);
        var invoices = (await Repo<Invoice>().GetListAsync())
            .Where(x => ReconciliationRules.IsOpenInvoice(x.Status, x.Amount, x.Discount, x.PaidAmount))
            .OrderBy(x => x.DueDate)
            .ToList();
        var students = (await Repo<StudentProfile>().GetListAsync()).ToDictionary(x => x.Id, x => x.FullName);
        var items = invoices.Select(x => new OpenInvoiceDto
        {
            Id = x.Id,
            Code = x.Code,
            StudentName = students.GetValueOrDefault(x.StudentId),
            Amount = x.Amount,
            PaidAmount = x.PaidAmount,
            Remaining = ReconciliationRules.Remaining(x.Amount, x.Discount, x.PaidAmount),
            DueDate = x.DueDate,
            Status = x.Status
        }).ToList();
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var needle = ReconciliationRules.Normalize(keyword);
            items = items.Where(x => needle.Length == 0
                || ReconciliationRules.Normalize(x.Code).Contains(needle)
                || ReconciliationRules.Normalize(x.StudentName).Contains(needle)).ToList();
        }
        return new OpenInvoicesResultDto { Items = items.Take(500).ToList() };
    }

    public async Task<ReconciliationTransactionDto> MatchAsync(Guid id, MatchReconciliationDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Reconciliation.Edit);
        var payment = await GetReconPaymentAsync(id);
        var note = ReconciliationRules.ParseNote(payment.Note) ?? new ReconciliationNote();
        if (note.Status != ReconciliationRules.StatusUnmatched || payment.Status == "Confirmed")
            throw new BusinessException(EnglishCenterErrorCodes.ReconciliationAlreadyProcessed);

        var invoice = await Repo<Invoice>().GetAsync(input.InvoiceId);
        var remaining = ReconciliationRules.Remaining(invoice.Amount, invoice.Discount, invoice.PaidAmount);
        if (!ReconciliationRules.IsOpenInvoice(invoice.Status, invoice.Amount, invoice.Discount, invoice.PaidAmount))
            throw new BusinessException(EnglishCenterErrorCodes.ReconciliationInvoiceNotOpen)
                .WithData("InvoiceCode", invoice.Code);

        var classification = ReconciliationRules.ClassifyAmount(payment.Amount, remaining);
        var (status, reason) = classification switch
        {
            ReconciliationRules.StatusPartial => (ReconciliationRules.StatusPartial,
                ReconciliationRules.ManualPartialReason(invoice.Code, remaining - payment.Amount)),
            ReconciliationRules.ClassifyOverpaid => (ReconciliationRules.StatusMatched,
                ReconciliationRules.ManualOverpaidReason(invoice.Code, payment.Amount - remaining)),
            _ => (ReconciliationRules.StatusMatched, ReconciliationRules.ManualMatchedReason(invoice.Code))
        };

        payment.InvoiceId = invoice.Id;
        payment.StudentId = invoice.StudentId;
        payment.MembershipId = invoice.MembershipId;
        payment.PaidAt ??= Clock.Now;
        note.Status = status;
        note.MatchReason = reason;
        payment.Note = ReconciliationRules.SerializeNote(note);
        await Repo<Payment>().UpdateAsync(payment, autoSave: true);
        await ConfirmMatchedAsync(payment, note.TransferContent, reason);
        return (await MapItemsAsync([payment])).First();
    }

    public async Task<ReconciliationTransactionDto> IgnoreAsync(Guid id, IgnoreReconciliationDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Reconciliation.Edit);
        var payment = await GetReconPaymentAsync(id);
        var note = ReconciliationRules.ParseNote(payment.Note) ?? new ReconciliationNote();
        if (note.Status == ReconciliationRules.StatusIgnored)
            return (await MapItemsAsync([payment])).First();
        if (note.Status != ReconciliationRules.StatusUnmatched || payment.Status == "Confirmed")
            throw new BusinessException(EnglishCenterErrorCodes.ReconciliationAlreadyProcessed);

        note.Status = ReconciliationRules.StatusIgnored;
        note.MatchReason = ReconciliationRules.IgnoredReason(input?.Reason);
        payment.Note = ReconciliationRules.SerializeNote(note);
        payment.Status = "Ignored";
        await Repo<Payment>().UpdateAsync(payment, autoSave: true);
        return (await MapItemsAsync([payment])).First();
    }

    /// <summary>Phân loại một dòng sao kê; invoice khác null nghĩa là gạch nợ.</summary>
    private static (string Status, string Reason, Invoice? Invoice) ClassifyRow(
        decimal amount, string? transferContent, List<Invoice> invoices, Dictionary<string, Invoice> invoiceByCode)
    {
        var code = ReconciliationRules.FindInvoiceCode(transferContent, invoiceByCode.Keys);
        if (code == null)
        {
            var candidate = ReconciliationRules.ExtractCandidateCode(transferContent);
            return (ReconciliationRules.StatusUnmatched,
                candidate != null ? ReconciliationRules.UnknownCodeReason(candidate) : ReconciliationRules.NoCodeReason(),
                null);
        }
        var invoice = invoiceByCode[code];
        if (ReconciliationRules.IsCancelled(invoice.Status))
            return (ReconciliationRules.StatusUnmatched, ReconciliationRules.CancelledReason(invoice.Code), null);
        var remaining = ReconciliationRules.Remaining(invoice.Amount, invoice.Discount, invoice.PaidAmount);
        if (remaining <= 0)
            return (ReconciliationRules.StatusUnmatched, ReconciliationRules.AlreadyPaidReason(invoice.Code), null);

        return ReconciliationRules.ClassifyAmount(amount, remaining) switch
        {
            ReconciliationRules.StatusPartial => (ReconciliationRules.StatusPartial,
                ReconciliationRules.PartialReason(invoice.Code, remaining - amount), invoice),
            ReconciliationRules.ClassifyOverpaid => (ReconciliationRules.StatusMatched,
                ReconciliationRules.OverpaidReason(invoice.Code, amount - remaining), invoice),
            _ => (ReconciliationRules.StatusMatched, ReconciliationRules.MatchedReason(invoice.Code), invoice)
        };
    }

    /// <summary>
    /// Gạch nợ qua flow xác nhận thanh toán hiện có (Invoice.PaidAmount cộng
    /// đủ số tiền thực nhận kể cả thừa, Receipt + CashbookEntry, chống gạch
    /// hai lần nhờ trạng thái Confirmed), rồi ghi chú phiếu thu dễ đọc thay
    /// cho metadata JSON.
    /// </summary>
    private async Task ConfirmMatchedAsync(Payment payment, string? transferContent, string? reason)
    {
        await ConfirmPaymentCoreAsync(payment);
        var receipt = (await Repo<Receipt>().GetListAsync(x => x.PaymentId == payment.Id)).FirstOrDefault();
        if (receipt != null)
        {
            receipt.Note = ReconciliationRules.Truncate(
                $"Đối soát VietQR: {transferContent} ({reason})", 2000);
            await Repo<Receipt>().UpdateAsync(receipt, autoSave: true);
        }
    }

    private async Task<List<Payment>> GetReconPaymentsAsync()
    {
        var payments = await Repo<Payment>().GetListAsync(x => x.Provider == ReconciliationRules.Provider);
        return payments.OrderByDescending(x => x.CreationTime).ToList();
    }

    private async Task<Payment> GetReconPaymentAsync(Guid id)
    {
        var payment = await Repo<Payment>().FindAsync(id);
        if (payment == null || payment.Provider != ReconciliationRules.Provider)
            throw new EntityNotFoundException(typeof(Payment), id);
        return payment;
    }

    private async Task<List<ReconciliationTransactionDto>> MapItemsAsync(List<Payment> payments)
    {
        var invoiceIds = payments.Where(x => x.InvoiceId.HasValue).Select(x => x.InvoiceId!.Value).Distinct().ToList();
        var invoices = invoiceIds.Count == 0
            ? new Dictionary<Guid, Invoice>()
            : (await Repo<Invoice>().GetListAsync(x => invoiceIds.Contains(x.Id))).ToDictionary(x => x.Id);
        var students = (await Repo<StudentProfile>().GetListAsync()).ToDictionary(x => x.Id, x => x.FullName);
        return payments.Select(payment =>
        {
            var note = ReconciliationRules.ParseNote(payment.Note);
            var invoice = payment.InvoiceId.HasValue ? invoices.GetValueOrDefault(payment.InvoiceId.Value) : null;
            var studentId = payment.StudentId ?? invoice?.StudentId;
            return new ReconciliationTransactionDto
            {
                Id = payment.Id,
                TransactionRef = payment.TransactionRef,
                Amount = payment.Amount,
                TransferContent = note?.TransferContent,
                TransactionDate = note?.TransactionDate ?? payment.PaidAt ?? payment.CreationTime,
                SenderName = note?.SenderName,
                Status = note?.Status ?? (payment.Status == "Confirmed"
                    ? ReconciliationRules.StatusMatched
                    : payment.Status == "Ignored" ? ReconciliationRules.StatusIgnored : ReconciliationRules.StatusUnmatched),
                MatchReason = note?.MatchReason,
                InvoiceId = payment.InvoiceId,
                InvoiceCode = invoice?.Code,
                StudentName = studentId.HasValue ? students.GetValueOrDefault(studentId.Value) : null,
                CreatedAt = payment.CreationTime
            };
        }).ToList();
    }

    private static ReconciliationSummaryDto Summarize(List<ReconciliationTransactionDto> items) => new()
    {
        UnmatchedCount = items.Count(x => x.Status == ReconciliationRules.StatusUnmatched),
        UnmatchedAmount = items.Where(x => x.Status == ReconciliationRules.StatusUnmatched).Sum(x => x.Amount),
        MatchedCount = items.Count(x => x.Status == ReconciliationRules.StatusMatched),
        MatchedAmount = items.Where(x => x.Status == ReconciliationRules.StatusMatched).Sum(x => x.Amount),
        PartialCount = items.Count(x => x.Status == ReconciliationRules.StatusPartial),
        IgnoredCount = items.Count(x => x.Status == ReconciliationRules.StatusIgnored)
    };
}
