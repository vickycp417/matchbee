import 'package:flutter/material.dart';
import 'package:matchgpt/core/core.dart';
import 'package:matchgpt/shared/models/chat_model.dart';
import 'package:provider/provider.dart';

class AISuggestionWidget extends StatelessWidget {
  final List<String> suggestions;
  final Function(String) onSuggestionSelected;
  final String mood;

  const AISuggestionWidget({
    super.key,
    required this.suggestions,
    required this.onSuggestionSelected,
    required this.mood,
  });

  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);
    
    if (suggestions.isEmpty) {
      return const SizedBox.shrink();
    }

    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        color: themeManager.cardColor,
        border: Border(
          top: BorderSide(color: themeManager.textColor.withAlpha(50)),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.only(left: 16, top: 4, bottom: 8),
            child: Text(
              'AI Suggestions ($mood)',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.bold,
                color: themeManager.textColor.withAlpha(150),
              ),
            ),
          ),
          SizedBox(
            height: 50,
            child: ListView.builder(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 8),
              itemCount: suggestions.length,
              itemBuilder: (context, index) {
                return Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: ActionChip(
                    backgroundColor: themeManager.primaryColor.withAlpha(50),
                    label: Text(
                      suggestions[index],
                      style: TextStyle(
                        color: themeManager.textColor,
                        fontSize: 13,
                      ),
                    ),
                    onPressed: () => onSuggestionSelected(suggestions[index]),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

class AIEmojiSelector extends StatefulWidget {
  final Function(String) onEmojiSelected;
  final List<AIEmojiModel> emojis;

  const AIEmojiSelector({
    super.key,
    required this.onEmojiSelected,
    required this.emojis,
  });

  @override
  State<AIEmojiSelector> createState() => _AIEmojiSelectorState();
}

class _AIEmojiSelectorState extends State<AIEmojiSelector> {
  @override
  Widget build(BuildContext context) {
    final themeManager = Provider.of<ThemeManager>(context);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: themeManager.cardColor,
        borderRadius: const BorderRadius.only(
          topLeft: Radius.circular(20),
          topRight: Radius.circular(20),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'AI Mood Emojis',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: themeManager.textColor,
                ),
              ),
              IconButton(
                icon: const Icon(Icons.close),
                onPressed: () => Navigator.pop(context),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Expanded(
            child: GridView.builder(
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 4,
                childAspectRatio: 1,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
              ),
              itemCount: widget.emojis.length,
              itemBuilder: (context, index) {
                final emoji = widget.emojis[index];
                return InkWell(
                  onTap: () {
                    widget.onEmojiSelected(emoji.emoji);
                    Navigator.pop(context);
                  },
                  child: Tooltip(
                    message: '${emoji.mood} - ${emoji.tone}',
                    child: Container(
                      decoration: BoxDecoration(
                        color: themeManager.primaryColor.withAlpha(30),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Center(
                        child: Text(
                          emoji.emoji,
                          style: const TextStyle(fontSize: 28),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
