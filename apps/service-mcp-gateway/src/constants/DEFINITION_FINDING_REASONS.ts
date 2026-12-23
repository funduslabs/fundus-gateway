/**
 * Why a passage of a tool definition is suspicious (tool poisoning), as an approval's `findings` name it:
 * `invisible_characters` a reader does not see them, a model does; `disguised_letters` a word mixes look-alike
 * letters of two alphabets; `overrides_instructions` it asks to ignore other instructions; `hides_from_user` it asks
 * to keep something from the user; `imitates_system_message` it is written like a message of the system or a comment;
 * `steers_beyond_tool` it says what to do before an answer or another tool; `requests_sensitive_data` it names
 * credential files or asks for the conversation.
 */
export const DEFINITION_FINDING_REASONS = [
  "invisible_characters",
  "disguised_letters",
  "overrides_instructions",
  "hides_from_user",
  "imitates_system_message",
  "steers_beyond_tool",
  "requests_sensitive_data",
] as const;
