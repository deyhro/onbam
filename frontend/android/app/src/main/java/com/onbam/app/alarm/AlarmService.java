package com.onbam.app.alarm;

import com.onbam.app.sound.SleepSoundService;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

import com.onbam.app.MainActivity;

/**
 * 기상 알람이 울리는 동안 실행되는 포그라운드 서비스
 * - 알람음(휴대폰 기본 알람 소리)을 반복 재생 + 진동
 * - 전체 화면 알림(fullScreenIntent): 잠금 화면이거나 화면이 꺼져 있으면 앱의 기상 알람 화면을 바로 띄움
 *   (화면을 쓰는 중이면 상단에 알람 알림이 뜨고, 누르면 기상 알람 화면)
 * - '밀어서 알람 끄기' / '5분 후 다시 알림' → WakeAlarmPlugin 이 ACTION_STOP 으로 멈춤
 * - 아무도 끄지 않으면 10분 뒤 저절로 멈춤
 */
public class AlarmService extends Service {
    static final String ACTION_START = "com.onbam.app.alarm.START";
    static final String ACTION_STOP = "com.onbam.app.alarm.STOP";
    /** MainActivity 가 이 값이 있는 인텐트로 열리면 잠금 화면 위에 기상 알람 화면을 띄움 */
    public static final String EXTRA_WAKE_ALARM = "onbam_wake_alarm";

    private static final String CHANNEL_ID = "onbam_wake_alarm";
    private static final int NOTIFICATION_ID = 7100;
    private static final long AUTO_STOP_MS = 10 * 60_000L;

    private static volatile boolean ringing = false;

    private MediaPlayer player;
    private Vibrator vibrator;
    private PowerManager.WakeLock wakeLock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable autoStop = this::stopRinging;

    /** 지금 알람이 울리는 중인지 (앱이 열릴 때 기상 알람 화면으로 갈지 판단) */
    public static boolean isRinging() {
        return ringing;
    }

    /** 앱(WakeAlarmPlugin)에서 알람 멈추기 */
    public static void stop(Context context) {
        if (!ringing) return;
        context.startService(new Intent(context, AlarmService.class).setAction(ACTION_STOP));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopRinging();
            return START_NOT_STICKY;
        }
        startRinging();
        return START_NOT_STICKY;
    }

    private void startRinging() {
        ringing = true;
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0;
        ServiceCompat.startForeground(this, NOTIFICATION_ID, buildNotification(), type);

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "onbam:wakeAlarm");
        wakeLock.acquire(AUTO_STOP_MS + 5_000L);

        SleepSoundService.stopCurrent();
        playSound();
        vibrate();

        // 화면이 켜진 채 사용 중이어도 기상 알람 화면이 뜨도록 직접 열기 (실패해도 전체 화면 알림이 대신 띄움)
        try {
            startActivity(alarmActivityIntent());
        } catch (Exception ignored) {
            // 백그라운드에서 화면을 열 수 없는 경우 → 알림으로 대신
        }

        handler.removeCallbacks(autoStop);
        handler.postDelayed(autoStop, AUTO_STOP_MS);
    }

    private void stopRinging() {
        ringing = false;
        handler.removeCallbacks(autoStop);
        if (player != null) {
            try {
                player.stop();
            } catch (IllegalStateException ignored) {
            }
            player.release();
            player = null;
        }
        if (vibrator != null) {
            vibrator.cancel();
            vibrator = null;
        }
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    private void playSound() {
        // 사용자가 고른 알람음이 있으면 그것을 먼저 쓰고, 안 되면 휴대폰 기본 알람음
        String saved = WakeAlarmPlugin.savedSoundUri(this);
        if (!saved.isEmpty() && startPlayer(Uri.parse(saved))) return;
        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (uri != null) startPlayer(uri);
    }

    private boolean startPlayer(Uri uri) {
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM) // 알람 음량으로 재생 (무음·진동 모드에서도 울림)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build());
            player.setDataSource(this, uri);
            player.setLooping(true);
            player.prepare();
            player.start();
            return true;
        } catch (Exception e) {
            if (player != null) player.release();
            player = null;
            return false;
        }
    }

    private void vibrate() {
        vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (vibrator == null || !vibrator.hasVibrator()) return;
        long[] pattern = {0, 800, 800};
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
        } else {
            vibrator.vibrate(pattern, 0);
        }
    }

    private Intent alarmActivityIntent() {
        return new Intent(this, MainActivity.class)
                .putExtra(EXTRA_WAKE_ALARM, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }

    private Notification buildNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "기상 알람", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("정한 기상 시간에 울리는 알람");
            channel.setSound(null, null); // 소리는 서비스가 직접 재생
            channel.enableVibration(false); // 진동도 서비스가 직접
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setBypassDnd(true);
            nm.createNotificationChannel(channel);
        }
        PendingIntent open = PendingIntent.getActivity(this, 7101, alarmActivityIntent(),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("ONBAM") // 앱 밖에서는 앱 이름으로 (토리 이름은 앱 안 화면에서만)
                .setContentText("기상 알람이 울리고 있어요. 눌러서 알람을 꺼 주세요")
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(open)
                .setFullScreenIntent(open, true) // 잠금 화면·꺼진 화면에서 기상 알람 화면을 바로 띄움
                .build();
    }

    @Override
    public void onDestroy() {
        if (ringing) stopRinging();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
