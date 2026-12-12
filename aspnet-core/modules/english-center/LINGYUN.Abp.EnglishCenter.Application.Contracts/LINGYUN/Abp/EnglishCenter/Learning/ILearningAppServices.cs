using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace LINGYUN.Abp.EnglishCenter.Learning;

/// <summary>Lộ trình học, chơi chương, nộp bài, sổ sai, lịch sử, phân tích điểm yếu.</summary>
public interface ILearningAppService : IApplicationService
{
    Task<List<LearningPathStageDto>> GetPathAsync();
    Task<StartAttemptResultDto> StartChapterAsync(Guid chapterId);
    Task<SubmitAttemptResultDto> SubmitAttemptAsync(SubmitAttemptDto input);

    /// <summary>Feedback từng câu: chấm + khóa đáp án lần kiểm tra đầu tiên.</summary>
    Task<CheckAnswerResultDto> CheckAnswerAsync(Guid attemptId, CheckAnswerInputDto input);

    Task<PagedResultDto<WrongAnswerDto>> GetWrongAnswersAsync(GetWrongAnswerListInput input);
    Task<StartAttemptResultDto> PracticeWrongAnswersAsync(PracticeWrongAnswersDto input);

    /// <param name="range">week | month | heatmap (365 ngày)</param>
    Task<LearningHistoryDto> GetHistoryAsync(string range = "week");
    Task<WeaknessAnalysisDto> GetWeaknessAnalysisAsync();
}
