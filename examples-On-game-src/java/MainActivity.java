package xyz.anwarxcheat.games.activity;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import androidx.appcompat.app.AppCompatActivity;

/**
 * Reference Java binding for the watchdog / remote-control JNI exports in
 * AuthXAnouar.h and side.h. These enforce, from the client side, what the
 * server's /api/project/status and /api/YourAuth endpoints report: license
 * expiry, project enabled/disabled (kill-switch), and version/update
 * notices. The server remains the source of truth -- this is UX, not the
 * security boundary.
 */
public class MainActivity extends AppCompatActivity {

    static {
        System.loadLibrary("x77_auth_client");
    }

    // --- Native methods ---------------------------------------------------

    /** Seconds left until the current license expires, or -1 for a lifetime key. */
    private native long getRemainingSeconds();

    /** True once the session is no longer valid (expired, logged out, or never logged in). */
    private native boolean isLicenseExpired();

    /** Current expiry string, or a status message ("ENJOY", "Session ended...") if none. */
    private native String getServerMessage();

    /**
     * True if side.h's background poller says the app should stop:
     * the project was disabled remotely, or the poller has gone stale
     * (see STALE_KILL_SEC / FIRST_FETCH_GRACE_SEC in side.h).
     */
    private native boolean sideShouldTerminate();

    /** Human-readable reason to show the user when sideShouldTerminate() is true. */
    private native String sideKillReason();

    /** Latest admin-set announcement/message from /api/project/status, if any. */
    private native String sideAnnouncement();

    /** Update URL to offer the user, if sideNeedsUpdate() is true. */
    private native String sideUpdateUrl();

    /** True if the server's latestVersion differs from `currentVersion`. */
    private native boolean sideNeedsUpdate(String currentVersion);

    private native String telegramUrl();
    private native String websiteUrl();
    private native String getKeyUrl();

    /**
     * Runs the native LicenseWatchdog(): if the license is no longer alive
     * or side.h says to terminate, this calls std::_Exit(0) INSIDE the
     * native call and never returns to Java. Only call this from a place
     * where an unannounced hard process exit is acceptable (e.g. a
     * periodic background tick), not mid-way through a UI transaction.
     */
    private native void licenseWatchdog();

    // --- Lifecycle / polling ----------------------------------------------

    private static final long WATCHDOG_INTERVAL_MS = 5_000L;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private final Runnable watchdogTick = new Runnable() {
        @Override
        public void run() {
            // Soft check first, so we can show a reason/toast before the
            // hard native exit happens on the next call.
            if (isLicenseExpired() || sideShouldTerminate()) {
                Toast.makeText(MainActivity.this, sideKillReason(), Toast.LENGTH_LONG).show();
                // licenseWatchdog() will std::_Exit(0) here and not return.
                licenseWatchdog();
                return;
            }

            String announcement = sideAnnouncement();
            if (announcement != null && !announcement.isEmpty()) {
                // Surface admin announcements (maintenance notices, etc.)
                // however your app does banners/snackbars.
            }

            if (sideNeedsUpdate(BuildConfig.VERSION_NAME)) {
                offerUpdate(sideUpdateUrl());
            }

            handler.postDelayed(this, WATCHDOG_INTERVAL_MS);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // setContentView(R.layout.activity_main);
    }

    @Override
    protected void onResume() {
        super.onResume();
        handler.post(watchdogTick);
    }

    @Override
    protected void onPause() {
        super.onPause();
        handler.removeCallbacks(watchdogTick);
    }

    private void offerUpdate(String updateUrl) {
        if (updateUrl == null || updateUrl.isEmpty()) return;
        // Present as a user-confirmed action only -- per the API docs,
        // updateUrl is informational and must never be downloaded or
        // executed automatically.
        // new AlertDialog.Builder(this)
        //     .setMessage("A new version is available.")
        //     .setPositiveButton("Open", (d, w) ->
        //         startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(updateUrl))))
        //     .setNegativeButton("Later", null)
        //     .show();
    }
}
