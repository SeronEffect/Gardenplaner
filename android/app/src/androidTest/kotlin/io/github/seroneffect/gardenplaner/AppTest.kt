package io.github.seroneffect.gardenplaner

import android.Manifest
import android.app.NotificationManager
import android.content.Intent
import android.net.ConnectivityManager
import android.os.Build
import android.webkit.CookieManager
import android.webkit.WebView
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import androidx.test.uiautomator.BySelector
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import kotlinx.coroutines.runBlocking
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.time.LocalDate
import java.time.LocalDateTime
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.regex.Pattern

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
        // Otherwise Android's question covers the app
        if (Build.VERSION.SDK_INT >= 33) {
            instrumentation.uiAutomation.grantRuntimePermission(context.packageName, Manifest.permission.POST_NOTIFICATIONS)
        }
        network(true)
    }

    @After fun online() = network(true)

    /** Runs [script] in the web interface; "null" if the app does not show it right now */
    private fun js(script: String): String {
        var result = "null"
        val done = CountDownLatch(1)
        instrumentation.runOnMainSync {
            val app = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).filterIsInstance<MainActivity>().firstOrNull()
            app?.findViewById<WebView>(R.id.web)?.evaluateJavascript(script) { result = it; done.countDown() } ?: done.countDown()
        }
        done.await(5, TimeUnit.SECONDS)
        return result
    }

    private fun waitForWeb(what: String, script: String) {
        val end = System.currentTimeMillis() + 30_000
        while (js(script) != "true") {
            if (System.currentTimeMillis() > end) {
                throw AssertionError("nicht gefunden: $what, Seite: " + js("location.href + ' ' + document.readyState + ' ' + document.body.innerText.slice(0, 500)"))
            }
            Thread.sleep(200)
        }
    }

    private fun findWeb(text: String) = waitForWeb(text, "document.body.innerText.includes(${JSONObject.quote(text)})")

    private fun clickWeb(label: String) = waitForWeb(
        label,
        """(() => {
            const el = [...document.querySelectorAll('a, button')].find((e) =>
                e.checkVisibility() && (e.innerText.trim() === ${JSONObject.quote(label)} || e.ariaLabel === ${JSONObject.quote(label)}));
            el?.click();
            return !!el;
        })()""",
    )

    private fun screenshot(name: String) = device.executeShellCommand("screencap -p /data/local/tmp/$name.png")

    private fun notifications() = context.getSystemService(NotificationManager::class.java).activeNotifications
        .map { it.notification.extras.getCharSequence("android.title").toString() }

    @Test fun pairReadOfflineAndLogOut() {
        launch()
        find(By.clazz("android.widget.EditText")).text = "10.0.2.2:3000"
        find(By.text("Verbinden")).click()

        // Web login once, then the app has its own token
        findWeb("Passwort")
        val password = InstrumentationRegistry.getArguments().getString("password", "e2e-passwort-123")
        js("document.querySelector('#pw').value = ${JSONObject.quote(password)}")
        clickWeb("Anmelden")
        findWeb("KW 19")
        val end = System.currentTimeMillis() + 20_000
        while (store.token == null && System.currentTimeMillis() < end) Thread.sleep(200)
        assertNotNull("App-Token gespeichert", store.token)

        // For widget and notifications: one task that is open today and ends tomorrow
        js(
            """fetch('/kalender?/neu', { method: 'POST', headers: { 'x-sveltekit-action': 'true' }, body:
                new URLSearchParams({ title: 'Schnecken absammeln', dueStart: '2027-05-12', dueEnd: '2027-05-13' }) })
                .then(() => { window.taskSaved = true })""",
        )
        waitForWeb("Aufgabe gespeichert", "window.taskSaved === true")

        // Without the session cookie: the token logs in again
        instrumentation.runOnMainSync { CookieManager.getInstance().removeAllCookies(null) }
        launch()
        findWeb("KW 19")

        // Widget
        runBlocking { Reminders.refresh(context, LocalDateTime.now()) }
        assertEquals(1, store.today?.due(LocalDateTime.now())?.size)
        runBlocking { GlanceAppWidgetManager(context).requestPinGlanceAppWidget(TodayWidget.Receiver::class.java) }
        find(By.text(Pattern.compile("Add to home screen", Pattern.CASE_INSENSITIVE))).click()
        device.pressHome()
        find(By.text("1 heute fällig"))
        find(By.text("Schnecken absammeln"))
        screenshot("widget")
        find(By.text("1 heute fällig")).click()
        findWeb("Schnecken absammeln")

        // Opened by the web interface's own navigation, then readable without a connection
        Thread.sleep(2_000) // its scripts are running
        clickWeb("Kalender")
        findWeb("Eigene Aufgabe")
        Thread.sleep(2_000) // stored in the background
        network(false)
        launch()
        find(By.textStartsWith("Server nicht erreichbar"))
        findWeb("KW 19")
        clickWeb("Kalender")
        findWeb("Eigene Aufgabe")
        clickWeb("Tagebuch")
        findWeb("Diese Seite war noch nicht gespeichert")

        // Reminder of the next morning without a connection, once
        val tomorrow = LocalDate.now().plusDays(1).atTime(8, 0)
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.cancelAll()
        runBlocking { Reminders.refresh(context, tomorrow) }
        device.openNotification()
        find(By.text("1 Aufgabe heute (1 letzter Tag)"))
        assertEquals(listOf("1 Aufgabe heute (1 letzter Tag)"), notifications())
        screenshot("meldung")
        device.pressBack()
        manager.cancelAll()
        runBlocking { Reminders.refresh(context, tomorrow.plusHours(1)) }
        Thread.sleep(1_000) // Android posts in the background
        assertEquals(emptyList<String>(), notifications())

        // Back online by itself
        network(true)
        assertTrue("wieder online", device.wait(Until.gone(By.textStartsWith("Server nicht erreichbar")), 60_000))
        findWeb("Noch keine Ernte eingetragen") // the page that was missing before
        clickWeb("Weitere Seiten")
        clickWeb("Abmelden")
        find(By.text("Dieses Gerät ist nicht mehr gekoppelt."))
        assertNull(store.token)
        device.pressHome()
        find(By.text("Neu koppeln"))
    }
}
