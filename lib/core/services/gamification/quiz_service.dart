// Quiz Service
// Service for managing daily quizzes, educational content, and quiz streaks

import 'dart:convert';
import 'dart:developer' as developer;
import '../api_service.dart';
import '../../../shared/models/gamification/gamification_models_barrel.dart';

class QuizService {
  static final QuizService _instance = QuizService._internal();
  factory QuizService() => _instance;
  QuizService._internal();

  final ApiService _apiService = ApiService();

  // Daily Quiz Management
  Future<DailyQuiz?> getDailyQuiz() async {
    try {
      developer.log('Fetching daily quiz', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/daily');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Daily quiz fetched successfully', name: 'QuizService');
        return DailyQuiz.fromJson(data['quiz']);
      } else if (response.statusCode == 404) {
        developer.log('No daily quiz available', name: 'QuizService');
        return null;
      } else {
        developer.log('Failed to fetch daily quiz: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch daily quiz');
      }
    } catch (e) {
      developer.log('Error fetching daily quiz: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<List<DailyQuiz>> getQuizzesByType(QuizType type) async {
    try {
      developer.log('Fetching quizzes by type: $type', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/type/${type.name}');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final quizzes = (data['quizzes'] as List)
            .map((quiz) => DailyQuiz.fromJson(quiz))
            .toList();
        
        developer.log('Quizzes by type fetched: ${quizzes.length} items', name: 'QuizService');
        return quizzes;
      } else {
        developer.log('Failed to fetch quizzes by type: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quizzes by type');
      }
    } catch (e) {
      developer.log('Error fetching quizzes by type: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<DailyQuiz?> getQuizById(String quizId) async {
    try {
      developer.log('Fetching quiz by ID: $quizId', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/$quizId');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Quiz fetched successfully', name: 'QuizService');
        return DailyQuiz.fromJson(data['quiz']);
      } else if (response.statusCode == 404) {
        developer.log('Quiz not found: $quizId', name: 'QuizService');
        return null;
      } else {
        developer.log('Failed to fetch quiz: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quiz');
      }
    } catch (e) {
      developer.log('Error fetching quiz: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Quiz Answer Submission
  Future<QuizResult> submitQuizAnswers(QuizAnswerSubmission submission) async {
    try {
      developer.log('Submitting quiz answers: ${submission.quizId}', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/submit', submission.toJson());
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Quiz answers submitted successfully', name: 'QuizService');
        return QuizResult.fromJson(data['result']);
      } else {
        developer.log('Failed to submit quiz answers: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to submit quiz answers');
      }
    } catch (e) {
      developer.log('Error submitting quiz answers: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<QuizResult> submitSingleAnswer(String quizId, String questionId, dynamic answer) async {
    try {
      developer.log('Submitting single answer: $quizId - $questionId', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/$quizId/answer', {
        'questionId': questionId,
        'answer': answer,
        'timestamp': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Single answer submitted successfully', name: 'QuizService');
        return QuizResult.fromJson(data['result']);
      } else {
        developer.log('Failed to submit single answer: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to submit single answer');
      }
    } catch (e) {
      developer.log('Error submitting single answer: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Quiz Generation
  Future<DailyQuiz> generatePersonalizedQuiz({
    QuizDifficulty? difficulty,
    List<String>? categories,
    int questionCount = 5,
  }) async {
    try {
      developer.log('Generating personalized quiz', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/generate', {
        'difficulty': difficulty?.name,
        'categories': categories,
        'questionCount': questionCount,
        'type': QuizType.daily.name,
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Personalized quiz generated successfully', name: 'QuizService');
        return DailyQuiz.fromJson(data['quiz']);
      } else {
        developer.log('Failed to generate personalized quiz: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to generate personalized quiz');
      }
    } catch (e) {
      developer.log('Error generating personalized quiz: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Quiz Streak Management
  Future<QuizStreak> getQuizStreak() async {
    try {
      developer.log('Fetching quiz streak', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/streak');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Quiz streak fetched successfully', name: 'QuizService');
        return QuizStreak.fromJson(data['streak']);
      } else {
        developer.log('Failed to fetch quiz streak: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quiz streak');
      }
    } catch (e) {
      developer.log('Error fetching quiz streak: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<bool> updateQuizStreak(String quizId, QuizResult result) async {
    try {
      developer.log('Updating quiz streak for: $quizId', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/streak/update', {
        'quizId': quizId,
        'score': result.score,
        'maxScore': result.maxScore,
        'percentage': result.percentage,
        'completedAt': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final streakData = data['streak'];
        developer.log('Quiz streak updated: ${streakData['current']} days', name: 'QuizService');
        return true;
      } else {
        developer.log('Failed to update quiz streak: ${response.statusCode}', name: 'QuizService');
        return false;
      }
    } catch (e) {
      developer.log('Error updating quiz streak: $e', name: 'QuizService');
      return false;
    }
  }

  // Quiz Statistics
  Future<QuizStatistics> getQuizStatistics() async {
    try {
      developer.log('Fetching quiz statistics', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/statistics');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Quiz statistics fetched successfully', name: 'QuizService');
        return QuizStatistics.fromJson(data['statistics']);
      } else {
        developer.log('Failed to fetch quiz statistics: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quiz statistics');
      }
    } catch (e) {
      developer.log('Error fetching quiz statistics: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<List<QuizHistoryItem>> getQuizHistory({int limit = 50, int offset = 0}) async {
    try {
      developer.log('Fetching quiz history', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/history?limit=$limit&offset=$offset');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final history = (data['history'] as List)
            .map((item) => QuizHistoryItem.fromJson(item))
            .toList();
        
        developer.log('Quiz history fetched: ${history.length} items', name: 'QuizService');
        return history;
      } else {
        developer.log('Failed to fetch quiz history: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quiz history');
      }
    } catch (e) {
      developer.log('Error fetching quiz history: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Educational Content
  Future<List<String>> getQuizCategories() async {
    try {
      developer.log('Fetching quiz categories', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/categories');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final categories = (data['categories'] as List).cast<String>();
        
        developer.log('Quiz categories fetched: ${categories.length} items', name: 'QuizService');
        return categories;
      } else {
        developer.log('Failed to fetch quiz categories: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch quiz categories');
      }
    } catch (e) {
      developer.log('Error fetching quiz categories: $e', name: 'QuizService');
      rethrow;
    }
  }

  Future<Map<String, dynamic>> getEducationalContent(String category) async {
    try {
      developer.log('Fetching educational content for: $category', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/educational/$category');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        developer.log('Educational content fetched successfully', name: 'QuizService');
        return data['content'];
      } else {
        developer.log('Failed to fetch educational content: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch educational content');
      }
    } catch (e) {
      developer.log('Error fetching educational content: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Quiz Validation and Scoring
  bool validateAnswer(QuizQuestion question, dynamic userAnswer) {
    switch (question.type) {
      case QuestionType.multipleChoice:
        return question.options?.any((option) => 
          option.id == userAnswer && option.isCorrect) ?? false;
      
      case QuestionType.trueFalse:
        return question.correctAnswer?.toLowerCase() == userAnswer.toString().toLowerCase();
      
      case QuestionType.rating:
        // For rating questions, any answer within range is valid
        if (userAnswer is int) {
          return userAnswer >= (question.minRating ?? 1) && 
                 userAnswer <= (question.maxRating ?? 5);
        }
        return false;
      
      case QuestionType.openEnded:
        // Open ended questions require manual review or keyword matching
        return question.correctAnswer?.toLowerCase().contains(userAnswer.toString().toLowerCase()) ?? false;
      
      default:
        return false;
    }
  }

  int calculateQuestionScore(QuizQuestion question, dynamic userAnswer, int timeSpent) {
    if (!validateAnswer(question, userAnswer)) {
      return 0;
    }
    
    int baseScore = question.points;
    
    // Time bonus for quick answers (within 10 seconds)
    if (timeSpent <= 10) {
      baseScore = (baseScore * 1.2).round();
    }
    
    return baseScore;
  }

  // Quiz Recommendations
  Future<List<DailyQuiz>> getRecommendedQuizzes({int limit = 5}) async {
    try {
      developer.log('Fetching recommended quizzes', name: 'QuizService');
      
      final response = await _apiService.get('/api/gamification/quiz/recommendations?limit=$limit');
      
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        final quizzes = (data['quizzes'] as List)
            .map((quiz) => DailyQuiz.fromJson(quiz))
            .toList();
        
        developer.log('Recommended quizzes fetched: ${quizzes.length} items', name: 'QuizService');
        return quizzes;
      } else {
        developer.log('Failed to fetch recommended quizzes: ${response.statusCode}', name: 'QuizService');
        throw Exception('Failed to fetch recommended quizzes');
      }
    } catch (e) {
      developer.log('Error fetching recommended quizzes: $e', name: 'QuizService');
      rethrow;
    }
  }

  // Quiz Completion Tracking
  Future<bool> markQuizStarted(String quizId) async {
    try {
      developer.log('Marking quiz as started: $quizId', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/$quizId/start', {
        'startedAt': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        developer.log('Quiz marked as started successfully', name: 'QuizService');
        return true;
      } else {
        developer.log('Failed to mark quiz as started: ${response.statusCode}', name: 'QuizService');
        return false;
      }
    } catch (e) {
      developer.log('Error marking quiz as started: $e', name: 'QuizService');
      return false;
    }
  }

  Future<bool> markQuizAbandoned(String quizId, int questionsAnswered) async {
    try {
      developer.log('Marking quiz as abandoned: $quizId', name: 'QuizService');
      
      final response = await _apiService.post('/api/gamification/quiz/$quizId/abandon', {
        'questionsAnswered': questionsAnswered,
        'abandonedAt': DateTime.now().toIso8601String(),
      });
      
      if (response.statusCode == 200) {
        developer.log('Quiz marked as abandoned successfully', name: 'QuizService');
        return true;
      } else {
        developer.log('Failed to mark quiz as abandoned: ${response.statusCode}', name: 'QuizService');
        return false;
      }
    } catch (e) {
      developer.log('Error marking quiz as abandoned: $e', name: 'QuizService');
      return false;
    }
  }

  // Utility Methods
  bool isQuizAvailable(DailyQuiz quiz) {
    final now = DateTime.now();
    return now.isAfter(quiz.availableFrom) && 
           now.isBefore(quiz.availableUntil) && 
           !quiz.completed;
  }

  Duration getTimeRemaining(DailyQuiz quiz) {
    final now = DateTime.now();
    if (now.isAfter(quiz.availableUntil)) {
      return Duration.zero;
    }
    return quiz.availableUntil.difference(now);
  }

  String getQuizDifficultyLabel(QuizDifficulty difficulty) {
    switch (difficulty) {
      case QuizDifficulty.easy:
        return 'Easy';
      case QuizDifficulty.medium:
        return 'Medium';
      case QuizDifficulty.hard:
        return 'Hard';
    }
  }

  String getQuizTypeLabel(QuizType type) {
    switch (type) {
      case QuizType.daily:
        return 'Daily Quiz';
      case QuizType.weekly:
        return 'Weekly Quiz';
      case QuizType.educational:
        return 'Educational Quiz';
      case QuizType.personality:
        return 'Personality Quiz';
      case QuizType.relationship:
        return 'Relationship Quiz';
    }
  }
}