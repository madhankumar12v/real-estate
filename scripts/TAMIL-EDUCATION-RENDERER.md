# MrSa Tamil Educational Video — Local Draft Renderer

This is an isolated, free-first rendering helper. It does **not** modify the Cloudflare Worker, Supabase tables, existing property Shorts, Meta queues, YouTube history, or Google Flow projects.

## What it does

- Reads a Tamil script JSON copied from the separate Education Script Studio.
- Creates narration locally with the Piper Tamil female voice.
- Generates timed Tamil subtitles.
- Uses FFmpeg to render a 1080×1920 MP4 from one background image and the narration.
- Saves the MP4 locally as a draft. It does not upload or publish anything.

## One-time Windows setup

1. Install Node.js 20 or later.
2. Install FFmpeg and make both \`ffmpeg\` and \`ffprobe\` available in Windows PATH.
3. Install Piper TTS: \`py -m pip install piper-tts\`
4. Download the two Rasa Female Tamil model files into a local \`models\` folder:
   - \`ta_IN-rasa_female-medium.onnx\`
   - \`ta_IN-rasa_female-medium.onnx.json\`
   Model source: https://huggingface.co/tinisoft/piper-ta_IN-rasa_female-medium
   License shown by the model publisher: CC BY 4.0. Keep the model attribution with any redistributed voice/model files.
5. Install a Tamil font such as Noto Sans Tamil. The default renderer font name is \`Noto Sans Tamil\`.

Piper's executable is expected to be named \`piper\`. If Windows does not resolve it, pass \`--piper\` with the full path to \`piper.exe\`.

## Prepare the input

Create \`input.json\`:

\`\`\`json
{
  "title": "மனை வாங்கும் முன் சரிபார்க்க வேண்டிய ஆவணங்கள்",
  "script_tamil": "உங்கள் அங்கீகரிக்கப்பட்ட தமிழ் கல்வி உரையை இங்கே இடவும்."
}
\`\`\`

Choose a legally usable portrait background image (1080×1920 recommended). Use a generic land/property educational image, not a customer photo unless you have permission.

## Render one draft

From the repository root, run:

\`\`\`powershell
node scripts/tamil-education-renderer.mjs --input .\input.json --image .\background.jpg --model .\models\ta_IN-rasa_female-medium.onnx --output .\output\mrsa-tamil-education-draft.mp4
\`\`\`

Optional executable/font overrides:

\`\`\`powershell
node scripts/tamil-education-renderer.mjs --input .\input.json --image .\background.jpg --model .\models\ta_IN-rasa_female-medium.onnx --output .\output\draft.mp4 --piper "C:\Tools\Piper\piper.exe" --font "Noto Sans Tamil"
\`\`\`

## Important limitations

- The voice model is a community Piper model, not a certified voice service. Listen to the result and check Tamil pronunciation before use.
- The first renderer uses one still background image with subtitles; it is a simple draft maker, not an AI scene/video generator.
- The script does not upload MP4 files to Supabase or publish to YouTube, Facebook or Instagram. Review and publish manually.
- This is local rendering, so the computer must be on while it runs. It makes no paid API calls.
- The script is a rendering utility only; it does not change or activate the separate education queue's automation setting.

## Safety

Never paste Supabase service-role keys, Meta tokens, Google refresh tokens or other secrets into the input JSON or command line. Do not use a property owner's private images without permission.
