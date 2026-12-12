using LINGYUN.Abp.EnglishCenter.Learning;
using LINGYUN.Abp.EnglishCenter.Stories;

namespace LINGYUN.Abp.EnglishCenter.Seed;

/// <summary>Một truyện demo để seed (B12), idempotent theo TitleEn.</summary>
public class StorySeedItem
{
    public string TitleVi { get; set; } = string.Empty;
    public string TitleEn { get; set; } = string.Empty;
    public CourseStageLevel Stage { get; set; }
    public string Level { get; set; } = string.Empty;
    public string SummaryVi { get; set; } = string.Empty;
    public string SummaryEn { get; set; } = string.Empty;
    public string CoverIcon { get; set; } = string.Empty;
    public int EstimatedMinutes { get; set; }
    public int XpReward { get; set; }
    public int SpiritStoneReward { get; set; }
    public int SortOrder { get; set; }
    public List<StoryBubbleContent> Script { get; set; } = [];
    public List<StoryVocabularyContent> Vocabulary { get; set; } = [];
    public List<StoryQuestionContent> Questions { get; set; } = [];
}

/// <summary>
/// 8 truyện nghe song ngữ demo (B12): 2 truyện/học đoạn, chủ đề đời sống học
/// sinh Việt Nam. Mỗi truyện 8-12 bong bóng thoại 2 vai, 6 từ vựng, 3 câu hỏi
/// hiểu bài. Chỉ seed khi EnglishCenter:SeedDemoData=true.
/// </summary>
public static class StorySeedData
{
    private static StoryBubbleContent B(string role, string en, string vi, double pitch, double rate) => new()
    {
        Role = role, TextEn = en, TextVi = vi, TtsText = en, VoicePitch = pitch, VoiceRate = rate
    };

    private static StoryVocabularyContent V(string word, string phonetic, string meaningVi, string exampleEn) => new()
    {
        Word = word, Phonetic = phonetic, MeaningVi = meaningVi, ExampleEn = exampleEn
    };

    private static StoryQuestionContent Q(string vi, string en, int correctIndex, params string[] options) => new()
    {
        QuestionVi = vi, QuestionEn = en, CorrectIndex = correctIndex, Options = [.. options]
    };

    public static readonly IReadOnlyList<StorySeedItem> Stories =
    [
        new()
        {
            TitleVi = "Buổi sáng ở trường", TitleEn = "A Morning at School",
            Stage = CourseStageLevel.Beginner, Level = "A1",
            SummaryVi = "Linh và Nam gặp nhau ở cổng trường và cùng chuẩn bị cho tiết học đầu tiên.",
            SummaryEn = "Linh and Nam meet at the school gate and get ready for their first lesson.",
            CoverIcon = "🎒", EstimatedMinutes = 4, XpReward = 20, SpiritStoneReward = 2, SortOrder = 10,
            Script =
            [
                B("Linh", "Good morning, Nam! You are early today.", "Chào buổi sáng, Nam! Hôm nay bạn đến sớm thế.", 1.25, 0.9),
                B("Nam", "Good morning, Linh. I rode my bike to school.", "Chào Linh. Mình đạp xe đến trường.", 0.9, 0.9),
                B("Linh", "Is that a new school bag?", "Đó là cặp sách mới à?", 1.25, 0.9),
                B("Nam", "Yes, my mother bought it yesterday. It is blue.", "Ừ, mẹ mình mua hôm qua. Nó màu xanh dương.", 0.9, 0.9),
                B("Linh", "It looks nice. What is our first lesson today?", "Trông đẹp đấy. Tiết đầu tiên hôm nay là môn gì?", 1.25, 0.9),
                B("Nam", "English. We have a listening test.", "Môn Tiếng Anh. Chúng ta có bài kiểm tra nghe.", 0.9, 0.9),
                B("Linh", "Oh no, I forgot my notebook at home!", "Ôi không, mình quên vở ở nhà rồi!", 1.25, 0.9),
                B("Nam", "Don't worry. I have two notebooks. You can use one.", "Đừng lo. Mình có hai quyển vở. Bạn dùng một quyển nhé.", 0.9, 0.9),
                B("Linh", "Thank you so much! You are a good friend.", "Cảm ơn bạn nhiều! Bạn đúng là người bạn tốt.", 1.25, 0.9),
                B("Nam", "Let's go to class. The bell is ringing.", "Vào lớp thôi. Chuông đang reo rồi.", 0.9, 0.9)
            ],
            Vocabulary =
            [
                V("early", "/ˈɜːli/", "sớm", "She arrives at school early every day."),
                V("school bag", "/skuːl bæɡ/", "cặp sách", "My school bag is heavy today."),
                V("lesson", "/ˈlesn/", "tiết học, bài học", "Our first lesson is English."),
                V("forget", "/fəˈɡet/", "quên", "Don't forget your homework."),
                V("notebook", "/ˈnəʊtbʊk/", "vở, sổ tay", "Write the new words in your notebook."),
                V("bell", "/bel/", "chuông", "The bell rings at seven o'clock.")
            ],
            Questions =
            [
                Q("Nam đến trường bằng cách nào?", "How did Nam go to school?", 1,
                    "By bus", "By bike", "On foot", "By car"),
                Q("Linh đã quên gì ở nhà?", "What did Linh forget at home?", 0,
                    "Her notebook", "Her school bag", "Her bike", "Her lunch"),
                Q("Tiết đầu tiên hôm nay là môn gì?", "What is the first lesson today?", 2,
                    "Maths", "Music", "English", "History")
            ]
        },
        new()
        {
            TitleVi = "Bữa sáng với bà", TitleEn = "Breakfast with Grandma",
            Stage = CourseStageLevel.Beginner, Level = "A1",
            SummaryVi = "Bé Mai giúp bà nấu phở gà và học cách gọi tên các món ăn sáng.",
            SummaryEn = "Mai helps her grandma cook chicken pho and learns the names of breakfast foods.",
            CoverIcon = "🍜", EstimatedMinutes = 4, XpReward = 20, SpiritStoneReward = 2, SortOrder = 20,
            Script =
            [
                B("Grandma", "Mai, come and help me in the kitchen.", "Mai ơi, vào bếp giúp bà nào.", 1.05, 0.85),
                B("Mai", "Yes, Grandma. What are we cooking today?", "Dạ, bà. Hôm nay mình nấu món gì ạ?", 1.35, 0.9),
                B("Grandma", "Chicken pho. Please wash the herbs for me.", "Phở gà. Cháu rửa rau thơm giúp bà nhé.", 1.05, 0.85),
                B("Mai", "The soup smells so good! Is it ready?", "Nước dùng thơm quá! Sắp xong chưa bà?", 1.35, 0.9),
                B("Grandma", "Almost. Put the noodles in the bowls first.", "Gần xong rồi. Cháu cho bánh phở vào tô trước nhé.", 1.05, 0.85),
                B("Mai", "Can I have an egg in my bowl, please?", "Cháu cho thêm một quả trứng vào tô được không ạ?", 1.35, 0.9),
                B("Grandma", "Of course. Breakfast is the most important meal.", "Được chứ. Bữa sáng là bữa ăn quan trọng nhất.", 1.05, 0.85),
                B("Mai", "I love your pho, Grandma. It is the best in the world!", "Cháu thích phở của bà lắm. Ngon nhất thế giới luôn!", 1.35, 0.9),
                B("Grandma", "Eat slowly, my dear. Then we will walk to the park.", "Ăn từ từ thôi cháu. Ăn xong mình đi bộ ra công viên.", 1.05, 0.85)
            ],
            Vocabulary =
            [
                V("kitchen", "/ˈkɪtʃɪn/", "nhà bếp", "Grandma is cooking in the kitchen."),
                V("herbs", "/hɜːbz/", "rau thơm", "Fresh herbs make the soup taste better."),
                V("soup", "/suːp/", "nước dùng, súp", "The soup is hot and delicious."),
                V("noodles", "/ˈnuːdlz/", "bánh phở, mì", "Put the noodles in the bowl."),
                V("bowl", "/bəʊl/", "cái tô, bát", "This bowl is too big for me."),
                V("breakfast", "/ˈbrekfəst/", "bữa sáng", "We eat breakfast at six thirty.")
            ],
            Questions =
            [
                Q("Bà và Mai nấu món gì?", "What are Grandma and Mai cooking?", 0,
                    "Chicken pho", "Fried rice", "Spring rolls", "Bread and eggs"),
                Q("Mai muốn cho thêm gì vào tô của mình?", "What does Mai want in her bowl?", 2,
                    "More herbs", "More noodles", "An egg", "More soup"),
                Q("Sau bữa sáng, hai bà cháu sẽ làm gì?", "What will they do after breakfast?", 3,
                    "Go to school", "Go shopping", "Watch TV", "Walk to the park")
            ]
        },
        new()
        {
            TitleVi = "Đi chợ buổi sáng", TitleEn = "At the Morning Market",
            Stage = CourseStageLevel.Elementary, Level = "A2",
            SummaryVi = "Tuấn theo mẹ đi chợ, học cách hỏi giá và mặc cả lịch sự với người bán.",
            SummaryEn = "Tuan goes to the market with his mother and learns to ask prices and bargain politely.",
            CoverIcon = "🧺", EstimatedMinutes = 5, XpReward = 30, SpiritStoneReward = 3, SortOrder = 30,
            Script =
            [
                B("Mother", "Tuan, hold the basket. We need vegetables for lunch.", "Tuấn, cầm giỏ giúp mẹ. Mình cần mua rau cho bữa trưa.", 1.15, 0.92),
                B("Tuan", "Look, Mum! The mangoes look sweet and yellow.", "Mẹ nhìn này! Xoài trông ngọt và vàng quá.", 1.0, 0.92),
                B("Seller", "Good morning! These mangoes are from my garden.", "Chào buổi sáng! Xoài này nhà tôi trồng đấy.", 1.1, 0.92),
                B("Mother", "How much is a kilo?", "Một cân bao nhiêu tiền vậy chị?", 1.15, 0.92),
                B("Seller", "Forty thousand dong. They are very fresh today.", "Bốn mươi nghìn một cân. Hôm nay xoài tươi lắm.", 1.1, 0.92),
                B("Tuan", "Can we buy two kilos, Mum? I love mangoes.", "Mình mua hai cân nhé mẹ? Con thích xoài lắm.", 1.0, 0.92),
                B("Mother", "If I buy two kilos, can you give me a better price?", "Nếu tôi mua hai cân, chị bớt giá cho tôi được không?", 1.15, 0.92),
                B("Seller", "For you, seventy thousand for two kilos.", "Với chị thì hai cân bảy mươi nghìn thôi.", 1.1, 0.92),
                B("Mother", "Great, we will take them. Tuan, please pay the lady.", "Tốt quá, chúng tôi lấy nhé. Tuấn, con trả tiền cho cô đi.", 1.15, 0.92),
                B("Tuan", "Here you are. Thank you very much!", "Cô cầm tiền ạ. Cháu cảm ơn cô nhiều!", 1.0, 0.92)
            ],
            Vocabulary =
            [
                V("basket", "/ˈbɑːskɪt/", "cái giỏ", "Put the vegetables in the basket."),
                V("mango", "/ˈmæŋɡəʊ/", "quả xoài", "This mango is sweet and soft."),
                V("fresh", "/freʃ/", "tươi", "The fish at this market is fresh."),
                V("kilo", "/ˈkiːləʊ/", "ki-lô-gam, cân", "I need a kilo of tomatoes."),
                V("price", "/praɪs/", "giá cả", "The price of rice went up."),
                V("pay", "/peɪ/", "trả tiền", "Please pay at the counter.")
            ],
            Questions =
            [
                Q("Mẹ con Tuấn mua gì ở chợ?", "What did Tuan and his mother buy?", 1,
                    "One kilo of oranges", "Two kilos of mangoes", "A basket of fish", "Some bread"),
                Q("Giá ban đầu của một cân xoài là bao nhiêu?", "What was the first price for a kilo of mangoes?", 2,
                    "Thirty thousand dong", "Seventy thousand dong", "Forty thousand dong", "Fifty thousand dong"),
                Q("Ai là người trả tiền cho người bán?", "Who paid the seller?", 0,
                    "Tuan", "His mother", "His father", "Nobody")
            ]
        },
        new()
        {
            TitleVi = "Chiếc ô bị mất", TitleEn = "The Lost Umbrella",
            Stage = CourseStageLevel.Elementary, Level = "A2",
            SummaryVi = "Hà để quên ô trên xe buýt và tìm cách liên hệ nhà xe để nhận lại.",
            SummaryEn = "Ha leaves her umbrella on the bus and finds a way to contact the bus company to get it back.",
            CoverIcon = "☂️", EstimatedMinutes = 5, XpReward = 30, SpiritStoneReward = 3, SortOrder = 40,
            Script =
            [
                B("Ha", "Oh no! I left my umbrella on the bus.", "Ôi không! Mình để quên ô trên xe buýt rồi.", 1.25, 0.95),
                B("Duc", "Which bus did you take this morning?", "Sáng nay bạn đi xe buýt số mấy?", 0.9, 0.95),
                B("Ha", "Bus number 26, at about seven o'clock.", "Xe số 26, khoảng bảy giờ.", 1.25, 0.95),
                B("Duc", "You should call the bus company. They keep lost things.", "Bạn nên gọi cho công ty xe buýt. Họ giữ đồ thất lạc đấy.", 0.9, 0.95),
                B("Ha", "Hello, I lost a red umbrella on bus 26 this morning.", "A lô, sáng nay tôi để quên một chiếc ô đỏ trên xe 26 ạ.", 1.25, 0.95),
                B("Staff", "Let me check... Yes, the driver found a red umbrella.", "Để tôi kiểm tra... Vâng, tài xế có nhặt được một chiếc ô đỏ.", 0.85, 0.95),
                B("Ha", "Wonderful! Where can I get it back?", "Tuyệt quá! Tôi nhận lại ở đâu được ạ?", 1.25, 0.95),
                B("Staff", "Please come to our office at the bus station with your ID card.", "Chị đến văn phòng ở bến xe và mang theo thẻ căn cước nhé.", 0.85, 0.95),
                B("Ha", "Thank you. I will come this afternoon after school.", "Cảm ơn anh. Chiều nay tan học tôi sẽ đến.", 1.25, 0.95),
                B("Duc", "See? Honest people still exist everywhere.", "Thấy chưa? Người tốt vẫn có ở khắp nơi.", 0.9, 0.95)
            ],
            Vocabulary =
            [
                V("umbrella", "/ʌmˈbrelə/", "cái ô, dù", "Take an umbrella; it may rain."),
                V("leave behind", "/liːv bɪˈhaɪnd/", "để quên lại", "I left my keys behind at home."),
                V("lost", "/lɒst/", "bị mất, thất lạc", "The lost dog came home yesterday."),
                V("driver", "/ˈdraɪvə(r)/", "tài xế", "The bus driver was very kind."),
                V("office", "/ˈɒfɪs/", "văn phòng", "The office opens at eight."),
                V("honest", "/ˈɒnɪst/", "trung thực, thật thà", "An honest person returns lost money.")
            ],
            Questions =
            [
                Q("Hà để quên gì trên xe buýt?", "What did Ha leave on the bus?", 3,
                    "Her bag", "Her phone", "Her jacket", "Her red umbrella"),
                Q("Hà đi xe buýt số mấy?", "Which bus did Ha take?", 1,
                    "Bus 16", "Bus 26", "Bus 62", "Bus 36"),
                Q("Hà cần mang gì khi đến nhận lại đồ?", "What must Ha bring to get her umbrella back?", 0,
                    "Her ID card", "Some money", "A photo", "Her student book")
            ]
        },
        new()
        {
            TitleVi = "Chuyến đi Đà Lạt", TitleEn = "A Trip to Da Lat",
            Stage = CourseStageLevel.Advanced, Level = "B1",
            SummaryVi = "Khánh và Vy lên kế hoạch chuyến đi Đà Lạt, bàn về thời tiết, chỗ ở và lịch trình.",
            SummaryEn = "Khanh and Vy plan a trip to Da Lat, discussing the weather, accommodation and their itinerary.",
            CoverIcon = "🌲", EstimatedMinutes = 6, XpReward = 40, SpiritStoneReward = 4, SortOrder = 50,
            Script =
            [
                B("Vy", "I've booked the night bus to Da Lat for Friday evening.", "Mình đã đặt xe giường nằm đi Đà Lạt tối thứ Sáu rồi.", 1.2, 0.98),
                B("Khanh", "Great. Have you checked the weather forecast yet?", "Tốt quá. Bạn đã xem dự báo thời tiết chưa?", 0.88, 0.98),
                B("Vy", "It will be cool, around eighteen degrees, with a chance of rain.", "Trời sẽ mát, khoảng mười tám độ, có thể có mưa.", 1.2, 0.98),
                B("Khanh", "Then I'd better pack a warm jacket and an umbrella.", "Vậy mình nên mang theo áo ấm và ô.", 0.88, 0.98),
                B("Vy", "Our homestay is near Xuan Huong Lake, so we can walk everywhere.", "Homestay của mình gần hồ Xuân Hương nên đi bộ đâu cũng tiện.", 1.2, 0.98),
                B("Khanh", "On Saturday morning, let's visit the flower garden first.", "Sáng thứ Bảy mình đi vườn hoa trước nhé.", 0.88, 0.98),
                B("Vy", "And in the afternoon we could try the famous avocado ice cream.", "Buổi chiều mình thử kem bơ nổi tiếng ở đó.", 1.2, 0.98),
                B("Khanh", "Sounds perfect. I also want to buy strawberries for my family.", "Nghe tuyệt đấy. Mình cũng muốn mua dâu tây về cho gia đình.", 0.88, 0.98),
                B("Vy", "Remember to bring your camera. The pine forests are beautiful at sunrise.", "Nhớ mang máy ảnh nhé. Rừng thông lúc bình minh đẹp lắm.", 1.2, 0.98),
                B("Khanh", "I can't wait. This trip will help us relax after the exams.", "Mình mong quá. Chuyến đi này sẽ giúp mình thư giãn sau kỳ thi.", 0.88, 0.98)
            ],
            Vocabulary =
            [
                V("forecast", "/ˈfɔːkɑːst/", "dự báo (thời tiết)", "The forecast says it will rain tomorrow."),
                V("accommodation", "/əˌkɒməˈdeɪʃn/", "chỗ ở", "We booked accommodation near the lake."),
                V("itinerary", "/aɪˈtɪnərəri/", "lịch trình", "Our itinerary includes three cities."),
                V("pack", "/pæk/", "đóng gói, xếp đồ", "Pack a jacket for the trip."),
                V("strawberry", "/ˈstrɔːbəri/", "quả dâu tây", "Da Lat strawberries are famous."),
                V("sunrise", "/ˈsʌnraɪz/", "bình minh, mặt trời mọc", "We watched the sunrise over the hills.")
            ],
            Questions =
            [
                Q("Khánh và Vy đến Đà Lạt bằng cách nào?", "How will Khanh and Vy travel to Da Lat?", 1,
                    "By plane", "By night bus", "By train", "By motorbike"),
                Q("Thời tiết Đà Lạt dự kiến thế nào?", "What weather is expected in Da Lat?", 2,
                    "Hot and sunny", "Snowy and freezing", "Cool with possible rain", "Stormy all day"),
                Q("Sáng thứ Bảy họ định đi đâu trước?", "Where will they go first on Saturday morning?", 0,
                    "The flower garden", "The lake", "The market", "The pine forest")
            ]
        },
        new()
        {
            TitleVi = "Chọn nghề cho tương lai", TitleEn = "Choosing a Future Job",
            Stage = CourseStageLevel.Advanced, Level = "B1",
            SummaryVi = "Phúc phân vân giữa nghề bác sĩ và lập trình viên, cô giáo giúp em nhìn rõ điểm mạnh của mình.",
            SummaryEn = "Phuc is torn between becoming a doctor and a programmer, and his teacher helps him see his strengths.",
            CoverIcon = "💼", EstimatedMinutes = 6, XpReward = 40, SpiritStoneReward = 4, SortOrder = 60,
            Script =
            [
                B("Phuc", "Teacher, I still don't know what job I want in the future.", "Cô ơi, em vẫn chưa biết sau này mình muốn làm nghề gì.", 0.95, 0.98),
                B("Teacher", "That's normal at your age. What subjects do you enjoy most?", "Ở tuổi em như vậy là bình thường. Em thích môn học nào nhất?", 1.12, 0.95),
                B("Phuc", "I love biology, but I also spend hours coding small games.", "Em thích sinh học, nhưng em cũng dành nhiều giờ lập trình trò chơi nhỏ.", 0.95, 0.98),
                B("Teacher", "Both are wonderful paths. Have you talked to anyone in those jobs?", "Cả hai đều là con đường tốt. Em đã trò chuyện với ai làm hai nghề đó chưa?", 1.12, 0.95),
                B("Phuc", "My uncle is a doctor. He works long hours but helps many people.", "Chú em là bác sĩ. Chú làm việc nhiều giờ nhưng giúp được nhiều người.", 0.95, 0.98),
                B("Teacher", "And programming lets you build products that millions can use.", "Còn lập trình giúp em tạo ra sản phẩm mà hàng triệu người dùng được.", 1.12, 0.95),
                B("Phuc", "Maybe I can combine them and create health apps one day.", "Có lẽ em có thể kết hợp cả hai và tạo ứng dụng sức khỏe sau này.", 0.95, 0.98),
                B("Teacher", "That's a brilliant idea. Keep studying English; it opens many doors.", "Ý tưởng tuyệt vời đấy. Hãy tiếp tục học tiếng Anh; nó mở ra nhiều cánh cửa.", 1.12, 0.95),
                B("Phuc", "Thank you, teacher. I feel much clearer about my future now.", "Em cảm ơn cô. Giờ em thấy rõ hơn về tương lai của mình rồi.", 0.95, 0.98)
            ],
            Vocabulary =
            [
                V("future", "/ˈfjuːtʃə(r)/", "tương lai", "She is planning for her future."),
                V("biology", "/baɪˈɒlədʒi/", "sinh học", "Biology is my favourite subject."),
                V("coding", "/ˈkəʊdɪŋ/", "lập trình", "Coding teaches logical thinking."),
                V("path", "/pɑːθ/", "con đường, hướng đi", "Choose the path that suits you."),
                V("combine", "/kəmˈbaɪn/", "kết hợp", "Combine study with practice."),
                V("brilliant", "/ˈbrɪliənt/", "tuyệt vời, xuất sắc", "That is a brilliant idea!")
            ],
            Questions =
            [
                Q("Phúc phân vân giữa hai nghề nào?", "Which two jobs is Phuc choosing between?", 2,
                    "Teacher and singer", "Chef and driver", "Doctor and programmer", "Farmer and artist"),
                Q("Chú của Phúc làm nghề gì?", "What does Phuc's uncle do?", 0,
                    "He is a doctor", "He is a programmer", "He is a teacher", "He is a farmer"),
                Q("Ý tưởng kết hợp của Phúc là gì?", "What is Phuc's idea to combine both fields?", 1,
                    "Open a hospital", "Create health apps", "Teach biology online", "Write a book")
            ]
        },
        new()
        {
            TitleVi = "Buổi phỏng vấn", TitleEn = "The Interview",
            Stage = CourseStageLevel.Expert, Level = "B2",
            SummaryVi = "Trang phỏng vấn xin thực tập tại một công ty công nghệ và thể hiện sự tự tin bằng tiếng Anh.",
            SummaryEn = "Trang interviews for an internship at a technology company and shows her confidence in English.",
            CoverIcon = "🎤", EstimatedMinutes = 7, XpReward = 50, SpiritStoneReward = 5, SortOrder = 70,
            Script =
            [
                B("Interviewer", "Good morning, Trang. Could you tell me a little about yourself?", "Chào buổi sáng, Trang. Em giới thiệu đôi chút về bản thân được không?", 0.85, 1.0),
                B("Trang", "Certainly. I'm a final-year student majoring in marketing.", "Dạ được ạ. Em là sinh viên năm cuối, chuyên ngành marketing.", 1.18, 1.0),
                B("Interviewer", "Why are you interested in this internship?", "Vì sao em quan tâm đến vị trí thực tập này?", 0.85, 1.0),
                B("Trang", "Your company builds products for young learners, which matches my passion for education.", "Công ty mình xây dựng sản phẩm cho người học trẻ, rất hợp với đam mê giáo dục của em.", 1.18, 1.0),
                B("Interviewer", "What would you say is your greatest strength?", "Em nghĩ điểm mạnh lớn nhất của mình là gì?", 0.85, 1.0),
                B("Trang", "I learn quickly and I enjoy turning data into clear, useful insights.", "Em học nhanh và thích biến dữ liệu thành những nhận định rõ ràng, hữu ích.", 1.18, 1.0),
                B("Interviewer", "Can you give me an example of a challenge you overcame?", "Em kể một thử thách em từng vượt qua được không?", 0.85, 1.0),
                B("Trang", "Last semester our team lost a key member, so I reorganised the plan and we still met the deadline.", "Học kỳ trước nhóm em mất một thành viên chủ chốt, em đã sắp xếp lại kế hoạch và cả nhóm vẫn kịp hạn nộp.", 1.18, 1.0),
                B("Interviewer", "Impressive. Do you have any questions for us?", "Ấn tượng đấy. Em có câu hỏi nào cho chúng tôi không?", 0.85, 1.0),
                B("Trang", "Yes. What does success look like for an intern in the first three months?", "Dạ có. Với một thực tập sinh, thành công trong ba tháng đầu được kỳ vọng như thế nào ạ?", 1.18, 1.0),
                B("Interviewer", "An excellent question. We'll inform you of the result next week.", "Câu hỏi rất hay. Chúng tôi sẽ thông báo kết quả vào tuần tới.", 0.85, 1.0)
            ],
            Vocabulary =
            [
                V("internship", "/ˈɪntɜːnʃɪp/", "kỳ thực tập", "She applied for a summer internship."),
                V("major in", "/ˈmeɪdʒə(r) ɪn/", "chuyên ngành", "He majors in computer science."),
                V("passion", "/ˈpæʃn/", "đam mê", "Teaching is her passion."),
                V("strength", "/streŋθ/", "điểm mạnh", "Patience is his greatest strength."),
                V("overcome", "/ˌəʊvəˈkʌm/", "vượt qua", "They overcame many difficulties."),
                V("deadline", "/ˈdedlaɪn/", "hạn chót", "We must meet the deadline on Friday.")
            ],
            Questions =
            [
                Q("Trang đang ứng tuyển vị trí gì?", "What position is Trang applying for?", 1,
                    "A full-time manager role", "An internship", "A teaching job", "A sales position"),
                Q("Điểm mạnh lớn nhất của Trang là gì?", "What is Trang's greatest strength?", 2,
                    "Speaking three languages", "Designing posters", "Learning quickly and using data well", "Working alone"),
                Q("Câu hỏi cuối của Trang hỏi về điều gì?", "What was Trang's final question about?", 0,
                    "What success looks like in the first three months", "The salary", "Working hours", "Holidays")
            ]
        },
        new()
        {
            TitleVi = "Bảo vệ dòng sông quê hương", TitleEn = "Saving Our River",
            Stage = CourseStageLevel.Expert, Level = "B2",
            SummaryVi = "Nhóm học sinh tổ chức chiến dịch dọn rác bờ sông và thuyết phục cả xóm cùng tham gia.",
            SummaryEn = "A group of students organises a river clean-up campaign and persuades the whole neighbourhood to join.",
            CoverIcon = "🌊", EstimatedMinutes = 7, XpReward = 50, SpiritStoneReward = 5, SortOrder = 80,
            Script =
            [
                B("An", "Have you noticed how much plastic is floating on our river lately?", "Bạn có để ý gần đây rác nhựa trôi trên sông mình nhiều thế nào không?", 1.15, 1.0),
                B("Binh", "Yes, it's getting worse every month. The fish are disappearing too.", "Ừ, mỗi tháng lại tệ hơn. Cá cũng đang dần biến mất.", 0.88, 1.0),
                B("An", "Our class is planning a clean-up campaign this Sunday morning.", "Lớp mình đang lên kế hoạch chiến dịch dọn rác sáng Chủ nhật này.", 1.15, 1.0),
                B("Binh", "That's a great start, but one morning won't solve the whole problem.", "Đó là khởi đầu tốt, nhưng một buổi sáng sẽ không giải quyết hết vấn đề.", 0.88, 1.0),
                B("An", "True. That's why we'll also put up signs and talk to local shops.", "Đúng vậy. Vì thế bọn mình cũng sẽ dựng biển nhắc nhở và trao đổi với các cửa hàng quanh đây.", 1.15, 1.0),
                B("Binh", "If shops stop giving plastic bags, people will bring their own baskets.", "Nếu các cửa hàng ngừng phát túi nhựa, mọi người sẽ mang giỏ của mình.", 0.88, 1.0),
                B("An", "Exactly. Small habits, repeated by hundreds of families, change everything.", "Chính xác. Thói quen nhỏ, được hàng trăm gia đình lặp lại, sẽ thay đổi mọi thứ.", 1.15, 1.0),
                B("Binh", "Count me in. I'll invite my football team to join us.", "Tính mình vào nhé. Mình sẽ rủ đội bóng của mình tham gia.", 0.88, 1.0),
                B("An", "Wonderful. Together we can bring the river back to life.", "Tuyệt quá. Cùng nhau mình có thể hồi sinh dòng sông.", 1.15, 1.0),
                B("Binh", "And one day our children will swim here, just like we used to.", "Và một ngày nào đó con cháu mình sẽ bơi ở đây, như mình ngày xưa.", 0.88, 1.0)
            ],
            Vocabulary =
            [
                V("plastic", "/ˈplæstɪk/", "nhựa", "Plastic bottles harm the river."),
                V("campaign", "/kæmˈpeɪn/", "chiến dịch", "The clean-up campaign starts on Sunday."),
                V("persuade", "/pəˈsweɪd/", "thuyết phục", "She persuaded her friends to help."),
                V("habit", "/ˈhæbɪt/", "thói quen", "Reading daily is a good habit."),
                V("neighbourhood", "/ˈneɪbəhʊd/", "khu dân cư, xóm", "Our neighbourhood is very friendly."),
                V("disappear", "/ˌdɪsəˈpɪə(r)/", "biến mất", "The stars disappear at dawn.")
            ],
            Questions =
            [
                Q("Vấn đề của dòng sông là gì?", "What is the problem with the river?", 2,
                    "It is too shallow", "The water is too cold", "Plastic waste is increasing and fish are disappearing", "Boats make too much noise"),
                Q("Chiến dịch dọn rác diễn ra khi nào?", "When is the clean-up campaign?", 0,
                    "This Sunday morning", "Next month", "Every evening", "During the holidays"),
                Q("Ngoài dọn rác, nhóm còn làm gì?", "Besides cleaning, what else will the group do?", 1,
                    "Build a bridge", "Put up signs and talk to local shops", "Sell plastic bags", "Close the market")
            ]
        },
    ];
}
