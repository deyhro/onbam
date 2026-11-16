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
        String file = call.getString("file", "");
        // 기존 public/sound 경로의 파일만 서비스에 전달한다.
        if (!file.matches("[^/\\\\]+\\.(m4a|mp3)")) {
            call.reject("잘못된 음원 경로");
            return;
        }
        Intent intent = new Intent(getContext(), SleepSoundService.class)
                .putExtra("file", file)
                .putExtra("title", call.getString("title", "수면 사운드"))
                .putExtra("volume", call.getInt("volume", 40))
                .putExtra("endsAt", call.getDouble("endsAt", 0.0).longValue());
        try {
            ContextCompat.startForegroundService(getContext(), intent);
            call.resolve();
        } catch (Exception error) {
            call.reject("수면 사운드 서비스를 시작하지 못했습니다.", error);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), SleepSoundService.class));
        call.resolve();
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
