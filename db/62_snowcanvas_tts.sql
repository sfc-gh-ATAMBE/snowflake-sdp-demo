-- =============================================================================
-- 62_snowcanvas_tts.sql — ElevenLabs narration for SnowCanvas (host / co-host voices)
-- Prereq (run once, NEVER commit the key): create the secret from the macOS Keychain:
--   K=$(security find-generic-password -s cortex_elevenlabs -w)
--   CREATE OR REPLACE SECRET {{DB_NAME}}.PUBLIC.ELEVENLABS_API_KEY TYPE = GENERIC_STRING SECRET_STRING = '<K>';
--   (write to a umask-077 temp file, run with snow sql -f, delete the file)
-- Network rule SPCS_DB.SERVICES.ELEVENLABS_RULE (api.elevenlabs.io:443) already exists in the account.
-- Token: {{DB_NAME}}
-- =============================================================================
CREATE EXTERNAL ACCESS INTEGRATION IF NOT EXISTS {{DB_NAME}}_ELEVENLABS_EAI
  ALLOWED_NETWORK_RULES = (SPCS_DB.SERVICES.ELEVENLABS_RULE)
  ALLOWED_AUTHENTICATION_SECRETS = ({{DB_NAME}}.PUBLIC.ELEVENLABS_API_KEY)
  ENABLED = TRUE;

CREATE TABLE IF NOT EXISTS {{DB_NAME}}.PUBLIC.SNOWCANVAS_TTS_CACHE
  (HASH STRING, VOICE_ID STRING, MP3_B64 STRING, CREATED_AT TIMESTAMP_NTZ DEFAULT CURRENT_TIMESTAMP());

CREATE OR REPLACE FUNCTION {{DB_NAME}}.PUBLIC.ELEVENLABS_TTS(TXT STRING, VOICE_ID STRING)
RETURNS STRING
LANGUAGE PYTHON
RUNTIME_VERSION = '3.11'
PACKAGES = ('requests')
HANDLER = 'tts'
EXTERNAL_ACCESS_INTEGRATIONS = ({{DB_NAME}}_ELEVENLABS_EAI)
SECRETS = ('key' = {{DB_NAME}}.PUBLIC.ELEVENLABS_API_KEY)
COMMENT = 'SnowCanvas narration: text -> base64 MP3 via ElevenLabs (eleven_multilingual_v2)'
AS $$
import base64, re, requests, _snowflake

def tts(txt, voice_id):
    if not txt or not voice_id or not re.fullmatch(r"[A-Za-z0-9]{10,40}", voice_id):
        return None
    r = requests.post(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        headers={"xi-api-key": _snowflake.get_generic_secret_string("key"), "Accept": "audio/mpeg"},
        json={"text": txt[:2500], "model_id": "eleven_multilingual_v2",
              "voice_settings": {"stability": 0.5, "similarity_boost": 0.8, "style": 0.2}},
        timeout=60)
    if r.status_code != 200:
        raise Exception(f"ElevenLabs {r.status_code}: {r.text[:200]}")
    return base64.b64encode(r.content).decode()
$$;
