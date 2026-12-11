import { parse, type HTMLElement } from 'node-html-parser';
import { describe, expect, it, vi } from 'vitest';
import AudioPlayer from '../../src/components/public/AudioPlayer.astro';
import { audioController, enhanceAudio, type AudioLike } from '../../src/scripts/audio';
import { renderComponent } from './helpers/render';

type FakeAudio = AudioLike & {
  play: ReturnType<typeof vi.fn<() => Promise<void>>>;
  pause: ReturnType<typeof vi.fn<() => void>>;
};

function fakeAudio(): FakeAudio {
  const audio: FakeAudio = {
    paused: true,
    currentTime: 0,
    duration: Number.NaN,
    play: vi.fn(() => {
      audio.paused = false;
      return Promise.resolve();
    }),
    pause: vi.fn(() => {
      audio.paused = true;
    }),
  };
  return audio;
}

describe('audioController: mỗi lúc chỉ một file phát', () => {
  it('phát người 2 khi người 1 đang phát → người 1 pause()', () => {
    const players = [fakeAudio(), fakeAudio()];
    const controller = audioController(players);
    controller.play(0);
    expect(players[0]!.play).toHaveBeenCalledTimes(1);
    controller.play(1);
    expect(players[0]!.pause).toHaveBeenCalledTimes(1);
    expect(players[1]!.play).toHaveBeenCalledTimes(1);
    expect(players[1]!.pause).not.toHaveBeenCalled();
  });
});

describe('enhanceAudio: nâng cấp từ <audio controls> lên nút tự dựng (D-06)', () => {
  async function setup() {
    const rendered = [
      await renderComponent(AudioPlayer, {
        src: 'https://media.example/meo-intro.mp3',
        label: 'Nghe giới thiệu',
        kind: 'intro',
        readerName: 'Mèo',
      }),
      await renderComponent(AudioPlayer, {
        src: 'https://media.example/meo-connect.mp3',
        label: 'Nghe hướng dẫn kết nối',
        kind: 'connect',
        readerName: 'Mèo',
      }),
    ];
    const root = parse(rendered.map((r) => r.toString()).join(''));
    const fakes = new Map<HTMLElement, FakeAudio>();
    const handlers: { target: unknown; type: string; fn: () => void }[] = [];
    enhanceAudio(root as unknown as ParentNode, {
      listen: (target, type, fn) => handlers.push({ target, type, fn }),
      media: (el) => {
        const key = el as unknown as HTMLElement;
        if (!fakes.has(key)) fakes.set(key, fakeAudio());
        return fakes.get(key)!;
      },
    });
    const fire = (target: unknown, type: string) =>
      handlers.filter((h) => h.target === target && h.type === type).forEach((h) => h.fn());
    return {
      root,
      players: root.querySelectorAll('.audio'),
      audios: root.querySelectorAll('audio'),
      fakes,
      fire,
    };
  }

  it('sau nâng cấp: không còn controls gốc, nút tự dựng hiện, data-state idle, aria-label nêu tên', async () => {
    const { players, audios } = await setup();
    for (const audio of audios) {
      expect(audio.hasAttribute('controls')).toBe(false);
      expect(audio.hasAttribute('hidden')).toBe(true);
    }
    const [intro, connect] = players;
    expect(intro!.getAttribute('data-state')).toBe('idle');
    const btn = intro!.querySelector('.audio-btn')!;
    expect(btn.hasAttribute('hidden')).toBe(false);
    expect(btn.getAttribute('aria-label')).toBe('Nghe phần giới thiệu của Mèo');
    expect(connect!.querySelector('.audio-btn')!.getAttribute('aria-label')).toBe(
      'Nghe hướng dẫn kết nối của Mèo',
    );
    expect(intro!.querySelector('.audio-track')!.hasAttribute('hidden')).toBe(false);
  });

  it('bấm phát: loading → playing (nhãn Tạm dừng); bấm trình phát khác thì cái đang phát dừng', async () => {
    const { players, audios, fakes, fire } = await setup();
    const [intro, connect] = players;
    const introBtn = intro!.querySelector('.audio-btn')!;
    const connectBtn = connect!.querySelector('.audio-btn')!;
    const introAudio = fakes.get(audios[0]!)!;
    const connectAudio = fakes.get(audios[1]!)!;

    fire(introBtn, 'click');
    expect(introAudio.play).toHaveBeenCalledTimes(1);
    expect(intro!.getAttribute('data-state')).toBe('loading');
    fire(audios[0], 'playing');
    expect(intro!.getAttribute('data-state')).toBe('playing');
    expect(introBtn.getAttribute('aria-label')).toBe('Tạm dừng phần giới thiệu của Mèo');

    fire(connectBtn, 'click');
    expect(introAudio.pause).toHaveBeenCalledTimes(1);
    expect(connectAudio.play).toHaveBeenCalledTimes(1);
    fire(audios[0], 'pause');
    expect(intro!.getAttribute('data-state')).toBe('paused');
    expect(introBtn.getAttribute('aria-label')).toBe('Nghe phần giới thiệu của Mèo');
  });

  it('lỗi tải: data-state error và câu báo lỗi trong vùng role=alert', async () => {
    const { players, audios, fire } = await setup();
    const intro = players[0]!;
    fire(intro.querySelector('.audio-btn'), 'click');
    fire(audios[0], 'error');
    expect(intro.getAttribute('data-state')).toBe('error');
    expect(intro.querySelector('[role="alert"]')!.text).toBe(
      'Chưa phát được. Kiểm tra kết nối rồi bấm phát lại.',
    );
  });

  it('gọi lại lần hai không gắn thêm sự kiện', async () => {
    const { root, players } = await setup();
    const listen = vi.fn();
    enhanceAudio(root as unknown as ParentNode, { listen, media: () => fakeAudio() });
    expect(listen).not.toHaveBeenCalled();
    expect(players[0]!.getAttribute('data-state')).toBe('idle');
  });
});
