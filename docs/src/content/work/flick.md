---
title: "Flick"
route: "flick"
order: 6
published: true
company: "Personal project"
role: "Solo product design and engineering"
timeline: "Jun 2026 release"
status: "Public release"
summary: "A desktop AI writing assistant for rewriting text, drafting replies, and dictating in the app you already use."
cardSummary: "Designed and shipped a desktop AI writing assistant that works in the apps people already use."
impact: "Public desktop release"
areas: ["ai"]
tags: ["Desktop AI", "Product design"]
---

## The problem

Rewriting a message with AI often means copying text into a separate app, supplying context, and pasting the result back into the original draft.

## My contribution

I designed and built Flick in Rust, Tauri, and Svelte. It brings text transformations, reply drafts, and dictation into the app where the user is writing.

## Product decisions

- Made reply drafting start from text the user selects. Users can review and edit the draft before moving it into their writing.
- Let users configure their own model provider and stored API keys in the operating system’s keychain.
- Built guards around text insertion so Flick refuses to paste into an uncertain or changed target.

## Release

[Explore Flick](https://rixabhh.github.io/flick/) or [see the public releases on GitHub](https://github.com/rixabhh/flick/releases).
