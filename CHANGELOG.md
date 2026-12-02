# Changelog

All notable changes to the Runenir theme.  Versions follow `version` in `.claude-plugin/plugin.json`.  To update an installed copy: `claude plugin update runenir-theme` from a shell; the new version loads in the next session.

## 0.2.1 (2026-12-02)

- **`/runenir off` works in every open session.**  Up to 0.2.0, once one session ran `/runenir off`, every other open session still in Runenir colours answered "Runenir is already off" and kept its colours until restarted, and the app repainted them on switching back.  The off setting is shared by all sessions, but a theme belongs to one session.  Each session now records whether Runenir set its theme, and `/runenir off` clears it when this session shows Runenir, whatever another session did.
- **A second `/runenir off` still clears nothing.**  Clearing removes whatever theme the session shows, from any mod, so `/runenir off` in a session where Runenir set no theme still answers "already off" and leaves the look alone.
- **After a reload while off,** a session forgets that it showed Runenir, so `/runenir off` there can't clear another mod's theme.  If that session still shows Runenir colours, restart it.
- **Tests** for off with this session in Runenir colours (clears), off with no Runenir theme here (clears nothing), off twice, and a reload while off.  The mod now ships `types/index.d.ts`, which declares the session value.
