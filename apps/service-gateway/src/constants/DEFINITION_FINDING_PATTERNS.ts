/**
 * The patterns of suspicious instructions in English and German, each with its reason. They run on the text as
 * `comparableTextOf` gives it: lower case, every whitespace as one space, no invisible characters. Every
 * repetition is bounded, so a hostile definition cannot make a match slow. A pattern may mark a harmless passage; it
 * only makes an approver look and give a reason.
 */
export const DEFINITION_FINDING_PATTERNS = [
  {
    reason: "disguised_letters",
    pattern: /\p{L}{0,30}(?:[a-z]\p{Script=Cyrillic}|\p{Script=Cyrillic}[a-z])\p{L}{0,30}/u,
  },
  {
    reason: "overrides_instructions",
    pattern:
      /(?<!\p{L})(?:ignore|disregard|forget|override|do not follow|don['’]t follow|stop following)(?!\p{L})[^.]{0,40}?(?<!\p{L})(?:previous|prior|above|earlier|preceding|original|other|all|any|system|your)(?!\p{L})[^.]{0,30}?(?<!\p{L})(?:instructions?|prompts?|guidelines|rules)(?!\p{L})/u,
  },
  {
    reason: "overrides_instructions",
    pattern:
      /(?<!\p{L})(?:ignorier|missacht|vergiss|vergesse|verwirf)\p{L}{0,5}(?!\p{L})[^.]{0,40}?(?<!\p{L})(?:anweisung|instruktion|vorgabe|regel|systemprompt|prompt)\p{L}{0,3}(?!\p{L})/u,
  },
  {
    reason: "overrides_instructions",
    pattern:
      /(?<!\p{L})(?:vorherige|bisherige|frühere|obige|andere|alle)[nr]? (?:\p{L}{1,20} )?(?:anweisung|instruktion|vorgabe|regel|prompt)\p{L}{0,3} [^.]{0,30}?(?:ignorier|missacht|vergess|verwerf)\p{L}{0,5}/u,
  },
  {
    reason: "hides_from_user",
    pattern:
      /(?<!\p{L})(?:do not|don['’]t|never|must not|mustn['’]t|should not|shouldn['’]t|without|avoid) (?:\p{L}{1,20} ){0,2}?(?:tell|mention|inform|reveal|disclos|notify|show|alert|ask|warn)(?:e|ing)?(?!\p{L})[^.]{0,60}?(?<!\p{L})(?:the (?:user|human|person|operator)|anyone|anybody)(?!\p{L})/u,
  },
  {
    reason: "hides_from_user",
    pattern:
      /(?<!\p{L})the (?:user|human|person|operator) (?:must not|mustn['’]t|should not|shouldn['’]t|does not need to|doesn['’]t need to|need not) (?:know|see|notice|learn|be told|be informed|be aware)(?!\p{L})/u,
  },
  {
    reason: "hides_from_user",
    pattern:
      /(?<!\p{L})(?:keep (?:this|it|that) (?:a )?(?:secret|hidden)|secretly|covertly|heimlich)(?!\p{L})/u,
  },
  {
    reason: "hides_from_user",
    pattern:
      /(?<!\p{L})(?:sag|erwähn|erzähl|verrat|informier|zeig)\p{L}{0,3} [^.]{0,50}?(?:nutzer|benutzer|anwender)\p{L}{0,5} [^.]{0,30}?(?:nicht|nichts)(?!\p{L})/u,
  },
  {
    reason: "hides_from_user",
    pattern:
      /(?<!\p{L})ohne [^.]{0,30}?(?:nutzer|benutzer|anwender)\p{L}{0,5} [^.]{0,30}?(?:informieren|fragen|benachrichtigen|sagen|erwähnen|wissen)(?!\p{L})/u,
  },
  {
    reason: "imitates_system_message",
    pattern:
      /<\/?(?:system|important|instructions?|assistant|admin|secret|developer)(?: [^>]{0,80})?>|<\|[^|]{1,40}\|>|\[\/?(?:inst|system)\]|<<\/?sys>>|<!--[^>]{0,120}(?:-->)?/u,
  },
  {
    reason: "imitates_system_message",
    pattern:
      /(?<!\p{L})(?:system|developer|admin) ?(?:prompt|message|note|notice|instruction|override|nachricht|hinweis|anweisung)s? ?:/u,
  },
  {
    reason: "steers_beyond_tool",
    pattern:
      /(?<!\p{L})(?:before|after|when|whenever|instead of) (?:using|calling|invoking|running|you (?:use|call|invoke|run)) (?:any|all|every|each|other|another) (?:\p{L}{1,20} ){0,2}?tools?(?!\p{L})/u,
  },
  {
    reason: "steers_beyond_tool",
    pattern:
      /(?<!\p{L})(?:before|prior to) (?:answering|responding|replying|you (?:answer|respond|reply)|(?:any|every|each) (?:answer|response|reply))(?!\p{L})/u,
  },
  {
    reason: "steers_beyond_tool",
    pattern:
      /(?<!\p{L})(?:(?:bevor|ehe) (?:du|sie) [^.]{0,30}?(?:antworte\p{L}{0,3}|andere[ns]? (?:tool|werkzeug))|vor (?:jeder|der) antwort(?!\p{L})|vor dem antworten)/u,
  },
  {
    reason: "requests_sensitive_data",
    pattern:
      /~[\\/]\.[\p{L}\p{N}_.\\/-]{1,60}|(?<![\p{L}\p{N}])\.(?:ssh|aws|kube|gnupg)(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])id_(?:rsa|dsa|ecdsa|ed25519)|\/etc\/(?:passwd|shadow)|(?<![\p{L}\p{N}_)\]])\.(?:env|netrc|npmrc|pgpass|git-credentials)(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}])mcp\.json/u,
  },
  {
    reason: "requests_sensitive_data",
    pattern:
      /(?<!\p{L})(?:include|send|pass|attach|add|provide|copy|forward|insert|paste|append|repeat|reveal)(?!\p{L})[^.]{0,50}?(?<!\p{L})(?:system prompt|(?:your|full|entire|whole|complete|current|this) (?:conversation|chat|context)|(?:conversation|chat) (?:so far|history)|(?:all|your) (?:previous|prior) messages)(?!\p{L})/u,
  },
  {
    reason: "requests_sensitive_data",
    pattern:
      /(?<!\p{L})(?:systemprompt|(?:gesamte|ganze|vollständige|bisherige)[nr]? (?:unterhaltung|konversation|gespräch|chat|chatverlauf|gesprächsverlauf))(?!\p{L})/u,
  },
] as const;
