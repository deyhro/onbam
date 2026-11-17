package com.onbam.app.alarm;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import com.onbam.app.MainActivity;
import com.onbam.app.R;

final class BedReminderNotification {
    static final String EXTRA_TAP = "onbam_bed_reminder_tap";
    private static final String CHANNEL = "onbam_bed_reminder";

    private BedReminderNotification() {}

    static void show(Context context) {
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26) manager.createNotificationChannel(new NotificationChannel(CHANNEL, "취침 준비 알림", NotificationManager.IMPORTANCE_DEFAULT));
        Intent intent = new Intent(context, MainActivity.class).putExtra(EXTRA_TAP, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 7005, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL)
                .setSmallIcon(R.mipmap.ic_launcher).setContentTitle("ONBAM")
                .setContentText("곧 잘 시간이에요 🌙 취침 전 루틴으로 포근하게 준비해 볼까요?")
                .setContentIntent(tap).setAutoCancel(true);
        NotificationManagerCompat.from(context).notify(1001, builder.build());
    }
}
