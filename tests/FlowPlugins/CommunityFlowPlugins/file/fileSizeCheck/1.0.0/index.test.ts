/* eslint-disable import/first */
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockSpawnSync = jest.fn();
const mockWriteFileSync = jest.fn();
jest.mock('child_process', () => ({ spawnSync: mockSpawnSync }));
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  existsSync: jest.fn(() => false),
  writeFileSync: mockWriteFileSync,
  unlinkSync: jest.fn(),
}));

import {
  detectCorruption, plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/file/fileSizeCheck/1.0.0/index';

type Obj = Record<string, unknown>;

const goodOrig = (extra: Obj = {}): Obj => ({
  _id: '/media/movie.mkv',
  file_size: 1000,
  fileMedium: 'video',
  video_codec_name: 'hevc',
  ffProbeData: {
    format: { duration: '100' },
    streams: [
      {
        index: 0, codec_type: 'video', height: 1080, bit_rate: '5000000', duration: '100',
      },
      {
        index: 1, codec_type: 'audio', duration: '99',
      },
    ],
  },
  ...extra,
});

const makeArgs = (newSize: number, orig: Obj = goodOrig(), inputs: Obj = {}): IpluginInputArgs => ({
  inputs: { lowerBound: 38, upperBound: 105, ...inputs },
  variables: {} as IpluginInputArgs['variables'],
  inputFileObj: { _id: '/cache/movie.mkv', file_size: newSize },
  originalLibraryFile: orig,
  mkvpropeditPath: 'mkvpropedit',
  jobLog: jest.fn(),
} as unknown as IpluginInputArgs);

describe('fileSizeCheck Plugin', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSpawnSync.mockReturnValue({ status: 0, stderr: '' });
  });

  it('should pass a healthy source with a new size inside the bounds', () => {
    expect(plugin(makeArgs(600)).outputNumber).toBe(1);
    expect(mockSpawnSync).not.toHaveBeenCalled();
  });

  it('should fail and tag the original when the size is out of bounds', () => {
    expect(plugin(makeArgs(1100)).outputNumber).toBe(2);
    expect(mockSpawnSync).toHaveBeenLastCalledWith('mkvpropedit',
      ['/media/movie.mkv', '--tags', 'global:/media/movie.mkv.tdarr_tags.xml'], { encoding: 'utf8' });
    expect(mockWriteFileSync.mock.calls[0][1]).toContain('Output exceeded upperBound (105%)');

    expect(plugin(makeArgs(300)).outputNumber).toBe(2);
  });

  it('should not tag when tagging is off or the original is not MKV', () => {
    plugin(makeArgs(1100, goodOrig(), { tagOriginal: false }));
    plugin(makeArgs(1100, goodOrig({ _id: '/media/movie.mp4' })));
    expect(mockSpawnSync).not.toHaveBeenCalled();
  });

  it('should fail on a corrupted source', () => {
    expect(plugin(makeArgs(1000, goodOrig({ meta: { Error: 'File format error' } }))).outputNumber).toBe(2);
  });

  it('should skip the corruption check when switched off', () => {
    const args = makeArgs(1000, goodOrig({ meta: { Error: 'File format error' } }), { checkCorruption: false });
    expect(plugin(args).outputNumber).toBe(1);
  });

  it('should detect each kind of corruption', () => {
    expect(detectCorruption(goodOrig())).toEqual([]);
    expect(detectCorruption(goodOrig({ video_codec_name: '' }))[0]).toContain('No video stream');
    const streams = (goodOrig().ffProbeData as Obj).streams as Obj[];
    expect(detectCorruption(goodOrig({
      ffProbeData: { format: { duration: '100' }, streams: [streams[0], { ...streams[1], duration: '20' }] },
    }))[0]).toContain('duration mismatch');
    expect(detectCorruption(goodOrig({
      ffProbeData: { format: { duration: '100' }, streams: [{ ...streams[0], bit_rate: '300000' }, streams[1]] },
    }))[0]).toContain('implausibly low');
    expect(detectCorruption(goodOrig({
      ffProbeData: { format: { duration: '100' }, streams: [streams[0]] },
    }))).toEqual(['No audio stream detected in source']);
  });
});
