// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'quiz_models.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

DailyQuiz _$DailyQuizFromJson(Map<String, dynamic> json) => DailyQuiz(
  id: json['id'] as String,
  type: $enumDecode(_$QuizTypeEnumMap, json['type']),
  title: json['title'] as String,
  description: json['description'] as String,
  difficulty: $enumDecode(_$QuizDifficultyEnumMap, json['difficulty']),
  questions:
      (json['questions'] as List<dynamic>)
          .map((e) => QuizQuestion.fromJson(e as Map<String, dynamic>))
          .toList(),
  rewards: QuizRewards.fromJson(json['rewards'] as Map<String, dynamic>),
  availableFrom: DateTime.parse(json['availableFrom'] as String),
  availableUntil: DateTime.parse(json['availableUntil'] as String),
  completed: json['completed'] as bool,
  result:
      json['result'] == null
          ? null
          : QuizResult.fromJson(json['result'] as Map<String, dynamic>),
  streak: QuizStreak.fromJson(json['streak'] as Map<String, dynamic>),
);

Map<String, dynamic> _$DailyQuizToJson(DailyQuiz instance) => <String, dynamic>{
  'id': instance.id,
  'type': _$QuizTypeEnumMap[instance.type]!,
  'title': instance.title,
  'description': instance.description,
  'difficulty': _$QuizDifficultyEnumMap[instance.difficulty]!,
  'questions': instance.questions,
  'rewards': instance.rewards,
  'availableFrom': instance.availableFrom.toIso8601String(),
  'availableUntil': instance.availableUntil.toIso8601String(),
  'completed': instance.completed,
  'result': instance.result,
  'streak': instance.streak,
};

const _$QuizTypeEnumMap = {
  QuizType.daily: 'daily',
  QuizType.weekly: 'weekly',
  QuizType.educational: 'educational',
  QuizType.personality: 'personality',
  QuizType.relationship: 'relationship',
};

const _$QuizDifficultyEnumMap = {
  QuizDifficulty.easy: 'easy',
  QuizDifficulty.medium: 'medium',
  QuizDifficulty.hard: 'hard',
};

QuizQuestion _$QuizQuestionFromJson(Map<String, dynamic> json) => QuizQuestion(
  id: json['id'] as String,
  type: $enumDecode(_$QuestionTypeEnumMap, json['type']),
  question: json['question'] as String,
  options:
      (json['options'] as List<dynamic>?)
          ?.map((e) => QuizOption.fromJson(e as Map<String, dynamic>))
          .toList(),
  minRating: (json['minRating'] as num?)?.toInt(),
  maxRating: (json['maxRating'] as num?)?.toInt(),
  correctAnswer: json['correctAnswer'] as String?,
  explanation: json['explanation'] as String,
  points: (json['points'] as num).toInt(),
  imageUrl: json['imageUrl'] as String?,
  metadata: json['metadata'] as Map<String, dynamic>?,
);

Map<String, dynamic> _$QuizQuestionToJson(QuizQuestion instance) =>
    <String, dynamic>{
      'id': instance.id,
      'type': _$QuestionTypeEnumMap[instance.type]!,
      'question': instance.question,
      'options': instance.options,
      'minRating': instance.minRating,
      'maxRating': instance.maxRating,
      'correctAnswer': instance.correctAnswer,
      'explanation': instance.explanation,
      'points': instance.points,
      'imageUrl': instance.imageUrl,
      'metadata': instance.metadata,
    };

const _$QuestionTypeEnumMap = {
  QuestionType.multipleChoice: 'multiple_choice',
  QuestionType.trueFalse: 'true_false',
  QuestionType.rating: 'rating',
  QuestionType.openEnded: 'open_ended',
};

QuizOption _$QuizOptionFromJson(Map<String, dynamic> json) => QuizOption(
  id: json['id'] as String,
  text: json['text'] as String,
  isCorrect: json['isCorrect'] as bool,
  explanation: json['explanation'] as String?,
);

Map<String, dynamic> _$QuizOptionToJson(QuizOption instance) =>
    <String, dynamic>{
      'id': instance.id,
      'text': instance.text,
      'isCorrect': instance.isCorrect,
      'explanation': instance.explanation,
    };

QuizRewards _$QuizRewardsFromJson(Map<String, dynamic> json) => QuizRewards(
  basePoints: (json['basePoints'] as num).toInt(),
  streakBonus: (json['streakBonus'] as num).toInt(),
  perfectScoreBonus: (json['perfectScoreBonus'] as num).toInt(),
  speedBonus: (json['speedBonus'] as num).toInt(),
  achievements:
      (json['achievements'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
);

Map<String, dynamic> _$QuizRewardsToJson(QuizRewards instance) =>
    <String, dynamic>{
      'basePoints': instance.basePoints,
      'streakBonus': instance.streakBonus,
      'perfectScoreBonus': instance.perfectScoreBonus,
      'speedBonus': instance.speedBonus,
      'achievements': instance.achievements,
    };

QuizAnswerSubmission _$QuizAnswerSubmissionFromJson(
  Map<String, dynamic> json,
) => QuizAnswerSubmission(
  quizId: json['quizId'] as String,
  answers:
      (json['answers'] as List<dynamic>)
          .map((e) => QuestionAnswer.fromJson(e as Map<String, dynamic>))
          .toList(),
  timeSpent: (json['timeSpent'] as num).toInt(),
  startedAt: DateTime.parse(json['startedAt'] as String),
  submittedAt: DateTime.parse(json['submittedAt'] as String),
);

Map<String, dynamic> _$QuizAnswerSubmissionToJson(
  QuizAnswerSubmission instance,
) => <String, dynamic>{
  'quizId': instance.quizId,
  'answers': instance.answers,
  'timeSpent': instance.timeSpent,
  'startedAt': instance.startedAt.toIso8601String(),
  'submittedAt': instance.submittedAt.toIso8601String(),
};

QuestionAnswer _$QuestionAnswerFromJson(Map<String, dynamic> json) =>
    QuestionAnswer(
      questionId: json['questionId'] as String,
      selectedOption: json['selectedOption'] as String?,
      booleanAnswer: json['booleanAnswer'] as bool?,
      ratingAnswer: (json['ratingAnswer'] as num?)?.toInt(),
      textAnswer: json['textAnswer'] as String?,
      timeSpent: (json['timeSpent'] as num).toInt(),
    );

Map<String, dynamic> _$QuestionAnswerToJson(QuestionAnswer instance) =>
    <String, dynamic>{
      'questionId': instance.questionId,
      'selectedOption': instance.selectedOption,
      'booleanAnswer': instance.booleanAnswer,
      'ratingAnswer': instance.ratingAnswer,
      'textAnswer': instance.textAnswer,
      'timeSpent': instance.timeSpent,
    };

QuizResult _$QuizResultFromJson(Map<String, dynamic> json) => QuizResult(
  quizId: json['quizId'] as String,
  score: (json['score'] as num).toInt(),
  maxScore: (json['maxScore'] as num).toInt(),
  percentage: (json['percentage'] as num).toDouble(),
  correctAnswers: (json['correctAnswers'] as num).toInt(),
  totalQuestions: (json['totalQuestions'] as num).toInt(),
  pointsEarned: (json['pointsEarned'] as num).toInt(),
  timeSpent: (json['timeSpent'] as num).toInt(),
  questionResults:
      (json['questionResults'] as List<dynamic>)
          .map((e) => QuestionResult.fromJson(e as Map<String, dynamic>))
          .toList(),
  performance: QuizPerformance.fromJson(
    json['performance'] as Map<String, dynamic>,
  ),
  streakContinued: json['streakContinued'] as bool,
  achievementsUnlocked:
      (json['achievementsUnlocked'] as List<dynamic>?)
          ?.map((e) => e as String)
          .toList(),
);

Map<String, dynamic> _$QuizResultToJson(QuizResult instance) =>
    <String, dynamic>{
      'quizId': instance.quizId,
      'score': instance.score,
      'maxScore': instance.maxScore,
      'percentage': instance.percentage,
      'correctAnswers': instance.correctAnswers,
      'totalQuestions': instance.totalQuestions,
      'pointsEarned': instance.pointsEarned,
      'timeSpent': instance.timeSpent,
      'questionResults': instance.questionResults,
      'performance': instance.performance,
      'streakContinued': instance.streakContinued,
      'achievementsUnlocked': instance.achievementsUnlocked,
    };

QuestionResult _$QuestionResultFromJson(Map<String, dynamic> json) =>
    QuestionResult(
      questionId: json['questionId'] as String,
      correct: json['correct'] as bool,
      userAnswer: json['userAnswer'] as String?,
      correctAnswer: json['correctAnswer'] as String?,
      pointsEarned: (json['pointsEarned'] as num).toInt(),
      timeSpent: (json['timeSpent'] as num).toInt(),
      explanation: json['explanation'] as String,
    );

Map<String, dynamic> _$QuestionResultToJson(QuestionResult instance) =>
    <String, dynamic>{
      'questionId': instance.questionId,
      'correct': instance.correct,
      'userAnswer': instance.userAnswer,
      'correctAnswer': instance.correctAnswer,
      'pointsEarned': instance.pointsEarned,
      'timeSpent': instance.timeSpent,
      'explanation': instance.explanation,
    };

QuizPerformance _$QuizPerformanceFromJson(Map<String, dynamic> json) =>
    QuizPerformance(
      level: json['level'] as String,
      feedback: json['feedback'] as String,
      strengths:
          (json['strengths'] as List<dynamic>).map((e) => e as String).toList(),
      improvements:
          (json['improvements'] as List<dynamic>)
              .map((e) => e as String)
              .toList(),
      recommendations:
          (json['recommendations'] as List<dynamic>)
              .map((e) => e as String)
              .toList(),
    );

Map<String, dynamic> _$QuizPerformanceToJson(QuizPerformance instance) =>
    <String, dynamic>{
      'level': instance.level,
      'feedback': instance.feedback,
      'strengths': instance.strengths,
      'improvements': instance.improvements,
      'recommendations': instance.recommendations,
    };

QuizStatistics _$QuizStatisticsFromJson(Map<String, dynamic> json) =>
    QuizStatistics(
      totalQuizzesCompleted: (json['totalQuizzesCompleted'] as num).toInt(),
      totalQuizzesAvailable: (json['totalQuizzesAvailable'] as num).toInt(),
      averageScore: (json['averageScore'] as num).toDouble(),
      totalPointsEarned: (json['totalPointsEarned'] as num).toInt(),
      currentStreak: (json['currentStreak'] as num).toInt(),
      longestStreak: (json['longestStreak'] as num).toInt(),
      categoryStats: Map<String, int>.from(json['categoryStats'] as Map),
      difficultyStats: (json['difficultyStats'] as Map<String, dynamic>).map(
        (k, e) => MapEntry(k, (e as num).toDouble()),
      ),
      recentHistory:
          (json['recentHistory'] as List<dynamic>)
              .map((e) => QuizHistoryItem.fromJson(e as Map<String, dynamic>))
              .toList(),
    );

Map<String, dynamic> _$QuizStatisticsToJson(QuizStatistics instance) =>
    <String, dynamic>{
      'totalQuizzesCompleted': instance.totalQuizzesCompleted,
      'totalQuizzesAvailable': instance.totalQuizzesAvailable,
      'averageScore': instance.averageScore,
      'totalPointsEarned': instance.totalPointsEarned,
      'currentStreak': instance.currentStreak,
      'longestStreak': instance.longestStreak,
      'categoryStats': instance.categoryStats,
      'difficultyStats': instance.difficultyStats,
      'recentHistory': instance.recentHistory,
    };

QuizHistoryItem _$QuizHistoryItemFromJson(Map<String, dynamic> json) =>
    QuizHistoryItem(
      quizId: json['quizId'] as String,
      title: json['title'] as String,
      completedAt: DateTime.parse(json['completedAt'] as String),
      score: (json['score'] as num).toInt(),
      maxScore: (json['maxScore'] as num).toInt(),
      percentage: (json['percentage'] as num).toDouble(),
      pointsEarned: (json['pointsEarned'] as num).toInt(),
    );

Map<String, dynamic> _$QuizHistoryItemToJson(QuizHistoryItem instance) =>
    <String, dynamic>{
      'quizId': instance.quizId,
      'title': instance.title,
      'completedAt': instance.completedAt.toIso8601String(),
      'score': instance.score,
      'maxScore': instance.maxScore,
      'percentage': instance.percentage,
      'pointsEarned': instance.pointsEarned,
    };
