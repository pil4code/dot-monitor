# Tokenpals workflow

For completed changes to this project, run relevant tests, inspect the diff and stage only intentional project files. Commit each meaningful change with a descriptive message and push to origin/main unless the user requests otherwise. Verify the remote commit and report any push failure. Never manufacture commits, rewrite history or force push. Keep local settings, usage data, screenshots, credentials and generated builds out of Git. Update the allowlist in .gitignore when adding source files.

The app was called Dot Monitor until 1.2.1. Keep the internal DotMonitor names (setup AppId, mutex, registry key, LocalAppData folder), because existing installs and saved history depend on them. Releases need Tokenpals-Setup.exe and SHA256SUMS.txt.

Version numbers: minor changes raise the last number (2.0.x), bigger changes the middle one (2.x.0), and the first number only changes when the app is practically a different one.
