package io.github.seroneffect.gardenplaner

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalContext
import androidx.glance.LocalSize
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.appWidgetBackground
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.lazy.LazyColumn
import androidx.glance.appwidget.lazy.items
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.layout.Column
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.update
import java.time.LocalDateTime

private val SMALL = DpSize(110.dp, 40.dp)
private val LARGE = DpSize(180.dp, 110.dp)

/** "Heute fällig" on the home screen: number, frost warning and, when large enough, the tasks. A tap opens the app. */
class TodayWidget : GlanceAppWidget() {
    override val sizeMode = SizeMode.Responsive(setOf(SMALL, LARGE))

    override suspend fun provideGlance(context: Context, id: GlanceId) = provideContent {
        // Read again after every change: Glance keeps this running for a while and only redraws what changed
        val version by changes.collectAsState()
        Content(remember(version) { Shown(Store(context), LocalDateTime.now()) })
    }

    class Receiver : GlanceAppWidgetReceiver() {
        override val glanceAppWidget = TodayWidget()
    }

    companion object {
        private val changes = MutableStateFlow(0)
        fun changed() = changes.update { it + 1 }
    }
}

/** What the widget shows, read at one moment */
private class Shown(store: Store, val now: LocalDateTime) {
    val paired = store.token != null && store.problem != Problem.REVOKED
    val appTooOld = store.problem == Problem.APP_TOO_OLD
    val today = store.today
}

@Composable
private fun Content(shown: Shown) {
    val context = LocalContext.current
    val large = LocalSize.current.height >= LARGE.height
    Column(
        GlanceModifier.fillMaxSize().appWidgetBackground().background(color(R.color.background)).cornerRadius(16.dp)
            .padding(12.dp).clickable(actionStartActivity(Reminders.openToday(context))),
    ) {
        when {
            !shown.paired -> Line(context.getString(R.string.widget_pair), bold = true)
            shown.appTooOld -> Line(context.getString(R.string.widget_app_too_old), bold = true)
            shown.today == null -> Line(context.getString(R.string.widget_no_data))
            else -> Due(shown.today, shown.now, large)
        }
    }
}

@Composable
private fun Due(today: Today, now: LocalDateTime, large: Boolean) {
    val context = LocalContext.current
    val due = today.due(now)
    if (large) today.frost(now)?.let { Line(it.title, R.color.frost, bold = true, maxLines = 2) }
    Line(context.getString(R.string.widget_due, due.size), R.color.accent, bold = true, size = 16)
    if (!large) today.frost(now)?.let { Line(it.title, R.color.frost) }
    today.age(now)?.let { Line(it, R.color.muted, size = 12) }
    if (large) {
        LazyColumn(GlanceModifier.fillMaxSize().padding(top = 4.dp)) {
            items(due) { task ->
                Column(GlanceModifier.fillMaxWidth().padding(vertical = 4.dp).clickable(actionStartActivity(Reminders.openToday(context)))) {
                    Line(task.title)
                    val overdue = today.isOverdue(task, now)
                    Line(
                        if (overdue) context.getString(R.string.widget_overdue, task.place) else task.place,
                        if (overdue) R.color.overdue else R.color.muted,
                        size = 12,
                    )
                }
            }
        }
    }
}

@Composable
private fun color(id: Int) = ColorProvider(Color(LocalContext.current.getColor(id)))

@Composable
private fun Line(text: String, color: Int = R.color.ink, bold: Boolean = false, size: Int = 14, maxLines: Int = 1) = Text(
    text,
    maxLines = maxLines,
    style = TextStyle(color(color), size.sp, if (bold) FontWeight.Bold else FontWeight.Normal),
)
