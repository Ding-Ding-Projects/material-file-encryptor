# Drive files | Added to drive

Design reference for the desktop renderer at dfd9fd27. This uses synthetic data. It does not represent a running build.

## Wide table

| Name | Availability | Size | Modified | Added to drive ↓ | Parts |
| --- | --- | ---: | --- | --- | ---: |
| Notes.txt | Available offline | 24 KB | Today, 09:14 | 2026-07-01 13:30 EDT | 1 |
| Archive.zip | Online only | 12 MB | Yesterday, 14:30 | Unknown | 3 |

Use the current selection checkbox, neutral Material surface, text roles and selected-row contrast. Record the first addition to this drive, preserving it across edits and renames. Keep Modified and editable creation times independent. Wrap the new date and time at spaces with tabular numerals. Never abbreviate the zone or substitute a modification time. Show Unknown for missing or invalid timestamps and for virtual folders.

## Compact pane

    ☐  Notes.txt
       Available offline
       Size             24 KB
       Modified         Today, 09:14
       Added to drive   2026-07-01
                        13:30 EDT
       Parts            1

Use available pane width, including when Details is docked. Stack the values with localized labels and allow wrapping. Keep the separate Offline board and its release action. No new motion or assets.

## Interaction and verification

Drive files (populated, selected, folder, unavailable date, empty, sorted) use the existing header and Sort menu. Enter, Space or click sorts by the recorded instant, newest first on first use. Keep grouped folders first, then place unknown file times last in both directions and announce order with aria-sort. When headers are hidden, use the Sort menu. Cantonese labels are 加入磁碟時間 and 未知. Bilingual mode combines them with Added to drive and Unknown, respectively. Use America/Toronto in English, Cantonese and bilingual modes. Test 1180×850 and 360×480, split and wide panes, light and dark, at 100%, 125%, 150% and 200%. Check winter EST, summer EDT, sort direction, focus and preserved row actions.
