# Riverpod for Flutter state management

Partly superseded by ADR-0011 (repositories sit behind a domain contract; layer folders changed). Riverpod choice still stands.

The app is dominated by async server data (countdown clock offset, unread counts, paginated Timeline, upload progress), and every screen needs loading, empty and error states. We chose Riverpod because `AsyncValue` models those states directly and providers make it easy to substitute fake repositories in controller tests. Bloc was rejected for its per-feature boilerplate on a seven-module MVP; Provider/ChangeNotifier for its manual async handling. One notifier style is used throughout, fixed in the first implementation ticket.
