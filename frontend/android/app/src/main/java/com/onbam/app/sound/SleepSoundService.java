package com.onbam.app.sound;

import com.onbam.app.alarm.AlarmService;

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
import com.getcapacitor.JSObject;
import com.onbam.app.MainActivity;
import org.json.JSONObject;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** A single MediaPlayer owns playback. Preview restoration also runs without the WebView. */
public class SleepSoundService extends Service {
    private static final String CHANNEL = "onbam_sleep_sound";
    private static final int NOTIFICATION_ID = 4702;
    private static SleepSoundService active;
    private static String lastCommand = "";
    private static final Map<String, Runnable> starts = new ConcurrentHashMap<>();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private Playback current;
    private Playback saved;
    private String status = "stopped";
    private long deadline;
    private boolean preview;

    private static final class Playback {
        String file;
        String title;
        int volume;
        long remainingMs;
        int positionMs;
        boolean paused;
    }

    private final AudioManager.OnAudioFocusChangeListener focusListener = change -> {
        if (change < 0) finishPlayback();
    };
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (player == null || deadline == 0 || !"playing".equals(status)) return;
            long remaining = remainingMs();
            if (remaining <= 0) { completePlayback(); return; }
            applyVolume();
            handler.postDelayed(this, Math.min(remaining, remaining <= 20000 ? 100 : Math.max(1, remaining - 20000)));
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
        boolean nextPreview = "preview".equals(intent.getAction());
        if (nextPreview && !preview) {
            saved = capture();
            if (saved != null) saved.paused = true;
        }
        if (!nextPreview) saved = null;
        preview = nextPreview;
        lastCommand = intent.getStringExtra("commandId");
        Playback next = new Playback();
        next.file = intent.getStringExtra("file");
        next.title = intent.getStringExtra("title");
        next.volume = Math.max(0, Math.min(100, intent.getIntExtra("volume", 40)));
        next.remainingMs = preview ? 10000 : intent.getLongExtra("durationMs", -1);
        begin(next);
        Runnable started = starts.remove(lastCommand);
        if (started != null) started.run();
        return START_NOT_STICKY;
    }

    private Playback capture() {
        if (current == null) return null;
        Playback result = new Playback();
        result.file = current.file;
        result.title = current.title;
        result.volume = current.volume;
        result.remainingMs = remainingMs();
        result.positionMs = ("playing".equals(status) || "paused".equals(status)) && player != null
                ? player.getCurrentPosition() : current.positionMs;
        result.paused = current.paused || "paused".equals(status);
        if (result.remainingMs == 0) return null;
        return result;
    }

    private void begin(Playback next) {
        releasePlayer();
        current = next;
        status = "loading";
        try {
            startForeground(NOTIFICATION_ID, notification(next.title));
            if (AlarmService.isRinging()) { finishPlayback(); return; }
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
            if (focus != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) { finishPlayback(); return; }
            MediaPlayer engine = new MediaPlayer();
            player = engine;
            engine.setAudioAttributes(attributes);
            engine.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            engine.setLooping(true);
            try (AssetFileDescriptor asset = getAssets().openFd("public/sound/" + next.file)) {
                engine.setDataSource(asset.getFileDescriptor(), asset.getStartOffset(), asset.getLength());
            }
            engine.setOnPreparedListener(prepared -> {
                if (player != prepared) return;
                if (next.positionMs > 0) {
                    prepared.setOnSeekCompleteListener(seeked -> {
                        if (player == seeked) startPrepared();
                    });
                    prepared.seekTo(next.positionMs % Math.max(1, prepared.getDuration()));
                } else startPrepared();
            });
            engine.setOnErrorListener((failed, what, extra) -> {
                Log.w("SleepSound", "Playback error: " + what + "/" + extra);
                if (player == failed) {
                    if (preview) restorePreview();
                    else finishPlayback();
                }
                return true;
            });
            engine.prepareAsync();
        } catch (Exception error) {
            Log.w("SleepSound", "Cannot play sleep sound", error);
            if (preview) restorePreview();
            else finishPlayback();
        }
    }

    private void startPrepared() {
        if (current == null || player == null) return;
        if (current.remainingMs == 0) { completePlayback(); return; }
        status = "paused";
        applyVolume();
        if (!current.paused) resumePlayback();
    }

    private long remainingMs() {
        if (current == null) return -1;
        return deadline == 0 ? current.remainingMs : Math.max(0, deadline - SystemClock.elapsedRealtime());
    }

    private void pausePlayback() {
        if (current == null) return;
        if ("playing".equals(status) && remainingMs() == 0) { completePlayback(); return; }
        current.paused = true;
        if (!"playing".equals(status)) return;
        current.remainingMs = remainingMs();
        current.positionMs = player.getCurrentPosition();
        player.pause();
        deadline = 0;
        status = "paused";
        handler.removeCallbacks(tick);
    }

    private void resumePlayback() {
        if (current == null || !"paused".equals(status)) return;
        if (current.remainingMs == 0) { completePlayback(); return; }
        current.paused = false;
        player.start();
        // Count from actual playback start, including after a paused seek restores a preview.
        deadline = current.remainingMs < 0 ? 0 : SystemClock.elapsedRealtime() + current.remainingMs;
        status = "playing";
        applyVolume();
        if (deadline != 0) handler.post(tick);
    }

    private void completePlayback() {
        if (preview) restorePreview();
        else finishPlayback();
    }

    private void restorePreview() {
        if (!preview) return;
        Playback restore = saved;
        saved = null;
        preview = false;
        if (restore == null) finishPlayback();
        else begin(restore);
    }

    public static void pauseCurrent() { if (active != null && !active.preview) active.pausePlayback(); }
    public static void resumeCurrent() { if (active != null && !active.preview) active.resumePlayback(); }
    public static void pausePreview() { if (active != null && active.preview) active.pausePlayback(); }
    public static void resumePreview() { if (active != null && active.preview) active.resumePlayback(); }
    public static void stopPreview() { if (active != null) active.restorePreview(); }
    public static void stopCurrent() { if (active != null) active.finishPlayback(); }
    public static void expectStart(String commandId, Runnable started) { starts.put(commandId, started); }
    public static void cancelStart(String commandId) { starts.remove(commandId); }

    public static JSObject state() {
        SleepSoundService service = active;
        if (service != null && "playing".equals(service.status) && service.remainingMs() == 0) service.completePlayback();
        JSObject result = new JSObject();
        Playback main = service == null ? null : service.preview ? service.saved : service.current;
        long remaining = main == null ? -1 : service.preview ? main.remainingMs : service.remainingMs();
        result.put("sound", main == null ? JSONObject.NULL : main.title);
        result.put("status", main == null ? "stopped" : service.preview ? "paused" : service.status);
        result.put("remainingMs", remaining < 0 ? JSONObject.NULL : remaining);
        result.put("previewSound", service != null && service.preview && service.current != null ? service.current.title : JSONObject.NULL);
        result.put("previewStatus", service != null && service.preview ? service.status : "stopped");
        result.put("previewRemainingMs", service != null && service.preview ? Math.max(0, service.remainingMs()) : 0);
        result.put("commandId", lastCommand);
        return result;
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
        int level = Math.max(0, Math.min(100, next));
        if (active.current != null) active.current.volume = level;
        if (active.saved != null) active.saved.volume = level;
        active.applyVolume();
    }

    private void applyVolume() {
        if (player == null || current == null || "loading".equals(status)) return;
        long remaining = remainingMs();
        float fade = preview || remaining < 0 ? 1f : Math.max(0f, Math.min(1f, remaining / 20000f));
        float level = current.volume / 100f * fade;
        player.setVolume(level, level);
    }

    private void releasePlayer() {
        handler.removeCallbacksAndMessages(null);
        deadline = 0;
        status = "stopped";
        current = null;
        if (player != null) { player.release(); player = null; }
        if (audioManager != null) {
            if (Build.VERSION.SDK_INT >= 26 && focusRequest != null) audioManager.abandonAudioFocusRequest(focusRequest);
            else audioManager.abandonAudioFocus(focusListener);
        }
        focusRequest = null;
    }

    private void finishPlayback() { saved = null; preview = false; releasePlayer(); stopForeground(true); stopSelf(); }
    @Override public void onDestroy() { saved = null; releasePlayer(); if (active == this) active = null; super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
