# Retired external cleanup timer

The managed application startup supervisor now owns startup and closing-time
cleanup. Do not install a separate timer for this job. If the previous timer
was installed, disable it on the real host before switching to the new app:

    sudo systemctl disable --now library-attendance-cleanup.timer

Review and remove any old cron or Flask scheduler as well. The app itself may
still be managed as a systemd service using its supported npm start command.
See [managed cleanup](../../docs/PHASE_06_ATTENDANCE_CLEANUP.md).
