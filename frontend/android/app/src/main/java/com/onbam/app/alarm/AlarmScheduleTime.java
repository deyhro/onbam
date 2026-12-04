package com.onbam.app.alarm;

import java.util.Calendar;
import java.util.TimeZone;

/**
 * Both arrays are Monday-first and indexed by the date of waking, in Korea time.
 * null 칸 = 그 요일은 울리지 않음 (고르지 않은 요일). 울릴 요일이 없으면 Long.MAX_VALUE
 */
public final class AlarmScheduleTime {
    private AlarmScheduleTime() {}

    public static long next(String[] bedTimes, String[] wakeTimes, boolean reminder, long now) {
        long earliest = Long.MAX_VALUE;
        for (int offset = 0; offset <= 9; offset++) {
            Calendar day = Calendar.getInstance(TimeZone.getTimeZone("Asia/Seoul"));
            day.setTimeInMillis(now);
            day.add(Calendar.DAY_OF_YEAR, offset);
            int index = (day.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            // 고르지 않은 요일(null)은 건너뜀 (취침 알림은 그 요일 기상 기준이라 둘 중 하나라도 null 이면 건너뜀)
            if (wakeTimes[index] == null || (reminder && bedTimes[index] == null)) continue;
            String[] wake = wakeTimes[index].split(":");
            String[] clock = reminder ? bedTimes[index].split(":") : wake;
            if (reminder && minutes(clock) > minutes(wake)) day.add(Calendar.DAY_OF_YEAR, -1);
            day.set(Calendar.HOUR_OF_DAY, Integer.parseInt(clock[0]));
            day.set(Calendar.MINUTE, Integer.parseInt(clock[1]));
            day.set(Calendar.SECOND, 0);
            day.set(Calendar.MILLISECOND, 0);
            if (reminder) day.add(Calendar.MINUTE, -30);
            if (day.getTimeInMillis() > now) earliest = Math.min(earliest, day.getTimeInMillis());
        }
        return earliest;
    }

    private static int minutes(String[] clock) {
        return Integer.parseInt(clock[0]) * 60 + Integer.parseInt(clock[1]);
    }
}
