using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Providers;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Domain.Repositories;

namespace LINGYUN.Abp.EnglishCenter.Services;

public class InvoiceAppService : EcCrudAppService<Invoice, InvoiceDto, InvoiceCreateUpdateDto>, IInvoiceAppService
{
    public InvoiceAppService(IRepository<Invoice, Guid> repository) : base(repository, "Invoices") { }

    protected override Task ValidateAsync(Invoice entity, InvoiceCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("INV");
        if (entity.IssuedAt == default) entity.IssuedAt = Clock.Now;
        if (entity.DueDate == default) entity.DueDate = Clock.Now.AddDays(7);
        if (entity.TuitionPackageId.HasValue && entity.Amount <= 0)
        {
            // Giá lấy từ gói ở AfterSave không tiện; client nên gửi Amount, seed gửi sẵn.
        }
        entity.Status = InvoiceStatusOf(entity);
        return Task.CompletedTask;
    }

    protected override async Task EnrichAsync(List<InvoiceDto> dtos)
    {
        var students = await Repo<StudentProfile>().GetListAsync();
        foreach (var dto in dtos)
        {
            dto.RemainingAmount = dto.Amount - dto.Discount - dto.PaidAmount;
            dto.StudentName = students.FirstOrDefault(x => x.Id == dto.StudentId)?.FullName;
        }
    }

    /// <summary>Thu tiền trực tiếp (tiền mặt/chuyển khoản đã nhận) hoặc tạo payment pending cho VietQR.</summary>
    public async Task<PaymentDto> PayAsync(Guid id, PayInvoiceDto input)
    {
        await CheckAsync("EnglishCenter.Payments.Create");
        var invoice = await Repository.GetAsync(id);
        var remaining = invoice.Amount - invoice.Discount - invoice.PaidAmount;
        var amount = input.Amount > 0 ? input.Amount : remaining;
        if (amount <= 0) throw new BusinessException(EnglishCenterErrorCodes.InvalidState);
        var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("PAY"),
            InvoiceId = invoice.Id,
            StudentId = invoice.StudentId,
            MembershipId = invoice.MembershipId,
            Amount = amount,
            Method = input.Method,
            Status = "Pending",
            TransactionRef = input.TransactionRef,
            Note = input.Note
        };
        await Repo<Payment>().InsertAsync(payment, autoSave: true);
        if (input.Method != "VietQR")
        {
            await ConfirmPaymentCoreAsync(payment, input.TransactionRef, input.Note);
        }
        return EcMap.Map<PaymentDto>(payment);
    }

    public async Task<PagedResultDto<DebtDto>> GetDebtsAsync(EcListInput input)
    {
        var query = await Repository.GetQueryableAsync();
        query = await ApplyScopeAsync(query);
        var invoices = await AsyncExecuter.ToListAsync(query.Where(x => x.Status != "Paid" && x.Status != "Cancelled"));
        var students = await Repo<StudentProfile>().GetListAsync();
        var debts = invoices
            .Select(x => new DebtDto
            {
                InvoiceId = x.Id,
                InvoiceCode = x.Code,
                StudentId = x.StudentId,
                StudentName = students.FirstOrDefault(s => s.Id == x.StudentId)?.FullName,
                Amount = x.Amount,
                PaidAmount = x.PaidAmount,
                RemainingAmount = x.Amount - x.Discount - x.PaidAmount,
                DueDate = x.DueDate,
                OverdueDays = Math.Max(0, (Clock.Now.Date - x.DueDate.Date).Days),
                Status = x.Status
            })
            .Where(x => x.RemainingAmount > 0)
            .Select(x =>
            {
                x.AgingBucket = x.OverdueDays == 0 ? "Chưa đến hạn" : x.OverdueDays <= 30 ? "1-30 ngày" : x.OverdueDays <= 60 ? "31-60 ngày" : "Trên 60 ngày";
                return x;
            })
            .OrderByDescending(x => x.OverdueDays).ToList();
        var total = debts.Count;
        var max = input.MaxResultCount <= 0 ? 10 : input.MaxResultCount;
        return new PagedResultDto<DebtDto>(total, debts.Skip(input.SkipCount).Take(max).ToList());
    }
}

public class PaymentAppService : EcCrudAppService<Payment, PaymentDto, PaymentCreateUpdateDto>, IPaymentAppService
{
    private readonly IEnumerable<IEcPaymentProvider> _providers;

    public PaymentAppService(IRepository<Payment, Guid> repository, IEnumerable<IEcPaymentProvider> providers)
        : base(repository, "Payments")
    {
        _providers = providers;
    }

    protected override Task ValidateAsync(Payment entity, PaymentCreateUpdateDto input, bool isNew)
    {
        if (string.IsNullOrWhiteSpace(entity.Code)) entity.Code = NewCode("PAY");
        if (string.IsNullOrWhiteSpace(entity.Status)) entity.Status = "Pending";
        if (string.IsNullOrWhiteSpace(entity.Method)) entity.Method = "Cash";
        return Task.CompletedTask;
    }

    /// <summary>
    /// Tạo VietQR động theo tài khoản cơ sở (hoặc cấu hình Payment:VietQr*).
    /// Payment ở trạng thái Pending; gạch nợ bằng confirm thủ công/demo hoặc
    /// đối tác đối soát gọi confirm — không tự nhận đã thu tiền.
    /// </summary>
    public async Task<VietQrResultDto> CreateVietQrAsync(VietQrPaymentDto input)
    {
        await CheckAsync("EnglishCenter.Payments.Create");
        Invoice? invoice = input.InvoiceId.HasValue ? await Repo<Invoice>().GetAsync(input.InvoiceId.Value) : null;
        var amount = input.Amount > 0 ? input.Amount
            : invoice != null ? invoice.Amount - invoice.Discount - invoice.PaidAmount : 0;
        if (amount <= 0) throw new BusinessException(EnglishCenterErrorCodes.InvalidState);
        var studentId = input.StudentId ?? invoice?.StudentId;
        if (IsStudentOnly || IsParentOnly) studentId = await ResolveStudentIdAsync(studentId);

        var settings = await GetSettingsAsync();
        var branchId = input.BranchId ?? invoice?.BranchId;
        BranchProfile? branch = branchId.HasValue ? await Repo<BranchProfile>().FindAsync(branchId.Value) : null;
        var bankBin = branch?.VietQrBankBin ?? Setting(settings, "Payment:VietQrBankBin");
        var accountNo = branch?.VietQrAccountNo ?? Setting(settings, "Payment:VietQrAccountNo");
        var accountName = branch?.VietQrAccountName ?? Setting(settings, "Payment:VietQrAccountName") ?? "ENGLISH CENTER";
        if (string.IsNullOrWhiteSpace(bankBin) || string.IsNullOrWhiteSpace(accountNo))
            throw new BusinessException(EnglishCenterErrorCodes.VietQrNotConfigured);

        var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("PAY"),
            InvoiceId = invoice?.Id,
            StudentId = studentId,
            MembershipId = invoice?.MembershipId,
            Amount = amount,
            Method = "VietQR",
            Status = "Pending",
            Provider = "VietQR",
            Note = input.Description
        };
        var transferContent = input.Description ?? $"EC {payment.Code}" + (invoice != null ? $" {invoice.Code}" : "");
        payment.QrPayload = VietQrPayloadBuilder.Build(bankBin, accountNo, accountName, amount, transferContent);
        payment.TransactionRef = transferContent;
        await Repository.InsertAsync(payment, autoSave: true);
        return new VietQrResultDto
        {
            PaymentId = payment.Id,
            QrPayload = payment.QrPayload,
            BankBin = bankBin,
            AccountNo = accountNo,
            AccountName = accountName,
            Amount = amount,
            TransferContent = transferContent,
            Status = payment.Status
        };
    }

    /// <summary>Đối soát thủ công/demo: kế toán xác nhận đã nhận tiền (hoặc webhook đối tác gọi sau khi verify).</summary>
    public async Task<PaymentDto> ConfirmAsync(Guid id, ConfirmPaymentDto input)
    {
        await CheckAsync("EnglishCenter.Payments.Confirm");
        var payment = await Repository.GetAsync(id);
        await ConfirmPaymentCoreAsync(payment, input.TransactionRef, input.Note);
        return EcMap.Map<PaymentDto>(payment);
    }

    public async Task<ProviderPaymentResultDto> CreateProviderPaymentAsync(ProviderPaymentDto input)
    {
        await CheckAsync("EnglishCenter.Payments.Create");
        var provider = _providers.FirstOrDefault(p => string.Equals(p.Name, input.Provider, StringComparison.OrdinalIgnoreCase))
            ?? throw new BusinessException(EnglishCenterErrorCodes.PaymentProviderNotConfigured).WithData("Provider", input.Provider);
        var settings = await GetSettingsAsync();
        if (!provider.IsConfigured(settings))
            throw new BusinessException(EnglishCenterErrorCodes.PaymentProviderNotConfigured).WithData("Provider", input.Provider);
        Invoice? invoice = input.InvoiceId.HasValue ? await Repo<Invoice>().GetAsync(input.InvoiceId.Value) : null;
        var amount = input.Amount > 0 ? input.Amount : invoice != null ? invoice.Amount - invoice.Discount - invoice.PaidAmount : 0;
        if (amount <= 0) throw new BusinessException(EnglishCenterErrorCodes.InvalidState);
        var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("PAY"),
            InvoiceId = invoice?.Id,
            StudentId = input.StudentId ?? invoice?.StudentId,
            Amount = amount,
            Method = provider.Name,
            Status = "Pending",
            Provider = provider.Name,
            Note = input.Description
        };
        await Repository.InsertAsync(payment, autoSave: true);
        var url = await provider.CreatePaymentUrlAsync(settings, payment.Id, amount,
            input.Description ?? $"Thanh toan {payment.Code}", input.ReturnUrl);
        return new ProviderPaymentResultDto { PaymentId = payment.Id, Provider = provider.Name, PaymentUrl = url, Status = payment.Status };
    }
}

public class PayrollAppService : EcCrudAppService<Payroll, PayrollDto, PayrollCreateUpdateDto>, IPayrollAppService
{
    public PayrollAppService(IRepository<Payroll, Guid> repository) : base(repository, "Payroll") { }

    /// <summary>Tính lương theo buổi đã dạy (session Completed/Rescheduled đã qua) trong kỳ yyyy-MM.</summary>
    public async Task<ListResultDto<PayrollDto>> CalculateAsync(CalculatePayrollDto input)
    {
        await CheckAsync("EnglishCenter.Payroll.Calculate");
        if (!DateTime.TryParse(input.Period + "-01", out var monthStart))
            throw new BusinessException(EnglishCenterErrorCodes.InvalidState).WithData("Period", input.Period);
        var monthEnd = monthStart.AddMonths(1);
        var teachers = input.TeacherId.HasValue
            ? new List<TeacherProfile> { await Repo<TeacherProfile>().GetAsync(input.TeacherId.Value) }
            : await Repo<TeacherProfile>().GetListAsync(x => x.Status == "Active");
        var results = new List<PayrollDto>();
        foreach (var teacher in teachers)
        {
            var sessions = await Repo<ClassSession>().GetListAsync(x =>
                x.TeacherId == teacher.Id && x.Date >= monthStart && x.Date < monthEnd && x.Status != "Cancelled");
            var hours = sessions.Sum(x => (x.EndMinutes - x.StartMinutes) / 60.0);
            var rate = teacher.RatePerSession > 0 ? teacher.RatePerSession : teacher.HourlyRate * 1.5m;
            var gross = sessions.Count * rate;
            var existing = await Repository.FirstOrDefaultAsync(x => x.TeacherId == teacher.Id && x.Period == input.Period);
            var payroll = existing ?? new Payroll(GuidGenerator.Create(), CurrentTenant.Id)
            {
                TeacherId = teacher.Id,
                Period = input.Period
            };
            if (payroll.Status == "Paid") { results.Add(EcMap.Map<PayrollDto>(payroll)); continue; }
            payroll.SessionCount = sessions.Count;
            payroll.Hours = Math.Round(hours, 2);
            payroll.RatePerSession = rate;
            payroll.GrossAmount = gross;
            payroll.Bonus = input.Bonus;
            payroll.Deduction = input.Deduction;
            payroll.NetAmount = gross + input.Bonus - input.Deduction;
            payroll.Status = "Draft";
            payroll.CalculatedAt = Clock.Now;
            if (existing == null) await Repository.InsertAsync(payroll, autoSave: true);
            else await Repository.UpdateAsync(payroll, autoSave: true);
            results.Add(EcMap.Map<PayrollDto>(payroll));
        }
        return new ListResultDto<PayrollDto>(results);
    }

    public async Task<PayrollDto> ApproveAsync(Guid id)
    {
        await CheckAsync("EnglishCenter.Payroll.Edit");
        var payroll = await Repository.GetAsync(id);
        payroll.Status = "Approved";
        await Repository.UpdateAsync(payroll, autoSave: true);
        return EcMap.Map<PayrollDto>(payroll);
    }

    public async Task<PayrollDto> MarkPaidAsync(Guid id)
    {
        await CheckAsync("EnglishCenter.Payroll.Edit");
        var payroll = await Repository.GetAsync(id);
        payroll.Status = "Paid";
        await Repository.UpdateAsync(payroll, autoSave: true);
        await Repo<CashbookEntry>().InsertAsync(new CashbookEntry(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Date = Clock.Now,
            Type = "Expense",
            Category = "Payroll",
            Amount = payroll.NetAmount,
            Description = $"Chi lương giáo viên kỳ {payroll.Period}"
        }, autoSave: true);
        return EcMap.Map<PayrollDto>(payroll);
    }
}

public class MembershipAppService : EcCrudAppService<Membership, MembershipDto, MembershipCreateUpdateDto>, IMembershipAppService
{
    private readonly IPaymentAppService _paymentAppService;

    public MembershipAppService(IRepository<Membership, Guid> repository, IPaymentAppService paymentAppService)
        : base(repository, "Memberships")
    {
        _paymentAppService = paymentAppService;
    }

    /// <summary>Mua hội viên cá nhân/gia đình qua payment: tạo membership Pending + hóa đơn + VietQR (hoặc thu trực tiếp).</summary>
    public async Task<PurchaseMembershipResultDto> PurchaseAsync(PurchaseMembershipDto input)
    {
        await CheckAsync("EnglishCenter.Memberships.Create");
        var studentId = input.StudentId;
        if (IsStudentOnly || IsParentOnly) studentId = await ResolveStudentIdAsync(studentId);
        var membership = new Membership(GuidGenerator.Create(), CurrentTenant.Id)
        {
            StudentId = studentId,
            ParentId = input.ParentId ?? (await MyParentAsync())?.Id,
            PlanName = input.PlanName,
            Type = input.Type,
            Price = input.Price,
            StartDate = Clock.Now.Date,
            EndDate = Clock.Now.Date.AddDays(input.DurationDays <= 0 ? 365 : input.DurationDays),
            Status = "Pending",
            MemberStudentIdsJson = System.Text.Json.JsonSerializer.Serialize(input.MemberStudentIds)
        };
        await Repository.InsertAsync(membership, autoSave: true);
        var invoice = new Invoice(GuidGenerator.Create(), CurrentTenant.Id)
        {
            Code = NewCode("INV"),
            StudentId = studentId ?? input.MemberStudentIds.FirstOrDefault(),
            MembershipId = membership.Id,
            Amount = input.Price,
            DueDate = Clock.Now.AddDays(3),
            IssuedAt = Clock.Now,
            Status = "Unpaid",
            Note = $"Hội viên {input.PlanName}"
        };
        await Repo<Invoice>().InsertAsync(invoice, autoSave: true);

        var result = new PurchaseMembershipResultDto
        {
            Membership = EcMap.Map<MembershipDto>(membership),
            Invoice = EcMap.Map<InvoiceDto>(invoice)
        };
        if (string.Equals(input.Method, "VietQR", StringComparison.OrdinalIgnoreCase))
        {
            result.VietQr = await _paymentAppService.CreateVietQrAsync(new VietQrPaymentDto
            {
                InvoiceId = invoice.Id,
                StudentId = studentId,
                Amount = input.Price,
                Description = $"EC Hoi vien {invoice.Code}"
            });
        }
        else
        {
            var payment = new Payment(GuidGenerator.Create(), CurrentTenant.Id)
            {
                Code = NewCode("PAY"),
                InvoiceId = invoice.Id,
                StudentId = studentId,
                MembershipId = membership.Id,
                Amount = input.Price,
                Method = input.Method,
                Status = "Pending"
            };
            await Repo<Payment>().InsertAsync(payment, autoSave: true);
            await ConfirmPaymentCoreAsync(payment);
            result.Payment = EcMap.Map<PaymentDto>(payment);
            result.Membership = EcMap.Map<MembershipDto>(await Repository.GetAsync(membership.Id));
        }
        return result;
    }
}
