const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withDangerousMod,
  withMainApplication,
} = require("@expo/config-plugins");

const PKG = "com.dailio.mobile";
const PKG_PATH = "com/dailio/mobile";

// ---------- Shape drawables ----------
const WIDGET_BG_LIGHT = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#ebf1ed" />
    <corners android:radius="26dp" />
</shape>`;

// Soft reddish card background for Paused goals & unchecked Streaks
const WIDGET_BG_REDDISH = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2D7D5" />
    <corners android:radius="26dp" />
</shape>`;

const WIDGET_BG_COMPLETED = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#b9cabe" />
    <corners android:radius="26dp" />
</shape>`;

const WIDGET_BG_CHARCOAL = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#2d2e2b" />
    <corners android:radius="26dp" />
</shape>`;

// Square 2x2 Goal & Streak drawables (22dp corners matching Chrome Dino silhouette)
const WIDGET_BG_SQ_LIGHT = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#ebf1ed" />
    <corners android:radius="22dp" />
</shape>`;

const WIDGET_BG_SQ_REDDISH = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2D7D5" />
    <corners android:radius="22dp" />
</shape>`;

const WIDGET_BG_SQ_COMPLETED = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#b9cabe" />
    <corners android:radius="22dp" />
</shape>`;

const WIDGET_BG_SQ_CHARCOAL = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#2d2e2b" />
    <corners android:radius="22dp" />
</shape>`;

const WIDGET_PLUS_PILL = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#2d2e2b" />
    <corners android:radius="16dp" />
</shape>`;

// ---------- Task list widget layout (matches Image 1 pixel-for-pixel) ----------
const TASKS_WIDGET_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/tasks_widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:paddingStart="18dp"
    android:paddingEnd="14dp"
    android:paddingTop="16dp"
    android:paddingBottom="12dp"
    android:background="@drawable/widget_bg_light">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">

        <LinearLayout
            android:id="@+id/tasks_widget_header_text"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical"
            android:paddingEnd="8dp">

            <TextView
                android:id="@+id/tasks_widget_title"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="Common tasks"
                android:textSize="18sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:ellipsize="end" />

            <TextView
                android:id="@+id/tasks_widget_subtitle"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:text="0 pending"
                android:textSize="11.5sp"
                android:textColor="#50605a"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>

        <FrameLayout
            android:id="@+id/tasks_widget_add_btn"
            android:layout_width="46dp"
            android:layout_height="30dp"
            android:background="@drawable/widget_plus_pill"
            android:contentDescription="Add task">

            <ImageView
                android:layout_width="17dp"
                android:layout_height="17dp"
                android:layout_gravity="center"
                android:src="@drawable/ic_widget_plus"
                android:contentDescription="Add" />
        </FrameLayout>
    </LinearLayout>

    <FrameLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:layout_marginTop="10dp">

        <ListView
            android:id="@+id/tasks_widget_list"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:divider="@android:color/transparent"
            android:dividerHeight="2dp"
            android:scrollbars="none" />

        <TextView
            android:id="@+id/tasks_widget_empty"
            android:layout_width="match_parent"
            android:layout_height="match_parent"
            android:gravity="center"
            android:text="No tasks yet"
            android:textSize="14sp"
            android:textStyle="bold"
            android:textColor="#50605a"
            android:visibility="gone" />
    </FrameLayout>
</LinearLayout>`;

const TASKS_WIDGET_ROW_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/task_row_root"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:minHeight="44dp"
    android:orientation="horizontal"
    android:gravity="center_vertical"
    android:paddingTop="6dp"
    android:paddingBottom="6dp">

    <FrameLayout
        android:id="@+id/task_row_check_btn"
        android:layout_width="34dp"
        android:layout_height="34dp"
        android:contentDescription="Complete task">

        <ImageView
            android:id="@+id/task_row_check_icon"
            android:layout_width="22dp"
            android:layout_height="22dp"
            android:layout_gravity="center_vertical|start"
            android:src="@drawable/ic_widget_circle"
            android:contentDescription="Checkbox" />
    </FrameLayout>

    <TextView
        android:id="@+id/task_row_title"
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:paddingStart="4dp"
        android:paddingEnd="10dp"
        android:textSize="15.5sp"
        android:textStyle="bold"
        android:textColor="#121212"
        android:maxLines="1"
        android:ellipsize="end" />

    <FrameLayout
        android:id="@+id/task_row_delete_btn"
        android:layout_width="34dp"
        android:layout_height="34dp"
        android:contentDescription="Delete task">

        <ImageView
            android:layout_width="18dp"
            android:layout_height="18dp"
            android:layout_gravity="center"
            android:src="@drawable/ic_widget_trash"
            android:contentDescription="Delete" />
    </FrameLayout>
</LinearLayout>`;

// ---------- Fixed rounded-corner SQUARE Goal card (133dp x 133dp centered, matching Chrome Dino) ----------
const GOAL_WIDGET_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <LinearLayout
        android:id="@+id/goal_widget_root"
        android:layout_width="133dp"
        android:layout_height="133dp"
        android:layout_gravity="center"
        android:orientation="vertical"
        android:paddingStart="12dp"
        android:paddingEnd="12dp"
        android:paddingTop="13dp"
        android:paddingBottom="11dp"
        android:background="@drawable/widget_bg_sq_light">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:orientation="horizontal"
            android:gravity="center_vertical">

            <ImageView
                android:id="@+id/goal_widget_icon"
                android:layout_width="18dp"
                android:layout_height="18dp"
                android:src="@drawable/ic_widget_target"
                android:contentDescription="Goal" />

            <TextView
                android:id="@+id/goal_widget_status"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:text="ACTIVE"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:textColor="#50605a"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>

        <TextView
            android:id="@+id/goal_widget_name"
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:layout_marginTop="5dp"
            android:gravity="center_vertical"
            android:text="Goal"
            android:textSize="13sp"
            android:fontFamily="sans-serif-black"
            android:textColor="#121212"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:ellipsize="end"
            android:autoSizeTextType="uniform"
            android:autoSizeMinTextSize="9.5sp"
            android:autoSizeMaxTextSize="13sp"
            android:autoSizeStepGranularity="0.5sp" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="bottom"
            android:baselineAligned="true"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/goal_widget_value"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="--"
                android:textSize="46sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false"
                android:maxLines="1" />

            <TextView
                android:id="@+id/goal_widget_unit"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:text="Days to go"
                android:textSize="12.5sp"
                android:textStyle="bold"
                android:textColor="#50605a"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:ellipsize="end" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>`;

// ---------- Fixed rounded-corner SQUARE Streak card (133dp x 133dp centered, matching Chrome Dino) ----------
const STREAK_WIDGET_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <LinearLayout
        android:id="@+id/streak_widget_root"
        android:layout_width="133dp"
        android:layout_height="133dp"
        android:layout_gravity="center"
        android:orientation="vertical"
        android:paddingStart="12dp"
        android:paddingEnd="12dp"
        android:paddingTop="13dp"
        android:paddingBottom="11dp"
        android:background="@drawable/widget_bg_sq_reddish">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:orientation="horizontal"
            android:gravity="center_vertical">

            <ImageView
                android:id="@+id/streak_widget_icon"
                android:layout_width="18dp"
                android:layout_height="18dp"
                android:src="@drawable/ic_widget_flame"
                android:contentDescription="Streak" />

            <TextView
                android:id="@+id/streak_widget_status"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:text="CHECK IN"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:textColor="#8F3D34"
                android:includeFontPadding="false"
                android:maxLines="1" />

            <ImageView
                android:id="@+id/streak_widget_dot"
                android:layout_width="7dp"
                android:layout_height="7dp"
                android:layout_marginStart="4.5dp"
                android:src="@drawable/ic_widget_dot_red"
                android:contentDescription="Status dot" />
        </LinearLayout>

        <TextView
            android:id="@+id/streak_widget_name"
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:layout_marginTop="5dp"
            android:gravity="center_vertical"
            android:text="Streak"
            android:textSize="13sp"
            android:fontFamily="sans-serif-black"
            android:textColor="#121212"
            android:includeFontPadding="false"
            android:maxLines="1"
            android:ellipsize="end"
            android:autoSizeTextType="uniform"
            android:autoSizeMinTextSize="9.5sp"
            android:autoSizeMaxTextSize="13sp"
            android:autoSizeStepGranularity="0.5sp" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="bottom"
            android:baselineAligned="true"
            android:orientation="horizontal">

            <TextView
                android:id="@+id/streak_widget_value"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="0"
                android:textSize="48sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false"
                android:maxLines="1" />

            <TextView
                android:id="@+id/streak_widget_unit"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:text="days"
                android:textSize="18sp"
                android:textStyle="bold"
                android:textColor="#8F3D34"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>`;

// ---------- Static preview layouts (Android 12+ previewLayout; no ListView allowed) ----------
function buildTasksPreviewLayout(title, row1, row2, row3) {
  const rowXml = (text) => `
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:orientation="horizontal"
            android:gravity="center_vertical"
            android:paddingTop="5dp"
            android:paddingBottom="5dp">

            <ImageView
                android:layout_width="18dp"
                android:layout_height="18dp"
                android:src="@drawable/ic_widget_circle"
                android:contentDescription="Checkbox" />

            <TextView
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:paddingStart="9dp"
                android:paddingEnd="8dp"
                android:text="${text}"
                android:textSize="14sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false"
                android:maxLines="1"
                android:ellipsize="end" />

            <ImageView
                android:layout_width="16dp"
                android:layout_height="16dp"
                android:src="@drawable/ic_widget_trash"
                android:contentDescription="Delete" />
        </LinearLayout>`;

  return `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:paddingStart="18dp"
    android:paddingEnd="14dp"
    android:paddingTop="15dp"
    android:paddingBottom="12dp"
    android:background="@drawable/widget_bg_light">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="${title}"
                android:textSize="17sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false"
                android:maxLines="1" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:text="3 pending"
                android:textSize="11sp"
                android:textColor="#50605a"
                android:includeFontPadding="false" />
        </LinearLayout>

        <FrameLayout
            android:layout_width="44dp"
            android:layout_height="28dp"
            android:background="@drawable/widget_plus_pill">

            <ImageView
                android:layout_width="16dp"
                android:layout_height="16dp"
                android:layout_gravity="center"
                android:src="@drawable/ic_widget_plus"
                android:contentDescription="Add" />
        </FrameLayout>
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="0dp"
        android:layout_weight="1"
        android:layout_marginTop="8dp"
        android:orientation="vertical">${rowXml(row1)}${rowXml(row2)}${rowXml(row3)}
    </LinearLayout>
</LinearLayout>`;
}

const COMMON_TASKS_PREVIEW_LAYOUT = buildTasksPreviewLayout(
  "Common tasks",
  "Buy groceries",
  "Reply to Alex",
  "Review notes",
);

const DAILY_TASKS_PREVIEW_LAYOUT = buildTasksPreviewLayout(
  "Daily tasks",
  "Morning workout",
  "Read 20 pages",
  "Plan tomorrow",
);

const GOAL_PREVIEW_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <LinearLayout
        android:layout_width="133dp"
        android:layout_height="133dp"
        android:layout_gravity="center"
        android:orientation="vertical"
        android:paddingStart="12dp"
        android:paddingEnd="12dp"
        android:paddingTop="13dp"
        android:paddingBottom="11dp"
        android:background="@drawable/widget_bg_sq_light">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:orientation="horizontal"
            android:gravity="center_vertical">

            <ImageView
                android:layout_width="18dp"
                android:layout_height="18dp"
                android:src="@drawable/ic_widget_target"
                android:tint="#121212"
                android:contentDescription="Goal" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:text="ACTIVE"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:textColor="#50605a"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>

        <TextView
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:layout_marginTop="5dp"
            android:gravity="center_vertical"
            android:text="Read 12 books"
            android:textSize="13sp"
            android:fontFamily="sans-serif-black"
            android:textColor="#121212"
            android:includeFontPadding="false"
            android:maxLines="1" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="bottom"
            android:baselineAligned="true"
            android:orientation="horizontal">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="14"
                android:textSize="40sp"
                android:textStyle="bold"
                android:textColor="#121212"
                android:includeFontPadding="false" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:text="Days to go"
                android:textSize="12sp"
                android:textStyle="bold"
                android:textColor="#50605a"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>`;

const STREAK_PREVIEW_LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <LinearLayout
        android:layout_width="133dp"
        android:layout_height="133dp"
        android:layout_gravity="center"
        android:orientation="vertical"
        android:paddingStart="12dp"
        android:paddingEnd="12dp"
        android:paddingTop="13dp"
        android:paddingBottom="11dp"
        android:background="@drawable/widget_bg_sq_charcoal">

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:orientation="horizontal"
            android:gravity="center_vertical">

            <ImageView
                android:layout_width="18dp"
                android:layout_height="18dp"
                android:src="@drawable/ic_widget_flame"
                android:tint="#ebf1ed"
                android:contentDescription="Streak" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:text="CHECKED IN"
                android:textSize="9.5sp"
                android:textStyle="bold"
                android:textColor="#b9cabe"
                android:includeFontPadding="false"
                android:maxLines="1" />

            <ImageView
                android:layout_width="7dp"
                android:layout_height="7dp"
                android:layout_marginStart="4.5dp"
                android:src="@drawable/ic_widget_dot_green"
                android:contentDescription="Status dot" />
        </LinearLayout>

        <TextView
            android:layout_width="match_parent"
            android:layout_height="20dp"
            android:layout_marginTop="5dp"
            android:gravity="center_vertical"
            android:text="Daily walk"
            android:textSize="13sp"
            android:fontFamily="sans-serif-black"
            android:textColor="#ebf1ed"
            android:includeFontPadding="false"
            android:maxLines="1" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="0dp"
            android:layout_weight="1"
            android:gravity="bottom"
            android:baselineAligned="true"
            android:orientation="horizontal">

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="7"
                android:textSize="48sp"
                android:textStyle="bold"
                android:textColor="#ebf1ed"
                android:includeFontPadding="false" />

            <TextView
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:layout_marginStart="5dp"
                android:text="days"
                android:textSize="18sp"
                android:textStyle="bold"
                android:textColor="#b9cabe"
                android:includeFontPadding="false"
                android:maxLines="1" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>`;

// ---------- Provider metadata XMLs (ONLY 4 widgets! Both previewLayout + previewImage) ----------
const COMMON_TASKS_INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="140dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_tasks_card"
    android:previewLayout="@layout/widget_preview_common_tasks"
    android:previewImage="@drawable/preview_common_tasks"
    android:widgetCategory="home_screen" />`;

const DAILY_TASKS_INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="250dp"
    android:minHeight="140dp"
    android:targetCellWidth="4"
    android:targetCellHeight="2"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_tasks_card"
    android:previewLayout="@layout/widget_preview_daily_tasks"
    android:previewImage="@drawable/preview_daily_tasks"
    android:widgetCategory="home_screen" />`;

const GOAL_WIDGET_INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="110dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:resizeMode="none"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_individual_goal"
    android:previewLayout="@layout/widget_preview_goal"
    android:previewImage="@drawable/preview_goal"
    android:configure="${PKG}.GoalWidgetConfigActivity"
    android:widgetCategory="home_screen"
    android:widgetFeatures="reconfigurable" />`;

const STREAK_WIDGET_INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:minWidth="110dp"
    android:minHeight="110dp"
    android:targetCellWidth="2"
    android:targetCellHeight="2"
    android:resizeMode="none"
    android:updatePeriodMillis="1800000"
    android:initialLayout="@layout/widget_individual_streak"
    android:previewLayout="@layout/widget_preview_streak"
    android:previewImage="@drawable/preview_streak"
    android:configure="${PKG}.StreakWidgetConfigActivity"
    android:widgetCategory="home_screen"
    android:widgetFeatures="reconfigurable" />`;

// ---------- SharedPrefs store (with automatic daily date rollover for Daily Tasks!) ----------
const WIDGET_STORE_KT = `package ${PKG}

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object DailioWidgetPrefs {
  const val PREFS_NAME = "dailio_widgets"
  const val KEY_GOALS_JSON = "goals_json"
  const val KEY_STREAKS_JSON = "streaks_json"
  const val KEY_COMMON_TASKS_JSON = "common_tasks_json"
  const val KEY_DAILY_TASKS_JSON = "daily_tasks_json"
  const val KEY_DAILY_TASKS_DATE = "daily_tasks_date"
  const val KEY_COMPLETING_COMMON = "completing_common_ids"
  const val KEY_COMPLETING_DAILY = "completing_daily_ids"
  const val KEY_PENDING_CHECKINS = "pending_streak_checkins"
  const val KEY_PENDING_TASK_ACTIONS = "pending_task_actions"
  const val KEY_THEME_JSON = "theme_json"

  data class ThemeColors(
    val gradientTop: String,
    val gradientMid: String,
    val gradientBottom: String,
    val muted: String,
    val charcoal: String,
    val ink: String,
  )

  fun setThemeJson(context: Context, json: String) {
    prefs(context).edit().putString(KEY_THEME_JSON, json).commit()
  }

  fun getThemeColors(context: Context): ThemeColors {
    val obj = runCatching {
      JSONObject(prefs(context).getString(KEY_THEME_JSON, "{}") ?: "{}")
    }.getOrDefault(JSONObject())
    return ThemeColors(
      gradientTop = obj.optString("gradientTop").ifBlank { "#ebf1ed" },
      gradientMid = obj.optString("gradientMid").ifBlank { "#b9cabe" },
      gradientBottom = obj.optString("gradientBottom").ifBlank { "#81938a" },
      muted = obj.optString("muted").ifBlank { "#50605a" },
      charcoal = obj.optString("charcoal").ifBlank { "#2d2e2b" },
      ink = obj.optString("ink").ifBlank { "#121212" },
    )
  }

  fun prefs(context: Context): SharedPreferences =
    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

  fun todayKey(): String =
    SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

  private fun parseArray(raw: String?): JSONArray =
    runCatching { JSONArray(raw ?: "[]") }.getOrDefault(JSONArray())

  // ---- Goals & Streaks ----
  fun setGoalsJson(context: Context, json: String) {
    prefs(context).edit().putString(KEY_GOALS_JSON, json).commit()
  }

  fun setStreaksJson(context: Context, json: String) {
    prefs(context).edit().putString(KEY_STREAKS_JSON, json).commit()
  }

  fun getGoals(context: Context): JSONArray =
    parseArray(prefs(context).getString(KEY_GOALS_JSON, "[]"))

  fun getStreaks(context: Context): JSONArray =
    parseArray(prefs(context).getString(KEY_STREAKS_JSON, "[]"))

  fun findGoal(context: Context, goalId: String): JSONObject? {
    val arr = getGoals(context)
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i)
      if (obj != null && obj.optString("id") == goalId) return obj
    }
    return null
  }

  fun findStreak(context: Context, streakId: String): JSONObject? {
    val arr = getStreaks(context)
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i)
      if (obj != null && obj.optString("id") == streakId) return obj
    }
    return null
  }

  fun bindGoalWidget(context: Context, appWidgetId: Int, goalId: String) {
    prefs(context).edit().putString("goal_widget_\$appWidgetId", goalId).commit()
  }

  fun getBoundGoalId(context: Context, appWidgetId: Int): String? =
    prefs(context).getString("goal_widget_\$appWidgetId", null)

  fun bindStreakWidget(context: Context, appWidgetId: Int, streakId: String) {
    prefs(context).edit().putString("streak_widget_\$appWidgetId", streakId).commit()
  }

  fun getBoundStreakId(context: Context, appWidgetId: Int): String? =
    prefs(context).getString("streak_widget_\$appWidgetId", null)

  fun removeWidgetBinding(context: Context, prefix: String, appWidgetId: Int) {
    prefs(context).edit().remove("\${prefix}\$appWidgetId").apply()
  }

  fun checkInStreakNative(context: Context, streakId: String): Boolean {
    val arr = getStreaks(context)
    val today = todayKey()
    var updated = false
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      if (obj.optString("id") == streakId) {
        val lastDate = obj.optString("lastCheckInDate", "")
        val alreadyDone = obj.optBoolean("checkedInToday", false) || lastDate == today
        if (!alreadyDone) {
          obj.put("streak", obj.optInt("streak", 0) + 1)
          obj.put("checkedInToday", true)
          obj.put("lastCheckInDate", today)
          obj.put("statusLabel", "CHECKED IN")
          updated = true
        }
        break
      }
    }
    if (updated) {
      setStreaksJson(context, arr.toString())
      val pending = parseArray(prefs(context).getString(KEY_PENDING_CHECKINS, "[]"))
      var exists = false
      for (i in 0 until pending.length()) {
        if (pending.optString(i) == streakId) {
          exists = true
          break
        }
      }
      if (!exists) pending.put(streakId)
      prefs(context).edit().putString(KEY_PENDING_CHECKINS, pending.toString()).commit()
    }
    return updated
  }

  fun consumePendingCheckIns(context: Context): String {
    val raw = prefs(context).getString(KEY_PENDING_CHECKINS, "[]") ?: "[]"
    prefs(context).edit().putString(KEY_PENDING_CHECKINS, "[]").commit()
    return raw
  }

  // ---- Tasks (Common & Today's Daily with auto date rollover) ----
  private fun tasksKey(kind: String): String =
    if (kind == "daily") KEY_DAILY_TASKS_JSON else KEY_COMMON_TASKS_JSON

  private fun completingKey(kind: String): String =
    if (kind == "daily") KEY_COMPLETING_DAILY else KEY_COMPLETING_COMMON

  fun setTasksJson(context: Context, kind: String, json: String) {
    val editor = prefs(context).edit().putString(tasksKey(kind), json)
    if (kind == "daily") editor.putString(KEY_DAILY_TASKS_DATE, todayKey())
    editor.commit()
  }

  fun getTasks(context: Context, kind: String): JSONArray {
    if (kind == "daily") {
      val storedDate = prefs(context).getString(KEY_DAILY_TASKS_DATE, "")
      val today = todayKey()
      if (!storedDate.isNullOrEmpty() && storedDate != today) {
        // Automatic midnight rollover: never show yesterday's tasks on a new day
        prefs(context).edit()
          .putString(KEY_DAILY_TASKS_JSON, "[]")
          .putString(KEY_DAILY_TASKS_DATE, today)
          .commit()
        return JSONArray()
      }
    }
    return parseArray(prefs(context).getString(tasksKey(kind), "[]"))
  }

  fun getCompletingIds(context: Context, kind: String): Set<String> {
    val arr = parseArray(prefs(context).getString(completingKey(kind), "[]"))
    val set = mutableSetOf<String>()
    for (i in 0 until arr.length()) {
      val id = arr.optString(i)
      if (id.isNotEmpty()) set.add(id)
    }
    return set
  }

  fun markCompleting(context: Context, kind: String, taskId: String, active: Boolean) {
    val set = getCompletingIds(context, kind).toMutableSet()
    if (active) set.add(taskId) else set.remove(taskId)
    val arr = JSONArray()
    for (id in set) arr.put(id)
    prefs(context).edit().putString(completingKey(kind), arr.toString()).commit()
  }

  private fun queueTaskAction(context: Context, action: JSONObject) {
    val arr = parseArray(prefs(context).getString(KEY_PENDING_TASK_ACTIONS, "[]"))
    arr.put(action)
    prefs(context).edit().putString(KEY_PENDING_TASK_ACTIONS, arr.toString()).commit()
  }

  fun removeTaskNative(context: Context, kind: String, taskId: String, actionType: String) {
    val arr = getTasks(context, kind)
    val next = JSONArray()
    var removed = false
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      if (obj.optString("id") == taskId) {
        removed = true
      } else {
        next.put(obj)
      }
    }
    if (removed) {
      setTasksJson(context, kind, next.toString())
      queueTaskAction(
        context,
        JSONObject()
          .put("kind", kind)
          .put("type", actionType)
          .put("id", taskId)
          .put("date", todayKey()),
      )
    }
  }

  fun addTaskNative(context: Context, kind: String, title: String) {
    val trimmed = title.trim()
    if (trimmed.isEmpty()) return
    val tempId = "w_\${System.currentTimeMillis()}"
    val arr = getTasks(context, kind)
    arr.put(JSONObject().put("id", tempId).put("title", trimmed))
    setTasksJson(context, kind, arr.toString())
    queueTaskAction(
      context,
      JSONObject()
        .put("kind", kind)
        .put("type", "add")
        .put("title", trimmed)
        .put("tempId", tempId)
        .put("date", todayKey()),
    )
  }

  fun updateTaskNative(context: Context, kind: String, taskId: String, newTitle: String) {
    val trimmed = newTitle.trim()
    if (trimmed.isEmpty()) return
    val arr = getTasks(context, kind)
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      if (obj.optString("id") == taskId) {
        obj.put("title", trimmed)
        break
      }
    }
    setTasksJson(context, kind, arr.toString())
    queueTaskAction(
      context,
      JSONObject()
        .put("kind", kind)
        .put("type", "edit")
        .put("id", taskId)
        .put("title", trimmed)
        .put("date", todayKey()),
    )
  }

  fun consumePendingTaskActions(context: Context): String {
    val raw = prefs(context).getString(KEY_PENDING_TASK_ACTIONS, "[]") ?: "[]"
    prefs(context).edit().putString(KEY_PENDING_TASK_ACTIONS, "[]").commit()
    return raw
  }
}
`;

// ---------- Scrollable RemoteViewsService for Common Tasks & Daily Tasks ----------
const TASK_LIST_SERVICE_KT = `package ${PKG}

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Paint
import android.widget.RemoteViews
import android.widget.RemoteViewsService

class TaskWidgetListService : RemoteViewsService() {
  override fun onGetViewFactory(intent: Intent): RemoteViewsFactory {
    val kind = intent.getStringExtra(EXTRA_KIND) ?: "common"
    return TaskRemoteViewsFactory(applicationContext, kind)
  }

  companion object {
    const val EXTRA_KIND = "extra_widget_kind"
  }
}

private class TaskRemoteViewsFactory(
  private val context: Context,
  private val kind: String,
) : RemoteViewsService.RemoteViewsFactory {

  private data class RowItem(val id: String, val title: String, val completing: Boolean)
  private var items: List<RowItem> = emptyList()

  override fun onCreate() {
    reload()
  }

  override fun onDataSetChanged() {
    reload()
  }

  private fun reload() {
    val arr = DailioWidgetPrefs.getTasks(context, kind)
    val completingIds = DailioWidgetPrefs.getCompletingIds(context, kind)
    val list = mutableListOf<RowItem>()
    for (i in 0 until arr.length()) {
      val obj = arr.optJSONObject(i) ?: continue
      val id = obj.optString("id")
      val title = obj.optString("title")
      if (id.isNotEmpty() && title.isNotEmpty()) {
        list.add(RowItem(id, title, completingIds.contains(id)))
      }
    }
    items = list
  }

  override fun onDestroy() {
    items = emptyList()
  }

  override fun getCount(): Int = items.size

  override fun getViewAt(position: Int): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.widget_task_row)
    if (position < 0 || position >= items.size) return views
    val item = items[position]

    views.setTextViewText(R.id.task_row_title, item.title)
    if (item.completing) {
      views.setImageViewResource(R.id.task_row_check_icon, R.drawable.ic_widget_circle_checked)
      views.setTextColor(R.id.task_row_title, Color.parseColor("#50605a"))
      views.setInt(R.id.task_row_title, "setPaintFlags", Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
    } else {
      views.setImageViewResource(R.id.task_row_check_icon, R.drawable.ic_widget_circle)
      views.setTextColor(R.id.task_row_title, Color.parseColor("#121212"))
      views.setInt(R.id.task_row_title, "setPaintFlags", Paint.ANTI_ALIAS_FLAG)
    }

    val completeFill = Intent().apply {
      putExtra(TasksWidgetActions.EXTRA_ACTION, TasksWidgetActions.OP_COMPLETE)
      putExtra(TasksWidgetActions.EXTRA_KIND, kind)
      putExtra(TasksWidgetActions.EXTRA_TASK_ID, item.id)
      putExtra(TasksWidgetActions.EXTRA_TASK_TITLE, item.title)
    }
    views.setOnClickFillInIntent(R.id.task_row_check_btn, completeFill)

    val deleteFill = Intent().apply {
      putExtra(TasksWidgetActions.EXTRA_ACTION, TasksWidgetActions.OP_DELETE)
      putExtra(TasksWidgetActions.EXTRA_KIND, kind)
      putExtra(TasksWidgetActions.EXTRA_TASK_ID, item.id)
      putExtra(TasksWidgetActions.EXTRA_TASK_TITLE, item.title)
    }
    views.setOnClickFillInIntent(R.id.task_row_delete_btn, deleteFill)

    val editFill = Intent().apply {
      putExtra(TasksWidgetActions.EXTRA_ACTION, TasksWidgetActions.OP_EDIT)
      putExtra(TasksWidgetActions.EXTRA_KIND, kind)
      putExtra(TasksWidgetActions.EXTRA_TASK_ID, item.id)
      putExtra(TasksWidgetActions.EXTRA_TASK_TITLE, item.title)
    }
    views.setOnClickFillInIntent(R.id.task_row_title, editFill)

    return views
  }

  override fun getLoadingView(): RemoteViews? = null
  override fun getViewTypeCount(): Int = 1
  override fun getItemId(position: Int): Long = position.toLong()
  override fun hasStableIds(): Boolean = true
}
`;

// ---------- Shared Task Widget Providers (Common Tasks & Daily Tasks) ----------
const TASKS_WIDGET_PROVIDERS_KT = `package ${PKG}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.View
import android.widget.RemoteViews

object TasksWidgetActions {
  const val ACTION_ROW_CLICK = "${PKG}.ACTION_TASK_WIDGET_ROW_CLICK"
  const val EXTRA_ACTION = "extra_op"
  const val EXTRA_KIND = "extra_kind"
  const val EXTRA_TASK_ID = "extra_task_id"
  const val EXTRA_TASK_TITLE = "extra_task_title"

  const val OP_COMPLETE = "complete"
  const val OP_DELETE = "delete"
  const val OP_EDIT = "edit"

  fun handleRowAction(context: Context, intent: Intent, finishAsync: (() -> Unit)? = null) {
    val kind = intent.getStringExtra(EXTRA_KIND) ?: run { finishAsync?.invoke(); return }
    val op = intent.getStringExtra(EXTRA_ACTION) ?: run { finishAsync?.invoke(); return }
    val taskId = intent.getStringExtra(EXTRA_TASK_ID) ?: run { finishAsync?.invoke(); return }
    val taskTitle = intent.getStringExtra(EXTRA_TASK_TITLE) ?: ""

    when (op) {
      OP_COMPLETE -> {
        DailioWidgetPrefs.markCompleting(context, kind, taskId, true)
        refreshKind(context, kind)
        Handler(Looper.getMainLooper()).postDelayed({
          try {
            DailioWidgetPrefs.markCompleting(context, kind, taskId, false)
            DailioWidgetPrefs.removeTaskNative(context, kind, taskId, "complete")
            refreshKind(context, kind)
          } finally {
            finishAsync?.invoke()
          }
        }, 450)
      }

      OP_DELETE -> {
        try {
          DailioWidgetPrefs.markCompleting(context, kind, taskId, false)
          DailioWidgetPrefs.removeTaskNative(context, kind, taskId, "delete")
          refreshKind(context, kind)
        } finally {
          finishAsync?.invoke()
        }
      }

      OP_EDIT -> {
        try {
          val composeIntent = Intent(context, WidgetTaskComposerActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            putExtra(WidgetTaskComposerActivity.EXTRA_KIND, kind)
            putExtra(WidgetTaskComposerActivity.EXTRA_TASK_ID, taskId)
            putExtra(WidgetTaskComposerActivity.EXTRA_INITIAL_TITLE, taskTitle)
          }
          context.startActivity(composeIntent)
        } finally {
          finishAsync?.invoke()
        }
      }

      else -> finishAsync?.invoke()
    }
  }

  fun refreshKind(context: Context, kind: String) {
    if (kind == "daily") DailyTasksWidgetProvider.refreshAll(context)
    else CommonTasksWidgetProvider.refreshAll(context)
  }

  fun buildViews(
    context: Context,
    appWidgetId: Int,
    kind: String,
    title: String,
    openUri: String,
    receiverClass: Class<*>,
  ): RemoteViews {
    val views = RemoteViews(context.packageName, R.layout.widget_tasks_card)
    val count = DailioWidgetPrefs.getTasks(context, kind).length()

    views.setTextViewText(R.id.tasks_widget_title, title)
    views.setTextViewText(R.id.tasks_widget_subtitle, "\$count pending")
    views.setViewVisibility(R.id.tasks_widget_empty, if (count == 0) View.VISIBLE else View.GONE)
    views.setViewVisibility(R.id.tasks_widget_list, if (count == 0) View.GONE else View.VISIBLE)

    val openAppIntent = Intent(Intent.ACTION_VIEW, Uri.parse(openUri)).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
    val openAppPending = PendingIntent.getActivity(
      context,
      (if (kind == "daily") 2000 else 1000) + appWidgetId,
      openAppIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    views.setOnClickPendingIntent(R.id.tasks_widget_header_text, openAppPending)

    val addIntent = Intent(context, WidgetTaskComposerActivity::class.java).apply {
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      putExtra(WidgetTaskComposerActivity.EXTRA_KIND, kind)
    }
    val addPending = PendingIntent.getActivity(
      context,
      (if (kind == "daily") 4000 else 3000) + appWidgetId,
      addIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    views.setOnClickPendingIntent(R.id.tasks_widget_add_btn, addPending)

    val serviceIntent = Intent(context, TaskWidgetListService::class.java).apply {
      putExtra(TaskWidgetListService.EXTRA_KIND, kind)
      putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
      data = Uri.parse(toUri(Intent.URI_INTENT_SCHEME))
    }
    @Suppress("DEPRECATION")
    views.setRemoteAdapter(R.id.tasks_widget_list, serviceIntent)
    views.setEmptyView(R.id.tasks_widget_list, R.id.tasks_widget_empty)

    val rowClickIntent = Intent(context, receiverClass).apply {
      action = ACTION_ROW_CLICK
      putExtra(EXTRA_KIND, kind)
    }
    val rowClickPending = PendingIntent.getBroadcast(
      context,
      (if (kind == "daily") 6000 else 5000) + appWidgetId,
      rowClickIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE,
    )
    views.setPendingIntentTemplate(R.id.tasks_widget_list, rowClickPending)

    return views
  }
}

class CommonTasksWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) {
      val views = TasksWidgetActions.buildViews(
        context,
        id,
        "common",
        "Common tasks",
        "dailio://home",
        CommonTasksWidgetProvider::class.java,
      )
      manager.updateAppWidget(id, views)
      @Suppress("DEPRECATION")
      manager.notifyAppWidgetViewDataChanged(id, R.id.tasks_widget_list)
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == TasksWidgetActions.ACTION_ROW_CLICK) {
      val pendingResult = goAsync()
      TasksWidgetActions.handleRowAction(context, intent) { pendingResult.finish() }
    }
  }

  companion object {
    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, CommonTasksWidgetProvider::class.java))
      for (id in ids) {
        val views = TasksWidgetActions.buildViews(
          context,
          id,
          "common",
          "Common tasks",
          "dailio://home",
          CommonTasksWidgetProvider::class.java,
        )
        manager.updateAppWidget(id, views)
        @Suppress("DEPRECATION")
        manager.notifyAppWidgetViewDataChanged(id, R.id.tasks_widget_list)
      }
    }
  }
}

class DailyTasksWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) {
      val views = TasksWidgetActions.buildViews(
        context,
        id,
        "daily",
        "Daily tasks",
        "dailio://tasks",
        DailyTasksWidgetProvider::class.java,
      )
      manager.updateAppWidget(id, views)
      @Suppress("DEPRECATION")
      manager.notifyAppWidgetViewDataChanged(id, R.id.tasks_widget_list)
    }
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == TasksWidgetActions.ACTION_ROW_CLICK) {
      val pendingResult = goAsync()
      TasksWidgetActions.handleRowAction(context, intent) { pendingResult.finish() }
    }
  }

  companion object {
    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, DailyTasksWidgetProvider::class.java))
      for (id in ids) {
        val views = TasksWidgetActions.buildViews(
          context,
          id,
          "daily",
          "Daily tasks",
          "dailio://tasks",
          DailyTasksWidgetProvider::class.java,
        )
        manager.updateAppWidget(id, views)
        @Suppress("DEPRECATION")
        manager.notifyAppWidgetViewDataChanged(id, R.id.tasks_widget_list)
      }
    }
  }
}
`;

// ---------- Floating translucent bottom composer Activity ----------
const COMPOSER_ACTIVITY_KT = `package ${PKG}

import android.app.Activity
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.text.InputFilter
import android.view.Gravity
import android.view.ViewGroup
import android.view.WindowManager
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

class WidgetTaskComposerActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window?.setSoftInputMode(
      WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE or
        WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE,
    )

    val kind = intent.getStringExtra(EXTRA_KIND) ?: "common"
    val editTaskId = intent.getStringExtra(EXTRA_TASK_ID)
    val initialTitle = intent.getStringExtra(EXTRA_INITIAL_TITLE) ?: ""

    val scrim = FrameLayout(this).apply {
      fitsSystemWindows = true
      setBackgroundColor(Color.parseColor("#73121212"))
      setOnClickListener { finish() }
    }

    val sheet = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setPadding(44, 34, 34, 34)
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#ebf1ed"))
        cornerRadii = floatArrayOf(56f, 56f, 56f, 56f, 0f, 0f, 0f, 0f)
      }
      isClickable = true
      isFocusable = true
    }

    val input = EditText(this).apply {
      setText(initialTitle)
      setSelection(initialTitle.length)
      hint = if (kind == "daily") "Write a task..." else "Write a note..."
      setHintTextColor(Color.parseColor("#50605a"))
      setTextColor(Color.parseColor("#121212"))
      textSize = 15f
      filters = arrayOf(InputFilter.LengthFilter(160))
      maxLines = 1
      imeOptions = EditorInfo.IME_ACTION_DONE
      inputType = android.text.InputType.TYPE_CLASS_TEXT or android.text.InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
      setPadding(36, 26, 36, 26)
      background = GradientDrawable().apply {
        setColor(Color.parseColor("#b9cabe"))
        cornerRadius = 40f
      }
      layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
    }

    val save = {
      val text = input.text.toString().trim()
      if (text.isNotEmpty()) {
        if (!editTaskId.isNullOrEmpty()) {
          DailioWidgetPrefs.updateTaskNative(this, kind, editTaskId, text)
        } else {
          DailioWidgetPrefs.addTaskNative(this, kind, text)
        }
        TasksWidgetActions.refreshKind(this, kind)
      }
      finish()
    }

    input.setOnEditorActionListener { _, actionId, _ ->
      if (actionId == EditorInfo.IME_ACTION_DONE) {
        save()
        true
      } else false
    }

    val saveBtn = TextView(this).apply {
      text = "Save"
      textSize = 14f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(Color.parseColor("#121212"))
      setPadding(28, 22, 16, 22)
      setOnClickListener { save() }
    }

    sheet.addView(input)
    sheet.addView(saveBtn)

    val params = FrameLayout.LayoutParams(
      ViewGroup.LayoutParams.MATCH_PARENT,
      ViewGroup.LayoutParams.WRAP_CONTENT,
      Gravity.BOTTOM,
    )
    scrim.addView(sheet, params)
    setContentView(scrim)
    input.requestFocus()
  }

  override fun onPause() {
    super.onPause()
    overridePendingTransition(0, 0)
  }

  companion object {
    const val EXTRA_KIND = "extra_compose_kind"
    const val EXTRA_TASK_ID = "extra_compose_task_id"
    const val EXTRA_INITIAL_TITLE = "extra_compose_initial_title"
  }
}
`;

// ---------- Goal & Streak Providers (reddish for Paused / Check In + green/red dot + day/days!) ----------
const GOAL_PROVIDER_KT = `package ${PKG}

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.graphics.Color
import android.util.TypedValue
import android.widget.RemoteViews

class IndividualGoalWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) updateWidget(context, manager, id)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    for (id in appWidgetIds) DailioWidgetPrefs.removeWidgetBinding(context, "goal_widget_", id)
  }

  companion object {
    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, IndividualGoalWidgetProvider::class.java))
      for (id in ids) updateWidget(context, manager, id)
    }

    fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
      val views = RemoteViews(context.packageName, R.layout.widget_individual_goal)
      val boundId = DailioWidgetPrefs.getBoundGoalId(context, appWidgetId)
      val goal = if (boundId != null) DailioWidgetPrefs.findGoal(context, boundId) else null

      if (goal == null) {
        views.setInt(R.id.goal_widget_root, "setBackgroundResource", R.drawable.widget_bg_sq_light)
        views.setTextViewText(R.id.goal_widget_name, "No goal")
        views.setTextViewText(R.id.goal_widget_status, "HOLD TO PICK")
        views.setTextViewText(R.id.goal_widget_value, "--")
        views.setTextViewTextSize(R.id.goal_widget_value, TypedValue.COMPLEX_UNIT_SP, 40f)
        views.setTextViewText(R.id.goal_widget_unit, "")
        views.setTextColor(R.id.goal_widget_name, Color.parseColor("#121212"))
        views.setTextColor(R.id.goal_widget_status, Color.parseColor("#50605a"))
        views.setTextColor(R.id.goal_widget_value, Color.parseColor("#121212"))
        views.setTextColor(R.id.goal_widget_unit, Color.parseColor("#50605a"))
        views.setInt(R.id.goal_widget_icon, "setColorFilter", Color.parseColor("#121212"))
      } else {
        val status = goal.optString("status", "active")
        val isPaused = status == "paused"
        val isCompleted = status == "completed"
        val bgRes = when {
          isPaused -> R.drawable.widget_bg_sq_reddish
          isCompleted -> R.drawable.widget_bg_sq_completed
          else -> R.drawable.widget_bg_sq_light
        }
        val valueText = goal.optString("valueLabel", "0")
        val valueSp = when {
          valueText.length >= 3 -> 32f
          valueText.length == 2 -> 40f
          else -> 48f
        }
        val primary = Color.parseColor("#121212")
        val statusColor = Color.parseColor(if (isPaused) "#8F3D34" else "#50605a")
        val iconColor = Color.parseColor(if (isPaused) "#8F3D34" else "#121212")

        views.setInt(R.id.goal_widget_root, "setBackgroundResource", bgRes)
        views.setTextViewText(R.id.goal_widget_name, goal.optString("name", "Goal"))
        views.setTextViewText(R.id.goal_widget_status, goal.optString("statusLabel", "ACTIVE"))
        views.setTextViewText(R.id.goal_widget_value, valueText)
        views.setTextViewTextSize(R.id.goal_widget_value, TypedValue.COMPLEX_UNIT_SP, valueSp)
        views.setTextViewText(R.id.goal_widget_unit, goal.optString("unitLabel", "Days to go"))
        views.setTextColor(R.id.goal_widget_name, primary)
        views.setTextColor(R.id.goal_widget_status, statusColor)
        views.setTextColor(R.id.goal_widget_value, primary)
        views.setTextColor(R.id.goal_widget_unit, statusColor)
        views.setInt(R.id.goal_widget_icon, "setColorFilter", iconColor)
      }

      manager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

const STREAK_PROVIDER_KT = `package ${PKG}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.util.TypedValue
import android.widget.RemoteViews

class IndividualStreakWidgetProvider : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
    for (id in appWidgetIds) updateWidget(context, manager, id)
  }

  override fun onDeleted(context: Context, appWidgetIds: IntArray) {
    for (id in appWidgetIds) DailioWidgetPrefs.removeWidgetBinding(context, "streak_widget_", id)
  }

  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action == ACTION_STREAK_CHECKIN) {
      val streakId = intent.getStringExtra(EXTRA_STREAK_ID) ?: return
      DailioWidgetPrefs.checkInStreakNative(context, streakId)
      refreshAll(context)
    }
  }

  companion object {
    const val ACTION_STREAK_CHECKIN = "${PKG}.ACTION_STREAK_CHECKIN"
    const val EXTRA_STREAK_ID = "extra_streak_id"

    fun refreshAll(context: Context) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, IndividualStreakWidgetProvider::class.java))
      for (id in ids) updateWidget(context, manager, id)
    }

    fun updateWidget(context: Context, manager: AppWidgetManager, appWidgetId: Int) {
      val views = RemoteViews(context.packageName, R.layout.widget_individual_streak)
      val boundId = DailioWidgetPrefs.getBoundStreakId(context, appWidgetId)
      val streak = if (boundId != null) DailioWidgetPrefs.findStreak(context, boundId) else null

      if (streak == null) {
        views.setInt(R.id.streak_widget_root, "setBackgroundResource", R.drawable.widget_bg_sq_light)
        views.setTextViewText(R.id.streak_widget_name, "No streak")
        views.setTextViewText(R.id.streak_widget_status, "HOLD TO PICK")
        views.setImageViewResource(R.id.streak_widget_dot, R.drawable.ic_widget_dot_red)
        views.setTextViewText(R.id.streak_widget_value, "0")
        views.setTextViewTextSize(R.id.streak_widget_value, TypedValue.COMPLEX_UNIT_SP, 48f)
        views.setTextViewText(R.id.streak_widget_unit, "days")
        views.setTextViewTextSize(R.id.streak_widget_unit, TypedValue.COMPLEX_UNIT_SP, 18f)
        views.setTextColor(R.id.streak_widget_name, Color.parseColor("#121212"))
        views.setTextColor(R.id.streak_widget_status, Color.parseColor("#50605a"))
        views.setTextColor(R.id.streak_widget_value, Color.parseColor("#121212"))
        views.setTextColor(R.id.streak_widget_unit, Color.parseColor("#50605a"))
        views.setInt(R.id.streak_widget_icon, "setColorFilter", Color.parseColor("#121212"))
      } else {
        val checked = streak.optBoolean("checkedInToday", false) ||
          streak.optString("lastCheckInDate", "") == DailioWidgetPrefs.todayKey()
        val count = streak.optInt("streak", 0)
        val unitText = if (count == 1) "day" else "days"
        val valueSp = if (count >= 100) 36f else 48f
        val unitSp = if (count >= 100) 15.5f else 18f

        val bgRes = if (checked) R.drawable.widget_bg_sq_charcoal else R.drawable.widget_bg_sq_reddish
        val primary = Color.parseColor(if (checked) "#ebf1ed" else "#121212")
        val statusColor = Color.parseColor(if (checked) "#b9cabe" else "#8F3D34")
        val iconColor = Color.parseColor(if (checked) "#ebf1ed" else "#8F3D34")
        val dotRes = if (checked) R.drawable.ic_widget_dot_green else R.drawable.ic_widget_dot_red

        views.setInt(R.id.streak_widget_root, "setBackgroundResource", bgRes)
        views.setTextViewText(R.id.streak_widget_name, streak.optString("name", "Streak"))
        views.setTextViewText(R.id.streak_widget_status, if (checked) "CHECKED IN" else "CHECK IN")
        views.setImageViewResource(R.id.streak_widget_dot, dotRes)
        views.setTextViewText(R.id.streak_widget_value, count.toString())
        views.setTextViewTextSize(R.id.streak_widget_value, TypedValue.COMPLEX_UNIT_SP, valueSp)
        views.setTextViewText(R.id.streak_widget_unit, unitText)
        views.setTextViewTextSize(R.id.streak_widget_unit, TypedValue.COMPLEX_UNIT_SP, unitSp)
        views.setTextColor(R.id.streak_widget_name, primary)
        views.setTextColor(R.id.streak_widget_status, statusColor)
        views.setTextColor(R.id.streak_widget_value, primary)
        views.setTextColor(R.id.streak_widget_unit, statusColor)
        views.setInt(R.id.streak_widget_icon, "setColorFilter", iconColor)

        if (!checked && boundId != null) {
          val checkInIntent = Intent(context, IndividualStreakWidgetProvider::class.java).apply {
            action = ACTION_STREAK_CHECKIN
            putExtra(EXTRA_STREAK_ID, boundId)
          }
          val pending = PendingIntent.getBroadcast(
            context,
            appWidgetId,
            checkInIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          )
          views.setOnClickPendingIntent(R.id.streak_widget_root, pending)
        } else {
          views.setOnClickPendingIntent(R.id.streak_widget_root, null)
        }
      }

      manager.updateAppWidget(appWidgetId, views)
    }
  }
}
`;

// ---------- Modern Dailio-styled Picker Activities (gradient bg, vector icon badges, status dots, Cancel pill) ----------
function buildModernConfigActivity(className, kind) {
  const isGoal = kind === "goal";
  const titleText = isGoal ? "Choose a Goal" : "Choose a Streak";
  const subtitleText = isGoal
    ? "Pick which goal this card tracks on your home screen."
    : "Pick a streak. Tap the card anytime to check in directly.";
  const emptyText = isGoal
    ? "No goals yet. Open Dailio and create a goal first."
    : "No streaks yet. Open Dailio and create a streak first.";
  const iconRes = isGoal ? "ic_widget_target" : "ic_widget_flame";
  const providerClass = isGoal ? "IndividualGoalWidgetProvider" : "IndividualStreakWidgetProvider";
  const bindFn = isGoal ? "bindGoalWidget" : "bindStreakWidget";
  const getArrFn = isGoal ? "getGoals" : "getStreaks";

  return `package ${PKG}

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

class ${className} : Activity() {
  private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID

  private fun dp(value: Int): Int =
    (value * resources.displayMetrics.density).toInt()

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    setResult(RESULT_CANCELED)

    appWidgetId = intent?.extras?.getInt(
      AppWidgetManager.EXTRA_APPWIDGET_ID,
      AppWidgetManager.INVALID_APPWIDGET_ID,
    ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

    if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
      finish()
      return
    }

    val items = DailioWidgetPrefs.${getArrFn}(this)
    val theme = DailioWidgetPrefs.getThemeColors(this)
    val parseColor: (String, String) -> Int = { raw, fallback ->
      runCatching { Color.parseColor(raw) }.getOrElse { Color.parseColor(fallback) }
    }
    val withAlpha: (Int, Int) -> Int = { color, alpha ->
      Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color))
    }
    val topColor = parseColor(theme.gradientTop, "#ebf1ed")
    val midColor = parseColor(theme.gradientMid, "#b9cabe")
    val bottomColor = parseColor(theme.gradientBottom, "#81938a")
    val mutedColor = parseColor(theme.muted, "#50605a")
    val charcoalColor = parseColor(theme.charcoal, "#2d2e2b")
    val inkColor = parseColor(theme.ink, "#121212")

    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      fitsSystemWindows = true
      background = GradientDrawable(
        GradientDrawable.Orientation.TOP_BOTTOM,
        intArrayOf(topColor, midColor, bottomColor),
      )
      setPadding(dp(20), dp(24), dp(20), dp(20))
    }

    // Header bar
    val header = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(dp(4), dp(12), dp(4), dp(20))
    }

    header.addView(TextView(this).apply {
      text = "${titleText}"
      textSize = 26f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(inkColor)
      letterSpacing = -0.02f
    })

    header.addView(TextView(this).apply {
      text = "${subtitleText}"
      textSize = 13.5f
      setTextColor(mutedColor)
      setPadding(0, dp(6), 0, 0)
    })

    root.addView(header)

    val list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }

    if (items.length() == 0) {
      val emptyCard = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        setPadding(dp(24), dp(40), dp(24), dp(40))
        background = GradientDrawable().apply {
          setColor(withAlpha(topColor, 0xB8))
          cornerRadius = dp(24).toFloat()
        }
      }
      emptyCard.addView(ImageView(this).apply {
        setImageResource(R.drawable.${iconRes})
        setColorFilter(mutedColor)
        layoutParams = LinearLayout.LayoutParams(dp(36), dp(36)).apply { bottomMargin = dp(12) }
      })
      emptyCard.addView(TextView(this).apply {
        text = "${emptyText}"
        textSize = 14f
        setTextColor(mutedColor)
        gravity = Gravity.CENTER
      })
      list.addView(emptyCard)
    } else {
      for (i in 0 until items.length()) {
        val item = items.optJSONObject(i) ?: continue
        val itemId = item.optString("id")
        val name = item.optString("name", "${isGoal ? "Goal" : "Streak"}")
        ${
          isGoal
            ? `val status = item.optString("status", "active")
        val isWarn = status == "paused"
        val isDone = status == "completed"
        val badgeText = "\${item.optString("valueLabel")} \${item.optString("unitLabel")}".trim()
        val statusText = item.optString("statusLabel", "ACTIVE")
        val iconTint = if (isWarn) Color.parseColor("#8F3D34") else inkColor
        val iconBgColor = if (isWarn) Color.parseColor("#F2D7D5") else if (isDone) midColor else withAlpha(midColor, 0xAD)
        val pillBgColor = if (isWarn) Color.parseColor("#F2D7D5") else charcoalColor
        val pillTextColor = if (isWarn) Color.parseColor("#8F3D34") else topColor`
            : `val checked = item.optBoolean("checkedInToday", false) || item.optString("lastCheckInDate", "") == DailioWidgetPrefs.todayKey()
        val isWarn = !checked
        val count = item.optInt("streak", 0)
        val badgeText = "\$count \${if (count == 1) "day" else "days"}"
        val statusText = if (checked) "CHECKED IN" else "CHECK IN"
        val iconTint = if (isWarn) Color.parseColor("#8F3D34") else topColor
        val iconBgColor = if (isWarn) Color.parseColor("#F2D7D5") else charcoalColor
        val pillBgColor = if (isWarn) Color.parseColor("#F2D7D5") else charcoalColor
        val pillTextColor = if (isWarn) Color.parseColor("#8F3D34") else topColor`
        }

        val card = LinearLayout(this).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(dp(16), dp(16), dp(16), dp(16))
          background = GradientDrawable().apply {
            setColor(withAlpha(topColor, 0xDC))
            cornerRadius = dp(22).toFloat()
          }
          layoutParams = LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
          ).apply { bottomMargin = dp(12) }
          setOnClickListener {
            DailioWidgetPrefs.${bindFn}(this@${className}, appWidgetId, itemId)
            val manager = AppWidgetManager.getInstance(this@${className})
            ${providerClass}.updateWidget(this@${className}, manager, appWidgetId)
            setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId))
            finish()
          }
        }

        val iconBox = FrameLayout(this).apply {
          background = GradientDrawable().apply {
            setColor(iconBgColor)
            cornerRadius = dp(14).toFloat()
          }
          layoutParams = LinearLayout.LayoutParams(dp(44), dp(44)).apply { marginEnd = dp(14) }
        }
        iconBox.addView(ImageView(this).apply {
          setImageResource(R.drawable.${iconRes})
          setColorFilter(iconTint)
          layoutParams = FrameLayout.LayoutParams(dp(22), dp(22), Gravity.CENTER)
        })
        card.addView(iconBox)

        val textCol = LinearLayout(this).apply {
          orientation = LinearLayout.VERTICAL
          layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        textCol.addView(TextView(this).apply {
          text = name
          textSize = 16.5f
          setTypeface(typeface, Typeface.BOLD)
          setTextColor(inkColor)
          maxLines = 1
        })

        val statusRow = LinearLayout(this).apply {
          orientation = LinearLayout.HORIZONTAL
          gravity = Gravity.CENTER_VERTICAL
          setPadding(0, dp(3), 0, 0)
        }
        statusRow.addView(TextView(this).apply {
          text = statusText
          textSize = 10.5f
          setTypeface(typeface, Typeface.BOLD)
          setTextColor(if (isWarn) Color.parseColor("#8F3D34") else mutedColor)
        })
        ${
          !isGoal
            ? `statusRow.addView(View(this).apply {
          background = GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(if (isWarn) Color.parseColor("#D94B43") else Color.parseColor("#2E9E5B"))
          }
          layoutParams = LinearLayout.LayoutParams(dp(7), dp(7)).apply { marginStart = dp(5) }
        })`
            : ""
        }
        textCol.addView(statusRow)
        card.addView(textCol)

        val pill = TextView(this).apply {
          text = badgeText
          textSize = 12f
          setTypeface(typeface, Typeface.BOLD)
          setTextColor(pillTextColor)
          setPadding(dp(12), dp(7), dp(12), dp(7))
          background = GradientDrawable().apply {
            setColor(pillBgColor)
            cornerRadius = dp(999).toFloat()
          }
        }
        card.addView(pill)

        list.addView(card)
      }
    }

    root.addView(
      ScrollView(this).apply {
        isVerticalScrollBarEnabled = false
        addView(list)
      },
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f),
    )

    val cancelBtn = TextView(this).apply {
      text = "Cancel"
      textSize = 14f
      setTypeface(typeface, Typeface.BOLD)
      setTextColor(inkColor)
      gravity = Gravity.CENTER
      setPadding(0, dp(14), 0, dp(14))
      background = GradientDrawable().apply {
        setColor(withAlpha(topColor, 0xCC))
        cornerRadius = dp(18).toFloat()
      }
      layoutParams = LinearLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.WRAP_CONTENT,
      ).apply { topMargin = dp(12) }
      setOnClickListener { finish() }
    }
    root.addView(cancelBtn)

    setContentView(root)
  }
}
`;
}

// ---------- React Native Bridge Module ----------
const STORE_MODULE_KT = `package ${PKG}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.uimanager.ViewManager

class DailioWidgetStoreModule(
  private val reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "DailioWidgetStore"

  @ReactMethod
  fun setGoalsJson(json: String) {
    DailioWidgetPrefs.setGoalsJson(reactContext, json)
    IndividualGoalWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setStreaksJson(json: String) {
    DailioWidgetPrefs.setStreaksJson(reactContext, json)
    IndividualStreakWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setCommonTasksJson(json: String) {
    DailioWidgetPrefs.setTasksJson(reactContext, "common", json)
    CommonTasksWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setDailyTasksJson(json: String) {
    DailioWidgetPrefs.setTasksJson(reactContext, "daily", json)
    DailyTasksWidgetProvider.refreshAll(reactContext)
  }

  @ReactMethod
  fun setThemeJson(json: String) {
    DailioWidgetPrefs.setThemeJson(reactContext, json)
  }

  @ReactMethod
  fun consumePendingCheckIns(promise: Promise) {
    promise.resolve(DailioWidgetPrefs.consumePendingCheckIns(reactContext))
  }

  @ReactMethod
  fun consumePendingTaskActions(promise: Promise) {
    promise.resolve(DailioWidgetPrefs.consumePendingTaskActions(reactContext))
  }
}

class DailioWidgetStorePackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
    listOf(DailioWidgetStoreModule(reactContext))

  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
`;

function writeFileSafe(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content, "utf8");
}

function upsertReceiver(app, entry) {
  app.receiver = app.receiver || [];
  const name = entry.$["android:name"];
  const idx = app.receiver.findIndex((r) => r.$?.["android:name"] === name);
  if (idx >= 0) app.receiver[idx] = entry;
  else app.receiver.push(entry);
}

function upsertActivity(app, entry) {
  app.activity = app.activity || [];
  const name = entry.$["android:name"];
  const idx = app.activity.findIndex((a) => a.$?.["android:name"] === name);
  if (idx >= 0) app.activity[idx] = entry;
  else app.activity.push(entry);
}

function upsertService(app, entry) {
  app.service = app.service || [];
  const name = entry.$["android:name"];
  const idx = app.service.findIndex((s) => s.$?.["android:name"] === name);
  if (idx >= 0) app.service[idx] = entry;
  else app.service.push(entry);
}

module.exports = function withIndividualGoalWidgets(config) {
  config = withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const appMain = path.join(modConfig.modRequest.platformProjectRoot, "app", "src", "main");
      const resDir = path.join(appMain, "res");
      const javaDir = path.join(appMain, "java", PKG_PATH);

      writeFileSafe(path.join(resDir, "drawable", "widget_bg_light.xml"), WIDGET_BG_LIGHT);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_reddish.xml"), WIDGET_BG_REDDISH);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_completed.xml"), WIDGET_BG_COMPLETED);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_charcoal.xml"), WIDGET_BG_CHARCOAL);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_sq_light.xml"), WIDGET_BG_SQ_LIGHT);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_sq_reddish.xml"), WIDGET_BG_SQ_REDDISH);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_sq_completed.xml"), WIDGET_BG_SQ_COMPLETED);
      writeFileSafe(path.join(resDir, "drawable", "widget_bg_sq_charcoal.xml"), WIDGET_BG_SQ_CHARCOAL);
      writeFileSafe(path.join(resDir, "drawable", "widget_plus_pill.xml"), WIDGET_PLUS_PILL);

      // Copy crisp nodpi PNG widget previews for HyperOS and legacy Android widget pickers.
      const previewsSrcDir = path.join(modConfig.modRequest.projectRoot, "assets", "widget-previews");
      const nodpiDir = path.join(resDir, "drawable-nodpi");
      fs.mkdirSync(nodpiDir, { recursive: true });
      for (const file of [
        "preview_common_tasks.png",
        "preview_daily_tasks.png",
        "preview_goal.png",
        "preview_streak.png",
      ]) {
        const src = path.join(previewsSrcDir, file);
        if (fs.existsSync(src)) {
          fs.copyFileSync(src, path.join(nodpiDir, file));
        }
      }

      writeFileSafe(path.join(resDir, "layout", "widget_tasks_card.xml"), TASKS_WIDGET_LAYOUT);
      writeFileSafe(path.join(resDir, "layout", "widget_task_row.xml"), TASKS_WIDGET_ROW_LAYOUT);
      writeFileSafe(path.join(resDir, "layout", "widget_individual_goal.xml"), GOAL_WIDGET_LAYOUT);
      writeFileSafe(path.join(resDir, "layout", "widget_individual_streak.xml"), STREAK_WIDGET_LAYOUT);
      writeFileSafe(
        path.join(resDir, "layout", "widget_preview_common_tasks.xml"),
        COMMON_TASKS_PREVIEW_LAYOUT,
      );
      writeFileSafe(
        path.join(resDir, "layout", "widget_preview_daily_tasks.xml"),
        DAILY_TASKS_PREVIEW_LAYOUT,
      );
      writeFileSafe(path.join(resDir, "layout", "widget_preview_goal.xml"), GOAL_PREVIEW_LAYOUT);
      writeFileSafe(path.join(resDir, "layout", "widget_preview_streak.xml"), STREAK_PREVIEW_LAYOUT);

      writeFileSafe(path.join(resDir, "xml", "common_tasks_widget_info.xml"), COMMON_TASKS_INFO);
      writeFileSafe(path.join(resDir, "xml", "daily_tasks_widget_info.xml"), DAILY_TASKS_INFO);
      writeFileSafe(path.join(resDir, "xml", "individual_goal_widget_info.xml"), GOAL_WIDGET_INFO);
      writeFileSafe(path.join(resDir, "xml", "individual_streak_widget_info.xml"), STREAK_WIDGET_INFO);

      writeFileSafe(path.join(javaDir, "DailioWidgetPrefs.kt"), WIDGET_STORE_KT);
      writeFileSafe(path.join(javaDir, "TaskWidgetListService.kt"), TASK_LIST_SERVICE_KT);
      writeFileSafe(path.join(javaDir, "TasksWidgetProviders.kt"), TASKS_WIDGET_PROVIDERS_KT);
      writeFileSafe(path.join(javaDir, "WidgetTaskComposerActivity.kt"), COMPOSER_ACTIVITY_KT);
      writeFileSafe(path.join(javaDir, "IndividualGoalWidgetProvider.kt"), GOAL_PROVIDER_KT);
      writeFileSafe(path.join(javaDir, "IndividualStreakWidgetProvider.kt"), STREAK_PROVIDER_KT);
      writeFileSafe(
        path.join(javaDir, "GoalWidgetConfigActivity.kt"),
        buildModernConfigActivity("GoalWidgetConfigActivity", "goal"),
      );
      writeFileSafe(
        path.join(javaDir, "StreakWidgetConfigActivity.kt"),
        buildModernConfigActivity("StreakWidgetConfigActivity", "streak"),
      );
      writeFileSafe(path.join(javaDir, "DailioWidgetStoreModule.kt"), STORE_MODULE_KT);

      return modConfig;
    },
  ]);

  config = withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    // Remove legacy expo-widgets Glance receivers so ONLY our 4 widgets appear.
    if (Array.isArray(app.receiver)) {
      app.receiver = app.receiver.filter(
        (r) =>
          !(r["meta-data"] || []).some(
            (m) => m.$?.["android:name"] === "expo.modules.widgets.NAME",
          ),
      );
    }

    upsertService(app, {
      $: {
        "android:name": ".TaskWidgetListService",
        "android:permission": "android.permission.BIND_REMOTEVIEWS",
        "android:exported": "false",
      },
    });

    upsertReceiver(app, {
      $: {
        "android:name": ".CommonTasksWidgetProvider",
        "android:exported": "true",
        "android:label": "Common Tasks",
      },
      "intent-filter": [
        {
          action: [
            { $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } },
            { $: { "android:name": `${PKG}.ACTION_TASK_WIDGET_ROW_CLICK` } },
          ],
        },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/common_tasks_widget_info",
          },
        },
      ],
    });

    upsertReceiver(app, {
      $: {
        "android:name": ".DailyTasksWidgetProvider",
        "android:exported": "true",
        "android:label": "Daily Tasks",
      },
      "intent-filter": [
        {
          action: [
            { $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } },
            { $: { "android:name": `${PKG}.ACTION_TASK_WIDGET_ROW_CLICK` } },
          ],
        },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/daily_tasks_widget_info",
          },
        },
      ],
    });

    upsertReceiver(app, {
      $: {
        "android:name": ".IndividualGoalWidgetProvider",
        "android:exported": "true",
        "android:label": "Goal",
      },
      "intent-filter": [
        { action: [{ $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } }] },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/individual_goal_widget_info",
          },
        },
      ],
    });

    upsertReceiver(app, {
      $: {
        "android:name": ".IndividualStreakWidgetProvider",
        "android:exported": "true",
        "android:label": "Streak",
      },
      "intent-filter": [
        {
          action: [
            { $: { "android:name": "android.appwidget.action.APPWIDGET_UPDATE" } },
            { $: { "android:name": `${PKG}.ACTION_STREAK_CHECKIN` } },
          ],
        },
      ],
      "meta-data": [
        {
          $: {
            "android:name": "android.appwidget.provider",
            "android:resource": "@xml/individual_streak_widget_info",
          },
        },
      ],
    });

    upsertActivity(app, {
      $: {
        "android:name": ".WidgetTaskComposerActivity",
        "android:exported": "false",
        "android:excludeFromRecents": "true",
        "android:noHistory": "true",
        "android:taskAffinity": "",
        "android:theme": "@android:style/Theme.Translucent.NoTitleBar",
      },
    });

    upsertActivity(app, {
      $: {
        "android:name": ".GoalWidgetConfigActivity",
        "android:exported": "true",
        "android:theme": "@android:style/Theme.Material.Light.NoActionBar",
      },
      "intent-filter": [
        { action: [{ $: { "android:name": "android.appwidget.action.APPWIDGET_CONFIGURE" } }] },
      ],
    });

    upsertActivity(app, {
      $: {
        "android:name": ".StreakWidgetConfigActivity",
        "android:exported": "true",
        "android:theme": "@android:style/Theme.Material.Light.NoActionBar",
      },
      "intent-filter": [
        { action: [{ $: { "android:name": "android.appwidget.action.APPWIDGET_CONFIGURE" } }] },
      ],
    });

    return modConfig;
  });

  config = withMainApplication(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (!contents.includes("DailioWidgetStorePackage()")) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        "PackageList(this).packages.apply {\n              add(DailioWidgetStorePackage())",
      );
      modConfig.modResults.contents = contents;
    }
    return modConfig;
  });

  return config;
};
