#!/usr/bin/env node
/**
 * Local, no-API renderer for MrSa Tamil educational video drafts.
 * Requires Piper TTS + FFmpeg/FFprobe installed on the computer.
 * Does not connect to Supabase, Cloudflare, YouTube, Facebook or Instagram.
 */
import { readFile, writeFile, mkdir, rm, mkdtemp } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'

const args = Object.fromEntries(process.argv.slice(2).reduce((out, value, index, all) => {
  if (value.startsWith('--')) out.push([value.slice(2), all[index + 1] && !all[index + 1].startsWith('--') ? all[index + 1] : 'true'])
  return out
}, []))

function required(name) {
  if (!args[name] || args[name] === 'true') throw new Error('Missing required option --' + name)
  return path.resolve(args[name])
}
function run(command, commandArgs, input) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] })
    let stderr = ''
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-12000) })
    child.on('error', error => reject(new Error('Could not start ' + command + '. Install it and ensure it is on PATH. ' + error.message)))
    child.on('close', code => code === 0 ? resolve() : reject(new Error(command + ' exited with code ' + code + '. ' + stderr)))
    if (input) child.stdin.end(input, 'utf8')
    else child.stdin.end()
  })
}
function timestamp(seconds) {
  const ms = Math.max(0, Math.round(seconds * 1000))
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  const s = Math.floor((ms % 60000) / 1000)
  const milli = ms % 1000
  return [h, m, s].map(n => String(n).padStart(2, '0')).join(':') + ',' + String(milli).padStart(3, '0')
}
function makeSrt(text, duration) {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  const groups = []
  for (let i = 0; i < words.length; i += 7) groups.push(words.slice(i, i + 7).join(' '))
  const weights = groups.map(group => Math.max(1, [...group].length))
  const total = weights.reduce((sum, n) => sum + n, 0)
  let elapsed = 0
  return groups.map((group, index) => {
    const start = elapsed
    elapsed += duration * weights[index] / total
    return (index + 1) + '\n' + timestamp(start) + ' --> ' + timestamp(index === groups.length - 1 ? duration : elapsed) + '\n' + group + '\n'
  }).join('\n')
}
function filterPath(value) {
  return value.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'")
}
async function getDuration(ffprobe, audioPath) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', audioPath], { windowsHide: true })
    let output = '', error = ''
    child.stdout.setEncoding('utf8'); child.stdout.on('data', chunk => output += chunk)
    child.stderr.setEncoding('utf8'); child.stderr.on('data', chunk => error += chunk)
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolve(Number(output.trim())) : reject(new Error('ffprobe failed: ' + error)))
  })
}
async function main() {
  const inputPath = required('input')
  const imagePath = required('image')
  const modelPath = required('model')
  const outputPath = required('output')
  const piper = args.piper || 'piper'
  const ffmpeg = args.ffmpeg || 'ffmpeg'
  const ffprobe = args.ffprobe || 'ffprobe'
  const font = args.font || 'Noto Sans Tamil'
  const data = JSON.parse(await readFile(inputPath, 'utf8'))
  const title = String(data.title || 'MrSa Tamil Educational Guide').trim()
  const narration = String(data.script_tamil || data.script || '').trim()
  if (!narration) throw new Error('The input JSON must contain script_tamil (or script).')
  await readFile(imagePath)
  await readFile(modelPath)
  await mkdir(path.dirname(outputPath), { recursive: true })
  const work = await mkdtemp(path.join(os.tmpdir(), 'mrsa-tamil-education-'))
  const audioPath = path.join(work, 'narration.wav')
  const srtPath = path.join(work, 'captions.srt')
  try {
    console.log('1/3 Generating Tamil narration with the local Piper voice…')
    await run(piper, ['--model', modelPath, '--output_file', audioPath], narration)
    const duration = await getDuration(ffprobe, audioPath)
    if (!Number.isFinite(duration) || duration <= 0) throw new Error('Piper produced an audio file with no readable duration.')
    await writeFile(srtPath, makeSrt(narration, duration), 'utf8')
    console.log('2/3 Preparing Tamil subtitles and a 9:16 vertical video…')
    const filter = "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,subtitles='" + filterPath(srtPath) + "':force_style='FontName=" + font.replace(/'/g, '') + ",FontSize=27,PrimaryColour=&H00FFFFFF,OutlineColour=&H00111111,BorderStyle=1,Outline=2,Shadow=0,Alignment=2,MarginV=150'"
    await run(ffmpeg, ['-y', '-loop', '1', '-framerate', '30', '-i', imagePath, '-i', audioPath, '-vf', filter, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-tune', 'stillimage', '-c:a', 'aac', '-b:a', '128k', '-pix_fmt', 'yuv420p', '-shortest', '-movflags', '+faststart', outputPath])
    console.log('3/3 Draft created: ' + outputPath)
    console.log('Title: ' + title)
    console.log('Duration: ' + duration.toFixed(1) + ' seconds')
    console.log('Review Tamil pronunciation, spelling, subtitle timing and image rights before publishing.')
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
main().catch(error => { console.error('\nMrSa renderer: ' + error.message); process.exitCode = 1 })
