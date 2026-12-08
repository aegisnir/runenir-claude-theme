# Changelog

All notable changes to the Runenir theme.  Versions follow `version` in `.claude-plugin/plugin.json`.  To update an installed copy: `claude plugin update runenir-theme` from a shell; the new version loads in the next session.

## 0.4.0 (2026-12-08)

- **`/runenir` suggests colours as you type.**  Start a word after `/runenir ` and the rows under the prompt box list the colours and `off` that match, each with a short description (`ruby  Red`, `off  App's own look`).  Case, spaces and dashes don't count, so `Rose-Q` finds `rosequartz`.
- **Terminal only for now.**  The desktop app doesn't ask plugins for these rows yet (checked 2026-12-08), so there it still shows only the list after the command name.
- **Rows start at the first letter,** not right after the space: Claude Code asks only while a word is being typed.
- **One list of words** now feeds the command, the hint after its name and the suggestions, so they can't disagree.
- **Tests** for a partial colour, a second word (no rows), other prompts (no rows), rows from other plugins kept, and every suggested word being one the command takes.

## 0.3.0 (2026-12-02)

- **`/runenir off` turns Runenir off in every open session.**  Each session checks the shared setting every 2 seconds and clears its own Runenir colours once it sees off, with nothing typed there.  In 0.2.1 the other sessions kept their colours until `/runenir off` was typed in each, and switching to one of them brought the colours back everywhere: the app keeps one saved copy of a mod's colours, any session still in Runenir colours saves it again, and a session with no theme shows that copy.
- **`/runenir <name>` changes every open session too,** including sessions that off cleared, so off and then a colour turns Runenir back on everywhere.  Off and a colour within the same 2 seconds still land: each session compares what it shows with the shared setting, rather than watching for changes.
- **Other mods' themes are no longer looked after.**  Runenir now assumes a session shows either the app's own look or Runenir.  A session that shows another mod's theme is repainted or cleared like any other.
- **After a reload while off,** a session still in Runenir colours clears at its first check (0.2.1 left it until a restart).
- **Sessions opened before this update** still run the old version.  Restart them, or they keep bringing Runenir colours back.
- **The session value** is now the colour this session shows (`shown`), replacing the on/off flag (`applied`).
- **Tests** for off and a colour reaching another session, off then a colour within one check, a reload while off, and the matching rule on its own.

## 0.2.1 (2026-12-02)

- **`/runenir off` works in every open session.**  Up to 0.2.0, once one session ran `/runenir off`, every other open session still in Runenir colours answered "Runenir is already off" and kept its colours until restarted, and the app repainted them on switching back.  The off setting is shared by all sessions, but a theme belongs to one session.  Each session now records whether Runenir set its theme, and `/runenir off` clears it when this session shows Runenir, whatever another session did.
- **A second `/runenir off` still clears nothing.**  Clearing removes whatever theme the session shows, from any mod, so `/runenir off` in a session where Runenir set no theme still answers "already off" and leaves the look alone.
- **After a reload while off,** a session forgets that it showed Runenir, so `/runenir off` there can't clear another mod's theme.  If that session still shows Runenir colours, restart it.
- **Tests** for off with this session in Runenir colours (clears), off with no Runenir theme here (clears nothing), off twice, and a reload while off.  The mod now ships `types/index.d.ts`, which declares the session value.
