package com.onbam.app.alarm;

import android.app.Activity;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.onbam.app.MainActivity;

/**
 * 웹 화면(src/native/wakeAlarm.ts)에서 부르는 기상 알람 기능
 * - schedule({ hour, minute }) : 매일 그 시각에 알람
 * - cancel()                   : 매일 알람 끄기
 * - stop()                     : 울리는 알람 끄기 ('밀어서 알람 끄기')
 * - snooze({ minutes })        : 울리는 알람 끄고 N분 뒤 다시 울리기 ('5분 후 다시 알림'), 앱은 뒤로 보내 잠금 화면으로
 * - isRinging()                : 지금 울리는 중인지
 * - checkSetup()               : 알람에 필요한 허용 상태 (알림 / 전체 화면 알림 / 정확한 알람)
 * - openFullScreenSetting()    : '전체 화면 알림' 허용 화면 열기 (안드로이드 14 이상에서 꺼져 있을 때만 필요)
 * - 이벤트 'alarmRinging'      : 알람이 울려서 앱이 열렸을 때 → 웹이 기상 알람 화면으로 이동
 * - getAlarmSounds()           : 휴대폰 알람음 목록 ([{ title, uri }], 맨 앞은 '기본 알람음' uri "")
 * - getAlarmSound() / setAlarmSound({ uri }) : 고른 알람음을 이 기기에만 저장 (빈 값 = 기본 알람음)
 * - previewAlarmSound({ uri }) / stopAlarmPreview() : 알람음 10초 미리 듣기
 */
@CapacitorPlugin(name = "WakeAlarm")
public class WakeAlarmPlugin extends Plugin {
    private static final String PREFS = "onbam_wake_alarm";
    private static final String KEY_SOUND = "sound_uri";
    private static final long PREVIEW_MS = 10_000L;

    private static MediaPlayer previewPlayer;
    private static final Handler previewHandler = new Handler(Looper.getMainLooper());
    private static final Runnable stopPreviewLater = WakeAlarmPlugin::stopPreviewPlayer;

    /** 저장된 알람음 주소 (빈 문자열 = 기본 알람음). AlarmService 가 울릴 때 읽음 */
    static String savedSoundUri(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_SOUND, "");
    }

    @PluginMethod
    public void getAlarmSounds(PluginCall call) {
        JSArray list = new JSArray();
        JSObject basic = new JSObject();
        basic.put("title", "기본 알람음");
        basic.put("uri", "");
        list.put(basic);

        // 휴대폰에 들어 있는 알람음을 개수와 상관없이 전부 읽음
        RingtoneManager manager = new RingtoneManager(getContext());
        manager.setType(RingtoneManager.TYPE_ALARM);
        try (Cursor cursor = manager.getCursor()) {
            while (cursor.moveToNext()) {
                JSObject item = new JSObject();
                item.put("title", cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX));
                item.put("uri", manager.getRingtoneUri(cursor.getPosition()).toString());
                list.put(item);
            }
        }

        JSObject ret = new JSObject();
        ret.put("sounds", list);
        call.resolve(ret);
    }

    @PluginMethod
    public void getAlarmSound(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("uri", savedSoundUri(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void setAlarmSound(PluginCall call) {
        String uri = call.getString("uri", "");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_SOUND, uri).apply();
        call.resolve();
    }

    @PluginMethod
    public void previewAlarmSound(PluginCall call) {
        String uri = call.getString("uri", "");
        stopPreviewPlayer();
        Uri target = uri.isEmpty() ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM) : Uri.parse(uri);
        try {
            previewPlayer = new MediaPlayer();
            previewPlayer.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            previewPlayer.setDataSource(getContext(), target);
            previewPlayer.prepare();
            previewPlayer.start();
            previewHandler.postDelayed(stopPreviewLater, PREVIEW_MS);
            call.resolve();
        } catch (Exception e) {
            stopPreviewPlayer();
            call.reject("이 알람음은 들을 수 없어요");
        }
    }

    @PluginMethod
    public void stopAlarmPreview(PluginCall call) {
        stopPreviewPlayer();
        call.resolve();
    }

    private static void stopPreviewPlayer() {
        previewHandler.removeCallbacks(stopPreviewLater);
        if (previewPlayer != null) {
            try {
                previewPlayer.stop();
            } catch (IllegalStateException ignored) {
            }
            previewPlayer.release();
            previewPlayer = null;
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent != null && intent.getBooleanExtra(AlarmService.EXTRA_WAKE_ALARM, false)) {
            notifyListeners("alarmRinging", new JSObject(), true);
        }
        if (intent != null && intent.getBooleanExtra(BedReminderNotification.EXTRA_TAP, false)) {
            notifyListeners("bedReminderTapped", new JSObject(), true);
        }
    }

    @PluginMethod
    public void schedule(PluginCall call) {
        schedule(call, false);
    }

    @PluginMethod
    public void scheduleBedReminder(PluginCall call) {
        schedule(call, true);
    }

    private void schedule(PluginCall call, boolean bed) {
        Integer hour = call.getInt("hour");
        Integer minute = call.getInt("minute");
        if (hour == null || minute == null || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
            call.reject("hour(0~23), minute(0~59) 가 필요해요");
            return;
        }
        // 요일별 시간 7칸: 각 칸은 "HH:MM" 또는 null (null = 그 요일은 울리지 않음)
        com.getcapacitor.JSArray days = call.getArray("weekdays");
        if (days != null) {
            if (days.length() != 7) { call.reject("요일별 시간 7개가 필요해요"); return; }
            for (int i = 0; i < 7; i++) {
                if (days.isNull(i)) continue;
                if (!days.optString(i).matches("([01]\\d|2[0-3]):[0-5]\\d")) { call.reject("잘못된 기상 시간"); return; }
            }
        }
        String weekdays = days == null ? null : days.toString();
        if (bed) {
            String wake = call.getString("wake");
            com.getcapacitor.JSArray wakeDays = call.getArray("wakeWeekdays");
            if (wake == null || !wake.matches("([01]\\d|2[0-3]):[0-5]\\d")) { call.reject("기상 시간이 필요해요"); return; }
            if (wakeDays != null) {
                if (wakeDays.length() != 7) { call.reject("요일별 기상 시간 7개가 필요해요"); return; }
                for (int i = 0; i < 7; i++) {
                    if (wakeDays.isNull(i)) continue; // null = 그 요일은 울리지 않음
                    if (!wakeDays.optString(i).matches("([01]\\d|2[0-3]):[0-5]\\d")) { call.reject("잘못된 기상 시간"); return; }
                }
            }
            AlarmScheduler.scheduleBed(getContext(), call.getBoolean("enabled", false), hour, minute, weekdays,
                    wake, wakeDays == null ? null : wakeDays.toString());
        } else AlarmScheduler.scheduleDaily(getContext(), hour, minute, weekdays);
        call.resolve();
    }

    @PluginMethod
    public void consumeBedReminderTap(PluginCall call) {
        Intent intent = getActivity().getIntent();
        boolean tapped = intent != null && intent.getBooleanExtra(BedReminderNotification.EXTRA_TAP, false);
        if (intent != null) intent.removeExtra(BedReminderNotification.EXTRA_TAP);
        JSObject result = new JSObject();
        result.put("tapped", tapped);
        call.resolve(result);
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        AlarmScheduler.cancelDaily(getContext());
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        AlarmScheduler.cancelSnooze(getContext());
        AlarmService.stop(getContext());
        releaseLockScreen();
        call.resolve();
    }

    @PluginMethod
    public void snooze(PluginCall call) {
        int minutes = call.getInt("minutes", 5);
        AlarmService.stop(getContext());
        AlarmScheduler.scheduleSnooze(getContext(), minutes);
        releaseLockScreen();
        Activity activity = getActivity();
        if (activity != null) activity.runOnUiThread(() -> activity.moveTaskToBack(true));
        call.resolve();
    }

    @PluginMethod
    public void isRinging(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ringing", AlarmService.isRinging());
        call.resolve(ret);
    }

    @PluginMethod
    public void checkSetup(PluginCall call) {
        Context context = getContext();
        JSObject ret = new JSObject();
        ret.put("notifications", NotificationManagerCompat.from(context).areNotificationsEnabled());
        ret.put("fullScreen", canUseFullScreen(context));
        ret.put("exactAlarm", AlarmScheduler.canScheduleExact(context));
        call.resolve(ret);
    }

    @PluginMethod
    public void openFullScreenSetting(PluginCall call) {
        Context context = getContext();
        if (Build.VERSION.SDK_INT >= 34 && !canUseFullScreen(context)) {
            Intent intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT)
                    .setData(Uri.parse("package:" + context.getPackageName()))
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                context.startActivity(intent);
            } catch (Exception e) {
                call.reject("설정 화면을 열 수 없어요");
                return;
            }
        }
        call.resolve();
    }

    private static boolean canUseFullScreen(Context context) {
        if (Build.VERSION.SDK_INT < 34) return true; // 안드로이드 13 이하는 따로 허용할 필요 없음
        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm.canUseFullScreenIntent();
    }

    /** 알람이 끝나면 잠금 화면 위에 앱을 띄우던 설정을 되돌림 */
    private void releaseLockScreen() {
        Activity activity = getActivity();
        if (activity instanceof MainActivity) {
            activity.runOnUiThread(() -> ((MainActivity) activity).showOverLockScreen(false));
        }
    }
}
