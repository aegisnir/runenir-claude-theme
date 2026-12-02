// Runenir's session values ($.state).  `claude plugin validate` holds the
// module's $.state calls to this list.

// True while this session shows a Runenir theme that Runenir set.
// Per session: another session's /runenir off doesn't change it.
// (Exporting a type also makes this file a module, so the block below adds
// to 'claude-code' instead of replacing it.)
export type Applied = boolean

declare module 'claude-code' {
  interface PluginState {
    'runenir-theme': { applied: Applied }
  }
}
