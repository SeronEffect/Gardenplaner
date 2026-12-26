package io.github.seroneffect.gardenplaner

import org.json.JSONException
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

/** Interface version this app was built for, see src/lib/api-level.ts */
const val API_LEVEL = 2

class HttpStatusException(val status: Int) : IOException("HTTP $status")

/** The few requests the app makes itself; everything else is the web interface. Blocking, call off the main thread. */
class Server(private val origin: String) {
    data class Version(val apiLevel: Int, val minAppLevel: Int)
    /** [cookies] are Set-Cookie values for the WebView */
    data class Paired(val token: String, val cookies: List<String>)

    /** @throws JSONException if something else than Gardenplaner answers */
    fun version(): Version {
        val json = JSONObject(request("GET", "/api/version").body)
        if (json.optString("app") != "gardenplaner") throw JSONException("not a Gardenplaner")
        return Version(json.getInt("apiLevel"), json.getInt("minAppLevel"))
    }

    /** With the [code] of a QR code, or with the session [cookie] after a normal login */
    fun pair(name: String, code: String? = null, cookie: String? = null): Paired {
        val body = JSONObject().put("name", name)
        if (code != null) body.put("code", code)
        val answer = request("POST", "/api/koppeln", body.toString(), if (cookie != null) mapOf("Cookie" to cookie) else emptyMap())
        return Paired(JSONObject(answer.body).getString("token"), answer.cookies)
    }

    /** Session cookies for the app token; [HttpStatusException] 401 = revoked */
    fun session(token: String): List<String> =
        request("POST", "/api/sitzung", "{}", mapOf("Authorization" to "Bearer $token")).cookies

    /** "Heute fällig" for [Today.received]; [HttpStatusException] 401 = revoked */
    fun today(token: String): String = request("GET", "/api/heute", headers = mapOf("Authorization" to "Bearer $token")).body

    private class Answer(val body: String, val cookies: List<String>)

    private fun request(method: String, path: String, body: String? = null, headers: Map<String, String> = emptyMap()): Answer {
        val c = URL(origin + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = method
            c.connectTimeout = 4_000
            c.readTimeout = 10_000
            c.instanceFollowRedirects = false
            headers.forEach(c::setRequestProperty)
            if (body != null) {
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.outputStream.use { it.write(body.toByteArray()) }
            }
            if (c.responseCode !in 200..299) throw HttpStatusException(c.responseCode)
            val cookies = c.headerFields.filterKeys { it.equals("Set-Cookie", ignoreCase = true) }.values.flatten()
            return Answer(c.inputStream.bufferedReader().use { it.readText() }, cookies)
        } finally {
            c.disconnect()
        }
    }
}
