package io.github.seroneffect.gardenplaner

import android.content.Intent
import android.net.ConnectivityManager
import android.webkit.CookieManager
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import org.junit.After
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * The app against a real server on the computer that runs the emulator (10.0.2.2:3000, plain http like in a
 * home network). Start values: docker-compose.e2e.yml (date 12.05.2027, week 19).
 */
@RunWith(AndroidJUnit4::class)
class AppTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)
    private val store = Store(context)

    private fun find(what: BySelector): UiObject2 {
        val found = device.wait(Until.findObject(what), 30_000)
        if (found == null) {
            val out = java.io.ByteArrayOutputStream().also(device::dumpWindowHierarchy)
            val texts = Regex("(?:text|content-desc)=\"([^\"]+)\"").findAll(out.toString()).map { it.groupValues[1] }.distinct()
            throw AssertionError("nicht gefunden: $what, auf dem Bildschirm: ${texts.joinToString(" | ")}")
        }
        return found
    }

    private fun launch() = context.startActivity(
        Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
    )

    /** Airplane mode, and wait until it has taken effect */
    private fun network(on: Boolean) {
        device.executeShellCommand("cmd connectivity airplane-mode ${if (on) "disable" else "enable"}")
        val manager = context.getSystemService(ConnectivityManager::class.java)
        val end = System.currentTimeMillis() + 60_000
        while ((manager.activeNetwork != null) != on) {
            check(System.currentTimeMillis() < end) { "Netz ist nicht ${if (on) "an" else "aus"}" }
            Thread.sleep(200)
        }
    }

    @Before fun fresh() {
        store.clear()
        network(true)
    }

    @After fun online() = network(true)

    @Test fun pairReadOfflineAndLogOut() {
        launch()
        find(By.clazz("android.widget.EditText")).text = "10.0.2.2:3000"
        find(By.text("Verbinden")).click()

        // Web login once, then the app has its own token
        find(By.text("Passwort"))
        find(By.clazz("android.widget.EditText")).text = InstrumentationRegistry.getArguments().getString("password", "e2e-passwort-123")
        find(By.text("Anmelden").clazz("android.widget.Button")).click()
        find(By.textContains("KW 19"))
        val end = System.currentTimeMillis() + 20_000
        while (store.token == null && System.currentTimeMillis() < end) Thread.sleep(200)
        assertNotNull("App-Token gespeichert", store.token)

        // Without the session cookie: the token logs in again
        instrumentation.runOnMainSync { CookieManager.getInstance().removeAllCookies(null) }
        launch()
        find(By.textContains("KW 19"))

        // Opened by the web interface's own navigation, then readable without a connection
        find(By.text("Kalender")).click()
        find(By.textContains("Eigene Aufgabe"))
        Thread.sleep(2_000) // stored in the background
        network(false)
        launch()
        find(By.textStartsWith("Server nicht erreichbar"))
        find(By.textContains("KW 19"))
        find(By.text("Kalender")).click()
        find(By.textContains("Eigene Aufgabe"))
        find(By.text("Tagebuch")).click()
        find(By.textStartsWith("Diese Seite war noch nicht gespeichert"))

        // Back online by itself
        network(true)
        device.wait(Until.gone(By.textStartsWith("Server nicht erreichbar")), 60_000)
        find(By.text("Weitere Seiten").clazz("android.widget.Button")).click()
        find(By.text("Abmelden")).click()
        find(By.text("Dieses Gerät ist nicht mehr gekoppelt."))
        assertNull(store.token)
    }
}
