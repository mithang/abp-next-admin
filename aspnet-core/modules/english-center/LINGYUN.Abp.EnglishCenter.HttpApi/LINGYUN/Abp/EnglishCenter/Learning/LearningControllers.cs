using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;

namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>
/// learning/* + wrong-answers + learning-history theo CONTRACT.
/// course-stages/units/chapters/questions CRUD thuộc controller của backend core.
/// </summary>
[Controller]
[Authorize(LearningPermissions.Learning.Play)]
[RemoteService(Name = EnglishCenterConsts.RemoteServiceName)]
[Area(EnglishCenterConsts.ModuleName)]
[Route("api/english-center/learning")]
[Microsoft.AspNetCore.Mvc.IgnoreAntiforgeryToken]
public class LearningController : AbpControllerBase, ILearningAppService
{
    private readonly ILearningAppService _service;
    public LearningController(ILearningAppService service) => _service = service;

    [HttpGet("path")]
    public virtual Task<List<LearningPathStageDto>> GetPathAsync() => _service.GetPathAsync();

    [HttpPost("chapters/{chapterId}/start")]
    public virtual Task<StartAttemptResultDto> StartChapterAsync(Guid chapterId) =>
        _service.StartChapterAsync(chapterId);

    /// <summary>Nộp đáp án (chương/game/battle/sổ sai đều qua đây).</summary>
    [HttpPost("attempts")]
    public virtual Task<SubmitAttemptResultDto> SubmitAttemptAsync(SubmitAttemptDto input) =>
        _service.SubmitAttemptAsync(input);

    /// <summary>Feedback từng câu: chấm + khóa đáp án lần kiểm tra đầu tiên.</summary>
    [HttpPost("attempts/{attemptId}/check-answer")]
    public virtual Task<CheckAnswerResultDto> CheckAnswerAsync(Guid attemptId, CheckAnswerInputDto input) =>
        _service.CheckAnswerAsync(attemptId, input);

    [HttpGet("/api/english-center/wrong-answers")]
    public virtual Task<PagedResultDto<WrongAnswerDto>> GetWrongAnswersAsync(
        GetWrongAnswerListInput input) => _service.GetWrongAnswersAsync(input);

    [HttpPost("/api/english-center/wrong-answers/practice")]
    public virtual Task<StartAttemptResultDto> PracticeWrongAnswersAsync(
        PracticeWrongAnswersDto input) => _service.PracticeWrongAnswersAsync(input);

    [HttpGet("/api/english-center/learning-history")]
    public virtual Task<LearningHistoryDto> GetHistoryAsync(string range = "week") =>
        _service.GetHistoryAsync(range);

    [HttpGet("weakness")]
    public virtual Task<WeaknessAnalysisDto> GetWeaknessAnalysisAsync() =>
        _service.GetWeaknessAnalysisAsync();
}
