# Runenir Claude theme

The Runenir look for the Claude desktop and mobile apps: slightly tinted surfaces that fade a little richer toward the top, and one accent colour.  Light and Dark, following the app's Theme setting.

Nine colours, named after gemstones:

Amethyst (default), Sapphire, Turquoise, Emerald, Citrine, Sunstone, Ruby, Rose Quartz, Onyx.

Each one keeps the same lightness and contrast and only changes the hue, so text reads the same in all of them.  Light mode uses soft greys tinted with the gem's colour rather than pure white, with the colour fading down from the top of the chat.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install runenir-theme --marketplace aegisnir/runenir-claude-theme
```

Or from a shell:

```bash
claude plugin install runenir-theme --marketplace aegisnir/runenir-claude-theme
```

In the desktop app: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `aegisnir/runenir-claude-theme`, then **Add plugin**.

## Change colour

| Command | Does |
| --- | --- |
| `/runenir` | Lists the colours, with a dot on the current one |
| `/runenir ruby` | Switches to Ruby in every open session and remembers it |
| `/runenir off` | Back to the app's own look in every open session, saved colours included.  `/runenir <name>` turns it back on |

Start typing a word after `/runenir ` and the typeahead lists the colours and `off` that match, each with a short description.  Terminal only for now: the desktop app doesn't ask plugins for these rows yet.

## What it can and can't change

A Claude theme sets colours and the background.  It can't change corner radius, layout, fonts or icons.  Permission prompts always keep the app's own look.  The terminal and editor extensions don't draw themes.

Runenir expects to be the only theme mod.  If another mod sets a theme, `/runenir off` or a colour change in any session replaces it.

## Files

- `hooks/presets.ts`: the colours.  Change a hue there to make your own option.
- `hooks/register.tsx`: applies the colour, draws the background fade, adds `/runenir`.
- `tests/theme.test.tsx`: run `claude plugin test .` from this folder.
- `types/index.d.ts`: the session value Runenir keeps (the colour this session shows), checked by `claude plugin validate .`.
- `CHANGELOG.md`: what changed in each version.
- `hooks/make-colors.js` and `make-colors.d.ts`: Claude Code's own colour helper, copied unchanged from its plugin-authoring skill.  It builds the app's full palette from a few colours.  It belongs to Anthropic and is not covered by this repository's licence.

## Licence

MIT, see `LICENSE`, except the two `make-colors` files above.
