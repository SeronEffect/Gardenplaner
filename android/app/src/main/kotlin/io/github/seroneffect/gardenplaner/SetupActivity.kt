package io.github.seroneffect.gardenplaner

import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.enableEdgeToEdge
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONException
import java.io.IOException
import kotlin.concurrent.thread

val deviceName: String
    get() = if (Build.MODEL.startsWith(Build.MANUFACTURER, ignoreCase = true)) Build.MODEL else "${Build.MANUFACTURER} ${Build.MODEL}"

/** Only native screen: pair by QR code, or enter the address and log in with the password on the web page. */
class SetupActivity : ComponentActivity() {
    private val message by lazy { findViewById<TextView>(R.id.message) }
    private val address by lazy { findViewById<EditText>(R.id.address) }
    private val scan by lazy { findViewById<Button>(R.id.scan) }
    private val connect by lazy { findViewById<Button>(R.id.connect) }

    private val scanner = registerForActivityResult(ScanContract()) { result ->
        val text = result.contents ?: return@registerForActivityResult
        val pairing = Pairing.parse(text)
        if (pairing == null) message.setText(R.string.not_our_code) else open(pairing.url, pairing.code)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContentView(R.layout.setup)
        findViewById<View>(R.id.root).padForSystemBars()
        message.text = intent.getStringExtra(MESSAGE)
        address.setText(intent.getStringExtra(ADDRESS))
        scan.setOnClickListener {
            scanner.launch(
                ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setBeepEnabled(false)
                    .setOrientationLocked(false).setPrompt(getString(R.string.scan_hint)),
            )
        }
        connect.setOnClickListener { open(address.text.toString(), null) }
        address.setOnEditorActionListener { _, action, _ ->
            (action == EditorInfo.IME_ACTION_GO).also { if (it) connect.performClick() }
        }
    }

    private fun open(input: String, code: String?) {
        val origin = when (val a = Address.parse(input)) {
            is Address.Ok -> a.origin
            Address.Invalid -> return message.setText(R.string.address_invalid)
            Address.NeedsHttps -> return message.setText(R.string.address_needs_https)
        }
        busy(true)
        message.setText(R.string.connecting)
        thread {
            val error = try {
                val server = Server(origin)
                server.version()
                val paired = code?.let { server.pair(deviceName, code = it) }
                Store(this).save(origin, paired?.token)
                null
            } catch (e: HttpStatusException) {
                when {
                    code != null && e.status == 403 -> getString(R.string.code_expired)
                    code != null && e.status == 303 -> getString(R.string.server_not_set_up)
                    else -> getString(R.string.no_gardenplaner, origin)
                }
            } catch (_: JSONException) {
                getString(R.string.no_gardenplaner, origin)
            } catch (_: IOException) {
                getString(R.string.unreachable, origin)
            }
            runOnUiThread {
                if (error == null) {
                    startActivity(Intent(this, MainActivity::class.java))
                    finish()
                } else {
                    message.text = error
                    busy(false)
                }
            }
        }
    }

    private fun busy(on: Boolean) {
        scan.isEnabled = !on
        connect.isEnabled = !on
    }

    companion object {
        const val MESSAGE = "message"
        const val ADDRESS = "address"
    }
}
