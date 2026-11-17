package com.onbam.app.alarm;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Calendar;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

final class AlarmExceptions {
    private static JSONObject holidayData;

    private AlarmExceptions() {}

    static void save(SharedPreferences.Editor editor, boolean skipHolidays, String skipToken) {
        editor.putBoolean("skipHolidays", skipHolidays).putString("skipToken", skipToken);
    }

    static boolean suppress(Context context, SharedPreferences prefs, long occurrence) {
        if (prefs.getBoolean("skipHolidays", false)) {
            Boolean holiday = holiday(context, occurrence);
            if (Boolean.TRUE.equals(holiday)) return true;
            if (holiday == null) Log.w("ONBAM", "Public holiday data unavailable for occurrence " + occurrence);
        }
        String token = prefs.getString("skipToken", "");
        boolean skipOnce = !token.isEmpty() && !token.equals(prefs.getString("consumedToken", ""));
        // Only an otherwise eligible occurrence consumes the independent one-time skip.
        if (skipOnce) prefs.edit().putString("consumedToken", token).commit();
        return skipOnce;
    }

    static Boolean holiday(Context context, long occurrence) {
        try {
            if (holidayData == null) {
                try (InputStream input = context.getAssets().open("kr-public-holidays.json")) {
                    ByteArrayOutputStream output = new ByteArrayOutputStream();
                    byte[] buffer = new byte[4096];
                    int count;
                    while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                    holidayData = new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
                }
            }
            Calendar date = Calendar.getInstance(TimeZone.getTimeZone("Asia/Seoul"));
            date.setTimeInMillis(occurrence);
            String year = Integer.toString(date.get(Calendar.YEAR));
            JSONArray days = holidayData.getJSONObject("years").optJSONArray(year);
            if (days == null) return null;
            // Sundays are public holidays in the official Korean calendar. Saturdays are not inferred.
            if (date.get(Calendar.DAY_OF_WEEK) == Calendar.SUNDAY) return true;
            String key = String.format(Locale.ROOT, "%02d-%02d", date.get(Calendar.MONTH) + 1, date.get(Calendar.DAY_OF_MONTH));
            for (int i = 0; i < days.length(); i++) if (key.equals(days.getString(i))) return true;
            return false;
        } catch (Exception error) {
            Log.w("ONBAM", "Cannot read verified holiday data", error);
            return null;
        }
    }
}
