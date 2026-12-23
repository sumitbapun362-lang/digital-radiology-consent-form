import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildStaticAudioUrl,
  buildTtsCacheKey,
  buildTtsRequestPayload,
  calculateFittedPlaybackRate,
  findMatchingSpeechSynthesisVoice,
  getIndicTrans2LangCode,
  getPrefetchSceneIndices,
  getSarvamLangCode,
  INDICTRANS2_LANG_CODES,
  LANGUAGE_SPEECH_NAMES,
  SARVAM_LANG_CODES,
  shouldMuteVideoElement,
  shouldPauseVideoAtSceneBoundary,
  usesExternalTtsAudio,
} from './audioCueHelper';
import { LANGUAGE_OPTIONS, PATIENT_TRANSLATIONS } from '../i18n/translations';
import { CHECKLIST_TRANSLATIONS } from '../i18n/checklistTranslations';
import { SPEECH_LANG_TAGS, VIDEO_SOURCE_CONFIG } from '../config/videoConfig';

test('all 12 languages have complete Form A, B, C captions, checklist translations, and Sarvam/IndicTrans2 mappings', () => {
  assert.equal(LANGUAGE_OPTIONS.length, 12);
  for (const opt of LANGUAGE_OPTIONS) {
    assert.ok(LANGUAGE_SPEECH_NAMES[opt.code], `Missing speech name for ${opt.code}`);
    assert.ok(SPEECH_LANG_TAGS[opt.code], `Missing BCP-47 tag for ${opt.code}`);
    assert.ok(SARVAM_LANG_CODES[opt.code], `Missing Sarvam code for ${opt.code}`);
    assert.ok(INDICTRANS2_LANG_CODES[opt.code], `Missing IndicTrans2 code for ${opt.code}`);

    const formAScenes = PATIENT_TRANSLATIONS[opt.code].video.A;
    const formBScenes = PATIENT_TRANSLATIONS[opt.code].video.B;
    const formCScenes = PATIENT_TRANSLATIONS[opt.code].video.C;
    assert.equal(formAScenes.length, 6, `Form A should have 6 scenes for ${opt.code}`);
    assert.equal(formBScenes.length, 7, `Form B should have 7 scenes for ${opt.code}`);
    assert.equal(formCScenes.length, 4, `Form C should have 4 scenes for ${opt.code}`);

    formAScenes.forEach((scene, idx) => {
      assert.ok(scene.caption.trim().length > 10, `Empty Form A caption ${opt.code}[${idx}]`);
      const mp3Path = path.resolve(process.cwd(), 'public', 'assets', 'audio', 'form-A', opt.code, `scene-${idx}.mp3`);
      assert.ok(fs.existsSync(mp3Path), `Missing Form A audio file: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 4000, `Truncated Form A audio file: ${mp3Path}`);
    });
    formBScenes.forEach((scene, idx) => {
      assert.ok(scene.caption.trim().length > 10, `Empty Form B caption ${opt.code}[${idx}]`);
      assert.ok(
        typeof scene.startSec === 'number' && typeof scene.endSec === 'number' && scene.endSec > scene.startSec,
        `Invalid Form B timing for ${opt.code}[${idx}]`
      );
      const mp3Path = path.resolve(process.cwd(), 'public', 'assets', 'audio', 'form-B', opt.code, `scene-${idx}.mp3`);
      assert.ok(fs.existsSync(mp3Path), `Missing Form B audio file: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 4000, `Truncated Form B audio file: ${mp3Path}`);
    });
    assert.equal(
      formBScenes[formBScenes.length - 1].endSec,
      VIDEO_SOURCE_CONFIG.B[opt.code].durationSeconds,
      `Form B durationSeconds mismatch for ${opt.code}`
    );
    formCScenes.forEach((scene, idx) => {
      assert.ok(scene.caption.trim().length > 10, `Empty Form C caption ${opt.code}[${idx}]`);
      const mp3Path = path.resolve(process.cwd(), 'public', 'assets', 'audio', 'form-C', opt.code, `scene-${idx}.mp3`);
      assert.ok(fs.existsSync(mp3Path), `Missing Form C audio file: ${mp3Path}`);
      assert.ok(fs.statSync(mp3Path).size > 4000, `Truncated Form C audio file: ${mp3Path}`);
    });

    const checklist = CHECKLIST_TRANSLATIONS[opt.code];
    assert.equal(checklist.initialItems.length, 3);
    assert.equal(checklist.implantItems.length, 19);
    assert.equal(checklist.clinicalQuestions.length, 6);
    assert.equal(checklist.staffItems.length, 6);
  }
});

test('Sarvam AI and IndicTrans2 language code mappers handle Odia, Bengali, Marathi, Punjabi, Assamese, and Gujarati properly', () => {
  assert.equal(getSarvamLangCode('or'), 'od-IN');
  assert.equal(getSarvamLangCode('bn'), 'bn-IN');
  assert.equal(getSarvamLangCode('mr'), 'mr-IN');
  assert.equal(getSarvamLangCode('pa'), 'pa-IN');
  assert.equal(getSarvamLangCode('as'), 'as-IN');
  assert.equal(getSarvamLangCode('gu'), 'gu-IN');

  assert.equal(getIndicTrans2LangCode('en'), 'eng_Latn');
  assert.equal(getIndicTrans2LangCode('or'), 'ory_Orya');
  assert.equal(getIndicTrans2LangCode('bn'), 'ben_Beng');
  assert.equal(getIndicTrans2LangCode('mr'), 'mar_Deva');
  assert.equal(getIndicTrans2LangCode('pa'), 'pan_Guru');
  assert.equal(getIndicTrans2LangCode('as'), 'asm_Beng');
  assert.equal(getIndicTrans2LangCode('gu'), 'guj_Gujr');
});

test('Form A video muting and external TTS routing for English and all 11 Indian languages', () => {
  const hasMp4 = Boolean(VIDEO_SOURCE_CONFIG.A.en.videoUrl);
  assert.equal(hasMp4, true);

  // All 12 languages (including English) mute the raw embedded MP4 audio and use studio-mastered voice-over clips
  for (const lang of ['en', 'hi', 'or', 'te', 'ta', 'bn', 'kn', 'ml', 'mr', 'pa', 'as', 'gu'] as const) {
    assert.equal(shouldMuteVideoElement(lang, true), true);
    assert.equal(usesExternalTtsAudio(lang, true), true);
  }

  // Form C has no MP4 so all 12 languages use external TTS
  for (const lang of ['en', 'hi', 'or', 'te', 'ta', 'bn', 'kn', 'ml', 'mr', 'pa', 'as', 'gu'] as const) {
    assert.equal(shouldMuteVideoElement(lang, false), false);
    assert.equal(usesExternalTtsAudio(lang, false), true);
  }
});

test('buildTtsCacheKey, buildStaticAudioUrl, and buildTtsRequestPayload produce deterministic values', () => {
  assert.equal(buildTtsCacheKey('A', 'mr', 2), 'form-A:mr:scene-2');
  assert.equal(buildStaticAudioUrl('A', 'kn', 2), '/assets/audio/form-A/kn/scene-2.mp3');
  assert.equal(buildStaticAudioUrl('A', 'bn', 1), '/assets/audio/form-A/bn/scene-1.mp3');
  assert.equal(buildStaticAudioUrl('C', 'as', 0), '/assets/audio/form-C/as/scene-0.mp3');
  assert.equal(buildStaticAudioUrl('B', 'gu', 0), '/assets/audio/form-B/gu/scene-0.mp3');
  const payload = buildTtsRequestPayload({
    formId: 'C',
    lang: 'pa',
    sceneIndex: 1,
    text: '  ਪੰਜਾਬੀ ਟੈਸਟ  ',
  });
  assert.deepEqual(payload, {
    text: 'ਪੰਜਾਬੀ ਟੈਸਟ',
    lang: 'pa',
    languageName: 'Punjabi',
    cacheKey: 'form-C:pa:scene-1',
  });
});

test('getPrefetchSceneIndices includes current and next scene safely', () => {
  assert.deepEqual(getPrefetchSceneIndices(0, 6), [0, 1]);
  assert.deepEqual(getPrefetchSceneIndices(5, 6), [5]);
  assert.deepEqual(getPrefetchSceneIndices(2, 4), [2, 3]);
  assert.deepEqual(getPrefetchSceneIndices(0, 0), []);
});

test('calculateFittedPlaybackRate keeps audio within scene window and clamps at 1.28x', () => {
  assert.equal(calculateFittedPlaybackRate(5.2, 7), 1);
  assert.equal(calculateFittedPlaybackRate(8.0, 7), 1.19);
  assert.equal(calculateFittedPlaybackRate(20.0, 7), 1.28);
  assert.equal(calculateFittedPlaybackRate(0, 7), 1);
});

test('findMatchingSpeechSynthesisVoice prefers exact BCP-47 tag then language prefix', () => {
  const voices = [
    { lang: 'en-US', name: 'English US' },
    { lang: 'hi-IN', name: 'Hindi India' },
    { lang: 'ta', name: 'Tamil Generic' },
    { lang: 'mr-IN', name: 'Marathi India' },
  ];

  assert.equal(findMatchingSpeechSynthesisVoice(voices, 'hi', 'hi-IN')?.name, 'Hindi India');
  assert.equal(findMatchingSpeechSynthesisVoice(voices, 'ta', 'ta-IN')?.name, 'Tamil Generic');
  assert.equal(findMatchingSpeechSynthesisVoice(voices, 'mr', 'mr-IN')?.name, 'Marathi India');
  assert.equal(findMatchingSpeechSynthesisVoice(voices, 'or', 'or-IN'), null);
  assert.equal(findMatchingSpeechSynthesisVoice(voices, 'as', 'as-IN'), null);
});

test('shouldPauseVideoAtSceneBoundary holds video frame cleanly while Odia audio finishes speaking risks', () => {
  assert.equal(
    shouldPauseVideoAtSceneBoundary({
      currentTimeSec: 46.88,
      sceneEndSec: 47,
      totalDurationSec: 66,
      externalTtsNeeded: true,
      isAudioSpeaking: true,
    }),
    true
  );
  // Final scene should let video reach end naturally
  assert.equal(
    shouldPauseVideoAtSceneBoundary({
      currentTimeSec: 65.9,
      sceneEndSec: 66,
      totalDurationSec: 66,
      externalTtsNeeded: true,
      isAudioSpeaking: true,
    }),
    false
  );
  // No hold once audio finishes speaking
  assert.equal(
    shouldPauseVideoAtSceneBoundary({
      currentTimeSec: 46.9,
      sceneEndSec: 47,
      totalDurationSec: 66,
      externalTtsNeeded: true,
      isAudioSpeaking: false,
    }),
    false
  );
  // Forward scrubbing far past current scene end must not freeze on old boundary
  assert.equal(
    shouldPauseVideoAtSceneBoundary({
      currentTimeSec: 34,
      sceneEndSec: 15,
      totalDurationSec: 66,
      externalTtsNeeded: true,
      isAudioSpeaking: true,
    }),
    false
  );
});
