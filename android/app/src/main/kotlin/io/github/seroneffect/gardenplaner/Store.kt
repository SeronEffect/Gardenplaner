package io.github.seroneffect.gardenplaner

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.content.edit
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.time.LocalDateTime
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Why "Heute fällig" is no longer fetched; the next good answer ends it */
enum class Problem { REVOKED, APP_TOO_OLD }

/** Server address, app token and the last "Heute fällig"; the token is encrypted with a key that never leaves the Android keystore. */
class Store(context: Context) {
    private val prefs = context.getSharedPreferences("server", Context.MODE_PRIVATE)

    val origin: String? get() = prefs.getString("origin", null)

    /** null = not paired (or the key is gone): the login page is shown and the app pairs again */
    val token: String?
        get() = prefs.getString("token", null)?.let {
            try {
                val (iv, data) = it.split('.').map { part -> Base64.decode(part, Base64.NO_WRAP) }
                val cipher = Cipher.getInstance(AES)
                cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, iv))
                String(cipher.doFinal(data))
            } catch (_: GeneralSecurityException) {
                null
            }
        }

    val today: Today? get() = prefs.getString("today", null)?.let(::Today)

    val problem: Problem? get() = prefs.getString("problem", null)?.let(Problem::valueOf)

    fun save(today: Today) = prefs.edit { putString("today", today.json).remove("problem") }

    fun save(problem: Problem) = prefs.edit { putString("problem", problem.name) }

    /** True once per day and [kind] */
    fun firstToday(kind: String, now: LocalDateTime): Boolean {
        val day = now.toLocalDate().toString()
        if (prefs.getString("notified-$kind", null) == day) return false
        prefs.edit { putString("notified-$kind", day) }
        return true
    }

    /** Pairing; whatever was stored about another garden goes */
    fun save(origin: String, token: String?) = prefs.edit {
        remove("today").remove("problem")
        putString("origin", origin)
        if (token == null) remove("token") else putString("token", encrypt(token))
    }

    fun clear() = prefs.edit { clear() }

    private fun encrypt(token: String): String {
        val cipher = Cipher.getInstance(AES)
        cipher.init(Cipher.ENCRYPT_MODE, key())
        return listOf(cipher.iv, cipher.doFinal(token.toByteArray())).joinToString(".") { Base64.encodeToString(it, Base64.NO_WRAP) }
    }

    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(ALIAS, null) as SecretKey?)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").run {
            init(
                KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .build(),
            )
            generateKey()
        }
    }

    private companion object {
        const val ALIAS = "app-token"
        const val AES = "AES/GCM/NoPadding"
    }
}
