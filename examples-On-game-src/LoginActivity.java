package xyz.anwarxcheat.games.activity;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.EditText;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;

/**
 * Reference Java binding for AuthXAnouar.h's JNI exports:
 *
 *   Java_xyz_anwarxcheat_games_activity_LoginActivity_Check
 *   Java_xyz_anwarxcheat_games_activity_LoginActivity_getKeyUrl
 *   Java_xyz_anwarxcheat_games_activity_LoginActivity_telegramUrl
 *   Java_xyz_anwarxcheat_games_activity_LoginActivity_websiteUrl
 *
 * The native function name is derived from the fully-qualified Java class
 * name (package + class), so:
 *   - the package in this file's `package ...;` line,
 *   - the class name `LoginActivity`,
 *   - and the native method name `Check`
 * must all match the JNI export exactly, or System.loadLibrary() will
 * succeed but the method call itself will throw
 * UnsatisfiedLinkError at the first call. If you rename the package or
 * class, regenerate the JNI signatures (e.g. `javac -h .` on this file,
 * or let your IDE's JNI helper do it) and update AuthXAnouar.h's
 * `Java_..._Check` export names to match -- don't rename only one side.
 */
public class LoginActivity extends AppCompatActivity {

    static {
        // Must match the shared library name produced by your CMake
        // add_library(...) target, e.g. add_library(x77_auth_client ...)
        // -> System.loadLibrary("x77_auth_client")
        System.loadLibrary("x77_auth_client");
    }

    // --- Native methods (implemented in AuthXAnouar.h / side.h) ---------

    /**
     * Blocking network call -- verifies `userKey` against the backend and
     * binds it to this device's Android ID. Returns the literal string
     * "OK" on success, or a human-readable error message on failure
     * (already localized server-/client-side; safe to show directly).
     *
     * MUST be called off the main thread: it performs a synchronous HTTP
     * request via libcurl with up to a 15s timeout (see
     * X77HttpPostJson's CURLOPT_TIMEOUT in AuthXAnouar.h).
     */
    private native String Check(Context context, String userKey);

    /** Returns the (decoded) public project key, for display/diagnostics. */
    private native String getKeyUrl();

    /** Returns the support Telegram link. */
    private native String telegramUrl();

    /** Returns the project website link. */
    private native String websiteUrl();

    // --- UI wiring -------------------------------------------------------

    private EditText keyInput;
    private TextView statusText;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // setContentView(R.layout.activity_login);
        // keyInput = findViewById(R.id.key_input);
        // statusText = findViewById(R.id.status_text);
        // findViewById(R.id.login_button).setOnClickListener(v -> onLoginClicked());
    }

    private void onLoginClicked() {
        String key = keyInput.getText().toString().trim();
        if (key.isEmpty()) {
            statusText.setText("Enter a license key.");
            return;
        }
        setLoading(true);

        // Run the native call off the UI thread -- it blocks on network IO.
        new Thread(() -> {
            final String result = Check(getApplicationContext(), key);
            runOnUiThread(() -> {
                setLoading(false);
                if ("OK".equals(result)) {
                    startActivity(new Intent(this, MainActivity.class));
                    finish();
                } else {
                    // `result` is ERROR_MESSAGE from the native side
                    // (e.g. "License key has expired", "Too many
                    // attempts. Try again later.") -- display as-is.
                    statusText.setText(result);
                }
            });
        }).start();
    }

    private void setLoading(boolean loading) {
        // Disable the input/button and show a spinner while `loading` is
        // true. Left as a UI-layer detail for the consuming app.
    }
}
