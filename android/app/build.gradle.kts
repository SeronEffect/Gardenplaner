plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// Release: tag v1.2.3 or v1.2.3-rc4 (.github/workflows/release.yml). Android only installs updates with a higher versionCode;
// a final version counts as "rc 99", so it is newer than its release candidates.
val version = System.getenv("APP_VERSION") ?: "0.0.0"
val versionParts = Regex("(\\d+)\\.(\\d+)\\.(\\d+)(?:-rc(\\d+))?").matchEntire(version)?.groupValues
    ?: error("APP_VERSION must look like 1.2.3 or 1.2.3-rc4, got $version")

android {
    namespace = "io.github.seroneffect.gardenplaner"
    compileSdk = 37

    defaultConfig {
        applicationId = "io.github.seroneffect.gardenplaner"
        minSdk = 26
        // shortcut: 36, because from 37 on Android 17 asks for a permission before the app may reach the home network
        // (ACCESS_LOCAL_NETWORK); raise it together with that request when Android stops granting it to older targets
        targetSdk = 36
        versionName = version
        val (major, minor, patch) = versionParts.slice(1..3).map(String::toInt)
        versionCode = maxOf(1, ((major * 100 + minor) * 100 + patch) * 100 + (versionParts[4].toIntOrNull() ?: 99))
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        // Public test key (only for ….debug): every CI build has the same one, so test builds update each other
        getByName("debug") { storeFile = file("debug.keystore") }
        // Key: docs/Android-App.md
        System.getenv("ANDROID_KEYSTORE")?.let { path ->
            create("release") {
                storeFile = file(path)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = "gardenplaner"
                keyPassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        // Own id, so a test build can be installed next to the released app
        debug { applicationIdSuffix = ".debug" }
        release { signingConfig = signingConfigs.findByName("release") }
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.13.1")
    implementation("androidx.core:core-ktx:1.20.0")
    implementation("androidx.glance:glance-appwidget:1.2.0")
    implementation("androidx.work:work-runtime:2.12.0")
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517") // Android's own is only a stub in unit tests
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.4.1")
}
