import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';
import {
  measureAss, plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/subtitleLanguageAndSize/1.0.0/index';

const assFile = (fontSize: number): string => [
  '[Script Info]', 'PlayResX: 1920', 'PlayResY: 1080', '',
  '[V4+ Styles]', 'Format: Name, Fontname, Fontsize', `Style: Default,Arial,${fontSize}`, 'Style: Sign,Arial,90', '',
  '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  'Dialogue: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Hello',
  'Dialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,There',
  'Dialogue: 0,0:00:01.00,0:00:02.00,Sign,,0,0,0,,{\\pos(10,10)}Shop',
].join('\n');

describe('subtitleLanguageAndSize measureAss', () => {
  it('should measure the main dialogue style and skip signs', () => {
    expect(measureAss(assFile(54))).toEqual({ resY: 1080, mainStyle: 'Default', fontSize: 54 });
  });

  it('should fall back to the ASS default canvas height', () => {
    const noRes = assFile(20).replace('PlayResX: 1920\nPlayResY: 1080\n', '');
    expect(measureAss(noRes)).toEqual({ resY: 288, mainStyle: 'Default', fontSize: 20 });
  });

  it('should return null when there is no dialogue', () => {
    expect(measureAss('[Script Info]\nPlayResY: 1080\n')).toBeNull();
  });
});

// Runs the plugin on a real MKV and reads the result back with ffprobe.
// Needs ffmpeg, ffprobe and mkvpropedit, and is skipped where they are missing.
const hasTools = ['ffmpeg', 'ffprobe', 'mkvpropedit']
  .every((tool) => spawnSync(tool, ['-version']).status === 0 || spawnSync(tool, ['--version']).status === 0);

(hasTools ? describe : describe.skip)('subtitleLanguageAndSize on a real file', () => {
  let dir = '';
  let file = '';

  const probe = (): Record<string, unknown> => JSON.parse(spawnSync('ffprobe', [
    '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file,
  ], { encoding: 'utf8' }).stdout);

  const run = (inputs: Record<string, unknown>, mediaInfo?: Record<string, unknown>[]): void => {
    plugin({
      inputs,
      variables: {},
      inputFileObj: { _id: file, ffProbeData: probe(), mediaInfo: mediaInfo ? { track: mediaInfo } : undefined },
      mkvpropeditPath: 'mkvpropedit',
      ffmpegPath: 'ffmpeg',
      jobLog: jest.fn(),
    } as unknown as IpluginInputArgs);
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'subtitleLanguageAndSize-'));
    file = path.join(dir, 'Sample (2020).mkv');
    fs.writeFileSync(path.join(dir, 'a.srt'), '1\n00:00:00,000 --> 00:00:01,000\nHello\n');
    fs.writeFileSync(path.join(dir, 'b.ass'), assFile(40));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:s=320x240:d=1',
      '-i', path.join(dir, 'a.srt'), '-i', path.join(dir, 'b.ass'), '-map', '0', '-map', '1', '-map', '2',
      '-c:v', 'mpeg4', '-c:s:0', 'srt', '-c:s:1', 'ass',
      '-metadata:s:s:0', 'language=und', '-metadata:s:s:1', 'language=eng', file]);
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('should fill in a missing subtitle language so ffprobe reads it', () => {
    run({ measureSubtitles: false }, [{ StreamOrder: '1', Language: 'sv' }]);

    const streams = probe().streams as { index: number, tags?: Record<string, string> }[];
    expect(streams[1].tags?.language).toBe('swe');
    expect(streams[2].tags?.language).toBe('eng');
  });

  it('should store the measured ASS size in file tags', () => {
    run({ backfillSubtitleLanguages: false, measureLanguages: 'eng', smallThreshold: 0.06 });

    const { tags } = probe().format as { tags: Record<string, string> };
    const ratio = Object.keys(tags).find((k) => k.toUpperCase() === 'TDARR_SUB_RATIO') as string;
    const smallTag = Object.keys(tags).find((k) => k.toUpperCase() === 'TDARR_SUB_SMALL') as string;
    expect(tags[ratio]).toBe('s2 eng 0.037 Default');
    expect(tags[smallTag]).toBe('s2 eng 0.037 Default');
  });
});
