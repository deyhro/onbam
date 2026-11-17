package com.onbam.app.alarm;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import androidx.core.content.ContextCompat;

/**
 * 예약한 기상 알람 시각이 되면 호출됨 (AlarmScheduler 가 setAlarmClock 으로 예약)
 * - 알람 소리·전체 화면 알림을 맡는 AlarmService 를 포그라운드로 시작
 * - 매일 알람이면 내일 같은 시각으로 다시 예약
 */
public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (AlarmScheduler.ACTION_DAILY.equals(intent.getAction())) {
            if (!AlarmScheduler.receive(context, false, intent.getLongExtra("occurrence", 0))) return;
        } else if (AlarmScheduler.ACTION_BED.equals(intent.getAction())) {
            if (AlarmScheduler.receive(context, true, intent.getLongExtra("occurrence", 0))) BedReminderNotification.show(context);
            return;
        } else if (!AlarmScheduler.ACTION_SNOOZE.equals(intent.getAction())) {
            return;
        }
        Intent service = new Intent(context, AlarmService.class).setAction(AlarmService.ACTION_START);
        ContextCompat.startForegroundService(context, service);
    }
}
