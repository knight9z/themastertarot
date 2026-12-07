// Trình phát audio (CMP-48, D-06): nâng cấp dần. Server render `<audio controls preload="none">`
// dùng được khi không có JS; script này ẩn `controls` gốc, hiện nút tự dựng, đổi `data-state`,
// `aria-label`, thanh tiến trình, thời gian. Mỗi lúc chỉ một file phát trên cả trang.
// Chỉ dùng thao tác thuộc tính và `querySelector` trên phần tử để test được trên HTML đã parse.

/** Phần của `HTMLMediaElement` mà trình phát cần. */
export interface AudioLike {
  paused: boolean;
  currentTime: number;
  duration: number;
  play(): Promise<void> | void;
  pause(): void;
  load?(): void;
}

export type AudioDeps = {
  listen(target: EventTarget, type: string, handler: () => void): void;
  media(el: HTMLAudioElement): AudioLike;
};

export const browserAudioDeps: AudioDeps = {
  listen: (target, type, handler) => target.addEventListener(type, handler),
  media: (el) => el,
};

type PlayerState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

/** Phát trình phát `i`, dừng mọi trình phát khác đang phát. */
export function audioController(players: AudioLike[]): {
  play(i: number): Promise<void> | void;
} {
  return {
    play(i) {
      players.forEach((p, j) => {
        if (j !== i && !p.paused) p.pause();
      });
      return players[i]?.play();
    },
  };
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function enhanceAudio(root: ParentNode, deps: AudioDeps): void {
  const players = [...root.querySelectorAll<HTMLElement>('.audio[data-state="native"]')];
  const items = players.flatMap((player) => {
    const el = player.querySelector('audio');
    const button = player.querySelector<HTMLElement>('.audio-btn');
    return el && button ? [{ player, el, button, audio: deps.media(el) }] : [];
  });
  const controller = audioController(items.map((item) => item.audio));

  items.forEach(({ player, el, button, audio }, index) => {
    const alert = player.querySelector('.audio-error');
    const fill = player.querySelector<HTMLElement>('.audio-fill');
    const time = player.querySelector('.audio-time');
    let state: PlayerState = 'idle';

    const setState = (next: PlayerState) => {
      state = next;
      player.setAttribute('data-state', next);
      const busy = next === 'playing' || next === 'loading';
      button.setAttribute(
        'aria-label',
        button.getAttribute(busy ? 'data-label-pause' : 'data-label-play') ?? '',
      );
      if (alert)
        alert.textContent = next === 'error' ? (alert.getAttribute('data-message') ?? '') : '';
    };
    const renderTime = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      if (fill) fill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
      if (time)
        time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(audio.duration)}`;
    };

    el.removeAttribute('controls');
    el.setAttribute('hidden', '');
    for (const part of player.querySelectorAll('.audio-btn, .audio-track, .audio-time')) {
      part.removeAttribute('hidden');
    }
    setState('idle');

    deps.listen(button, 'click', () => {
      if (state === 'playing' || state === 'loading') {
        audio.pause();
        return;
      }
      if (state === 'error') audio.load?.();
      setState('loading');
      const started = controller.play(index);
      started?.catch((err: unknown) => {
        // Bấm tạm dừng khi đang tải làm play() bị huỷ: không phải lỗi.
        if (!(err instanceof Error && err.name === 'AbortError')) setState('error');
      });
    });
    deps.listen(el, 'playing', () => setState('playing'));
    deps.listen(el, 'waiting', () => setState('loading'));
    deps.listen(el, 'pause', () => {
      if (state !== 'error') setState('paused');
    });
    deps.listen(el, 'ended', () => {
      setState('idle');
      audio.currentTime = 0;
      renderTime();
    });
    deps.listen(el, 'error', () => setState('error'));
    deps.listen(el, 'loadedmetadata', renderTime);
    deps.listen(el, 'timeupdate', renderTime);
  });
}
