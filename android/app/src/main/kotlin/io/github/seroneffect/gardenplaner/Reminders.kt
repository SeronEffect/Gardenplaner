package io.github.seroneffect.gardenplaner

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.glance.appwidget.updateAll
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONException
import java.io.IOException
import java.time.LocalDateTime
import java.util.concurrent.TimeUnit

/**
 * About once an hour: fetch "Heute fällig", notify (tasks from 7:00, frost from 17:00, each at most once a day) and
 * redraw the widget. Without a connection all of that works from the last answer, so the work needs no network.
 */
object Reminders {
    private const val HOURLY = "hourly"
    private const val NOW = "now"
    private const val TASKS_FROM_HOUR = 7
    private const val FROST_FROM_HOUR = 17
    private const val TASKS = "aufgaben"
    private const val FROST = "frost"
    private val running = Mutex()

    fun start(context: Context) {
        // Two channels, so each can be switched off in the Android settings
        context.getSystemService(NotificationManager::class.java).createNotificationChannels(
            listOf(
                NotificationChannel(TASKS, context.getString(R.string.channel_tasks), NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(FROST, context.getString(R.string.channel_frost), NotificationManager.IMPORTANCE_DEFAULT),
            ),
        )
        WorkManager.getInstance(context).enqueueUniquePeriodicWork(
            HOURLY, ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<Worker>(1, TimeUnit.HOURS).build(),
        )
    }

    /** After changes in the app, e.g. a task was ticked off */
    fun refreshSoon(context: Context) {
        WorkManager.getInstance(context)
            .enqueueUniqueWork(NOW, ExistingWorkPolicy.APPEND_OR_REPLACE, OneTimeWorkRequestBuilder<Worker>().build())
    }

    /** No longer paired */
    fun stop(context: Context) {
        WorkManager.getInstance(context).cancelUniqueWork(HOURLY)
        context.getSystemService(NotificationManager::class.java).cancelAll()
        refreshSoon(context) // the widget
    }

    class Worker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
        override suspend fun doWork(): Result {
            refresh(applicationContext, LocalDateTime.now())
            return Result.success()
        }
    }

    suspend fun refresh(context: Context, now: LocalDateTime) = running.withLock {
        val store = Store(context)
        withContext(Dispatchers.IO) { fetch(store, now) }
        if (store.problem != Problem.REVOKED) store.today?.let { notify(context, store, it, now) }
        TodayWidget.changed()
        TodayWidget().updateAll(context)
    }

    private fun fetch(store: Store, now: LocalDateTime) {
        val origin = store.origin ?: return
        val token = store.token ?: return
        try {
            val today = Today.received(Server(origin).today(token), now, store.today)
            if (store.token == token) store.save(today) // not logged out meanwhile
        } catch (e: HttpStatusException) {
            if (e.status == 401 && store.token == token) store.save(Problem.REVOKED)
        } catch (_: AppTooOldException) {
            store.save(Problem.APP_TOO_OLD)
        } catch (_: IOException) {
            // Offline: the last answer still counts
        } catch (_: JSONException) {
            // Something else answered, e.g. the login page of a public Wi-Fi
        }
    }

    private fun notify(context: Context, store: Store, today: Today, now: LocalDateTime) {
        // Tasks: checked once in the morning, so a task entered later for today does not notify
        if (now.hour >= TASKS_FROM_HOUR && store.firstToday(TASKS, now)) today.tasksMessage(now)?.let { show(context, TASKS, 1, it) }
        if (now.hour >= FROST_FROM_HOUR) today.frost(now)?.let { if (store.firstToday(FROST, now)) show(context, FROST, 2, it) }
    }

    private fun show(context: Context, channel: String, id: Int, message: Message) {
        if (Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val notification = NotificationCompat.Builder(context, channel)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(context.getColor(R.color.accent))
            .setContentTitle(message.title)
            .setContentText(message.body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(message.body))
            .setContentIntent(PendingIntent.getActivity(context, 0, openToday(context), PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build()
        context.getSystemService(NotificationManager::class.java).notify(id, notification)
    }

    fun openToday(context: Context): Intent =
        Intent(context, MainActivity::class.java).setAction(MainActivity.OPEN_TODAY).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
}
