const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("@expo/config-plugins");

// Exact Lucide vector paths matching the icons used inside the Dailio app.
const VECTOR_DRAWABLES = {
  ic_widget_circle: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M12,2.5a9.5,9.5 0 1,0 0,19a9.5,9.5 0 1,0 0,-19z"
        android:fillColor="#00000000"
        android:strokeWidth="1.9"
        android:strokeColor="#81938a" />
</vector>`,

  ic_widget_circle_checked: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20z"
        android:fillColor="#2d2e2b" />
    <path
        android:pathData="M16.5,8.5L10.5,14.5l-3,-3"
        android:strokeWidth="2.4"
        android:strokeColor="#ebf1ed"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,

  ic_widget_trash: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M3,6h18"
        android:strokeWidth="1.8"
        android:strokeColor="#50605a"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M19,6v14c0,1 -1,2 -2,2H7c-1,0 -2,-1 -2,-2V6"
        android:strokeWidth="1.8"
        android:strokeColor="#50605a"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M8,6V4c0,-1 1,-2 2,-2h4c1,0 2,1 2,2v2"
        android:strokeWidth="1.8"
        android:strokeColor="#50605a"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M10,11v6"
        android:strokeWidth="1.8"
        android:strokeColor="#50605a"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M14,11v6"
        android:strokeWidth="1.8"
        android:strokeColor="#50605a"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,

  ic_widget_plus: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M5,12h14"
        android:strokeWidth="2.4"
        android:strokeColor="#ebf1ed"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M12,5v14"
        android:strokeWidth="2.4"
        android:strokeColor="#ebf1ed"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,

  ic_widget_check: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M20,6L9,17l-5,-5"
        android:strokeWidth="3"
        android:strokeColor="#ebf1ed"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,

  ic_widget_target: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M12,2a10,10 0 1,0 0,20a10,10 0 1,0 0,-20z"
        android:strokeWidth="2.2"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M12,6a6,6 0 1,0 0,12a6,6 0 1,0 0,-12z"
        android:strokeWidth="2.2"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
    <path
        android:pathData="M12,10a2,2 0 1,0 0,4a2,2 0 1,0 0,-4z"
        android:strokeWidth="2.2"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,

  ic_widget_dot_green: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="8dp"
    android:height="8dp"
    android:viewportWidth="8"
    android:viewportHeight="8">
    <path
        android:pathData="M4,1a3,3 0 1,0 0,6a3,3 0 1,0 0,-6z"
        android:fillColor="#2E9E5B" />
</vector>`,

  ic_widget_dot_red: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="8dp"
    android:height="8dp"
    android:viewportWidth="8"
    android:viewportHeight="8">
    <path
        android:pathData="M4,1a3,3 0 1,0 0,6a3,3 0 1,0 0,-6z"
        android:fillColor="#D94B43" />
</vector>`,

  ic_widget_flame: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:pathData="M8.5,14.5A2.5,2.5 0 0,0 11,12c0,-1.38 -0.5,-2 -1,-3 -1.072,-2.143 -0.224,-4.054 2,-6 0.5,2.5 2,4.9 4,6.5 2,1.6 3,3.5 3,5.5a7,7 0 1,1 -14,0c0,-1.153 0.433,-2.294 1,-3a2.5,2.5 0 0,0 2.5,2.5z"
        android:strokeWidth="2.2"
        android:strokeColor="#FFFFFFFF"
        android:strokeLineCap="round"
        android:strokeLineJoin="round" />
</vector>`,
};

module.exports = function withWidgetIcons(config) {
  return withDangerousMod(config, [
    "android",
    async (modConfig) => {
      const drawableDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app",
        "src",
        "main",
        "res",
        "drawable",
      );
      fs.mkdirSync(drawableDir, { recursive: true });
      for (const [name, xml] of Object.entries(VECTOR_DRAWABLES)) {
        fs.writeFileSync(path.join(drawableDir, `${name}.xml`), xml, "utf8");
      }
      return modConfig;
    },
  ]);
};
