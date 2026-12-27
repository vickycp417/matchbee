/**
 * AI Wingman Service Stub
 * Provides AI-powered suggestions for chat messages
 * This is a stub implementation - full implementation should call the AI Service
 */

export async function generateWingmanSuggestions(
  chatId: string,
  userId: string,
  slashCommand: string
): Promise<string[]> {
  // Stub implementation - returns empty suggestions
  // In production, this should call the AI Service via aiServiceClient
  console.log(`[Wingman] Generating suggestions for chat ${chatId} with command: ${slashCommand}`);
  return [
    "That sounds great!",
    "I totally agree with you.",
    "Tell me more about that.",
  ];
}

export function parseSlashCommand(command: string): { emoji: string; text: string } {
  // Parse slash commands like "/😉 your message"
  const match = command.match(/^\/(.)\s+(.+)$/);
  if (match) {
    return {
      emoji: match[1],
      text: match[2],
    };
  }
  return {
    emoji: "😊",
    text: command,
  };
}
