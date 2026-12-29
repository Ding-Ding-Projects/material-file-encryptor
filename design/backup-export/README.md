# Inspect backup progress

Reference for the desktop renderer at dfd9fd27, in the Docker Hub storage advanced one-off backup panel. Keep the transfer controls adjacent to their progress. Place this group directly after those controls and before revision selection.

    Backup progress report
    Save current progress and the last verified snapshot reference for
    the selected drive. For inspection only. These files cannot run a backup.
    [ Save Dockerfile ]   [ Save Compose YAML ]
    <polite result>

Use the existing Material surface, type scale, outline buttons, focus rings and spacing. Keep the actions equally weighted. Allow wrapping and stack them at narrow widths. Keep the existing glass accent in the outer shell. No new icons, images or motion.

- In idle, running and paused states, both actions open a local Save dialog with the selected session and the requested format. Do not operate on a different transfer owner. No session or unsupported service disables both with an explanation.
- While choosing, prevent duplicate exports without disabling the transfer controls. Retain focus across progress updates. Announce saved, cancelled or unsuccessful in a dedicated status line. Discard stale results after a drive change. Never display a path or a service exception.
- Standard button keyboard behavior including Tab, Enter and Space. Use the native dialog for cancellation. Verify English, Cantonese and bilingual wording in light and dark at 360 × 480 and 1180 × 850, at 100%, 125%, 150% and 200%, including reduced motion. This reference provides no runtime evidence.

Reviewed by the independent gpt-6.2-sol reviewer. Save under a new name. Sample progress once immediately after file selection, at save time. The report stays static. A missing verified snapshot is reported as unavailable. When another drive owns a transfer, the existing owner notice stays visible, and the export concerns only the selected drive. Key export state by session and source independently of status refreshes.

## Overview, directly below the progress card

    [ Preparing parts · Studio                             ]
    For the curious · Studio   [ Save Dockerfile ] [ Save Compose YAML ]
    Inspect current progress and the last verified snapshot reference, if available.
    <polite save feedback>
    [ Drive summary                                       ]

Place the compact wrapping group immediately after the card and before the summary. Reuse the overview’s outlined buttons, colors, focus rings and native keyboard behavior with at least 48 px touch height. Follow the exact drive identified by the card while preparing, uploading, paused, needing attention or showing the latest completed backup. Never infer identity from the name or from a different selected session. With no named subject and one eligible idle drive, show its name explicitly. Multiple eligible drives without a subject need an explicit choice. Hide the group when no backup drive exists or the feature is off. Disable stale or unavailable actions. Retain buttons during polling and keep late feedback with its original drive. Use the same language, scale and size matrix as above.
