using LINGYUN.Abp.EnglishCenter.Dtos;
using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.EnglishCenter.Permissions;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Authorization;
using Volo.Abp.Data;
// Learning cũng có QuestionDto (mô hình chơi) — ở đây luôn là DTO quản trị.
using QuestionDto = LINGYUN.Abp.EnglishCenter.Dtos.QuestionDto;

namespace LINGYUN.Abp.EnglishCenter.Services;

/// <summary>
/// B16 duyệt nội dung + import ngân hàng câu hỏi (phần mở rộng của
/// QuestionAppService). Quyền: overview/review-queue = Questions.Default
/// (controller), submit = Create hoặc Edit, approve/reject/bulk-approve =
/// Questions.Edit (quyền quản trị cao nhất mà CenterAdmin/BranchManager/
/// AcademicStaff seed đều có; Teacher chỉ Default, Student không có
/// Questions nên 403), import = Questions.Create.
/// </summary>
public partial class QuestionAppService
{
    private static BusinessException ReviewError(string message)
        => new BusinessException(EnglishCenterErrorCodes.QuestionReviewInvalid).WithData("Reason", message);

    public async Task<QuestionContentOverviewDto> GetContentOverviewAsync()
    {
        var stages = (await Repo<CourseStage>().GetListAsync())
            .OrderBy(x => x.Order).ThenBy(x => x.Code).ToList();
        var units = (await Repo<CourseUnit>().GetListAsync())
            .OrderBy(x => x.Order).ThenBy(x => x.Code).ToList();
        var chapters = (await Repo<CourseChapter>().GetListAsync())
            .OrderBy(x => x.Order).ThenBy(x => x.Code).ToList();
        var questions = await Repository.GetListAsync();

        var byChapter = questions.Where(x => x.ChapterId != null)
            .GroupBy(x => x.ChapterId!.Value).ToDictionary(g => g.Key, g => g.ToList());
        int CountOf(Guid chapterId, bool approvedOnly)
            => byChapter.TryGetValue(chapterId, out var list)
                ? list.Count(x => !approvedOnly
                                  || x.ReviewStatus == QuestionReviewStatuses.Approved)
                : 0;

        var result = new QuestionContentOverviewDto
        {
            TotalQuestions = questions.Count,
            ByStatus = new QuestionReviewStatusCountsDto
            {
                Draft = questions.Count(x => x.ReviewStatus == QuestionReviewStatuses.Draft),
                PendingReview = questions.Count(x => x.ReviewStatus == QuestionReviewStatuses.PendingReview),
                Approved = questions.Count(x => x.ReviewStatus == QuestionReviewStatuses.Approved),
                Rejected = questions.Count(x => x.ReviewStatus == QuestionReviewStatuses.Rejected)
            }
        };
        foreach (var stage in stages)
        {
            var stageDto = new QuestionContentStageDto
            {
                StageId = stage.Id,
                Code = stage.Code,
                NameVi = stage.Name,
                NameEn = stage.GetProperty<string>("NameEn") ?? stage.Name,
                CefrLevel = stage.CefrLevel
            };
            foreach (var unit in units.Where(u => u.StageId == stage.Id))
            {
                var unitDto = new QuestionContentUnitDto
                {
                    UnitId = unit.Id,
                    Code = unit.Code,
                    NameVi = unit.Name,
                    NameEn = unit.GetProperty<string>("NameEn") ?? unit.Name
                };
                foreach (var chapter in chapters.Where(c => c.UnitId == unit.Id))
                {
                    var chapterDto = new QuestionContentChapterDto
                    {
                        ChapterId = chapter.Id,
                        Code = chapter.Code,
                        NameVi = chapter.Name,
                        NameEn = chapter.GetProperty<string>("NameEn") ?? chapter.Name,
                        QuestionCount = CountOf(chapter.Id, approvedOnly: false),
                        ApprovedCount = CountOf(chapter.Id, approvedOnly: true)
                    };
                    unitDto.Chapters.Add(chapterDto);
                    unitDto.QuestionCount += chapterDto.QuestionCount;
                    unitDto.ApprovedCount += chapterDto.ApprovedCount;
                    stageDto.QuestionCount += chapterDto.QuestionCount;
                    stageDto.ApprovedCount += chapterDto.ApprovedCount;
                }
                stageDto.Units.Add(unitDto);
            }
            result.Stages.Add(stageDto);
        }
        return result;
    }

    public async Task<PagedResultDto<QuestionDto>> GetReviewQueueAsync(GetReviewQueueInput input)
    {
        var status = string.IsNullOrWhiteSpace(input.ReviewStatus)
            ? QuestionReviewStatuses.PendingReview
            : QuestionReviewStatuses.Normalize(input.ReviewStatus)
              ?? throw ReviewError(
                  $"reviewStatus '{input.ReviewStatus}' không hợp lệ " +
                  "(Draft/PendingReview/Approved/Rejected).");
        var query = (await Repository.GetQueryableAsync())
            .Where(x => x.ReviewStatus == status);
        var total = await AsyncExecuter.CountAsync(query);
        var max = input.MaxResultCount <= 0 ? 10 : Math.Min(input.MaxResultCount, 1000);
        var items = await AsyncExecuter.ToListAsync(query
            .OrderBy(x => x.CreationTime) // hàng đợi duyệt: cũ nhất trước
            .Skip(Math.Max(0, input.SkipCount)).Take(max));
        return new PagedResultDto<QuestionDto>(
            total, items.Select(x => EcMap.Map<QuestionDto>(x)).ToList());
    }

    public async Task<QuestionDto> SubmitReviewAsync(Guid id)
    {
        if (!await HasGrantedAsync(EnglishCenterPermissions.Questions.Create)
            && !await HasGrantedAsync(EnglishCenterPermissions.Questions.Edit))
        {
            throw new AbpAuthorizationException();
        }
        var question = await Repository.GetAsync(id);
        var error = QuestionReviewRules.ValidateSubmit(question.ReviewStatus);
        if (error != null) throw ReviewError(error);
        question.ReviewStatus = QuestionReviewStatuses.PendingReview;
        await Repository.UpdateAsync(question, autoSave: true);
        return EcMap.Map<QuestionDto>(question);
    }

    public async Task<QuestionDto> ApproveAsync(Guid id)
    {
        await CheckAsync(EnglishCenterPermissions.Questions.Edit);
        var question = await Repository.GetAsync(id);
        var error = QuestionReviewRules.ValidateApprove(question.ReviewStatus);
        if (error != null) throw ReviewError(error);
        ApplyApproval(question);
        await Repository.UpdateAsync(question, autoSave: true);
        return EcMap.Map<QuestionDto>(question);
    }

    public async Task<QuestionDto> RejectAsync(Guid id, RejectQuestionDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Questions.Edit);
        var question = await Repository.GetAsync(id);
        var error = QuestionReviewRules.ValidateReject(question.ReviewStatus, input?.Note);
        if (error != null) throw ReviewError(error);
        question.ReviewStatus = QuestionReviewStatuses.Rejected;
        question.ReviewNote = input!.Note!.Trim();
        question.ReviewedAt = Clock.Now;
        question.ReviewedByUserId = CurrentUser.Id;
        await Repository.UpdateAsync(question, autoSave: true);
        return EcMap.Map<QuestionDto>(question);
    }

    public async Task<BulkApproveQuestionsResultDto> BulkApproveAsync(
        BulkApproveQuestionsDto input)
    {
        await CheckAsync(EnglishCenterPermissions.Questions.Edit);
        var ids = (input?.Ids ?? []).Distinct().Take(1000).ToList();
        var result = new BulkApproveQuestionsResultDto();
        if (ids.Count == 0) return result;
        var questions = await Repository.GetListAsync(x => ids.Contains(x.Id));
        var byId = questions.ToDictionary(x => x.Id);
        foreach (var id in ids)
        {
            if (!byId.TryGetValue(id, out var question)
                || !QuestionReviewRules.CanBulkApprove(question.ReviewStatus))
            {
                result.Skipped++;
                continue;
            }
            ApplyApproval(question);
            await Repository.UpdateAsync(question, autoSave: true);
            result.Approved++;
        }
        return result;
    }

    private void ApplyApproval(Question question)
    {
        question.ReviewStatus = QuestionReviewStatuses.Approved;
        question.ReviewNote = null; // xoá lý do từ chối cũ
        question.ReviewedAt = Clock.Now;
        question.ReviewedByUserId = CurrentUser.Id;
    }

    /// <summary>
    /// Import .xlsx/.csv (tối đa 2MB/1000 dòng dữ liệu). Dòng tốt tạo Draft,
    /// dòng lỗi vào errors, dòng trùng chapterId+promptVi vào skipped.
    /// Lỗi cấp file (sai định dạng/thiếu cột/quá giới hạn) ném BusinessException.
    /// </summary>
    public async Task<ImportQuestionsResultDto> ImportAsync(byte[] content, string fileName)
    {
        await CheckAsync(EnglishCenterPermissions.Questions.Create);
        if (!QuestionImportRules.TryParseFile(content, fileName, out var rows, out var fileError))
            throw new BusinessException(EnglishCenterErrorCodes.QuestionImportInvalid).WithData("Reason", fileError);
        if (!QuestionImportRules.TryMapHeaders(rows[0], out var columns, out var headerError))
            throw new BusinessException(EnglishCenterErrorCodes.QuestionImportInvalid).WithData("Reason", headerError);

        var dataRows = rows.Skip(1)
            .Select((row, index) => (Row: row, Number: index + 2))
            .Where(x => !QuestionImportRules.IsEmptyRow(x.Row))
            .ToList();
        if (dataRows.Count > QuestionImportRules.MaxDataRows)
        {
            throw new BusinessException(EnglishCenterErrorCodes.QuestionImportInvalid)
                .WithData("Reason",
                    $"File có {dataRows.Count} dòng dữ liệu, vượt quá tối đa " +
                    $"{QuestionImportRules.MaxDataRows} dòng/lần import.");
        }

        var chapters = await Repo<CourseChapter>().GetListAsync();
        var chapterByCode = chapters
            .GroupBy(x => x.Code, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);
        var units = (await Repo<CourseUnit>().GetListAsync()).ToDictionary(x => x.Id);
        var stages = (await Repo<CourseStage>().GetListAsync()).ToDictionary(x => x.Id);
        string? CefrOfChapter(CourseChapter chapter)
            => units.TryGetValue(chapter.UnitId, out var unit)
               && unit.StageId.HasValue
               && stages.TryGetValue(unit.StageId.Value, out var stage)
                ? stage.CefrLevel
                : null;

        var existing = await Repository.GetListAsync(x => x.ChapterId != null);
        var existingKeys = existing
            .Select(x => $"{x.ChapterId}|{x.Content.Trim()}")
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var result = new ImportQuestionsResultDto { TotalRows = dataRows.Count };
        foreach (var (row, number) in dataRows)
        {
            if (!QuestionImportRules.TryValidateRow(row, columns,
                    code => chapterByCode.ContainsKey(code), out var parsed, out var error))
            {
                result.Errors.Add(new ImportQuestionErrorDto
                {
                    Row = number,
                    Message = error ?? "Dòng không hợp lệ."
                });
                continue;
            }
            var chapter = chapterByCode[parsed!.ChapterCode];
            var key = $"{chapter.Id}|{parsed.PromptVi}";
            if (!existingKeys.Add(key))
            {
                result.Skipped++;
                continue;
            }
            var question = new Question(GuidGenerator.Create(), CurrentTenant.Id)
            {
                ChapterId = chapter.Id,
                Type = parsed.Type,
                CefrLevel = parsed.CefrLevel ?? CefrOfChapter(chapter) ?? string.Empty,
                Skill = parsed.Skill,
                Content = parsed.PromptVi,
                OptionsJson = parsed.OptionsJson,
                CorrectAnswer = parsed.CorrectAnswer,
                Explanation = parsed.ExplanationVi,
                Score = 1,
                IsActive = true,
                ReviewStatus = QuestionReviewStatuses.Draft
            };
            question.SetProperty(QuestionContentMapping.ExtraPromptEn, parsed.PromptEn);
            if (parsed.ExplanationEn != null)
                question.SetProperty(QuestionContentMapping.ExtraExplanationEn, parsed.ExplanationEn);
            await Repository.InsertAsync(question, autoSave: true);
            result.Created++;
        }
        return result;
    }
}
