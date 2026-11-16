package com.onbam.app.alarm;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import com.onbam.app.MainActivity;

import java.util.Calendar;

/**
 * 기상 알람 예약 (AlarmManager.setAlarmClock)
 * - setAlarmClock: 시계 앱 알람과 같은 방식. 절전(Doze) 중에도 정확한 시각에 울리고 상태바에 알람 아이콘이 표시됨
 * - 매일 알람: 사용자가 정한 기상 시각 (SharedPreferences 에 저장 → 재부팅·앱 업데이트 후 BootReceiver 가 다시 예약)
 * - 다시 알림(스누즈): 지금부터 N분 뒤 한 번
 * - 정확한 알람 권한은 USE_EXACT_ALARM(안드로이드 13+, 사용자에게 묻지 않음)과
 *   SCHEDULE_EXACT_ALARM(안드로이드 12, 설치 시 기본 허용)으로 받음
 */
public final class AlarmScheduler {
    static final String PREFS = "onbam_wake_alarm";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_HOUR = "hour";
    private static final String KEY_MINUTE = "minute";

    static final String ACTION_DAILY = "com.onbam.app.alarm.DAILY";
    static final String ACTION_SNOOZE = "com.onbam.app.alarm.SNOOZE";
    private static final int REQUEST_DAILY = 7001;
    private static final int REQUEST_SNOOZE = 7002;
    private static final int REQUEST_SHOW = 7003;

    private AlarmScheduler() {}

    /** 매일 hour:minute 에 울리도록 저장하고 다음 알람 예약 */
    public static void scheduleDaily(Context context, int hour, int minute) {
        prefs(context).edit().putBoolean(KEY_ENABLED, true).putInt(KEY_HOUR, hour).putInt(KEY_MINUTE, minute).apply();
        setAlarm(context, nextTrigger(hour, minute), ACTION_DAILY, REQUEST_DAILY);
    }

    /** 매일 알람 끄기 (다시 알림 예약도 함께 취소) */
    public static void cancelDaily(Context context) {
        prefs(context).edit().putBoolean(KEY_ENABLED, false).apply();
        alarmManager(context).cancel(operation(context, ACTION_DAILY, REQUEST_DAILY));
        cancelSnooze(context);
    }

    /** 저장된 매일 알람을 다시 예약 (재부팅·앱 업데이트·알람이 울린 직후) */
    public static void rescheduleDaily(Context context) {
        SharedPreferences p = prefs(context);
        if (!p.getBoolean(KEY_ENABLED, false)) return;
        setAlarm(context, nextTrigger(p.getInt(KEY_HOUR, 7), p.getInt(KEY_MINUTE, 0)), ACTION_DAILY, REQUEST_DAILY);
    }

    /** 지금부터 minutes 분 뒤 한 번 울리기 */
    public static void scheduleSnooze(Context context, int minutes) {
        setAlarm(context, System.currentTimeMillis() + minutes * 60_000L, ACTION_SNOOZE, REQUEST_SNOOZE);
    }

    public static void cancelSnooze(Context context) {
        alarmManager(context).cancel(operation(context, ACTION_SNOOZE, REQUEST_SNOOZE));
    }

    public static boolean canScheduleExact(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager(context).canScheduleExactAlarms();
    }

    private static void setAlarm(Context context, long triggerAt, String action, int requestCode) {
        AlarmManager am = alarmManager(context);
        PendingIntent op = operation(context, action, requestCode);
        if (canScheduleExact(context)) {
            // 상태바 알람 아이콘을 눌렀을 때 열 화면
            Intent show = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            PendingIntent showPi = PendingIntent.getActivity(context, REQUEST_SHOW, show, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, showPi), op);
        } else {
            // 정확한 알람 권한이 꺼져 있으면 조금 늦을 수 있는 방식으로라도 예약
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, op);
        }
    }

    private static PendingIntent operation(Context context, String action, int requestCode) {
        Intent intent = new Intent(context, AlarmReceiver.class).setAction(action);
        return PendingIntent.getBroadcast(context, requestCode, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** 다음 hour:minute (이미 지났으면 내일) */
    private static long nextTrigger(int hour, int minute) {
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, hour);
        c.set(Calendar.MINUTE, minute);
        c.set(Calendar.SECOND, 0);
        c.set(Calendar.MILLISECOND, 0);
        if (c.getTimeInMillis() <= System.currentTimeMillis() + 1000) c.add(Calendar.DAY_OF_YEAR, 1);
        return c.getTimeInMillis();
    }

    private static AlarmManager alarmManager(Context context) {
        return (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }
}
