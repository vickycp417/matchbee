// Daily Quiz System Models
// Data structures for quiz system, questions, and educational content

import 'package:json_annotation/json_annotation.dart';
import 'gamification_models.dart';

part 'quiz_models.g.dart';

// Quiz Types Enum
enum QuizType {
  @JsonValue('daily')
  daily,
  @JsonValue('weekly')
  weekly,
  @JsonValue('educational')
  educational,
  @JsonValue('personality')
  personality,
  @JsonValue('relationship')
  relationship,
}

enum QuizDifficulty {
  @JsonValue('easy')
  easy,
  @JsonValue('medium')
  medium,
  @JsonValue('hard')
  hard,
}

enum QuestionType {
  @JsonValue('multiple_choice')
  multipleChoice,
  @JsonValue('true_false')
  trueFalse,
  @JsonValue('rating')
  rating,
  @JsonValue('open_ended')
  openEnded,
}

// Main Daily Quiz Model
@JsonSerializable()
class DailyQuiz {
  final String id;
  final QuizType type;
  final String title;
  final String description;
  final QuizDifficulty difficulty;
  final List<QuizQuestion> questions;
  final QuizRewards rewards;
  final DateTime availableFrom;
  final DateTime availableUntil;
  final bool completed;
  final QuizResult? result;
  final QuizStreak streak;

  const DailyQuiz({
    required this.id,
    required this.type,
    required this.title,
    required this.description,
    required this.difficulty,
    required this.questions,
    required this.rewards,
    required this.availableFrom,
    required this.availableUntil,
    required this.completed,
    this.result,
    required this.streak,
  });

  factory DailyQuiz.fromJson(Map<String, dynamic> json) =>
      _$DailyQuizFromJson(json);

  Map<String, dynamic> toJson() => _$DailyQuizToJson(this);

  bool get isAvailable {
    final now = DateTime.now();
    return now.isAfter(availableFrom) && now.isBefore(availableUntil) && !completed;
  }

  bool get isExpired => DateTime.now().isAfter(availableUntil);
}

// Quiz Question Model
@JsonSerializable()
class QuizQuestion {
  final String id;
  final QuestionType type;
  final String question;
  final List<QuizOption>? options; // for multiple choice
  final int? minRating; // for rating questions
  final int? maxRating; // for rating questions
  final String? correctAnswer;
  final String explanation;
  final int points;
  final String? imageUrl;
  final Map<String, dynamic>? metadata;

  const QuizQuestion({
    required this.id,
    required this.type,
    required this.question,
    this.options,
    this.minRating,
    this.maxRating,
    this.correctAnswer,
    required this.explanation,
    required this.points,
    this.imageUrl,
    this.metadata,
  });

  factory QuizQuestion.fromJson(Map<String, dynamic> json) =>
      _$QuizQuestionFromJson(json);

  Map<String, dynamic> toJson() => _$QuizQuestionToJson(this);
}

@JsonSerializable()
class QuizOption {
  final String id;
  final String text;
  final bool isCorrect;
  final String? explanation;

  const QuizOption({
    required this.id,
    required this.text,
    required this.isCorrect,
    this.explanation,
  });

  factory QuizOption.fromJson(Map<String, dynamic> json) =>
      _$QuizOptionFromJson(json);

  Map<String, dynamic> toJson() => _$QuizOptionToJson(this);
}

// Quiz Rewards Model
@JsonSerializable()
class QuizRewards {
  final int basePoints;
  final int streakBonus;
  final int perfectScoreBonus;
  final int speedBonus;
  final List<String>? achievements;

  const QuizRewards({
    required this.basePoints,
    required this.streakBonus,
    required this.perfectScoreBonus,
    required this.speedBonus,
    this.achievements,
  });

  factory QuizRewards.fromJson(Map<String, dynamic> json) =>
      _$QuizRewardsFromJson(json);

  Map<String, dynamic> toJson() => _$QuizRewardsToJson(this);

  int calculateTotalPoints(int correctAnswers, int totalQuestions, bool hasStreak, int timeSpent) {
    int total = basePoints;
    
    // Perfect score bonus
    if (correctAnswers == totalQuestions) {
      total += perfectScoreBonus;
    }
    
    // Streak bonus
    if (hasStreak) {
      total += streakBonus;
    }
    
    // Speed bonus (if completed quickly)
    if (timeSpent < 60) { // less than 1 minute
      total += speedBonus;
    }
    
    return total;
  }
}

// Quiz Answer Submission
@JsonSerializable()
class QuizAnswerSubmission {
  final String quizId;
  final List<QuestionAnswer> answers;
  final int timeSpent; // in seconds
  final DateTime startedAt;
  final DateTime submittedAt;

  const QuizAnswerSubmission({
    required this.quizId,
    required this.answers,
    required this.timeSpent,
    required this.startedAt,
    required this.submittedAt,
  });

  factory QuizAnswerSubmission.fromJson(Map<String, dynamic> json) =>
      _$QuizAnswerSubmissionFromJson(json);

  Map<String, dynamic> toJson() => _$QuizAnswerSubmissionToJson(this);
}

@JsonSerializable()
class QuestionAnswer {
  final String questionId;
  final String? selectedOption; // for multiple choice
  final bool? booleanAnswer; // for true/false
  final int? ratingAnswer; // for rating
  final String? textAnswer; // for open ended
  final int timeSpent; // seconds spent on this question

  const QuestionAnswer({
    required this.questionId,
    this.selectedOption,
    this.booleanAnswer,
    this.ratingAnswer,
    this.textAnswer,
    required this.timeSpent,
  });

  factory QuestionAnswer.fromJson(Map<String, dynamic> json) =>
      _$QuestionAnswerFromJson(json);

  Map<String, dynamic> toJson() => _$QuestionAnswerToJson(this);
}

// Quiz Result Model
@JsonSerializable()
class QuizResult {
  final String quizId;
  final int score;
  final int maxScore;
  final double percentage;
  final int correctAnswers;
  final int totalQuestions;
  final int pointsEarned;
  final int timeSpent;
  final List<QuestionResult> questionResults;
  final QuizPerformance performance;
  final bool streakContinued;
  final List<String>? achievementsUnlocked;

  const QuizResult({
    required this.quizId,
    required this.score,
    required this.maxScore,
    required this.percentage,
    required this.correctAnswers,
    required this.totalQuestions,
    required this.pointsEarned,
    required this.timeSpent,
    required this.questionResults,
    required this.performance,
    required this.streakContinued,
    this.achievementsUnlocked,
  });

  factory QuizResult.fromJson(Map<String, dynamic> json) =>
      _$QuizResultFromJson(json);

  Map<String, dynamic> toJson() => _$QuizResultToJson(this);

  bool get isPerfectScore => correctAnswers == totalQuestions;
}

@JsonSerializable()
class QuestionResult {
  final String questionId;
  final bool correct;
  final String? userAnswer;
  final String? correctAnswer;
  final int pointsEarned;
  final int timeSpent;
  final String explanation;

  const QuestionResult({
    required this.questionId,
    required this.correct,
    this.userAnswer,
    this.correctAnswer,
    required this.pointsEarned,
    required this.timeSpent,
    required this.explanation,
  });

  factory QuestionResult.fromJson(Map<String, dynamic> json) =>
      _$QuestionResultFromJson(json);

  Map<String, dynamic> toJson() => _$QuestionResultToJson(this);
}

@JsonSerializable()
class QuizPerformance {
  final String level; // excellent, good, average, needs_improvement
  final String feedback;
  final List<String> strengths;
  final List<String> improvements;
  final List<String> recommendations;

  const QuizPerformance({
    required this.level,
    required this.feedback,
    required this.strengths,
    required this.improvements,
    required this.recommendations,
  });

  factory QuizPerformance.fromJson(Map<String, dynamic> json) =>
      _$QuizPerformanceFromJson(json);

  Map<String, dynamic> toJson() => _$QuizPerformanceToJson(this);
}

// QuizStreak and StreakMilestone are imported from gamification_models.dart

// Quiz Statistics
@JsonSerializable()
class QuizStatistics {
  final int totalQuizzesCompleted;
  final int totalQuizzesAvailable;
  final double averageScore;
  final int totalPointsEarned;
  final int currentStreak;
  final int longestStreak;
  final Map<String, int> categoryStats;
  final Map<String, double> difficultyStats;
  final List<QuizHistoryItem> recentHistory;

  const QuizStatistics({
    required this.totalQuizzesCompleted,
    required this.totalQuizzesAvailable,
    required this.averageScore,
    required this.totalPointsEarned,
    required this.currentStreak,
    required this.longestStreak,
    required this.categoryStats,
    required this.difficultyStats,
    required this.recentHistory,
  });

  factory QuizStatistics.fromJson(Map<String, dynamic> json) =>
      _$QuizStatisticsFromJson(json);

  Map<String, dynamic> toJson() => _$QuizStatisticsToJson(this);

  double get completionRate => 
      totalQuizzesAvailable > 0 ? (totalQuizzesCompleted / totalQuizzesAvailable) * 100 : 0;
}

@JsonSerializable()
class QuizHistoryItem {
  final String quizId;
  final String title;
  final DateTime completedAt;
  final int score;
  final int maxScore;
  final double percentage;
  final int pointsEarned;

  const QuizHistoryItem({
    required this.quizId,
    required this.title,
    required this.completedAt,
    required this.score,
    required this.maxScore,
    required this.percentage,
    required this.pointsEarned,
  });

  factory QuizHistoryItem.fromJson(Map<String, dynamic> json) =>
      _$QuizHistoryItemFromJson(json);

  Map<String, dynamic> toJson() => _$QuizHistoryItemToJson(this);
}