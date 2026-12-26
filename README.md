# Simon

A fitness app that counts your reps and corrects your form in real time using your phone's camera. It covers 8 exercises: squat, lunge, deadlift, push-up, pull-up, bench press, overhead press and biceps curl.

## Download

**[Download Simon for Android (APK, 69 MB)](https://github.com/Alvaro-Calleros/simon/releases/download/v1.0.0/simon.apk)**

Open the file on your phone and allow installs from that source. It needs Android 7 or newer and works offline. This is an early version, and the form checks are still being calibrated.

## Technologies

| Part | Built with |
| --- | --- |
| Mobile app | React Native, Expo, TypeScript |
| Pose detection | MediaPipe Pose Landmarker, running in a WebView |
| Voice feedback | The phone's own text-to-speech, through expo-speech |
| Storage | AsyncStorage, on the phone |
| Video analysis engine | Python, MediaPipe, OpenCV, NumPy |
| Tests | pytest, Node test runner |
| AI-assisted development | Claude Code |

## How it works

```
Camera -> Body landmarks -> Joint angles -> Rep counter -> Form rules -> Voice and score
```

1. **Body landmarks:** MediaPipe finds 33 points on the body in each frame, such as shoulders, hips and knees.
2. **Joint angles:** those points become angles, like how far the knee is bent. They are smoothed over time to remove jitter.
3. **Rep counter:** a state machine follows the main joint of the exercise from top to bottom and back. A rep only counts if it covers the full range.
4. **Form rules:** each rep is checked against simple rules, such as squat depth or trunk lean. The rules are JSON files, so adjusting an exercise doesn't mean changing code.
5. **Feedback:** the app says the rep number or the correction out loud, and saves a form score for each rep.

**Auto-detection** counts the movement as every exercise at once, then suggests the one whose reps look right.

**Two engines, one set of rules:** the Python engine analyzes recorded videos, and the TypeScript engine runs inside the app. Both read the same rules and are tested against the same data, so they give the same results.

**Privacy:** detection runs on the device. Video is never uploaded or saved.

## Credits

Real-movement test data comes from clips by FitnessScape on Wikimedia Commons, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
