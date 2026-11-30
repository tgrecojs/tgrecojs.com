---
layout: ../layouts/Notice.astro
title: Accessibility
description: How tgrecojs.com is built to be usable by everyone, what has been tested, what is known to fall short, and how to report a problem.
updated: 2026-11-29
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
- Animation is short, and it is switched off when your system asks for reduced motion.
- Posts can be read with JavaScript turned off. Code examples appear as plain code blocks
  first; the editor loads only when you ask for it.

## What has been tested

An automated check with axe-core, run through Lighthouse on 29 November 2026, found no
WCAG 2.2 level A or AA failures on the home page. Automated checks catch only some
problems, and the site has not had a formal audit or testing by people who use assistive
technology.

## Known limits

- **Code sandboxes.** The editor is Monaco, the editor from VS Code. Inside it the Tab
  key indents code instead of moving focus; press Ctrl+M (Ctrl+Shift+M on a Mac) to make
  Tab move focus again, or Alt+F1 for the editor's accessibility help. The code is always
  on the page as a plain block as well.
- **Interactive figures.** Some posts include a drawing you can turn and operate. Its
  controls are buttons with labels, but I have not tested it with a screen reader.
- **Comments** come from giscus and GitHub, whose accessibility I do not control.

## Report a problem

If something here does not work for you, email
[hello@tgrecojs.com](mailto:hello@tgrecojs.com) and tell me the page and what went
wrong. I will reply and fix what I can.
