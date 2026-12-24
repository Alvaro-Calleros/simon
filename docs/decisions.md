# Decisions

Newest first.

| Date | Decision | Discarded alternative | Why |
| --- | --- | --- | --- |
| 2026-12-23 | Build a standalone Android APK locally | Expo cloud builds | Needs no account, and the APK can be tested on this PC first |
| 2026-12-23 | Pack MediaPipe and both models inside the APK | Keep downloading them | Works in a gym without signal. Expo Go still downloads them, because it cannot read files from an APK |
| 2026-12-23 | Generate `app/android` with Expo and keep it out of git | Edit the native project by hand | Native changes live in `app.json` and `app/plugins`, so upgrades stay simple |
| 2026-12-23 | Speak with `expo-speech`, the voice built into the phone | Recorded audio or a cloud voice | No cost or backend, works in Expo Go, and any new message can be spoken |
| 2026-12-23 | Each phrase cuts off the previous one, and a repeated correction is said once every three reps | Queue every phrase | A rep takes about 2 seconds, so a queue would lag behind and nag |
| 2026-12-23 | Count incomplete reps in both engines and save them with the set | Only show the message live | The results did not explain why a rep was missing |
| 2026-12-23 | Suggest the exercise with rules (`signature` in each JSON) and ask before saving | Train a classifier, or switch without asking | Needs no labeled videos, and a wrong guess would give wrong corrections |
| 2026-12-23 | In auto-detect, count the set as every exercise at once | Detect first, then start counting | The first rep is not lost, and correcting the suggestion keeps the right count |
| 2026-12-23 | A workout holds sets, and is saved after each one | Save once at the end | A crash or a closed app does not lose the workout. Older history is converted on load |
| 2026-12-23 | Analyze only while recording, and never store video | Save the video of each set | Avoids storage and complexity. Pausing also stops the detection work |
| 2026-12-23 | Deadlift and overhead press can start a rep from the bottom | Same start as the rest | Those lifts begin low, so the first rep was lost |
| 2026-12-23 | Count the overhead press by shoulder angle | Elbow angle | Lowering the arms to rest also extends the elbow and would add a rep |
| 2026-12-22 | Run Expo on the system Node, even with its version warning | Pin a newer Node inside `app/` | Windows Firewall blocks the pinned copy on public networks, so the phone could not connect |
| 2026-12-22 | Slow video playback down to the speed of detection | Play in real time and skip frames | Skipped frames lost reps: 1 counted instead of 2 on the squat clip |
| 2026-12-22 | Start on the `full` model, switch the live camera to `lite` if frames take over 90 ms | Always `lite` | Same model as the Python engine, with a fallback for slow phones |
| 2026-12-22 | Block MediaPipe's usage metrics with a content security policy | Leave the default | The JS package posts metrics to Google; detection works without it |
| 2026-12-22 | The WebView only outputs landmarks; counting and rules run in the app | Run everything inside the WebView | The logic stays testable without a camera |
| 2026-12-22 | Test the TypeScript engine against fixtures written by the Python engine | Separate tests per language | Any drift between both engines fails a test |
| 2026-12-22 | Bring the JSON rules forward from the next session | Hardcode squat first | The phone app needs them, and both engines read the same files |
| 2026-12-22 | Count a rep only after seeing full extension | Count from the first bottom | Walking into frame mid-rep would add a false rep |
| 2026-12-22 | Smooth angles by elapsed time | Fixed EMA factor per frame | Same smoothing at 60 fps video and 15 fps phone |
| 2026-12-22 | Measure angles in pixels | Normalized landmarks | Normalized coordinates distort angles when the frame is not square |
| 2026-12-22 | Use the `opencv-contrib-python` that MediaPipe installs | Add `opencv-python` | Both packages write to the same `cv2` folder |

## Open

- Thresholds in `engine/rules/*.json` are starting values. Squat, pull-up and bench were checked against one clip each. Push-up, lunge, deadlift, overhead press and biceps curl were only checked against synthetic figures. None are calibrated.
