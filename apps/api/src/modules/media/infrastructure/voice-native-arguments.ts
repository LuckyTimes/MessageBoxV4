import type { VoiceNativeRequest } from '../domain/voice-recording.js';

/** Fixed argv; descriptor paths are produced by the owning job, never by a client. */
export function voiceNativeArguments(request: VoiceNativeRequest): readonly string[] {
  const read = ['-protocol_whitelist', 'file', '-format_whitelist', 'ogg,matroska,webm,mov,wav'];
  if (request.operation === 'probe')
    return [
      '-v',
      'error',
      ...read,
      '-show_entries',
      'stream=codec_type,codec_name:format=format_name,duration',
      '-of',
      'json',
      request.input,
    ];
  return [
    '-nostdin',
    '-v',
    'error',
    '-xerror',
    '-err_detect',
    'explode',
    ...read,
    '-i',
    request.input,
    '-map',
    '0:a:0',
    '-vn',
    '-map_metadata',
    '-1',
    '-fflags',
    '+bitexact',
    '-flags:a',
    '+bitexact',
    '-c:a',
    'libopus',
    '-threads',
    '1',
    '-b:a',
    '32k',
    '-f',
    'ogg',
    '-fs',
    String(request.maximumBytes + 1),
    '-y',
    request.output,
  ];
}
