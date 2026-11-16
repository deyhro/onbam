package com.onbam.app.sound;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;
import com.onbam.app.MainActivity;

/** WebView와 독립적으로 재생하며, 기존 타이머의 종료 시각을 전달받는다. */
public class SleepSoundService extends Service {
    private static final String CHANNEL = "onbam_sleep_sound";
    private static final int NOTIFICATION_ID = 4702;
    private static SleepSoundService active;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private int volume = 40;
    private long deadline;
    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> {
        if (change < 0) finishPlayback();
    };
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (player == null || deadline == 0) return;
            long remaining = deadline - SystemClock.elapsedRealtime();
            if (remaining <= 0) { finishPlayback(); return; }
            applyVolume();
            handler.postDelayed(this, Math.min(remaining, remaining <= 5000 ? 100 : Math.max(1, remaining - 5000)));
        }
    };

    @Override public void onCreate() {
        super.onCreate();
        active = this;
        audioManager = (AudioManager) getSystemService(AUDIO_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "수면 사운드", NotificationManager.IMPORTANCE_LOW);
            channel.setSound(null, null);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || "stop".equals(intent.getAction())) {
            finishPlayback();
            return START_NOT_STICKY;
        }
        releasePlayer();
        startForeground(NOTIFICATION_ID, notification(intent.getStringExtra("title")));
        volume = Math.max(0, Math.min(100, intent.getIntExtra("volume", 40)));
        long endsAt = intent.getLongExtra("endsAt", 0);
        deadline = endsAt == 0 ? 0 : SystemClock.elapsedRealtime() + Math.max(0, endsAt - System.currentTimeMillis());
        if (endsAt != 0 && endsAt <= System.currentTimeMillis()) {
            finishPlayback();
            return START_NOT_STICKY;
        }
        try {
            AudioAttributes attributes = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
            int focus;
            if (Build.VERSION.SDK_INT >= 26) {
                focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attributes).setOnAudioFocusChangeListener(focusListener, handler).build();
                focus = audioManager.requestAudioFocus(focusRequest);
            } else {
                focus = audioManager.requestAudioFocus(focusListener, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }
            if (focus != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { finishPlayback(); return START_NOT_STICKY; }
            MediaPlayer next = new MediaPlayer();
            player = next;
            next.setAudioAttributes(attributes);
            next.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            next.setLooping(true);
            try (AssetFileDescriptor asset = getAssets().openFd("public/sound/" + intent.getStringExtra("file"))) {
                next.setDataSource(asset.getFileDescriptor(), asset.getStartOffset(), asset.getLength());
            }
            next.setOnPreparedListener(prepared -> {
                if (player != prepared) return;
                if (deadline != 0 && SystemClock.elapsedRealtime() >= deadline) { finishPlayback(); return; }
                applyVolume();
                prepared.start();
                if (deadline != 0) handler.post(tick);
            });
            next.setOnErrorListener((failed, what, extra) -> {
                Log.w("SleepSound", "Playback error: " + what + "/" + extra);
                if (player == failed) finishPlayback();
                return true;
            });
            next.prepareAsync();
        } catch (Exception error) {
            Log.w("SleepSound", "Cannot play sleep sound", error);
            finishPlayback();
        }
        // OS에 의해 종료된 세션을 재시작하거나 타이머를 초기화하지 않는다.
        return START_NOT_STICKY;
    }

    private Notification notification(String title) {
        PendingIntent open = PendingIntent.getActivity(this, 4702, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent stop = PendingIntent.getService(this, 4703, new Intent(this, SleepSoundService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
        return builder.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("ONBAM 수면 사운드")
                .setContentText(title).setContentIntent(open).setOngoing(true)
                .addAction(new Notification.Action.Builder(android.R.drawable.ic_media_pause, "끄기", stop).build()).build();
    }

    public static void setCurrentVolume(int next) {
        if (active == null) return;
        active.volume = Math.max(0, Math.min(100, next));
        active.applyVolume();
    }

    private void applyVolume() {
        if (player == null) return;
        float fade = deadline == 0 ? 1f : Math.max(0f, Math.min(1f, (deadline - SystemClock.elapsedRealtime()) / 5000f));
        float level = volume / 100f * fade;
        player.setVolume(level, level);
    }

    private void releasePlayer() {
        handler.removeCallbacksAndMessages(null);
        deadline = 0;
        if (player != null) { player.release(); player = null; }
        if (audioManager != null) {
            if (Build.VERSION.SDK_INT >= 26 && focusRequest != null) audioManager.abandonAudioFocusRequest(focusRequest);
            else audioManager.abandonAudioFocus(focusListener);
        }
        focusRequest = null;
    }

    private void finishPlayback() { releasePlayer(); stopForeground(true); stopSelf(); }
    @Override public void onDestroy() { releasePlayer(); if (active == this) active = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
