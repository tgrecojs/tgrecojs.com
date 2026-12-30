---
layout: ../layouts/Notice.astro
title: Accessibility
description: How tgrecojs.com is built to be usable by everyone, what has been tested, what is known to fall short, and how to report a problem.
updated: 2026-12-29
---

I want everyone to be able to read this site, whatever device or assistive technology
they use. The target is level AA of the
[Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/).

## How the site is built

- Pages use headings, landmarks and lists in order, so a screen reader can move through
  them by structure.
- Text meets the AA contrast ratio in both the light and the dark theme.
- Buttons, tags and navigation links have a touch target at least 44 pixels tall, and
  everything you can focus shows a visible outline.
- Images have text alternatives.
- Animation is short, and it is switched off when your system asks for reduced motion. That
  includes the shooting stars and the screensaver, which you can also turn off yourself in
  "About this desktop", in the menu at the top left.
- The site has single-key shortcuts (press ? for the list). They do nothing while you are
  typing in a field, and they can be turned off in the same list.
- Windows can be dragged with a mouse, but nothing on the site needs dragging.
- Posts can be read with JavaScript turned off. Code examples appear as plain code blocks
  first; the editor loads only when you ask for it.

## What has been tested

The site was redesigned in December 2026. An automated check of the new design with
axe-core, on 29 December 2026, found no WCAG 2.2 level A or AA failures on the home, tags,
privacy and accessibility pages. Post pages were not part of that check. Automated checks
catch only some problems, and the site has not had a formal audit or testing by people who
use assistive technology.

## Known limits

- **Code sandboxes.** The editor is Monaco, the editor from VS Code. Inside it the Tab
  key indents code instead of moving focus; press Ctrl+M (Ctrl+Shift+M on a Mac) to make
  Tab move focus again, or Alt+F1 for the editor's accessibility help. The code is always
  on the page as a plain block as well.
- **Interactive figures.** Some posts include a drawing you can turn and operate. Its
  controls are buttons with labels, but I have not tested it with a screen reader.
- **The game.** Meteor Watch, in the menu at the top left, needs sight and quick, timed
  key presses or taps. It is a toy: nothing else on the site depends on it.
- **The night sky** behind the pages is decoration. What it shows that matters, the moon's
  phase and the meteor showers, is written out in "Tonight's sky".
- **Comments** come from giscus and GitHub, whose accessibility I do not control.

## Report a problem

If something here does not work for you, email
[hello@tgrecojs.com](mailto:hello@tgrecojs.com) and tell me the page and what went
wrong. I will reply and fix what I can.
