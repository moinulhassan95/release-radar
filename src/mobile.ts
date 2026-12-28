// Match complete words in normalized paths, including snake_case filenames.
function words(pattern: RegExp) {
  return new RegExp("(^|[/_ .-])(" + pattern.source + ")(?=[/_ .-]|$)");
}

export const mobileRules = [
  // A shared engine such as AVPlayer or ExoPlayer can play either kind of media.
  {
    name: "Video playback",
    path: words(/video[-_]?player|video[-_]?playback|video[-_]?view|av-player-layer|av-player-view-controller/),
    code: /\b(AVPlayerViewController|AVPlayerLayer|VideoPlayer|VideoView|StyledPlayerView|setVideoSurface|setVideoTextureView|onRenderedFirstFrame|onVideoSizeChanged)\b/,
    check: "Play a video, seek, rotate and leave full screen. Check that the picture resumes at the right time and stays in sync with sound.",
  },
  {
    name: "Audio playback",
    path: words(/audio[-_]?(player|playback|focus)|music[-_]?player|podcast[-_]?player|av-audio-player/),
    code: /\b(AVAudioPlayer|AVAudioPlayerNode|AudioTrack|AudioFocusRequest|requestAudioFocus|abandonAudioFocus|onAudioFocusChange|AudioPlaybackConfiguration)\b/,
    check: "Play audio, interrupt it with another app and disconnect headphones. Verify pause, resume and audio routing without duplicate sound.",
  },
  {
    name: "Media playback and controls",
    path: words(/av-player|exo-?player|media[-_]?(player|session|controller)|now[-_]?playing|playback[-_]?controls/),
    code: /\b(AVPlayer|AVQueuePlayer|AVPlayerItem|ExoPlayer|MediaPlayer|MediaSessionCompat|MediaSessionService|MediaSession|MPNowPlayingInfoCenter|MPRemoteCommandCenter|PlaybackStateCompat|playWhenReady)\b/,
    check: "Start playback, pause, seek and resume. Check that the app and any lock-screen controls show the same state and position.",
  },
  {
    name: "Streaming and buffering",
    path: words(/hls|live[-_]?stream|adaptive[-_]?streaming|buffering/),
    code: /\b(HlsMediaSource|DashMediaSource|DefaultLoadControl|preferredPeakBitRate|preferredForwardBufferDuration|isPlaybackLikelyToKeepUp|automaticallyWaitsToMinimizeStalling)\b/,
    check: "Throttle the connection, go offline and reconnect. Check buffering feedback, recovery and playback position.",
  },
  {
    name: "Captions and media tracks",
    path: words(/subtitles?|captions?|closed[-_]?captions?|audio[-_]?tracks?|track[-_]?selector/),
    code: /\b(AVMediaSelectionGroup|AVMediaSelectionOption|AVPlayerItemLegibleOutput|SubtitleView|SubtitleConfiguration|setPreferredTextLanguage|setPreferredAudioLanguage|onCues)\b/,
    check: "Switch languages, enable captions and seek. Check the selected tracks, timing and ability to turn captions off.",
  },
  {
    name: "Casting and picture in picture",
    path: words(/chromecast|air[-_]?play|picture[-_]in[-_]picture|cast[-_]?(session|player|button)/),
    code: /\b(AVPictureInPictureController|AVRoutePickerView|GCKCastContext|CastContext|CastSession|PictureInPictureParams|enterPictureInPictureMode|onPictureInPictureModeChanged)\b/,
    check: "Move playback to the supported remote or floating player, then return to the app. Verify position and controls and listen for duplicate audio.",
  },
  {
    name: "Camera and video capture",
    path: words(/camera|camera[-_]?x|image[-_]?capture|video[-_]?(capture|recorder)|photo[-_]?capture/),
    code: /\b(AVCapturePhotoOutput|AVCaptureVideoPreviewLayer|AVCaptureMovieFileOutput|AVCaptureVideoDataOutput|CameraX|ProcessCameraProvider|CameraDevice|ImageCapture|VideoCapture|CameraSelector)\b/,
    check: "Deny camera access, grant it and capture in both orientations. Check that the saved result matches the preview and capture stops on exit.",
  },
  {
    name: "Microphone and recording",
    path: words(/microphone|audio[-_]?record(er|ing)?|voice[-_]?(memo|recorder)/),
    code: /\b(AVAudioRecorder|AudioRecord|requestRecordPermission|RECORD_AUDIO|AVAudioApplication|setAudioSource)\b/,
    check: "Deny and restore microphone access. Record, interrupt and replay a clip. Verify that stopping releases the microphone.",
  },
  {
    name: "Photo library and galleries",
    path: words(/photo[-_]?(library|picker|gallery)|image[-_]?picker|gallery/),
    code: /\b(PHPhotoLibrary|PHAsset|PHPickerViewController|PhotosPicker|PickVisualMedia|PickMultipleVisualMedia|ACTION_PICK_IMAGES|READ_MEDIA_IMAGES)\b/,
    check: "Allow selected photos only. Pick one, cancel a second selection and reopen the app. Verify that the selected image remains usable without exposing other photos.",
  },
  {
    name: "Calls and conferencing",
    path: words(/call[-_]?(kit|screen|manager)|voip|web[-_]?rtc|video[-_]?call|conference/),
    code: /\b(CXProvider|CXCallController|PKPushRegistry|RTCPeerConnection|PeerConnectionFactory|ConnectionService|TelecomManager|InCallService)\b/,
    check: "Accept and decline incoming calls, toggle mute and end the call. Check that microphone and camera access stop after hang-up.",
  },
  {
    name: "Push and local notifications",
    path: words(/push[-_]?notifications?|notifications?|messaging[-_]?service|apns|fcm/),
    code: /\b(UNUserNotificationCenter|UNNotificationRequest|registerForRemoteNotifications|didReceiveRemoteNotification|FirebaseMessagingService|FirebaseMessaging|NotificationCompat|NotificationChannel|POST_NOTIFICATIONS)\b/,
    check: "Test permission denial and delivery with the app open, backgrounded and closed. Tap a notification and verify the intended destination opens once.",
  },
  {
    name: "Deep links and navigation",
    path: words(/deep[-_]?links?|app[-_]?links?|universal[-_]?links?|navigation|nav[-_]?host|router/),
    code: /\b(onOpenURL|openURLContexts|NSUserActivityTypeBrowsingWeb|NavigationStack|NavHost|NavController|NavDeepLinkBuilder|handleDeepLink|navDeepLink|findNavController)\b/,
    check: "Open a valid destination from a cold start and while signed out. Check back navigation and ensure an invalid target fails safely.",
  },
  {
    name: "Maps and location",
    path: words(/maps?|location|geofenc(e|ing)|gps|map[-_]?view/),
    code: /\b(CLLocationManager|CLLocationCoordinate2D|MKMapView|MKMapItem|GoogleMap|MapView|FusedLocationProviderClient|GeofencingClient|ACCESS_FINE_LOCATION|ACCESS_COARSE_LOCATION)\b/,
    check: "Try approximate, precise and denied location access. Verify the map or location result updates and a usable fallback appears when unavailable.",
  },
  {
    name: "Permissions and privacy",
    path: words(/permissions?|privacy|consent|tracking[-_]?authorization/),
    code: /\b(ATTrackingManager|requestTrackingAuthorization|requestWhenInUseAuthorization|requestAlwaysAuthorization|requestAuthorization|requestPermissions|RequestMultiplePermissions|RequestPermission|checkSelfPermission|shouldShowRequestPermissionRationale)\b/,
    check: "Decline the permission, reopen the feature and grant access in settings. Verify the feature recovers and respects later revocation.",
  },
  {
    name: "Biometrics and secure storage",
    path: words(/biometrics?|face[-_]?id|touch[-_]?id|keychain|keystore|secure[-_]?storage/),
    code: /\b(LAContext|LAPolicy|evaluatePolicy|SecItemAdd|SecItemCopyMatching|SecItemDelete|BiometricPrompt|BiometricManager|AndroidKeyStore|EncryptedSharedPreferences)\b/,
    check: "Cancel biometric verification and try the fallback. Check that sensitive data stays locked until verification succeeds and remains protected after restart.",
  },
  {
    name: "Subscriptions and purchases",
    path: words(/subscriptions?|paywall|in[-_]?app[-_]?purchases?|store[-_]?kit|purchase[-_]?manager/),
    code: /\b(SKPaymentQueue|SKProductsRequest|SKPaymentTransaction|currentEntitlements|BillingClient|PurchasesUpdatedListener|launchBillingFlow|queryPurchasesAsync|acknowledgePurchase|ProductDetailsParams)\b/,
    check: "Use a sandbox account to purchase, cancel and restore. Confirm entitlement changes after expiry and that a retry does not grant access twice.",
  },
  {
    name: "Messaging and chat",
    path: words(/chat|chats|inbox|conversation|message[-_]?(thread|composer|list)|direct[-_]?messages?/),
    code: /\b(MFMessageComposeViewController|sendChatMessage|sendDirectMessage|markConversationAsRead|ChatMessage|ChatRoom|MessageThread|ConversationViewModel)\b/,
    check: "Send a message offline, reconnect and retry. Check ordering, duplicate delivery and unread counts on another device.",
  },
  {
    name: "Sharing and file exchange",
    path: words(/share[-_]?(sheet|extension|intent)|file[-_]?picker|document[-_]?picker|file[-_]?(import|export)/),
    code: /\b(UIActivityViewController|ShareLink|UIDocumentPickerViewController|fileImporter|fileExporter|ACTION_SEND|ACTION_SEND_MULTIPLE|ACTION_OPEN_DOCUMENT|FileProvider|EXTRA_STREAM)\b/,
    check: "Share or pick a supported file, cancel and retry with a different file. Verify the recipient can access only the intended content.",
  },
  {
    name: "Downloads and uploads",
    path: words(/downloads?|uploads?|file[-_]?transfer/),
    code: /\b(URLSessionDownloadTask|URLSessionUploadTask|downloadTask|uploadTask|DownloadManager|DownloadRequest|UploadTask|enqueueDownload|enqueueUpload)\b/,
    check: "Interrupt a transfer, resume it, then cancel another transfer. Check final file integrity, progress and cleanup of partial files.",
  },
  {
    name: "Background tasks and sync",
    path: words(/background[-_]?(task|worker|sync|refresh)|work[-_]?manager|offline[-_]?sync|sync[-_]?(worker|manager)/),
    code: /\b(BGTaskScheduler|BGAppRefreshTaskRequest|BGProcessingTaskRequest|beginBackgroundTask|WorkManager|CoroutineWorker|PeriodicWorkRequestBuilder|OneTimeWorkRequestBuilder|enqueueUniqueWork|SyncAdapter)\b/,
    check: "Queue work offline, background the app and reconnect. Verify retries finish once and the foreground view shows the latest data.",
  },
  {
    name: "App lifecycle and state restoration",
    path: words(/lifecycle|state[-_]?restoration|scene[-_]?delegate|app[-_]?delegate/),
    code: /\b(scenePhase|sceneDidEnterBackground|applicationDidBecomeActive|applicationWillResignActive|onSaveInstanceState|onRestoreInstanceState|SavedStateHandle|ProcessLifecycleOwner|rememberSaveable)\b/,
    check: "Enter an unfinished form, background the app and recreate the screen. Verify draft state and navigation recover without replaying a submission.",
  },
  {
    name: "Search and filtering",
    path: words(/search|autocomplete|search[-_]?bar|filter[-_]?(sheet|screen)|sort[-_]?order/),
    code: /\b(UISearchController|UISearchBar|searchable|SearchView|SearchBar|onQueryTextChange|performSearch|searchQuery|applyFilters)\b/,
    check: "Type two queries quickly, apply a filter and clear it. Verify the latest results win and an empty search has a clear recovery path.",
  },
  {
    name: "Onboarding and profiles",
    path: words(/onboarding|on[-_]boarding|profiles?|welcome[-_]?screen|user[-_]?account|account[-_]?settings/),
    code: /\b(OnboardingView|OnboardingScreen|completeOnboarding|hasCompletedOnboarding|UserProfile|updateProfile|ProfileViewModel|deleteAccount)\b/,
    check: "Try a new and a returning account. Edit profile details and switch users. Check that onboarding progress and profile data stay with the correct account.",
  },
  {
    name: "Settings and appearance",
    path: words(/preferences|settings[-_]?(screen|view|activity|fragment)|theme|dark[-_]?mode|appearance/),
    code: /\b(AppStorage|preferredColorScheme|overrideUserInterfaceStyle|PreferenceFragmentCompat|SwitchPreferenceCompat|setDefaultNightMode|isSystemInDarkTheme|MaterialTheme)\b/,
    check: "Change the preference, restart and switch system appearance. Check persistence, contrast and behavior when following system defaults.",
  },
  {
    name: "Accessibility",
    path: words(/accessibility|a11y|talk[-_]?back|voice[-_]?over/),
    code: /\b(UIAccessibility|accessibilityLabel|accessibilityHint|accessibilityTraits|accessibilityElement|AccessibilityNodeInfo|contentDescription|importantForAccessibility|clearAndSetSemantics|stateDescription)\b/,
    check: "Complete the flow with VoiceOver or TalkBack and large text. Verify labels, reading order, actionable controls and spoken state changes.",
  },
  {
    name: "Localization",
    path: words(/localization|localizable|translations?|i18n|l10n|strings\.xml|plurals\.xml|xcstrings|lproj/),
    code: /\b(NSLocalizedString|LocalizedStringKey|StringResource|StringCatalog|LocalConfiguration|setApplicationLocales|pluralStringResource|stringResource|getQuantityString)\b/,
    check: "Switch languages, including a right-to-left locale. Check long labels, plural forms, dates and prices without restarting the device.",
  },
  {
    name: "Embedded web content",
    path: words(/web[-_]?view|custom[-_]?tabs?|in[-_]?app[-_]?browser/),
    code: /\b(WKWebView|WKNavigationDelegate|WKScriptMessageHandler|SFSafariViewController|WebView|WebViewClient|WebChromeClient|CustomTabsIntent|shouldOverrideUrlLoading)\b/,
    check: "Load an allowed page, follow a redirect and go back. Verify external links open as intended and network errors allow a retry.",
  },
  {
    name: "Bluetooth and connected devices",
    path: words(/bluetooth|ble|gatt|peripheral/),
    code: /\b(CBCentralManager|CBPeripheral|CBPeripheralManager|BluetoothGatt|BluetoothLeScanner|BluetoothAdapter|BluetoothDevice|BLUETOOTH_CONNECT|BLUETOOTH_SCAN)\b/,
    check: "Pair a device, move it out of range and reconnect. Verify the correct device resumes communication and scanning stops on exit.",
  },
  {
    name: "NFC and contactless tags",
    path: words(/nfc|ndef/),
    code: /\b(NFCNDEFReaderSession|NFCTagReaderSession|NfcAdapter|NdefMessage|NdefRecord|enableReaderMode)\b/,
    check: "Read a valid and an unsupported tag, then cancel a scan. Verify each tap triggers at most one action and the reader closes.",
  },
  {
    name: "QR and barcode scanning",
    path: words(/qr[-_]?code|barcode|bar[-_]?code|qr[-_]?scanner/),
    code: /\b(VNDetectBarcodesRequest|AVMetadataMachineReadableCodeObject|AVCaptureMetadataOutput|BarcodeScanning|BarcodeScanner|BarcodeScannerOptions|GmsBarcodeScanning|QRCodeReader)\b/,
    check: "Scan a valid code twice and then an unreadable one. Check duplicate prevention, error feedback and camera cleanup.",
  },
  {
    name: "Contacts and calendar",
    path: words(/contacts?|calendar|address[-_]?book|event[-_]?kit/),
    code: /\b(CNContactStore|CNContactPickerViewController|EKEventStore|EKEventEditViewController|ContactsContract|CalendarContract|READ_CONTACTS|READ_CALENDAR)\b/,
    check: "Deny access, grant it and select an entry. Cancel a second edit and check that no unintended contact or event was saved.",
  },
  {
    name: "Health and fitness",
    path: words(/health[-_]?kit|health[-_]?connect|fitness|workout|step[-_]?counter/),
    code: /\b(HKHealthStore|HKWorkoutSession|HKSampleQuery|HealthConnectClient|StepsRecord|ExerciseSessionRecord|TYPE_STEP_COUNTER)\b/,
    check: "Grant access to one data type only, repeat a sync and revoke access. Verify units, date ranges and absence of duplicate samples.",
  },
  {
    name: "Home screen widgets",
    path: words(/widget[-_]?(kit|extension|provider|timeline)|app[-_]?widget|live[-_]?activity/),
    code: /\b(WidgetCenter|TimelineProvider|ActivityAttributes|AppWidgetProvider|AppWidgetManager|GlanceAppWidget|GlanceAppWidgetReceiver)\b/,
    check: "Add the widget, change its data and launch its action. Check refresh, destination and removal of private data after sign-out.",
  },
  {
    name: "Analytics and crash reporting",
    path: words(/analytics|crashlytics|crash[-_]?reporting|telemetry/),
    code: /\b(FirebaseAnalytics|FirebaseCrashlytics|Crashlytics|SentrySDK|logEvent|trackEvent|recordException|setAnalyticsCollectionEnabled)\b/,
    check: "Use a debug build to trigger one event. Check its count and fields, then opt out and verify collection respects consent.",
  },
  {
    name: "Feature flags and remote configuration",
    path: words(/feature[-_]?flags?|remote[-_]?config|feature[-_]?toggles?/),
    code: /\b(FirebaseRemoteConfig|RemoteConfigSettings|fetchAndActivate|FeatureFlag|isFeatureEnabled|LDClient|LaunchDarkly)\b/,
    check: "Exercise both flag states and a failed configuration fetch. Confirm safe defaults and that a refresh updates the intended audience only.",
  },
  {
    name: "Advertising",
    path: words(/ad[-_]?mob|interstitial[-_]?ad|rewarded[-_]?ad|banner[-_]?ad|advertising/),
    code: /\b(GADBannerView|GADInterstitialAd|GADRewardedAd|MobileAds|InterstitialAd|RewardedAd|AdRequest|onUserEarnedReward)\b/,
    check: "Use test ads to check load failure, dismissal and completion. Verify the app remains usable and any earned reward is granted once.",
  },
];
