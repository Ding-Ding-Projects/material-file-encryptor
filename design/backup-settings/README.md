# Settings / Backup

Reference for the desktop renderer at ec6beee8. The two reported dark-theme views showed an unavailable background switch and overlapping retention controls. The original images remain private. Use the existing Material surfaces, outlined fields and switch, with the current shell tint and no additional motion or assets.

## Background schedule

    Keep backing up when the app is closed             [off]
    Uses a Windows scheduled task under your account.
    Sign in and enable automatic backup first.

Use the existing category and search. Show the sign-in, notice or automatic backup prerequisite only when relevant. The user opts in explicitly. A saved preference may be on while registration is inactive, so show a separate status and always permit turning it off. Disable repeat edits during a save. On rejection restore the previous value and announce the error. Send only whileClosed to the existing settings service. Never claim a completed backup from task registration.

## Snapshot retention

    Keep snapshots for each drive
    Older snapshots are removed after a successful backup.
    Latest snapshots       Daily (days)        Weekly (weeks)
    [ 10             ]     [ 7           ]     [ 8           ]
    (25 max per drive)

The default maximum is 10 + 7 + 8 = 25. A snapshot can count toward several rules, so the actual total can be lower.

Reserve the entire first row for the heading and explanation. Place three independently labelled numeric fields below in reading and keyboard order, collapsing to two or one column as available width shrinks. Keep the maximum on a separate line. Preserve limits, per-drive semantics and validation. Allow labels and summary to wrap in both languages. Retain built-in focus indicators, reduced motion and contrast.

## Review targets

Check Settings / Backup and filtered settings at 1180 × 850 and 360 × 480, English, Cantonese and bilingual, light and dark, at 100%, 125%, 150% and 200%. Exercise signed out, notice pending, automatic backup off, available, pending, active, inactive, rejected, disable and retention validation. This reference describes intended states. It supplies no runtime or registration evidence.
