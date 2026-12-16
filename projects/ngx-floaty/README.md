# ngx-floaty

Accessible tooltips and popovers for Angular, built on [Floating UI](https://floating-ui.com/) and the browser [Popover API](https://developer.mozilla.org/docs/Web/API/Popover_API). Successor of [ngx-tippy-wrapper](https://www.npmjs.com/package/ngx-tippy-wrapper).

> **Status: 0.x.** The behavior is tested, but the API can still change between minor versions. Feedback and issues are welcome on [GitHub](https://github.com/farengeyt451/ngx-floaty/issues).

- **Two directives with fixed behavior:** `floatyTooltip` describes its trigger on hover and keyboard focus; `floatyPopover` is a non-modal dialog that opens when its trigger is activated.
- **Top layer:** floaties render above everything, so `overflow: hidden`, `z-index` and transformed ancestors don't clip or cover them. That includes CDK dialogs.
- **Accessible by default:** ARIA wiring, focus management, Esc and outside-press dismissal, hoverable tooltips (WCAG 1.4.13).
- **Content:** text, `ng-template` with context, or a component with inputs.
- **Modern Angular:** signals, zoneless, SSR and hydration safe, standalone.
- **Headless styling:** no theme to override; style it with your own CSS and animate with `data-state`.

## Installation

```sh
npm install ngx-floaty
```

Requires Angular 21 or newer. `@floating-ui/dom` is installed automatically.

## Quick start

```ts
import { Component, signal } from '@angular/core';
import { FloatyPopover, FloatyTooltip } from 'ngx-floaty';

@Component({
  selector: 'app-toolbar',
  imports: [FloatyTooltip, FloatyPopover],
  template: `
    <button floatyTooltip="Save changes">Save</button>

    <button
      [floatyPopover]="menu"
      [(floatyPopoverOpen)]="menuOpen"
      floatyPopoverAriaLabel="Account"
    >
      Account
    </button>
    <ng-template
      #menu
      let-close="close"
    >
      <button (click)="close()">Sign out</button>
    </ng-template>
  `,
})
export class Toolbar {
  readonly menuOpen = signal(false);
}
```

Floaties are unstyled: add some CSS before trying them out, see [Styling](#styling).

## Tooltip vs popover

|                   | Tooltip (`floatyTooltip`)                    | Popover (`floatyPopover`)                             |
| ----------------- | -------------------------------------------- | ----------------------------------------------------- |
| Opens on          | hover (after a delay), keyboard focus        | click, Enter or Space on the trigger; or from code    |
| Touch devices     | never shown                                  | yes                                                   |
| Closes on         | pointer leave, blur, Esc, trigger activation | trigger activation, Esc, outside press, focus leaving |
| Content           | non-interactive                              | interactive                                           |
| Focus             | stays on the trigger                         | moves in on open, back to the trigger on close        |
| Default placement | `top`                                        | `bottom`                                              |

Both can sit on the same element: hovering shows the tooltip, pressing opens the popover.

**Tooltip details**

- Opens after 400 ms of hover. When you move from one tooltip trigger to the next within 300 ms, the next opens instantly.
- Opens immediately on keyboard focus, but not on mouse focus.
- Only one tooltip is open at a time.
- The pointer can move onto the tooltip without closing it.

**Popover details**

- Esc closes only the topmost popover, so a popover inside a dialog closes without closing the dialog.
- A popover whose trigger sits inside another popover becomes its child, with no extra setup. Presses inside the child don't close the parent, and closing the parent closes the child.
- Use a `<button>` as the trigger: buttons turn Enter and Space into clicks.

## Content

The main input accepts text, a template or a component:

```html
<!-- Text: rendered as text, never as HTML -->
<button floatyTooltip="Copy link">Copy</button>

<!-- Template: floatyPopoverContext becomes the template context, plus close() -->
<button
  [floatyPopover]="card"
  [floatyPopoverContext]="{ user }"
>
  Profile
</button>
<ng-template
  #card
  let-user="user"
  let-close="close"
>
  {{ user.name }} <button (click)="close()">Close</button>
</ng-template>

<!-- Component: floatyPopoverInputs are set with setInput() -->
<button
  [floatyPopover]="ProfileCard"
  [floatyPopoverInputs]="{ name: 'Ada' }"
>
  Profile
</button>
```

A content component can inject its floaty to close it:

```ts
import { inject } from '@angular/core';
import { FloatyRef } from 'ngx-floaty';

export class ProfileCard {
  private readonly floaty = inject(FloatyRef);
  done() {
    this.floaty.close();
  }
}
```

- Changes while open are applied in place: the same DOM, and component state is kept.
- `null`, `undefined` and `''` disable the floaty; so does `floatyTooltipDisabled` / `floatyPopoverDisabled`.
- Content is created on open and destroyed after closing.

## API

### `FloatyTooltip`: `[floatyTooltip]`, `exportAs: 'floatyTooltip'`

| Input                     | Type                                 | Description                                      |
| ------------------------- | ------------------------------------ | ------------------------------------------------ |
| `floatyTooltip`           | `string \| TemplateRef \| Type<any>` | Content. Empty or `null` disables it.            |
| `floatyTooltipContext`    | `object`                             | Template context.                                |
| `floatyTooltipInputs`     | `Record<string, unknown>`            | Component inputs.                                |
| `floatyTooltipPlacement`  | `Placement`                          | `'top'`, `'bottom-start'`, … (from Floating UI). |
| `floatyTooltipOffset`     | `number`                             | Distance from the trigger, px.                   |
| `floatyTooltipArrow`      | `boolean`                            | Render an arrow element.                         |
| `floatyTooltipDelay`      | `number`                             | Hover delay before opening, ms.                  |
| `floatyTooltipCloseDelay` | `number`                             | Delay before closing after the pointer leaves.   |
| `floatyTooltipDisabled`   | `boolean`                            |                                                  |
| `floatyTooltipClass`      | `string`                             | Classes added to the floating element.           |
| `floatyTooltipName`       | `string`                             | Unique name for `FloatyService`.                 |
| `[(floatyTooltipOpen)]`   | `boolean`                            | Open state, two-way.                             |

### `FloatyPopover`: `[floatyPopover]`, `exportAs: 'floatyPopover'`

The same inputs with the `floatyPopover` prefix, without the two delays, plus:

| Input                              | Type      | Default | Description                              |
| ---------------------------------- | --------- | ------- | ---------------------------------------- |
| `floatyPopoverAriaLabel`           | `string`  |         | Accessible name of the dialog.           |
| `floatyPopoverAriaLabelledby`      | `string`  |         | Id of the element that names the dialog. |
| `floatyPopoverCloseOnEscape`       | `boolean` | `true`  |                                          |
| `floatyPopoverCloseOnOutsidePress` | `boolean` | `true`  |                                          |
| `floatyPopoverAutoFocus`           | `boolean` | `true`  | Move focus into the popover on open.     |
| `floatyPopoverRestoreFocus`        | `boolean` | `true`  | Return focus to the trigger on close.    |

Boolean and number inputs accept plain attributes: `<button floatyTooltip="Hi" floatyTooltipArrow floatyTooltipOffset="4">`.

### Outputs and methods

Both directives have the same outputs (with their own prefix):

- `floatyTooltipBeforeToggle`: fires before every open or close with `{ open, reason, event, cancel() }`. Call `cancel()` to keep the current state. `reason` is one of `'hover' | 'focus' | 'press' | 'escape' | 'outside' | 'blur' | 'programmatic'`.
- `floatyTooltipShown`: fires after the enter animations finished.
- `floatyTooltipHidden`: fires after the exit animations finished and the element was removed.

Methods, through a template reference (`#tip="floatyTooltip"`) or `viewChild`: `show()`, `hide()`, `toggle()`, `update()` (recompute the position). The `isOpen` signal holds the current state.

## Configuration

Set app-wide defaults with `provideFloaty()`:

```ts
import { provideFloaty } from 'ngx-floaty';

bootstrapApplication(App, {
  providers: [
    provideFloaty({
      offset: 6, // both kinds
      tooltip: { delayDuration: 600, arrow: true },
      popover: { placement: 'bottom-start' },
    }),
  ],
});
```

| Option                | Applies to | Default                             |
| --------------------- | ---------- | ----------------------------------- |
| `placement`           | both       | tooltip `'top'`, popover `'bottom'` |
| `offset`              | both       | `8`                                 |
| `arrow`               | both       | `false`                             |
| `delayDuration`       | tooltip    | `400`                               |
| `skipDelayDuration`   | tooltip    | `300`                               |
| `closeDelay`          | tooltip    | `100`                               |
| `closeOnEscape`       | popover    | `true`                              |
| `closeOnOutsidePress` | popover    | `true`                              |
| `autoFocus`           | popover    | `true`                              |
| `restoreFocus`        | popover    | `true`                              |

A directive input wins over the `tooltip` / `popover` section, which wins over the top-level options. `provideFloaty()` also works in route and component providers, so a part of the app can use different defaults. The exception is `skipDelayDuration`, which is read once from the application providers.

## Styling

The library only positions the floating element; colors, spacing and animations come from your CSS. Floating elements are appended to `<body>`, outside your components, so **put these styles in a global stylesheet** (`styles.css`): component styles don't reach them.

```html
<div
  data-floaty-root
  popover="manual"
>
  <!-- positioned by the library -->
  <div
    class="floaty floaty-tooltip your-class"
    data-state="open"
    data-side="top"
    role="tooltip"
  >
    …content…
    <div class="floaty-arrow"></div>
    <!-- with arrow: true -->
  </div>
</div>
```

A starting point:

```css
.floaty {
  max-width: min(20rem, var(--floaty-available-width));
  transform-origin: var(--floaty-transform-origin);
}

.floaty-tooltip {
  padding: 0.3rem 0.6rem;
  border-radius: 0.375rem;
  background: #1f2937;
  color: #fff;
  font-size: 0.875rem;
}

.floaty-popover {
  padding: 0.75rem;
  border: 1px solid #d1d5db;
  border-radius: 0.5rem;
  background: #fff;
  box-shadow: 0 10px 25px rgb(0 0 0 / 0.12);
}

/* Arrow: the library sets its position; you set its shape. */
.floaty-arrow {
  width: 10px;
  height: 10px;
  background: inherit;
  transform: rotate(45deg);
}
```

| Hook                                            | Meaning                                                   |
| ----------------------------------------------- | --------------------------------------------------------- |
| `.floaty`, `.floaty-tooltip`, `.floaty-popover` | Always present on the floating element.                   |
| `data-state="open" \| "closed"`                 | Use it for enter and exit animations.                     |
| `data-side`, `data-align`                       | Final placement after flipping, e.g. to rotate the arrow. |
| `data-instant`                                  | Opened without delay (keyboard focus, skip delay).        |
| `data-reference-hidden`                         | The trigger scrolled out of view.                         |
| `--floaty-transform-origin`                     | Origin facing the trigger, for scale animations.          |
| `--floaty-available-width`, `-height`           | Space left in the viewport.                               |
| `--floaty-anchor-width`, `-height`              | Trigger size, e.g. `min-width` for select-like popovers.  |

### Animations

The element stays mounted until its exit animations finish. Use `@keyframes` for the enter animation: a plain `transition` doesn't run on open without `@starting-style`.

```css
@keyframes floaty-in {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}
@keyframes floaty-out {
  to {
    opacity: 0;
    transform: scale(0.96);
  }
}

.floaty[data-state='open'] {
  animation: floaty-in 150ms ease-out;
}
.floaty[data-state='closed'] {
  animation: floaty-out 100ms ease-in;
}
.floaty[data-instant] {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .floaty[data-state] {
    animation: none;
  }
}
```

## Opening from code

Give a floaty a name and control it through `FloatyService`:

```html
<button
  floatyPopover="Keyboard shortcuts…"
  floatyPopoverName="help"
>
  Help
</button>
```

```ts
import { inject } from '@angular/core';
import { FloatyService } from 'ngx-floaty';

export class Shell {
  private readonly floaty = inject(FloatyService);

  showHelp() {
    this.floaty.open('help');
  }
  closeEverything() {
    this.floaty.closeAll();
  }
}
```

`FloatyService.create(element, options, injector)` creates a floaty without a directive and returns a `FloatyRef`: `open()`, `close()`, `toggle()`, `setOptions()`, `update()`, `destroy()`.

## Accessibility

- Tooltip triggers get `aria-describedby` while the tooltip is open.
- Popover triggers get `aria-haspopup="dialog"` and `aria-expanded`, plus `aria-controls` while open. Popovers have `role="dialog"`; name them with `floatyPopoverAriaLabel` or `floatyPopoverAriaLabelledby`.
- Don't put links or buttons in a tooltip: keyboard users can't reach them. Dev mode warns about it; use a popover instead.

## Browser support

The Popover API is needed for the top layer: Chrome 114+, Firefox 125+, Safari 17+. In older browsers floaties still work, but outside the top layer, so a higher `z-index` can cover them.

## Entry points

`ngx-floaty` re-exports everything. To import less, use `ngx-floaty/tooltip` (`FloatyTooltip`), `ngx-floaty/popover` (`FloatyPopover`) or `ngx-floaty/core` (`provideFloaty`, `FloatyService`, `FloatyRef`, types). Exports starting with `ɵ` are internal.

## License

[MIT](https://github.com/farengeyt451/ngx-floaty/blob/master/LICENSE)
