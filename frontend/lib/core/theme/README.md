# MatchBee Warm Rose theme

The shared Material 3 theme is defined in `app_themes.dart`; brand and swipe
colors live in `warm_rose_tokens.dart`. Playfair Display and Inter are bundled
locally in `assets/fonts` so text rendering does not depend on a network font
request.

Use `Theme.of(context).colorScheme`, `Theme.of(context).textTheme`, and the
shared tokens for screen-specific colors. The theme manager keeps the existing
saved preference keys, migrates prior palette selections to Warm Rose, and
retains the light/dark mode preference.
