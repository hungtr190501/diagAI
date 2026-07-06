# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# Add any project specific keep options here:

# Keep OnnxRuntime Java classes — native JNI uses FindClass/GetMethodID by string name
-keep class ai.onnxruntime.** { *; }
-keep interface ai.onnxruntime.** { *; }
-keepclassmembers class ai.onnxruntime.** { *; }
-keepclasseswithmembers class ai.onnxruntime.** { *; }
-keepnames class ai.onnxruntime.**
-keepattributes Signature,InnerClasses,EnclosingMethod
-dontwarn ai.onnxruntime.**

# Also keep onnxruntime react-native bridge
-keep class ai.onnxruntime.reactnative.** { *; }
-keepclassmembers class ai.onnxruntime.reactnative.** { *; }
-dontwarn ai.onnxruntime.reactnative.**
