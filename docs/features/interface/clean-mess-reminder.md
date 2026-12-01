# Clean-up reminder

## What it does

The application shows one small reminder, "Did you clean the mess yet?", at most once every 3 hours. Every reminder states its reason in full: "Your brother's expectations are sky high. Even an atom growing wrong will start a war!" (Cantonese: 「你兄弟要求高到上天，連一粒原子生錯咗都會開戰！」). The reason is never shortened, never hidden behind a details control and never left to a tooltip, in every language mode.

## Behaviour

- **Clock.** The first reminder comes 3 hours after the application is first used. The time of the last reminder is stored locally, so a restart, a second window or a long sleep never produces a second reminder inside the gap. After sleep or absence there is at most one reminder, never a pile.
- **Never blocking.** It is an ordinary notification in the existing notification place. It opens no dialog, takes no keyboard focus, does not dim the page and dismisses itself after about a minute. It is not narrated. It waits (without using up its slot) while a dialog, an update or installation, a failure message or a full-screen view is showing.
- **Offers.** Cleaned, Remind me in 3 hours, Turn off. None is required. Turning it off also shows a notification with Turn on again, which writes the same stored value as the Settings switch.
- **Quiet.** Quiet hours, Low stimulation, Snooze and do-not-disturb skip a reminder instead of saving it up: the slot is spent and the next one is a full gap later. The existing sound switch and notification audio preference govern any cue, because the reminder uses the shared notification service and adds no sound of its own.

## Settings

Settings has a Clean-up reminder section: the switch (on by default), the gap (3, 6, 12 or 24 hours) and Reset reminder. The gap can be made longer, never shorter than 3 hours: a stored shorter value is raised to 3 hours when read, and a shorter value is refused when written. The switch, the gap and the time of the last reminder persist across restart. Every control is keyboard reachable and labelled, and all wording is localized in English, Cantonese and bilingual modes.

## Failure modes

Unreadable or full local storage never throws: the reminder falls back to its defaults for the session. A notification service that throws loses nothing: the slot is spent and the next check carries on. Two windows ticking at the same moment claim the slot through the shared stored value and then read it back, so only one shows it.

## Security and privacy

Only the time of the last reminder and the two preferences are stored, on this device. Nothing is sent anywhere and nothing about anyone at home is recorded by answering.

## Not yet verified

The reminder has no graphic or animation yet (the rice grain and sweep in the contract). A quiet-hours setting does not exist in this application yet, so the quiet-hours branch is driven by the shared sound settings object and by the attention settings. A real built-application run across restart, two windows and a long sleep has not been done.

## Verification

`test/clean-mess-reminder.test.js` drives the clock, storage, notification service and timers with fakes: the 3 hour floor, restart and two-window sharing, a long sleep, quiet hours skipping, waiting while blocked, no dialog or focus keys on the notification, self-dismissal, the three offers, the longer-gap and switch persistence, broken storage, and the full sentence in both languages. Source tests are not built-interface evidence.
