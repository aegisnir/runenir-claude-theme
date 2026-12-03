// Runenir's session values ($.state).  `claude plugin validate` holds the
// module's $.state calls to this list.

// The Runenir colour this session shows (a preset name such as 'ruby'), or
// null for the app's own look.  Per session: every 2 seconds each session
// compares it with the shared setting and repaints or clears to match.
// A plain string rather than the preset names, so whatever was saved is read
// back safely (the module checks the name before using it).
// (Exporting a type also makes this file a module, so the block below adds
// to 'claude-code' instead of replacing it.)
export type Shown = string | null

declare module 'claude-code' {
  interface PluginState {
    'runenir-theme': { shown: Shown }
  }
}
