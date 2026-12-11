# CORE A1 — exact changed-path reconciliation

Base 0a37e8c7; compared each listed PR head's tree blob identity against main over its changed path set. Equal paths include identical absence; no main-only paths occurred in this sample. Different does not prove missing behavior: newer implementations may supersede an old patch. Preserve remaining branch work; no automatic closure or merge.

| PR | Head | Changed paths | Identical to main | Different both present | Head only |
|---|---|---:|---:|---:|---:|
| #2257 | a7cf56bd | 11 | 0 | 11 | 0 |
| #2236 | d31be6e0 | 32 | 0 | 25 | 7 |
| #2222 | 7c82f60d | 11 | 3 | 8 | 0 |
| #2223 | 84216b29 | 44 | 12 | 32 | 0 |
| #2224 | 4b1320a5 | 16 | 10 | 6 | 0 |
| #2225 | 265ce9fd | 22 | 14 | 8 | 0 |
| #2044 | 972ab1c6 | 27 | 0 | 27 | 0 |
| #1986 | 6f000afb | 25 | 0 | 16 | 9 |
| #1025 | 4163bcb2 | 65 | 0 | 39 | 26 |
| #994 | ea0eae26 | 25 | 0 | 2 | 23 |
| #1656 | 0634c908 | 10 | 0 | 5 | 5 |
| #1631 | ba8abf87 | 12 | 4 | 5 | 3 |
| #1635 | 9767e277 | 12 | 3 | 7 | 2 |
| #1613 | 8fbf9476 | 11 | 0 | 5 | 6 |
| #1286 | 729dd429 | 3 | 0 | 1 | 2 |
| #1161 | e4c57a92 | 3 | 0 | 3 | 0 |

Disposition: #2222–2225 partly integrated by exact identity; reconcile residual changes in campaign E, not stale merges. #2236/#1986 campaign architecture remain overlapping candidates. #2257 electrical default is separate with four failed gates. #2044 compatibility requires consumer audit. #1025 dependency lock selectively recovered in CORE A, remaining verification design assessed against current routing. #994/#1161 replay deferred to E; #1656/#1613 renderer B; #1631/#1635 Arsenal D; #1286 physical C. Other open movement/art drafts remain cataloged in the foundation register; no blanket disposition.
