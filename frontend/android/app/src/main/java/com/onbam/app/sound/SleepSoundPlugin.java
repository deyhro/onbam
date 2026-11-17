package com.onbam.app.sound;

import android.content.Intent;
import android.os.Handler;
import android.os.Looper;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "SleepSound")
public class SleepSoundPlugin extends Plugin {
    @PluginMethod
    public void play(PluginCall call) {
        start(call, false);
    }

    @PluginMethod
    public void preview(PluginCall call) {
        start(call, true);
    }

    private void start(PluginCall call, boolean preview) {
        String file = call.getString("file", "");
        // 기존 public/sound 경로의 파일만 서비스에 전달한다.
        if (!file.matches("[^/\\\\]+\\.(m4a|mp3)")) {
            call.reject("잘못된 음원 경로");
            return;
        }
        String commandId = call.getString("commandId", "");
        Intent intent = new Intent(getContext(), SleepSoundService.class)
                .setAction(preview ? "preview" : "play")
                .putExtra("file", file)
                .putExtra("title", call.getString("title", "수면 사운드"))
                .putExtra("volume", call.getInt("volume", 40))
                .putExtra("durationMs", call.getDouble("durationMs", -1.0).longValue())
                .putExtra("commandId", commandId);
        try {
            SleepSoundService.expectStart(commandId, call::resolve);
            ContextCompat.startForegroundService(getContext(), intent);
        } catch (Exception error) {
            SleepSoundService.cancelStart(commandId);
            call.reject("수면 사운드 서비스를 시작하지 못했습니다.", error);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> {
            SleepSoundService.stopCurrent();
            getContext().stopService(new Intent(getContext(), SleepSoundService.class));
            call.resolve();
        });
    }

    @PluginMethod
    public void pause(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> { SleepSoundService.pauseCurrent(); call.resolve(); });
    }

    @PluginMethod
    public void resume(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> { SleepSoundService.resumeCurrent(); call.resolve(); });
    }

    @PluginMethod
    public void stopPreview(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> { SleepSoundService.stopPreview(); call.resolve(); });
    }

    @PluginMethod
    public void pausePreview(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> { SleepSoundService.pausePreview(); call.resolve(); });
    }

    @PluginMethod
    public void resumePreview(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> { SleepSoundService.resumePreview(); call.resolve(); });
    }

    @PluginMethod
    public void getState(PluginCall call) {
        new Handler(Looper.getMainLooper()).post(() -> call.resolve(SleepSoundService.state()));
    }

    @PluginMethod
    public void setVolume(PluginCall call) {
        final int volume = call.getInt("volume", 40);
        new Handler(Looper.getMainLooper()).post(() -> {
            SleepSoundService.setCurrentVolume(volume);
            call.resolve();
        });
    }
}
