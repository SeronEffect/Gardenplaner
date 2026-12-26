package io.github.seroneffect.gardenplaner

import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters

class AppTooOldException : IOException("app too old for this server")

data class Message(val title: String, val body: String)

data class Task(val title: String, val place: String, val start: LocalDate, val end: LocalDate)

/**
 * "Heute fällig": the last answer of GET /api/heute (src/lib/server/today.ts), good for the next 7 days without a
 * connection. [json] is that answer plus the times when it and its forecast were fetched.
 */
class Today(val json: String) {
    /** The server's date when fetched; the phone only counts the days since then */
    private val today: LocalDate
    private val tasks: List<Task>
    private val frostByDay: Map<LocalDate, Message>
    private val fetched: LocalDateTime
    private val frostFetched: LocalDateTime?

    init {
        val o = JSONObject(json)
        today = LocalDate.parse(o.getString("today"))
        tasks = o.getJSONArray("tasks").objects().map {
            Task(it.getString("title"), it.getString("place"), LocalDate.parse(it.getString("start")), LocalDate.parse(it.getString("end")))
        }
        frostByDay = o.optJSONArray("frost")?.objects().orEmpty()
            .associate { LocalDate.parse(it.getString("day")) to Message(it.getString("title"), it.getString("body")) }
        fetched = LocalDateTime.parse(o.getString(FETCHED))
        frostFetched = if (o.has(FROST_FETCHED)) LocalDateTime.parse(o.getString(FROST_FETCHED)) else null
    }

    private fun day(now: LocalDateTime) = today.plusDays(ChronoUnit.DAYS.between(fetched.toLocalDate(), now.toLocalDate()))

    /** Overdue and open now, earliest end first; as far back as the tab "Heute" (src/routes/garten) */
    fun due(now: LocalDateTime): List<Task> {
        val day = day(now)
        val from = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)).minusDays(21)
        return tasks.filter { it.start <= day && it.end >= from }
    }

    fun isOverdue(task: Task, now: LocalDateTime) = task.end < day(now)

    /** Same text as the web push (tasksMessage in src/lib/server/push.ts) */
    fun tasksMessage(now: LocalDateTime): Message? {
        val day = day(now)
        val rows = tasks.filter { it.start == day || it.end == day }
        if (rows.isEmpty()) return null
        val lastDay = rows.count { it.start != day }
        val titles = rows.map { it.title }.distinct()
        return Message(
            "${rows.size} ${if (rows.size == 1) "Aufgabe" else "Aufgaben"} heute" + if (lastDay > 0) " ($lastDay letzter Tag)" else "",
            titles.take(4).joinToString(" · ") + if (titles.size > 4) " + ${titles.size - 4} weitere" else "",
        )
    }

    fun frost(now: LocalDateTime): Message? = frostByDay[day(now)]?.let { m ->
        val age = frostFetched?.let { age(it, now) }
        if (age == null) m else m.copy(body = "${m.body}\n$age")
    }

    /** "Stand: …" when older than a day */
    fun age(now: LocalDateTime): String? = age(fetched, now)

    private fun age(since: LocalDateTime, now: LocalDateTime) =
        if (since < now.minusHours(24)) since.format(DateTimeFormatter.ofPattern("'Stand: 'dd.MM., HH:mm")) else null

    companion object {
        private const val FETCHED = "fetched"
        private const val FROST_FETCHED = "frostFetched"

        /** @throws org.json.JSONException if something else than Gardenplaner answers */
        fun received(answer: String, now: LocalDateTime, previous: Today?): Today {
            val o = JSONObject(answer)
            if (o.getInt("minAppLevel") > API_LEVEL) throw AppTooOldException()
            o.put(FETCHED, now.toString())
            if (!o.isNull("frost")) {
                o.put(FROST_FETCHED, now.toString())
            } else if (previous != null) {
                // No forecast right now: keep the last one
                val old = JSONObject(previous.json)
                o.put("frost", old.opt("frost"))
                o.put(FROST_FETCHED, old.opt(FROST_FETCHED))
            }
            return Today(o.toString())
        }
    }
}

private fun JSONArray.objects() = List(length(), ::getJSONObject)
