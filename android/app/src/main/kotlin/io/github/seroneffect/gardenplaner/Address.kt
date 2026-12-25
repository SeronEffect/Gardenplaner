package io.github.seroneffect.gardenplaner

import java.net.URI
import java.net.URISyntaxException
import java.net.URLDecoder

/** Server address the app may use, e.g. `http://192.168.178.20:3000`. Same rule as src/lib/rules/app-address.ts. */
sealed interface Address {
    data class Ok(val origin: String) : Address
    data object Invalid : Address
    /** Plain http over the internet */
    data object NeedsHttps : Address

    companion object {
        fun parse(input: String): Address {
            val raw = input.trim()
            val hasScheme = Regex("^[a-zA-Z]+://.*").matches(raw)
            val uri = uri(if (hasScheme) raw else "http://$raw") ?: return Invalid
            val local = isPrivateHost(uri.host)
            // Without a scheme: http at home, https everywhere else
            val scheme = if (hasScheme) uri.scheme.lowercase() else if (local) "http" else "https"
            if (scheme != "http" && scheme != "https") return Invalid
            if (scheme == "http" && !local) return NeedsHttps
            return Ok(origin(scheme, uri))
        }

        /** Origin of a page the WebView wants to open, null for anything but http(s) */
        fun originOf(url: String): String? {
            val uri = uri(url) ?: return null
            val scheme = uri.scheme.lowercase()
            return if (scheme == "http" || scheme == "https") origin(scheme, uri) else null
        }

        private fun origin(scheme: String, uri: URI): String {
            val standard = if (scheme == "https") 443 else 80
            val port = if (uri.port == -1 || uri.port == standard) "" else ":${uri.port}"
            return "$scheme://${uri.host.lowercase()}$port"
        }

        private fun uri(s: String): URI? = try {
            URI(s).takeIf { it.scheme != null && !it.host.isNullOrEmpty() }
        } catch (_: URISyntaxException) {
            null
        }

        private fun isPrivateHost(host: String): Boolean {
            val h = host.lowercase()
            if (h.startsWith("[")) return Regex("^\\[(::1]|f[cd]|fe[89ab]).*").matches(h)
            Regex("^(\\d+)\\.(\\d+)\\.\\d+\\.\\d+$").find(h)?.let { m ->
                val (a, b) = m.destructured.toList().map(String::toInt)
                return a == 10 || a == 127 || (a == 172 && b in 16..31) || (a == 192 && b == 168) ||
                    (a == 169 && b == 254) || (a == 100 && b in 64..127)
            }
            return '.' !in h || Regex(".*\\.(local|lan|internal|home\\.arpa|fritz\\.box|ts\\.net)$").matches(h)
        }
    }
}

/** Content of the QR code: `gardenplaner://koppeln?url=…&code=…` */
data class Pairing(val url: String, val code: String) {
    companion object {
        fun parse(text: String): Pairing? {
            val prefix = "gardenplaner://koppeln?"
            if (!text.startsWith(prefix)) return null
            val params = text.removePrefix(prefix).split('&').associate {
                it.substringBefore('=') to URLDecoder.decode(it.substringAfter('=', ""), "UTF-8")
            }
            return Pairing(params["url"] ?: return null, params["code"] ?: return null)
        }
    }
}

/** Page behind a SvelteKit data request (`/garten/__data.json?…` → `/garten`); other addresses stay as they are. */
fun pageUrl(url: String): String {
    val path = url.substringBefore('?')
    if (!path.endsWith("/__data.json")) return url
    val query = url.substringAfter('?', "").split('&').filter { it.isNotEmpty() && !it.startsWith("x-sveltekit-") }
    val page = path.removeSuffix("/__data.json").let { if (it.count { c -> c == '/' } < 3) "$it/" else it }
    return if (query.isEmpty()) page else "$page?${query.joinToString("&")}"
}
