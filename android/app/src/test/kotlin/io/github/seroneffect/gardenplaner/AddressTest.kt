package io.github.seroneffect.gardenplaner

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AddressTest {
    private fun ok(input: String, origin: String) = assertEquals(input, Address.Ok(origin), Address.parse(input))

    @Test fun `private addresses may use http`() {
        ok("http://192.168.178.20:3000", "http://192.168.178.20:3000")
        ok(" 192.168.178.20:3000/garten ", "http://192.168.178.20:3000")
        ok("10.0.0.5", "http://10.0.0.5")
        ok("http://172.31.0.1", "http://172.31.0.1")
        ok("http://100.101.1.2:3000", "http://100.101.1.2:3000")
        ok("node01:3000", "http://node01:3000")
        ok("http://node01.fritz.box:80", "http://node01.fritz.box")
        ok("http://[fd00::5]:3000", "http://[fd00::5]:3000")
    }

    @Test fun `public addresses need https`() {
        ok("https://Garten.example.de/", "https://garten.example.de")
        ok("garten.example.de", "https://garten.example.de")
        for (a in listOf("http://garten.example.de", "http://8.8.8.8", "http://172.32.0.1", "http://100.128.0.1", "http://10.example.de", "http://[2001:db8::1]")) {
            assertEquals(a, Address.NeedsHttps, Address.parse(a))
        }
    }

    @Test fun `nonsense is refused`() {
        for (a in listOf("", "http://", "ftp://192.168.1.1", "zwei wörter")) assertEquals(a, Address.Invalid, Address.parse(a))
    }

    @Test fun `only http pages have an origin`() {
        assertEquals("https://de.wikipedia.org", Address.originOf("https://de.wikipedia.org/wiki/Karotte"))
        assertNull(Address.originOf("mailto:a@example.org"))
    }

    @Test fun `QR code`() {
        assertEquals(
            Pairing("http://192.168.178.20:3000", "a-b_c"),
            Pairing.parse("gardenplaner://koppeln?url=http%3A%2F%2F192.168.178.20%3A3000&code=a-b_c"),
        )
        assertNull(Pairing.parse("https://example.org/?url=x&code=y"))
        assertNull(Pairing.parse("gardenplaner://koppeln?url=x"))
    }

    @Test fun `page behind a data request`() {
        assertEquals("http://h:3000/garten", pageUrl("http://h:3000/garten/__data.json?x-sveltekit-invalidated=01"))
        assertEquals("http://h:3000/kalender?kw=19", pageUrl("http://h:3000/kalender/__data.json?kw=19&x-sveltekit-invalidated=01"))
        assertEquals("http://h:3000/", pageUrl("http://h:3000/__data.json"))
        assertEquals("http://h:3000/garten?a=1", pageUrl("http://h:3000/garten?a=1"))
    }
}
