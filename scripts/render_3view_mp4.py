"""Open the finished Flipbook project in the app, render every beat, and encode an MP4."""

import base64
import io
import json
import os
import shutil
import subprocess

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = r'C:\Users\Admin\Desktop\Animation'
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
PROJECT = os.path.join(ROOT, '3-view-club.flipbook.json')
MIX = os.path.join(ROOT, 'assets', 'audio', 'mix.wav')
MP4 = os.path.join(ROOT, '3-view-club.mp4')
CONTACT = os.path.join(ROOT, '3-view-club-final.png')
TMP = os.path.join(r'C:\Users\Admin\AppData\Local\Temp\opencode', '3view_frames')


def main():
    shutil.rmtree(TMP, ignore_errors=True)
    os.makedirs(TMP, exist_ok=True)
    stills = {}

    p = sync_playwright().start()
    browser = p.chromium.launch(
        executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
        headless=True,
    )
    page = browser.new_context(viewport={'width': 1400, 'height': 900}).new_page()
    page.goto(HTML, wait_until='load', timeout=30000)
    page.wait_for_timeout(800)
    page.set_input_files('#pif', PROJECT)
    page.wait_for_timeout(5000)

    state = page.evaluate("""() => ({
      info: document.getElementById('info')?.textContent,
      frames: frames.length,
      holds: frames.map(f => f.h),
      fps: +document.getElementById('fps')?.value,
      size: [W, H],
      fxClips: FX.length,
      fxFrames: FX.map(c => c.f + 1),
      musicBytes: (SC[si].au2D || '').length,
      props: PROPS.length
    })""")
    print(json.dumps(state, ensure_ascii=True))
    if state['info'] != 'Project opened' or state['frames'] != 24 or state['fxClips'] != 7:
        raise SystemExit('Project did not load with the expected audio/frame setup')

    for i in range(24):
        data = page.evaluate("""(i) => { cur.f = i; render(1); return cv.toDataURL('image/png'); }""", i)
        raw = base64.b64decode(data.split(',', 1)[1])
        stills[i + 1] = os.path.join(TMP, 'beat_%02d.png' % (i + 1))
        with open(stills[i + 1], 'wb') as fh:
            fh.write(raw)
    browser.close()
    p.stop()

    # 24 beats x 12 exposure frames = 288 frames at 24 fps
    n = 1
    for beat in range(1, 25):
        for _ in range(12):
            dst = os.path.join(TMP, '%04d.png' % n)
            try:
                os.link(stills[beat], dst)
            except OSError:
                shutil.copyfile(stills[beat], dst)
            n += 1

    cmd = [
        'ffmpeg', '-y', '-framerate', '24', '-i', os.path.join(TMP, '%04d.png'),
        '-i', MIX,
        '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-shortest', '-movflags', '+faststart',
        MP4,
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)

    # contact sheet for visual inspection
    picks = [1, 4, 7, 11, 15, 19, 23, 24]
    sheet = Image.new('RGB', (4 * 270, 2 * 480), (14, 16, 24))
    d = ImageDraw.Draw(sheet)
    for k, beat in enumerate(picks):
        im = Image.open(stills[beat]).convert('RGB').resize((270, 480))
        x, y = (k % 4) * 270, (k // 4) * 480
        sheet.paste(im, (x, y))
        d.rectangle([x, y, x + 62, y + 20], fill=(0, 0, 0))
        d.text((x + 5, y + 3), 'F' + str(beat), fill=(255, 255, 255))
    sheet.save(CONTACT)

    probe = subprocess.run([
        'ffprobe', '-v', 'error', '-show_entries',
        'format=duration:stream=index,codec_name,codec_type,width,height,r_frame_rate,duration',
        '-of', 'json', MP4,
    ], check=True, capture_output=True, text=True)
    print('mp4', MP4, os.path.getsize(MP4), 'bytes')
    print('probe', probe.stdout.strip().replace('\n', ' '))
    print('contact', CONTACT)


if __name__ == '__main__':
    main()
