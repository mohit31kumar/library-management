# Uninstalled systemd timer example

These are documentation templates only. They were NOT installed, enabled,
scheduled or executed by this migration. An external scheduler is necessary
because a Next.js web process is not a reliable always-on cron worker.

## Approval gates
1. Verify the actual library closing policy and approve the candidate cutoff
   (20:00 Asia/Kolkata by default; legacy code disagreed).
2. Verify sanitized MySQL dry-run and apply behavior and database backup.
3. Use a dedicated low-privilege OS account and least-privilege DB user.
4. Verify actual npm path, installation directory, environment access
   and timing on the real scheduler host.
5. Ensure no legacy Flask APScheduler jobs are active for this database.

## Set up (self-hosted Linux, only after approval)
- Adjust User/WorkingDirectory/ExecStart paths in .service.
- Ensure .env.local is readable only by the service user.
- Copy service + timer to /etc/systemd/system (needs administrator access).
- Validate calendar with systemd-analyze calendar and the timer expression.
- Run sudo systemctl daemon-reload
- Run sudo systemctl enable --now library-attendance-cleanup.timer
- Run systemctl list-timers library-attendance-cleanup.timer
- Check journalctl -u library-attendance-cleanup.service --no-pager

The timer has Persistent=true so systemd attempts to catch up on missed
executions on next activation. The cleanup code itself processes stale
rows conservatively and is idempotent. It does not re-run per missed day.

Stop/disable:
- Run sudo systemctl disable --now library-attendance-cleanup.timer
- Set ATTENDANCE_CLEANUP_ENABLED=false to disable database writes.

No secrets are embedded in the unit files.
