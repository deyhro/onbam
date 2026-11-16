package com.onbam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import com.getcapacitor.BridgeActivity;
import com.onbam.app.alarm.AlarmService;
import com.onbam.app.alarm.WakeAlarmPlugin;
import com.onbam.app.sound.SleepSoundPlugin;

/**
 * 앱 화면 (웹 화면을 담는 커패시터 기본 화면)
 * - 기상 알람 플러그인(WakeAlarmPlugin) 등록
 * - 기상 알람으로 열리면 잠금 화면 위에 화면을 켜서 띄움 (알람을 끄거나 다시 알림을 누르면 원래대로)
 */
public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WakeAlarmPlugin.class);
        registerPlugin(SleepSoundPlugin.class);
        super.onCreate(savedInstanceState);
        applyAlarmIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        applyAlarmIntent(intent);
    }

    private void applyAlarmIntent(Intent intent) {
        boolean fromAlarm = intent != null && intent.getBooleanExtra(AlarmService.EXTRA_WAKE_ALARM, false);
        if (fromAlarm || AlarmService.isRinging()) showOverLockScreen(true);
    }

    /** 잠금 화면 위에 보이기 + 화면 켜기 (알람이 울리는 동안만) */
    public void showOverLockScreen(boolean on) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(on);
            setTurnScreenOn(on);
        } else {
            int flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON;
            if (on) getWindow().addFlags(flags);
            else getWindow().clearFlags(flags);
        }
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
