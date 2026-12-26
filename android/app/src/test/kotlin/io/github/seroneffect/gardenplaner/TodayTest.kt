package io.github.seroneffect.gardenplaner

import org.json.JSONException
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Test
import java.time.LocalDateTime

class TodayTest {
    private val fetched = LocalDateTime.parse("2027-05-12T06:30") // Wednesday

    private fun task(title: String, start: String, end: String) =
        """{"title":"$title","place":"Beet 1","start":"$start","end":"$end"}"""

    private fun answer(vararg tasks: String, today: String = "2027-05-12", frost: String = "[]", minAppLevel: Int = 1) =
        """{"apiLevel":2,"minAppLevel":$minAppLevel,"today":"$today","tasks":[${tasks.joinToString(",")}],"frost":$frost}"""

    private val frostNight = """[
        {"day":"2027-05-12","title":"Frostgefahr","body":"Abdecken: Tomate"},
        {"day":"2027-05-13","title":"Frostgefahr","body":"Abdecken: Tomate"}]"""

    private fun received(answer: String, at: LocalDateTime = fetched, previous: Today? = null) = Today.received(answer, at, previous)

    @Test fun `due is what is overdue or open now, like the tab Heute`() {
        val t = received(
            answer(
                task("zu alt", "2027-04-10", "2027-04-18"),
                task("überfällig", "2027-04-19", "2027-04-19"),
                task("läuft", "2027-05-10", "2027-05-20"),
                task("morgen", "2027-05-13", "2027-05-13"),
            ),
        )
        assertEquals(listOf("überfällig", "läuft"), t.due(fetched).map { it.title })
        assertEquals(listOf(true, false), t.due(fetched).map { t.isOverdue(it, fetched) })
        // From the reserve, without a connection
        assertEquals(listOf("überfällig", "läuft", "morgen"), t.due(fetched.plusDays(1)).map { it.title })
        // Monday after: the server no longer counts what ended more than three weeks before that week
        assertEquals(listOf("läuft", "morgen"), t.due(fetched.plusDays(5)).map { it.title })
    }

    @Test fun `the day is the server's, whatever date the phone shows`() {
        val t = received(answer(task("a", "2027-05-13", "2027-05-13")), LocalDateTime.parse("2027-01-01T23:50"))
        assertEquals(0, t.due(LocalDateTime.parse("2027-01-01T23:59")).size)
        assertEquals(1, t.due(LocalDateTime.parse("2027-01-02T00:01")).size)
    }

    @Test fun `task message names what starts or ends today`() {
        val t = received(
            answer(
                task("Tomate düngen", "2027-05-12", "2027-05-18"),
                task("Salat ernten", "2027-05-01", "2027-05-12"),
                task("läuft", "2027-05-10", "2027-05-20"),
                task("überfällig", "2027-05-01", "2027-05-02"),
            ),
        )
        assertEquals(Message("2 Aufgaben heute (1 letzter Tag)", "Tomate düngen · Salat ernten"), t.tasksMessage(fetched))
        assertNull(t.tasksMessage(fetched.plusDays(1)))
        assertEquals(Message("1 Aufgabe heute (1 letzter Tag)", "Tomate düngen"), t.tasksMessage(fetched.plusDays(6)))
    }

    @Test fun `task message shows four different titles`() {
        val t = received(answer(*listOf("a", "a", "b", "c", "d", "e").map { task(it, "2027-05-12", "2027-05-14") }.toTypedArray()))
        assertEquals(Message("6 Aufgaben heute", "a · b · c · d + 1 weitere"), t.tasksMessage(fetched))
    }

    @Test fun `frost warning of the day, with its age when older than a day`() {
        val t = received(answer(frost = frostNight))
        assertEquals(Message("Frostgefahr", "Abdecken: Tomate"), t.frost(fetched.plusHours(23)))
        assertEquals(Message("Frostgefahr", "Abdecken: Tomate\nStand: 12.05., 06:30"), t.frost(fetched.plusHours(25)))
        assertNull(t.frost(fetched.plusDays(2)))
        assertNull(t.age(fetched.plusHours(24)))
        assertEquals("Stand: 12.05., 06:30", t.age(fetched.plusHours(25)))
    }

    @Test fun `without a forecast the last known warning stays`() {
        val before = received(answer(frost = frostNight))
        val noForecast = received(answer(today = "2027-05-13", frost = "null"), fetched.plusHours(26), before)
        assertEquals(Message("Frostgefahr", "Abdecken: Tomate\nStand: 12.05., 06:30"), noForecast.frost(fetched.plusHours(26)))
        assertNull(noForecast.age(fetched.plusHours(26)))
        // Also after it was stored and read again
        assertEquals(noForecast.frost(fetched.plusHours(26)), Today(noForecast.json).frost(fetched.plusHours(26)))
        // A new forecast without frost ends it
        assertNull(received(answer(today = "2027-05-13"), fetched.plusHours(26), before).frost(fetched.plusHours(26)))
        assertNull(received(answer(frost = "null")).frost(fetched))
    }

    @Test fun `only answers this app understands`() {
        assertThrows(AppTooOldException::class.java) { received(answer(minAppLevel = API_LEVEL + 1)) }
        assertThrows(JSONException::class.java) { received("<html>Hotel-WLAN") }
        assertThrows(JSONException::class.java) { received("{}") }
    }
}
