package com.onbam.app.alarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.onbam.app.MainActivity;
import java.util.Arrays;
import java.util.Locale;
import org.json.JSONArray;

/** One pending occurrence per channel. Receivers evaluate exceptions before delivery. */
public final class AlarmScheduler {
    static final String PREFS = "onbam_wake_alarm";
    static final String BED_PREFS = "onbam_bed_reminder";
    static final String ACTION_DAILY = "com.onbam.app.alarm.DAILY";
    static final String ACTION_BED = "com.onbam.app.alarm.BED";
    static final String ACTION_SNOOZE = "com.onbam.app.alarm.SNOOZE";
    private static final int REQUEST_DAILY = 7001;
    private static final int REQUEST_SNOOZE = 7002;
    private static final int REQUEST_SHOW = 7003;
    private static final int REQUEST_BED = 7004;

    private AlarmScheduler() {}

    public static synchronized void scheduleDaily(Context context, int hour, int minute, String weekdays,
            boolean skipHolidays, String skipToken) {
        save(context, false, true, hour, minute, weekdays, skipHolidays, skipToken, null, null);
    }

    public static synchronized void scheduleBed(Context context, boolean enabled, int hour, int minute,
            String weekdays, boolean skipHolidays, String skipToken, String wake, String wakeWeekdays) {
        save(context, true, enabled, hour, minute, weekdays, skipHolidays, skipToken, wake, wakeWeekdays);
    }

    private static void save(Context context, boolean bed, boolean enabled, int hour, int minute,
            String weekdays, boolean skipHolidays, String skipToken, String wake, String wakeWeekdays) {
        SharedPreferences.Editor editor = preferences(context, bed).edit().putBoolean("enabled", enabled)
                .putInt("hour", hour).putInt("minute", minute).putString("weekdays", weekdays);
        AlarmExceptions.save(editor, skipHolidays, skipToken);
        if (bed) {
            String[] clock = wake.split(":");
            editor.putInt("wakeHour", Integer.parseInt(clock[0])).putInt("wakeMinute", Integer.parseInt(clock[1]))
                    .putString("wakeWeekdays", wakeWeekdays);
        }
        editor.commit();
        reschedule(context, bed);
    }

    public static synchronized void cancelDaily(Context context) {
        prefs(context).edit().putBoolean("enabled", false).commit();
        reschedule(context, false);
        cancelSnooze(context);
    }

    public static synchronized void rescheduleDaily(Context context) { reschedule(context, false); }
    public static synchronized void rescheduleBed(Context context) { reschedule(context, true); }

    private static void reschedule(Context context, boolean bed) {
        SharedPreferences p = preferences(context, bed);
        String action = bed ? ACTION_BED : ACTION_DAILY;
        int request = bed ? REQUEST_BED : REQUEST_DAILY;
        if (!p.getBoolean("enabled", false)) {
            p.edit().remove("nextTrigger").commit();
            alarmManager(context).cancel(operation(context, action, request, 0));
            return;
        }
        String[] times = readTimes(p, "weekdays", p.getInt("hour", bed ? 23 : 7), p.getInt("minute", 0));
        String[] wakeTimes = times;
        if (bed) {
            // Existing native schedules may predate the companion wake-time fields.
            SharedPreferences wakePrefs = prefs(context);
            wakeTimes = p.contains("wakeHour")
                    ? readTimes(p, "wakeWeekdays", p.getInt("wakeHour", 7), p.getInt("wakeMinute", 0))
                    : readTimes(wakePrefs, "weekdays", wakePrefs.getInt("hour", 7), wakePrefs.getInt("minute", 0));
        }
        long now = Math.max(System.currentTimeMillis(), p.getLong("lastOccurrence", 0));
        long trigger = AlarmScheduleTime.next(bed ? times : null, wakeTimes, bed, now);
        p.edit().putLong("nextTrigger", trigger).commit();
        setAlarm(context, trigger, action, request, bed);
    }

    private static String[] readTimes(SharedPreferences p, String key, int hour, int minute) {
        String fallback = String.format(Locale.ROOT, "%02d:%02d", hour, minute);
        String[] times = new String[7];
        Arrays.fill(times, fallback);
        String saved = p.getString(key, null);
        try {
            if (saved != null) {
                JSONArray days = new JSONArray(saved);
                for (int i = 0; i < 7; i++) times[i] = days.getString(i);
            }
        } catch (Exception error) {
            Arrays.fill(times, fallback);
        }
        return times;
    }

    /** Ignore canceled/stale broadcasts and consume a skip exactly once at its occurrence. */
    static synchronized boolean receive(Context context, boolean bed, long occurrence) {
        SharedPreferences p = preferences(context, bed);
        if (!p.getBoolean("enabled", false) || occurrence == 0 || occurrence != p.getLong("nextTrigger", 0)) return false;
        boolean suppressed = AlarmExceptions.suppress(context, p, System.currentTimeMillis());
        p.edit().putLong("lastOccurrence", occurrence).commit();
        reschedule(context, bed);
        return !suppressed;
    }

    public static void scheduleSnooze(Context context, int minutes) {
        setAlarm(context, System.currentTimeMillis() + minutes * 60_000L, ACTION_SNOOZE, REQUEST_SNOOZE, false);
    }

    public static void cancelSnooze(Context context) {
        alarmManager(context).cancel(operation(context, ACTION_SNOOZE, REQUEST_SNOOZE, 0));
    }

    public static boolean canScheduleExact(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager(context).canScheduleExactAlarms();
    }

    private static void setAlarm(Context context, long trigger, String action, int requestCode, boolean bed) {
        AlarmManager manager = alarmManager(context);
        PendingIntent op = operation(context, action, requestCode, trigger);
        if (!canScheduleExact(context)) {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, op);
        } else if (bed) {
            manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, op);
        } else {
            Intent show = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent showPi = PendingIntent.getActivity(context, REQUEST_SHOW, show, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            manager.setAlarmClock(new AlarmManager.AlarmClockInfo(trigger, showPi), op);
        }
    }

    private static PendingIntent operation(Context context, String action, int requestCode, long occurrence) {
        Intent intent = new Intent(context, AlarmReceiver.class).setAction(action).putExtra("occurrence", occurrence);
        return PendingIntent.getBroadcast(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static AlarmManager alarmManager(Context context) { return (AlarmManager) context.getSystemService(Context.ALARM_SERVICE); }
    static SharedPreferences prefs(Context context) { return preferences(context, false); }
    static SharedPreferences preferences(Context context, boolean bed) {
        return context.getSharedPreferences(bed ? BED_PREFS : PREFS, Context.MODE_PRIVATE);
    }
}
