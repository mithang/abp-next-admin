namespace LINGYUN.Abp.EnglishCenter.Providers;

public record FsrsResult(double Stability, double Difficulty, DateTime DueAt, string State);

/// <summary>
/// Thuật toán lặp lại ngắt quãng FSRS (Free Spaced Repetition Scheduler),
/// rating 1=Again, 2=Hard, 3=Good, 4=Easy. Cập nhật stability/difficulty theo
/// retrievability R = (1 + elapsed/(9*S))^-1 và tính khoảng ôn tiếp theo để
/// đạt retention mục tiêu 90%.
/// </summary>
public static class FsrsScheduler
{
    private static readonly double[] InitialStability = [0.4, 0.9, 2.4, 5.8];

    public static FsrsResult Review(SrsCard card, int rating, DateTime now)
    {
        rating = Math.Clamp(rating, 1, 4);
        double stability, difficulty;
        if (card.Reps == 0 || card.Stability <= 0)
        {
            stability = InitialStability[rating - 1];
            difficulty = Math.Clamp(7.0 - (rating - 3) * 1.2, 1, 10);
        }
        else
        {
            var elapsedDays = Math.Max(0, (now - (card.LastReviewAt ?? now)).TotalDays);
            var retrievability = Math.Pow(1 + elapsedDays / (9 * card.Stability), -1);
            difficulty = Math.Clamp(card.Difficulty + (3 - rating) * 0.6 + 0.05 * (5 - card.Difficulty), 1, 10);
            if (rating == 1)
            {
                stability = Math.Max(0.3, card.Stability * 0.35 * Math.Pow(difficulty, -0.2));
            }
            else
            {
                var growth = Math.Exp(0.9) * (11 - difficulty) * Math.Pow(card.Stability, -0.15)
                             * (Math.Exp(1.2 * (1 - retrievability)) - 1)
                             * (rating == 2 ? 0.7 : rating == 4 ? 1.4 : 1.0);
                stability = card.Stability * (1 + Math.Max(0.05, growth));
            }
        }
        // Interval (days) for 90% retention: I = 9*S*(1/0.9 - 1) = S
        var intervalDays = rating == 1 ? 0.01 : Math.Max(1, Math.Round(stability));
        var state = rating == 1 ? "Relearning" : card.Reps == 0 ? "Learning" : "Review";
        return new FsrsResult(Math.Round(stability, 4), Math.Round(difficulty, 4), now.AddDays(intervalDays), state);
    }
}
