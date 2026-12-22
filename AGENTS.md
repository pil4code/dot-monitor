# Tokenpals workflow

For completed changes to this project, run relevant tests, inspect the diff and stage only intentional project files. Commit each meaningful change with a descriptive message and push to origin/main unless the user requests otherwise. Verify the remote commit and report any push failure. Never manufacture commits, rewrite history or force push. Keep local settings, usage data, screenshots, credentials and generated builds out of Git. Update the allowlist in .gitignore when adding source files.

The app was called Dot Monitor until 1.2.1. Keep the internal DotMonitor names (setup AppId, mutex, registry key, LocalAppData folder), because existing installs and saved history depend on them. Attach the installer to every release twice, as Tokenpals-Setup.exe and DotMonitor-Setup.exe, because older versions only accept the second name from the dot-monitor repository.
