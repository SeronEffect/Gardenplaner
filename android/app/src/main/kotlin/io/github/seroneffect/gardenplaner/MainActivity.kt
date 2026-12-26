package io.github.seroneffect.gardenplaner

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.ConnectivityManager
import android.net.Network
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.webkit.CookieManager
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.RequestPermission
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.core.net.toUri
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.isVisible
import androidx.core.view.updatePadding
import org.json.JSONException
import java.io.IOException
import kotlin.concurrent.thread

private const val START = "/garten"
private const val RELEASES = "https://github.com/SeronEffect/gardenplaner/releases"

/**
 * Shows the web interface. Start: app token → session cookie → page.
 *
 * Offline: with https the web interface's own service worker answers. Browsers have none on plain http (home
 * network), so there the pages come from the WebView's HTTP cache; the server allows that for this app
 * (src/hooks.server.ts).
 */
class MainActivity : ComponentActivity() {
    private lateinit var store: Store
    private lateinit var origin: String
    private lateinit var server: Server
    private lateinit var web: WebView
    private lateinit var notice: TextView
    private var offline = false
    private var pairing = false
    private var connecting = false
    private var renewedAt = 0L
    /** Last page loaded as a whole (not by the web interface's own navigation) */
    private var loadedPage: String? = null
    /** Page to open again after an interruption; web.url is a data: address while "not stored" is shown */
    private lateinit var page: String
    private var fileCallback: ValueCallback<Array<Uri>>? = null

    private val filePicker = registerForActivityResult(StartActivityForResult()) {
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(it.resultCode, it.data))
        fileCallback = null
    }

    private val notificationPermission = registerForActivityResult(RequestPermission()) {}

    private val network = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = runOnUiThread { if (offline) connect() }
    }

    @SuppressLint("SetJavaScriptEnabled") // it is the user's own server
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = Store(this)
        origin = store.origin ?: return leave(null)
        Reminders.start(this)
        server = Server(origin)
        enableEdgeToEdge()
        setContentView(R.layout.main)
        findViewById<View>(R.id.root).padForSystemBars()
        notice = findViewById(R.id.notice)
        web = findViewById(R.id.web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            userAgentString += " GardenplanerApp/$API_LEVEL"
        }
        web.setBackgroundColor(getColor(R.color.background))
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        onBackPressedDispatcher.addCallback(this) { if (web.canGoBack()) web.goBack() else finish() }
        page = origin + START
        connect()
    }

    override fun onStart() {
        super.onStart()
        getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(network)
        if (::web.isInitialized && offline) connect()
    }

    /** Tap on the widget or a notification while the app is open */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action != OPEN_TODAY || !::web.isInitialized) return
        page = origin + START
        connect()
    }

    override fun onStop() {
        super.onStop()
        if (store.token != null) Reminders.refreshSoon(this)
        getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(network)
    }

    override fun onDestroy() {
        super.onDestroy()
        if (::web.isInitialized) web.destroy()
    }

    /** Checks the server, renews the session and opens [url] (default: the page on screen) */
    private fun connect(url: String? = null) {
        if (connecting) return
        connecting = true
        thread {
            val token = store.token
            val result = runCatching {
                val version = server.version()
                version to token?.let(server::session)
            }
            runOnUiThread {
                connecting = false
                if (isDestroyed) return@runOnUiThread
                val error = result.exceptionOrNull()
                when {
                    error == null -> {
                        val (version, cookies) = result.getOrThrow()
                        setCookies(cookies.orEmpty())
                        offline = false
                        web.settings.cacheMode = WebSettings.LOAD_DEFAULT
                        showVersion(version)
                        web.loadUrl(url ?: page)
                        if (token != null) askForNotifications()
                    }
                    error is HttpStatusException && error.status == 401 -> leave(getString(R.string.unpaired))
                    error is IOException || error is JSONException -> goOffline(url ?: page)
                    else -> throw error
                }
            }
        }
    }

    private fun goOffline(url: String) {
        offline = true
        web.settings.cacheMode = WebSettings.LOAD_CACHE_ELSE_NETWORK
        show(R.string.offline) { connect() }
        web.loadUrl(url)
    }

    private fun showVersion(v: Server.Version) = when {
        v.minAppLevel > API_LEVEL -> AlertDialog.Builder(this).setMessage(R.string.app_too_old).setCancelable(false)
            .setPositiveButton(R.string.open_releases) { _, _ -> openOutside(RELEASES.toUri()); finish() }
            .show().let { }
        v.apiLevel > API_LEVEL -> show(R.string.update_app) { openOutside(RELEASES.toUri()) }
        v.apiLevel < API_LEVEL -> show(R.string.update_server) { notice.isVisible = false }
        else -> notice.isVisible = false
    }

    private fun show(text: Int, onClick: () -> Unit) {
        notice.setText(text)
        notice.isVisible = true
        notice.setOnClickListener { onClick() }
    }

    /** Logged in with the password (address entered by hand): get an app token, so this happens only once */
    private fun pairAfterLogin() {
        val cookie = CookieManager.getInstance().getCookie(origin) ?: return
        if (pairing) return
        pairing = true
        thread {
            // On failure the next page tries again
            val paired = runCatching { server.pair(deviceName, cookie = cookie) }.getOrNull()
            if (paired != null) store.save(origin, paired.token)
            runOnUiThread {
                pairing = false
                if (paired != null) {
                    setCookies(paired.cookies)
                    askForNotifications()
                }
            }
        }
    }

    /** Android itself stops showing the question once it was declined twice */
    private fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && !isDestroyed) notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
    }

    private fun setCookies(cookies: List<String>) {
        val manager = CookieManager.getInstance()
        cookies.forEach { manager.setCookie(origin, it) }
        manager.flush()
    }

    /** Back to the setup screen: logged out, revoked or never set up. Removes everything stored about the garden. */
    private fun leave(message: String?) {
        if (::web.isInitialized) web.clearCache(true)
        CookieManager.getInstance().removeAllCookies(null)
        WebStorage.getInstance().deleteAllData()
        startActivity(
            Intent(this, SetupActivity::class.java)
                .putExtra(SetupActivity.MESSAGE, message)
                .putExtra(SetupActivity.ADDRESS, store.origin),
        )
        store.clear()
        Reminders.stop(this)
        finish()
    }

    private fun openOutside(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (_: ActivityNotFoundException) {
            // Nothing on the phone opens this link
        }
    }

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (Address.originOf(request.url.toString()) == origin) return false
            openOutside(request.url)
            return true
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            loadedPage = url
            // Session ended (or logged out): renew it with the app token; if that is revoked, connect() leaves.
            // Not twice in a row: if the server does not accept the new session either, show its login page.
            val now = SystemClock.elapsedRealtime()
            if (isOwn(url) && url.toUri().path == "/anmelden" && store.token != null && now - renewedAt > 10_000) {
                renewedAt = now
                view.stopLoading()
                val target = url.toUri().getQueryParameter("ziel")?.takeIf { it.startsWith("/") } ?: START
                connect(origin + target)
            }
        }

        override fun onPageFinished(view: WebView, url: String) {
            if (!offline && isOwn(url) && url.toUri().path !in listOf("/anmelden", "/einrichtung") && store.token == null) pairAfterLogin()
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
            if (isOwn(url)) page = url
            // Opened by the web interface's own navigation, so only its data was loaded: store the page itself for
            // offline too (with https the service worker stores the data)
            if (offline || url == loadedPage || !isOwn(url)) return
            view.evaluateJavascript("if (!isSecureContext) fetch(location.href).catch(() => {})", null)
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            val url = request.url.toString()
            val isData = request.url.path.orEmpty().endsWith("/__data.json")
            if (!isOwn(url) || !(request.isForMainFrame || isData)) return
            if (error.errorCode !in CONNECTION_ERRORS) return
            // Not stored either
            if (offline && request.isForMainFrame) {
                page = url
                view.loadDataWithBaseURL(url, getString(R.string.not_stored_html), "text/html", "utf-8", url)
            } else {
                goOffline(pageUrl(url))
            }
        }

        private fun isOwn(url: String) = Address.originOf(url) == origin
    }

    private inner class Chrome : WebChromeClient() {
        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            return try {
                filePicker.launch(params.createIntent())
                true
            } catch (_: ActivityNotFoundException) {
                fileCallback = null
                false
            }
        }
    }

    companion object {
        const val OPEN_TODAY = "io.github.seroneffect.gardenplaner.OPEN_TODAY"
        private val CONNECTION_ERRORS = setOf(
            WebViewClient.ERROR_CONNECT, WebViewClient.ERROR_HOST_LOOKUP, WebViewClient.ERROR_TIMEOUT,
            WebViewClient.ERROR_IO, WebViewClient.ERROR_UNKNOWN,
        )
    }
}

/** Content below status bar and camera cutout and above navigation bar and keyboard */
fun View.padForSystemBars() = ViewCompat.setOnApplyWindowInsetsListener(this) { v, insets ->
    val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
    v.updatePadding(i.left, i.top, i.right, i.bottom)
    WindowInsetsCompat.CONSUMED
}
