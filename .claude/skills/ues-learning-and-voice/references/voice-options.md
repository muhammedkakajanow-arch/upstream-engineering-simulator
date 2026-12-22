# Voice: options and design

Nothing here is implemented or approved. Statements marked (verify) must be tested on a real device before a decision.

## Options, cheapest first
| Option | Use | Check before relying on it |
|---|---|---|
| Android `TextToSpeech` through a small Capacitor plugin | narration, hints | Russian voice installed? offline? quality (verify) |
| Browser `speechSynthesis` | desktop development | Android WebView may lack it even when Chrome has it (verify) |
| Pre-recorded audio made by the project | fixed narration | file size, re-recording when text changes, rights to the voice |
| Android `SpeechRecognizer` | spoken answers | needs microphone permission; may send audio to a server; offline Russian support (verify) |
| Browser speech recognition | desktop experiments only | may use a remote service; not reliable in WebView (verify) |

Paid voice services are excluded. A third-party Capacitor plugin needs the external-plugin check in `CLAUDE.md`.

## Shape of a future voice layer
Keep it behind one small interface, so that the provider can change:
```
speak(textId, { locale }) -> Promise     stop()     isAvailable() -> boolean
listen({ locale, expected }) -> Promise<{ text, confidence }>     (later)
```
- Learning logic sends a text id. It does not know which provider speaks, and the simulation knows nothing about voice.
- The silent provider is the default. Everything must work without sound.
- Speech never blocks a step. A new step stops the old narration.

## Teaching with voice
- Speak the same meaning as the screen, in shorter sentences. Always show the text too.
- Narrate while the camera rests on the object, not during fast movement.
- User controls: on/off, repeat, volume, speed. Off must be easy to find.
- Spoken answers: accept synonyms, repeat what was understood, always offer a tap alternative, and never score pronunciation.
- Ask for the microphone only when the learner starts a spoken exercise. Tell them where the audio goes.
