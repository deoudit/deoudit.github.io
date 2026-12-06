# deoudit.github.io

Academic website of Udit Deo, PhD candidate at IIT Roorkee.

- `index.html`: home (animated research banner, news timeline, research themes, featured paper)
- `bio.html`: about (research, education, fellowships, teaching, experience)
- `publications.html`: publications (rendered from `publications.bib`) and patent
- `cv.html`: embedded CV (`assets/github_profile_resume.pdf`)

## Adding a paper
Add a BibTeX entry to `publications.bib`. Website-only fields:
`abbr` (venue badge), `group` (`vision` or `fuzzy`), `tldr`, `note`; optional links `url`, `code`, `doi`.
The list sorts by year automatically. (The static list inside `publications.html` is only a fallback.)

## Adding news
Copy one `<li>` in the `news-list timeline` block in `index.html` (newest first).
Icons are Font Awesome names, e.g. `fa-award`, `fa-file-circle-check`, `fa-plane-departure`.
