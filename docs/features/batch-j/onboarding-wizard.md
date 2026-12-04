# Onboarding wizard

## What it does

The first time the application starts, a setup wizard gets it ready to use. Each step performs a real setup action and shows its result; finishing opens the normal workspace.

## Steps

| Step | Optional | What it does |
| --- | --- | --- |
| Welcome | No | Explains what the application does and what the wizard will set up. |
| Look and language | Yes | Chooses English, Cantonese or both, and the system, light or dark theme. The change applies at once. |
| Requirements | Yes | Checks that the WinFsp driver the drive needs is installed and says what to do when it is not. |
| Drive | Yes | Opens the real create-or-open drive dialog. |
| Browser | Yes | Shows how to pair the browser extension. |
| Done | No | Summarises what was set up and what was skipped, then opens the workspace. |

**Back** and **Next** move between steps, optional steps can be skipped, and progress is saved so the wizard resumes where it stopped after a restart. It can be run again from Help.

## Privacy

The wizard never stores a password, key file path or folder path in its saved progress, and it never runs an action you did not choose. Saved progress is validated strictly; anything unexpected is discarded rather than repaired.

## Verification

`test/onboarding-wizard.test.js` covers the step order, optional skipping, saved progress validation and resume, and each action's result. `test/onboarding-design-browser.test.js` renders the redesigned wizard in a browser when Playwright is available.

## Suggested articles

- [Take a tour](take-a-tour.md)
- [Setup guide](../interface/setup-guide.md)
- [Language, narration, schedules and attention modes](../interface/local-personalization.md)
